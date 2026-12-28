// Two genuine sessions, both interleavings; no remote transport is accepted here.
export async function verifyOwnerConcurrency({sql,spawnSQL,pass}) {
  const owner='00000000-0000-4000-8000-000000000199';
  const asset='00000000-0000-4000-8000-000000000002';
  const workers=[];
  const start = () => {
    const child=spawnSQL(); workers.push(child);
    let output='',errors='';
    const waiters=[];
    child.stdout.on('data', b => { output+=b.toString(); for(const w of waiters) if(output.includes(w.text)) w.resolve(); });
    child.stderr.on('data', b => { errors+=b.toString(); });
    const done=new Promise((resolve,reject) => { child.on('error',reject); child.on('exit',code => code===0 ? resolve() : reject(new Error(errors||`SQL worker exited ${code}`))); });
    // Attach immediately so cleanup cannot cause an unhandled rejection.
    done.catch(()=>{});
    return {child,done,wait: text => new Promise((resolve,reject)=>{
      if(output.includes(text)) return resolve();
      const timer=setTimeout(()=>reject(new Error('Owner worker barrier timeout')),5000);
      waiters.push({text,resolve:()=>{clearTimeout(timer);resolve();}});
      done.then(()=>{clearTimeout(timer);reject(new Error('Worker ended before barrier'));},e=>{clearTimeout(timer);reject(e);});
    })};
  };
  const seed=()=>sql(`INSERT INTO public.site_settings(id,key,category,value_json) VALUES('${owner}','synthetic_concurrency','institutional_blocks','{}')`);
  try {
    for(const kind of ['media','revision']) {
      const insert = kind==='media'
        ? `INSERT INTO public.media_references(media_asset_id,owner_type,owner_id,reference_role) VALUES('${asset}','site_setting','${owner}','brand_lockup')`
        : `INSERT INTO public.content_revisions(entity_type,entity_id,revision_number,status_at_snapshot,snapshot_json) VALUES('site_setting','${owner}',1,'draft','{}')`;
      seed();
      const a=start();
      a.child.stdin.write(`BEGIN; ${insert}; SELECT 'ADMITTED';\n`);
      await a.wait('ADMITTED');
      // A conflicting owner DELETE must time out, not miss the uncommitted graph.
      let blocked=false;
      try {sql(`SET lock_timeout='250ms'; DELETE FROM public.site_settings WHERE id='${owner}'`);}
      catch(e) {if(!e.message.includes('lock timeout')) throw e; blocked=true;}
      if(!blocked) throw new Error('Owner DELETE bypassed admission lock');
      a.child.stdin.end('COMMIT;\n'); await a.done;
      sql(`DELETE FROM public.site_settings WHERE id='${owner}'; DO $$ BEGIN
        IF EXISTS(SELECT 1 FROM public.media_references WHERE owner_id='${owner}')
          OR EXISTS(SELECT 1 FROM public.content_revisions WHERE entity_id='${owner}') THEN RAISE EXCEPTION 'Committed orphan'; END IF; END $$;`);
      pass(`T-R2 ${kind}: admission-first blocks delete, then cleanup removes committed graph`);
      seed();
      const b=start();
      b.child.stdin.write(`BEGIN; DELETE FROM public.site_settings WHERE id='${owner}'; SELECT 'DELETED';\n`);
      await b.wait('DELETED');
      blocked=false;
      try {sql(`SET lock_timeout='250ms'; ${insert}`);} catch(e) {if(!e.message.includes('lock timeout')) throw e; blocked=true;}
      if(!blocked) throw new Error('Graph bypassed owner-delete lock');
      b.child.stdin.end('COMMIT;\n'); await b.done;
      let rejected=false;
      try {sql(insert);} catch(e) {if(!e.message.includes('Owner not found')) throw e;rejected=true;}
      if(!rejected) throw new Error('Deleted owner accepted a graph row');
      pass(`T-R2 ${kind}: delete-first blocks admission, retry rejects missing owner`);
    }
  } finally {
    for(const child of workers) if(child.exitCode===null) child.stdin.end('ROLLBACK;\n');
  }
}
