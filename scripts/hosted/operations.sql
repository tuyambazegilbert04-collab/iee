-- Hosted staff operations, end to end in the database. The block always ends in an exception, so PostgreSQL discards every row it created.
-- Expected: OPERATIONS_ROLLED_BACK 25 checks, failed: none
DO $ops$
DECLARE adm uuid:=gen_random_uuid();coo uuid:=gen_random_uuid();inv uuid:=gen_random_uuid();ev uuid:=gen_random_uuid();grnt uuid;i jsonb;j jsonb;k jsonb;s jsonb;c jsonb;x jsonb;n int:=0;bad text:='';u uuid;ok boolean;msg text;admin_claims text;
BEGIN
 FOR u,msg IN VALUES(adm,'ADMIN'),(coo,'COORDINATOR'),(inv,NULL) LOOP
  INSERT INTO auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) VALUES(u,'authenticated','authenticated',u||'@example.invalid',now(),now(),now());
  IF msg IS NOT NULL THEN INSERT INTO public.user_profiles(id,email,full_name) VALUES(u,u||'@example.invalid','Synthetic '||msg);INSERT INTO public.user_role_assignments(user_id,role) VALUES(u,msg::public.admin_role);END IF;
 END LOOP;
 INSERT INTO public.events(id,slug,title,summary,category,starts_at,ends_at,venue_name,created_by) VALUES(ev,'ops-'||ev,'Synthetic draft','Synthetic draft used only inside a rolled-back check','synthetic','2027-01-01 10:00Z','2027-01-01 12:00Z','Synthetic',adm);
 INSERT INTO public.communication_contacts(email,full_name,campus_or_college,marketing_consent_status,preference_token_hash,consent_recorded_at)
  SELECT v||'@example.invalid',CASE v WHEN 'in' THEN '=Formula' ELSE 'Synthetic '||v END,'Synthetic',CASE v WHEN 'none' THEN 'none' WHEN 'left' THEN 'unsubscribed' ELSE 'opted_in' END,encode(extensions.digest(v,'sha256'),'hex'),CASE WHEN v IN('in','bounced') THEN now() END FROM unnest(ARRAY['in','none','left','bounced']) v;
 INSERT INTO public.email_suppressions(email,reason) VALUES('bounced@example.invalid','hard_bounce');
 admin_claims:=jsonb_build_object('sub',adm,'aal','aal2','role','authenticated');PERFORM set_config('request.jwt.claims',admin_claims,true);

 -- Invitations: create, list, revoke, expire, accept, replay
 SET LOCAL ROLE authenticated;
 i:=public.create_admin_invitation(inv||'@example.invalid','VIEWER','Synthetic invitee');j:=public.create_admin_invitation('revoked@example.invalid','VIEWER','Synthetic');k:=public.create_admin_invitation('expired@example.invalid','VIEWER','Synthetic');
 n:=n+1;IF (SELECT count(*) FROM public.list_admin_invitations())<>3 THEN bad:=bad||' list';END IF;
 n:=n+1;BEGIN PERFORM public.create_admin_invitation('revoked@example.invalid','VIEWER','Again');bad:=bad||' duplicate';EXCEPTION WHEN unique_violation THEN NULL;END;
 PERFORM public.revoke_admin_invitation((j->>'id')::uuid);
 n:=n+1;IF (SELECT revoked_at FROM public.list_admin_invitations() l WHERE l.id=(j->>'id')::uuid) IS NULL THEN bad:=bad||' revoke';END IF;
 n:=n+1;BEGIN PERFORM public.claim_admin_invitation(i->>'token');bad:=bad||' browser-claim';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 RESET ROLE;
 UPDATE public.admin_invitations SET created_at=now()-interval '8 days',expires_at=now()-interval '1 day' WHERE id=(k->>'id')::uuid;
 n:=n+1;IF NOT EXISTS(SELECT 1 FROM public.admin_invitations WHERE id=(i->>'id')::uuid AND expires_at BETWEEN now()+interval '6 days 23 hours' AND now()+interval '7 days 1 hour' AND token_hash<>i->>'token') THEN bad:=bad||' lifetime';END IF;
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);SET LOCAL ROLE service_role;
 FOREACH x IN ARRAY ARRAY[j,k,jsonb_build_object('token',repeat('0',64))] LOOP n:=n+1;BEGIN PERFORM public.claim_admin_invitation(x->>'token');bad:=bad||' claimed-invalid';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END LOOP;
 x:=public.claim_admin_invitation(i->>'token');
 n:=n+1;BEGIN PERFORM public.finalize_admin_invitation((x->>'id')::uuid,coo,'Wrong person');bad:=bad||' other-account';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM public.finalize_admin_invitation((x->>'id')::uuid,inv,'Synthetic invitee');
 n:=n+1;BEGIN PERFORM public.claim_admin_invitation(i->>'token');bad:=bad||' replay';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 RESET ROLE;
 n:=n+1;IF NOT EXISTS(SELECT 1 FROM public.user_role_assignments WHERE user_id=inv AND role='VIEWER') THEN bad:=bad||' accepted-role';END IF;

 -- Scopes
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',coo,'aal','aal2','role','authenticated')::text,true);SET LOCAL ROLE authenticated;
 n:=n+1;IF public.can_access_event(ev) THEN bad:=bad||' scope-before';END IF;
 PERFORM set_config('request.jwt.claims',admin_claims,true);grnt:=public.assign_staff_resource(coo,'event',ev);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',coo,'aal','aal2','role','authenticated')::text,true);
 n:=n+1;IF NOT public.can_access_event(ev) THEN bad:=bad||' scope-assigned';END IF;
 n:=n+1;BEGIN PERFORM public.remove_staff_resource(grnt);bad:=bad||' scope-self';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM set_config('request.jwt.claims',admin_claims,true);PERFORM public.remove_staff_resource(grnt);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',coo,'aal','aal2','role','authenticated')::text,true);
 n:=n+1;IF public.can_access_event(ev) THEN bad:=bad||' scope-removed';END IF;
 PERFORM set_config('request.jwt.claims',admin_claims,true);

 -- Officers: role change, deactivation, last Admin
 PERFORM public.set_staff_role(inv,'EDITOR','Synthetic check');PERFORM public.set_staff_active(inv,false);
 n:=n+1;IF NOT EXISTS(SELECT 1 FROM public.user_profiles p JOIN public.user_role_assignments r ON r.user_id=p.id WHERE p.id=inv AND NOT p.is_active AND r.role='EDITOR') THEN bad:=bad||' role-change';END IF;
 n:=n+1;ok:=false;BEGIN PERFORM public.set_staff_active(adm,false);EXCEPTION WHEN OTHERS THEN ok:=true;END;IF NOT ok THEN bad:=bad||' last-admin';END IF;

 -- Participants and consent export
 n:=n+1;IF (SELECT count(*) FROM public.list_participants())<>4 OR EXISTS(SELECT 1 FROM public.list_participants() WHERE masked_email !~ '^.•••@') THEN bad:=bad||' participants';END IF;
 x:=public.export_opted_in_participants();
 n:=n+1;IF (x->>'count')::int<>1 OR x->>'csv' NOT LIKE '%in@example.invalid%' OR x->>'csv' ~ '(none|left|bounced)@' THEN bad:=bad||' export-consent';END IF;
 n:=n+1;IF x->>'csv' LIKE '%"=Formula%' THEN bad:=bad||' export-formula';END IF;

 -- Settings: save, refuse a stale save, refuse invalid values
 s:=public.get_admin_settings();PERFORM public.save_identity_settings('Synthetic display','Synthetic','a@example.invalid',(s#>>'{identity,revision}')::int);PERFORM public.save_media_policy(3,200,false,(s#>>'{policy,revision}')::int);c:=public.get_admin_settings();
 n:=n+1;IF c#>>'{identity,display_name}'<>'Synthetic display' OR c#>>'{policy,previous_versions}'<>'3' OR c#>>'{policy,abandoned_hours}'<>'200' OR c#>>'{policy,orphan_cleanup}'<>'false' THEN bad:=bad||' settings';END IF;
 n:=n+1;ok:=false;BEGIN PERFORM public.save_identity_settings('Stale','Stale','a@example.invalid',(s#>>'{identity,revision}')::int);EXCEPTION WHEN OTHERS THEN ok:=true;END;IF NOT ok THEN bad:=bad||' stale';END IF;
 n:=n+1;ok:=false;BEGIN PERFORM public.save_media_policy(0,1,true,(c#>>'{policy,revision}')::int);EXCEPTION WHEN check_violation THEN ok:=true;END;IF NOT ok THEN bad:=bad||' invalid-policy';END IF;

 -- Other officers' MFA, erasure journal
 RESET ROLE;INSERT INTO auth.mfa_factors(id,user_id,factor_type,status,created_at,updated_at,secret) VALUES(gen_random_uuid(),coo,'totp','verified',now(),now(),'synthetic');SET LOCAL ROLE authenticated;
 n:=n+1;IF NOT (SELECT enrolled FROM public.list_staff_mfa_status() WHERE user_id=coo) OR (SELECT enrolled FROM public.list_staff_mfa_status() WHERE user_id=adm) THEN bad:=bad||' mfa-status';END IF;
 n:=n+1;IF jsonb_typeof(public.get_erasure_journal_status())<>'object' THEN bad:=bad||' erasure';END IF;
 RESET ROLE;
 RAISE EXCEPTION 'OPERATIONS_ROLLED_BACK % checks, failed:%',n,coalesce(nullif(bad,''),' none');
END $ops$;
