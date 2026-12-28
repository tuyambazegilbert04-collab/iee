-- Hosted role matrix. The block always ends in an exception, so PostgreSQL discards every row it created.
-- One character per function, in the order below: Y allowed, - refused. Expected: ADMIN/aal2 all Y; APPROVER/aal2 Y for the participant list and export only; all others refused.
DO $matrix$
DECLARE r text;a text;c text;id uuid;out text:='';line text;res text;q text;
BEGIN
 FOREACH r IN ARRAY ARRAY['ADMIN','APPROVER','EDITOR','COORDINATOR','VIEWER'] LOOP
  id:=gen_random_uuid();INSERT INTO auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) VALUES(id,'authenticated','authenticated','matrix-'||lower(r)||'@example.invalid',now(),now(),now());
  INSERT INTO public.user_profiles(id,email,full_name) VALUES(id,'matrix-'||lower(r)||'@example.invalid','Matrix '||r);INSERT INTO public.user_role_assignments(user_id,role) VALUES(id,r::public.admin_role);
  FOREACH a IN ARRAY ARRAY['aal1','aal2'] LOOP
   line:='';PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',id,'aal',a,'role','authenticated')::text,true);
   FOREACH c IN ARRAY ARRAY['public.list_admin_invitations()','public.list_staff_mfa_status()','public.list_participants()','public.export_opted_in_participants()','public.get_admin_settings()','public.get_erasure_journal_status()','public.create_admin_invitation($1,''VIEWER'',''Matrix'')','public.revoke_admin_invitation(gen_random_uuid())','public.remove_staff_resource(gen_random_uuid())','public.save_identity_settings(''Matrix name'',''Matrix'',''m@example.invalid'',(public.get_admin_settings()#>>''{identity,revision}'')::int)','public.save_media_policy(1,168,true,(public.get_admin_settings()#>>''{policy,revision}'')::int)'] LOOP
    q:=replace(c,'$1',quote_literal('m-'||lower(r)||a||'@example.invalid'));
    BEGIN SET LOCAL ROLE authenticated;EXECUTE 'SELECT '||q;res:='ok';
    EXCEPTION WHEN insufficient_privilege THEN res:='refused';WHEN foreign_key_violation THEN res:='ok';WHEN OTHERS THEN res:=SQLSTATE||' '||SQLERRM;END;
    RESET ROLE;line:=line||CASE res WHEN 'ok' THEN 'Y' WHEN 'refused' THEN '-' ELSE '['||left(res,60)||']' END;
   END LOOP;out:=out||' '||r||'/'||a||'='||line;
  END LOOP;
 END LOOP;
 RAISE EXCEPTION 'MATRIX_ROLLED_BACK %',out;
END $matrix$;
