-- Approved inventory items 42–43. Observations never authorize sending/uploading.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION public.op_quota_numbers_valid(p_value jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(p_value)='object' AND octet_length(p_value::text)<=16384
 THEN NOT EXISTS(SELECT 1 FROM jsonb_each(p_value) e WHERE
 e.key !~ '^[a-z][a-z0-9_]{0,63}$' OR e.key ~ '(^|_)(token|secret|password|key|email|phone|participant|credential)(_|$)'
 OR CASE WHEN jsonb_typeof(e.value)='number' THEN (e.value#>>'{}')::numeric NOT BETWEEN 0 AND 9007199254740991 ELSE true END)
 ELSE false END
$$;
-- Only the approved keyless public Flickr metadata workflow is admitted initially.
-- Raw upstream bodies, HTML, signed URLs, private media and identity payloads are not cacheable.
CREATE FUNCTION public.op_public_cache_valid(p_provider text,p_key text,p_value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE e record; v text;
BEGIN
 IF p_provider IS DISTINCT FROM 'flickr' OR p_key IS NULL OR p_key !~ '^flickr:oembed:[a-f0-9]{64}$'
 OR jsonb_typeof(p_value) IS DISTINCT FROM 'object' OR octet_length(p_value::text)>65536 OR p_value='{}'::jsonb THEN RETURN false; END IF;
 FOR e IN SELECT * FROM jsonb_each(p_value) LOOP
  IF e.key IN ('width','height','thumbnail_width','thumbnail_height') THEN
   IF jsonb_typeof(e.value)<>'number' OR (e.value#>>'{}') !~ '^[0-9]{1,6}$' OR (e.value#>>'{}')::integer NOT BETWEEN 1 AND 100000 THEN RETURN false; END IF;
  ELSE
   IF jsonb_typeof(e.value)<>'string' THEN RETURN false; END IF;
   v:=e.value#>>'{}';
   CASE e.key
   WHEN 'title' THEN IF char_length(v)>500 OR v ~ '[<>@[:cntrl:]]' OR v ~* '(bearer |token[=:]|password[=:]|secret[=:])' THEN RETURN false; END IF;
   WHEN 'type' THEN IF v<>'photo' THEN RETURN false; END IF;
   WHEN 'version' THEN IF v<>'1.0' THEN RETURN false; END IF;
   WHEN 'provider_name' THEN IF v<>'Flickr' THEN RETURN false; END IF;
   WHEN 'provider_url' THEN IF v<>'https://www.flickr.com/' THEN RETURN false; END IF;
   WHEN 'author_url' THEN IF v !~ '^https://www[.]flickr[.]com/photos/ieeerwanda/?$' THEN RETURN false; END IF;
   WHEN 'source_url' THEN IF v !~ '^https://www[.]flickr[.]com/photos/ieeerwanda/[0-9]+/?$' THEN RETURN false; END IF;
   WHEN 'url','thumbnail_url' THEN IF v !~ '^https://live[.]staticflickr[.]com/[0-9]+/[a-zA-Z0-9_-]+[.](jpg|jpeg|png)$' THEN RETURN false; END IF;
   ELSE RETURN false;
   END CASE;
  END IF;
 END LOOP;
 RETURN p_value ? 'source_url' AND p_value ? 'author_url' AND p_value ? 'type';
END $$;
CREATE TABLE public.provider_quota_snapshots (
 provider text PRIMARY KEY CHECK(provider IN ('supabase','imagekit','brevo','flickr','backups')),
 metrics_json jsonb NOT NULL CHECK(public.op_quota_numbers_valid(metrics_json)),
 allowance_json jsonb NOT NULL CHECK(public.op_quota_numbers_valid(allowance_json)),
 sync_status text NOT NULL CHECK(sync_status IN ('ok','degraded','unconfigured')),
 last_error text CHECK(last_error IN ('UPSTREAM_UNAVAILABLE','UPSTREAM_AUTH_FAILED','UPSTREAM_RATE_LIMITED','INVALID_RESPONSE','UNCONFIGURED','RECOVERY_RECONCILIATION_REQUIRED')),
 last_synced_at timestamptz NOT NULL DEFAULT now() CHECK(isfinite(last_synced_at))
);
CREATE TABLE public.external_api_cache (
 cache_key text PRIMARY KEY,
 provider text NOT NULL,
 payload_json jsonb NOT NULL,
 expires_at timestamptz NOT NULL CHECK(isfinite(expires_at)),
 updated_at timestamptz NOT NULL DEFAULT now() CHECK(isfinite(updated_at)),
 CHECK(public.op_public_cache_valid(provider,cache_key,payload_json)),
 CHECK(expires_at>updated_at)
);
CREATE INDEX external_api_cache_expiry_idx ON public.external_api_cache(expires_at);
COMMENT ON TABLE public.provider_quota_snapshots IS 'Latest diagnostic observations only; never replaces email_daily_quota_ledger or in-flight media reservations. No seed or assumed provider usage.';
COMMENT ON TABLE public.external_api_cache IS 'Rebuildable allowlisted public Flickr metadata only. No participant data, credentials, private/signed URLs or upstream HTML. Caller supplies finite future expiration; no architectural fixed TTL.';
ALTER TABLE public.provider_quota_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_quota_snapshots FORCE ROW LEVEL SECURITY;
ALTER TABLE public.external_api_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_api_cache FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.provider_quota_snapshots,public.external_api_cache FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor;
-- No table policies/grants for API roles; access is through bounded owned RPCs.
CREATE FUNCTION public.op_guard_provider_observation() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.last_synced_at>statement_timestamp() THEN RAISE EXCEPTION 'INVALID_OBSERVATION_TIME' USING ERRCODE='23514';END IF;
 IF TG_OP='UPDATE' AND (NEW.provider<>OLD.provider OR NEW.last_synced_at<OLD.last_synced_at) THEN RAISE EXCEPTION 'STALE_PROVIDER_OBSERVATION' USING ERRCODE='23514';END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER provider_observation_guard BEFORE INSERT OR UPDATE ON public.provider_quota_snapshots FOR EACH ROW EXECUTE FUNCTION public.op_guard_provider_observation();
CREATE FUNCTION public.op_guard_public_cache() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.cache_key<>OLD.cache_key OR NEW.provider<>OLD.provider) THEN RAISE EXCEPTION 'CACHE_IDENTITY_IMMUTABLE' USING ERRCODE='23514';END IF;
 NEW.updated_at:=statement_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER public_cache_guard BEFORE INSERT OR UPDATE ON public.external_api_cache FOR EACH ROW EXECUTE FUNCTION public.op_guard_public_cache();
CREATE FUNCTION public.op_require_provider_server() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE isolated boolean;
BEGIN
 PERFORM public.op_require_server();
 -- Serialize every read/write/cleanup with recovery isolation and invalidation.
 SELECT is_isolated INTO isolated FROM recovery_runtime.control WHERE singleton FOR SHARE;
 IF isolated IS DISTINCT FROM false THEN RAISE EXCEPTION 'RECOVERY_QUARANTINED' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION public.op_store_provider_snapshot(p_provider text,p_metrics jsonb,p_allowance jsonb,p_status text,p_error text,p_observed_at timestamptz) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE saved integer;
BEGIN
 PERFORM public.op_require_provider_server();
 IF p_observed_at IS NULL OR p_observed_at>statement_timestamp() THEN RAISE EXCEPTION 'INVALID_OBSERVATION_TIME' USING ERRCODE='23514';END IF;
 INSERT INTO public.provider_quota_snapshots AS s(provider,metrics_json,allowance_json,sync_status,last_error,last_synced_at)
 VALUES(p_provider,p_metrics,p_allowance,p_status,p_error,p_observed_at)
 ON CONFLICT(provider) DO UPDATE SET metrics_json=excluded.metrics_json,allowance_json=excluded.allowance_json,sync_status=excluded.sync_status,last_error=excluded.last_error,last_synced_at=excluded.last_synced_at
 WHERE s.last_synced_at<excluded.last_synced_at OR (s.last_synced_at=excluded.last_synced_at AND
 (s.metrics_json,s.allowance_json,s.sync_status,s.last_error) IS NOT DISTINCT FROM (excluded.metrics_json,excluded.allowance_json,excluded.sync_status,excluded.last_error));
 GET DIAGNOSTICS saved=ROW_COUNT;RETURN saved=1;
END $$;
CREATE FUNCTION public.get_provider_quota_snapshots() RETURNS SETOF public.provider_quota_snapshots
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_admin_permission('system.manage') THEN RAISE EXCEPTION 'SYSTEM_MFA_PERMISSION_REQUIRED' USING ERRCODE='42501';END IF;
 IF public.recovery_isolated() THEN RETURN;END IF;
 RETURN QUERY SELECT * FROM public.provider_quota_snapshots ORDER BY provider;
END $$;
CREATE FUNCTION public.op_store_external_cache(p_key text,p_provider text,p_payload jsonb,p_expires_at timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_provider_server();
 INSERT INTO public.external_api_cache AS c(cache_key,provider,payload_json,expires_at)
 VALUES(p_key,p_provider,p_payload,p_expires_at)
 ON CONFLICT(cache_key) DO UPDATE SET payload_json=excluded.payload_json,expires_at=excluded.expires_at;
END $$;
CREATE FUNCTION public.op_get_external_cache(p_key text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM public.op_require_provider_server();
 RETURN (SELECT payload_json FROM public.external_api_cache WHERE cache_key=p_key AND expires_at>clock_timestamp());
END $$;
CREATE FUNCTION public.op_prune_external_cache() RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE removed bigint;
BEGIN
 PERFORM public.op_require_provider_server();
 DELETE FROM public.external_api_cache WHERE expires_at<=clock_timestamp();
 GET DIAGNOSTICS removed=ROW_COUNT;RETURN removed;
END $$;
-- Cached public metadata is rebuildable. Restored observations must be reverified.
CREATE FUNCTION public.op_reset_restored_provider_state() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM public.external_api_cache;
 UPDATE public.provider_quota_snapshots SET sync_status='unconfigured',last_error='RECOVERY_RECONCILIATION_REQUIRED';
 RETURN NEW;
END $$;
CREATE TRIGGER recovery_reset_provider_state AFTER UPDATE OF is_isolated ON recovery_runtime.control
 FOR EACH ROW WHEN(NEW.is_isolated) EXECUTE FUNCTION public.op_reset_restored_provider_state();
DO $$ DECLARE f regprocedure;BEGIN
 FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN
 ('op_quota_numbers_valid','op_public_cache_valid','op_guard_provider_observation','op_guard_public_cache','op_require_provider_server','op_store_provider_snapshot','get_provider_quota_snapshots','op_store_external_cache','op_get_external_cache','op_prune_external_cache','op_reset_restored_provider_state')
 LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role,projection_owner,privacy_executor,recovery_executor,migration_executor',f);END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.get_provider_quota_snapshots() TO authenticated;
GRANT EXECUTE ON FUNCTION public.op_store_provider_snapshot(text,jsonb,jsonb,text,text,timestamptz),public.op_store_external_cache(text,text,jsonb,timestamptz),public.op_get_external_cache(text),public.op_prune_external_cache() TO service_role;
COMMIT;
