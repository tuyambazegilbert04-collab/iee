// This adapter can address only names it creates in the caller-owned disposable
// cluster. It accepts no URL, environment variable or pre-existing target name.
import {randomBytes} from 'node:crypto';
export function disposableRecoveryDB({sqlAdmin,sqlTarget,dump,restore}){
 const owned=new Set(),failures=new Map();const check=id=>{if(!owned.has(id)||!/^recovery_[a-f0-9]{12}$/.test(id))throw new Error('UNOWNED_RECOVERY_DATABASE')};
 return {
  dump,
  createIsolated(){const id='recovery_'+randomBytes(6).toString('hex');sqlAdmin(`CREATE DATABASE ${id}`);owned.add(id);sqlAdmin(`REVOKE CONNECT ON DATABASE ${id} FROM PUBLIC,anon,authenticated,service_role`);return id},
  sql(id,q){check(id);return sqlTarget(id,q)},
  restore(id,bytes){check(id);try{const result=restore(id,bytes);sqlTarget(id,'SELECT public.recovery_set_isolation(true)');return result}catch(error){const category=error.message?.includes('permission denied')?'PRIVILEGE':error.message?.includes('does not exist')?'MISSING_OBJECT':error.message?.includes('already exists')?'EXISTING_OBJECT':'IO_OR_SQL';throw new Error('RECOVERY_RESTORE_FAILED_'+category)}},
  recordFailure(id,status){check(id);failures.set(id,status)},
  failure(id){check(id);return failures.get(id)},
  isIsolated(id){check(id);const closed=sqlTarget(id,"SELECT NOT has_database_privilege('anon',current_database(),'CONNECT') AND NOT has_database_privilege('authenticated',current_database(),'CONNECT') AND NOT has_database_privilege('service_role',current_database(),'CONNECT')").trim()==='t';if(!closed)return false;
   const exists=sqlTarget(id,"SELECT to_regprocedure('public.recovery_isolated()') IS NOT NULL").trim()==='t';return exists?sqlTarget(id,'SELECT public.recovery_isolated()').trim()==='t':sqlTarget(id,"SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'").trim()==='0'},
  targets(){return [...owned]},
  cleanup(){for(const id of owned)sqlAdmin(`DROP DATABASE ${id} WITH (FORCE)`);owned.clear()}
 };
}
