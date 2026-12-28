BEGIN;
CREATE FUNCTION pg_temp.reject(statement text,expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN BEGIN EXECUTE statement;EXCEPTION WHEN OTHERS THEN IF SQLSTATE=expected THEN RETURN;END IF;RAISE;END;RAISE EXCEPTION 'PROVIDER_TEST_EXPECTED_REJECTION';END $$;
GRANT EXECUTE ON FUNCTION pg_temp.reject(text,text) TO service_role;
-- No fake observations are seeded by migration. All following figures are rolled-back synthetic fixtures.
DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.provider_quota_snapshots) OR EXISTS(SELECT 1 FROM public.external_api_cache) THEN RAISE EXCEPTION 'Unexpected provider seed';END IF;END $$;
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('unknown','{}','{}','ok',NULL,now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{}','{}','invented',NULL,now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{"api_key":123}','{}','ok',NULL,now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{"emails_sent":"secret"}','{}','ok',NULL,now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{"emails_sent":-1}','{}','ok',NULL,now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','[]','{}','ok',NULL,now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{}','{}','degraded','raw token=secret',now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{}','{}','ok',NULL,'infinity')$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{}','{}','ok',NULL,now()+interval '1 day')$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots(provider) VALUES('brevo')$q$,'23502');
SET LOCAL ROLE service_role;
SELECT public.op_store_provider_snapshot('brevo','{"emails_sent":1}','{"emails_sent":300}','ok',NULL,'2020-01-02Z'::timestamptz);
DO $$ BEGIN
 IF NOT public.op_store_provider_snapshot('brevo','{"emails_sent":1}','{"emails_sent":300}','ok',NULL,'2020-01-02Z'::timestamptz) THEN RAISE EXCEPTION 'identical snapshot replay failed';END IF;
 IF public.op_store_provider_snapshot('brevo','{"emails_sent":0}','{}','ok',NULL,'2020-01-01Z'::timestamptz) THEN RAISE EXCEPTION 'stale snapshot overwrote latest';END IF;
END $$;
RESET ROLE;
SELECT pg_temp.reject($q$INSERT INTO public.provider_quota_snapshots VALUES('brevo','{}','{}','ok',NULL,now())$q$,'23505');
SELECT pg_temp.reject($q$UPDATE public.provider_quota_snapshots SET last_synced_at='2019-01-01Z'::timestamptz$q$,'23514');
-- Explicit no authority over budget: even a zero-use snapshot cannot allocate above the real ledger.
UPDATE public.email_daily_quota_ledger SET p0_claimed=300,p1_claimed=0,p2_p3_claimed=0,unknown_in_flight=0 WHERE quota_date_utc=(now() AT TIME ZONE 'UTC')::date;
INSERT INTO public.email_daily_quota_ledger(quota_date_utc,p0_claimed) VALUES((now() AT TIME ZONE 'UTC')::date,300) ON CONFLICT DO NOTHING;
CREATE TEMP TABLE quota_before AS SELECT to_jsonb(t) AS value FROM public.email_daily_quota_ledger t;
SET LOCAL ROLE service_role;
SELECT public.op_store_provider_snapshot('brevo','{"emails_sent":0}','{"emails_sent":900}','ok',NULL,statement_timestamp());
RESET ROLE;
DO $$ BEGIN
 IF public.op_claim_brevo_units('P0_CRITICAL',1) THEN RAISE EXCEPTION 'Snapshot bypassed quota';END IF;
 IF (SELECT jsonb_agg(value ORDER BY value::text) FROM quota_before) IS DISTINCT FROM (SELECT jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text) FROM public.email_daily_quota_ledger t) THEN RAISE EXCEPTION 'Observation altered ledger';END IF;
