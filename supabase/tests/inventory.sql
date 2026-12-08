-- Metadata only; run by the isolated harness, never against a hosted endpoint.
SELECT n.nspname AS schema_name,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,
 c.relrowsecurity,c.relforcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('public','legacy_archive') AND c.relkind IN ('r','S','v') ORDER BY 1,2;
SELECT table_schema,table_name,column_name,data_type,is_identity,identity_generation
FROM information_schema.columns WHERE table_schema IN ('public','legacy_archive') ORDER BY 1,2,ordinal_position;
SELECT conrelid::regclass AS source,contype,pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE connamespace IN (SELECT oid FROM pg_namespace WHERE nspname IN ('public','legacy_archive'))
ORDER BY 1,2,3;
SELECT schemaname,tablename,policyname,roles,cmd,qual,with_check FROM pg_policies
WHERE schemaname IN ('public','legacy_archive') ORDER BY 1,2,3;