END $$;
-- Sanitized public metadata only; no upstream HTML/auth URLs or arbitrary JSON.
CREATE TEMP TABLE cache_fixture AS SELECT jsonb_build_object('type','photo','title','Synthetic public metadata','source_url','https://www.flickr.com/photos/ieeerwanda/123/','author_url','https://www.flickr.com/photos/ieeerwanda/') AS payload;
DO $$ DECLARE j jsonb:=(SELECT payload FROM cache_fixture);bad jsonb;BEGIN
 FOREACH bad IN ARRAY ARRAY[j||'{"email":"person@example.invalid"}'::jsonb,j||'{"html":"<script>secret</script>"}'::jsonb,j||'{"token":"secret"}'::jsonb,j||'{"url":"https://private.invalid/a?signature=secret"}'::jsonb,j||'{"author_url":"https://www.flickr.com/photos/other/"}'::jsonb,j||'{"title":"person@example.invalid"}'::jsonb] LOOP
  BEGIN INSERT INTO public.external_api_cache VALUES('flickr:oembed:'||repeat('a',64),'flickr',bad,now()+interval '1 hour',now());RAISE EXCEPTION 'Unsafe cache accepted';EXCEPTION WHEN check_violation THEN NULL;END;
 END LOOP;
END $$;
SELECT pg_temp.reject($q$INSERT INTO public.external_api_cache VALUES('token=secret','flickr','{}',now()+interval '1 hour',now())$q$,'23514');
SELECT pg_temp.reject($q$INSERT INTO public.external_api_cache VALUES('flickr:oembed:'||repeat('a',64),'brevo','{}',now()+interval '1 hour',now())$q$,'23514');
GRANT SELECT ON cache_fixture TO service_role;
SET LOCAL ROLE service_role;
SELECT public.op_store_external_cache('flickr:oembed:'||repeat('a',64),'flickr',(SELECT payload FROM cache_fixture),clock_timestamp()+interval '0.2 seconds');
DO $$ BEGIN IF public.op_get_external_cache('flickr:oembed:'||repeat('a',64)) IS NULL THEN RAISE EXCEPTION 'Fresh cache miss';END IF;END $$;
SELECT pg_sleep(0.25);
DO $$ BEGIN
 IF public.op_get_external_cache('flickr:oembed:'||repeat('a',64)) IS NOT NULL THEN RAISE EXCEPTION 'Expired cache served';END IF;
 IF public.op_prune_external_cache()<>1 OR public.op_prune_external_cache()<>0 THEN RAISE EXCEPTION 'Expiration cleanup not idempotent';END IF;
END $$;
SELECT pg_temp.reject($q$SELECT public.op_store_external_cache('flickr:oembed:'||repeat('a',64),'flickr',(SELECT payload FROM cache_fixture),now()-interval '1 hour')$q$,'23514');
SELECT pg_temp.reject($q$SELECT public.op_store_external_cache('flickr:oembed:'||repeat('a',64),'flickr',(SELECT payload FROM cache_fixture),'infinity')$q$,'23514');
SELECT public.op_store_external_cache('flickr:oembed:'||repeat('a',64),'flickr',(SELECT payload FROM cache_fixture),clock_timestamp()+interval '1 hour');
SELECT public.op_store_external_cache('flickr:oembed:'||repeat('a',64),'flickr',(SELECT payload FROM cache_fixture),clock_timestamp()+interval '2 hours');
RESET ROLE;
DO $$ BEGIN IF(SELECT count(*) FROM public.external_api_cache)<>1 THEN RAISE EXCEPTION 'duplicate cache key';END IF;END $$;
SELECT pg_temp.reject($q$UPDATE public.external_api_cache SET cache_key='flickr:oembed:'||repeat('b',64)$q$,'23514');
-- Isolation reset invalidates observations and clears cache; trusted server paths remain closed.
SELECT public.recovery_set_isolation(true);
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.external_api_cache) OR EXISTS(SELECT 1 FROM public.provider_quota_snapshots WHERE sync_status<>'unconfigured' OR last_error<>'RECOVERY_RECONCILIATION_REQUIRED') THEN RAISE EXCEPTION 'Restored provider state remained trusted';END IF;
END $$;
SET LOCAL ROLE service_role;
SELECT pg_temp.reject($q$SELECT public.op_get_external_cache('unknown')$q$,'42501');
SELECT pg_temp.reject('SELECT public.op_prune_external_cache()','42501');
SELECT pg_temp.reject($q$SELECT public.op_store_provider_snapshot('brevo','{}','{}','ok',NULL,statement_timestamp())$q$,'42501');
RESET ROLE;
ROLLBACK;
