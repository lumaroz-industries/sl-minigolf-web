// Non-production regression test only. Requires npm ci in site/ and worker/.
// No production content, credentials, Cloudflare account or existing DB used.
// Usage: node scripts/qa-worker.cjs
const {Miniflare,convertV4MiniflareOptions}=require('../worker/node_modules/miniflare');
const {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync,mkdirSync}=require('node:fs');
const {resolve,join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash,randomBytes,pbkdf2Sync}=require('node:crypto');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'..');
const localTemp=join(root,'worker/.wrangler');
mkdirSync(localTemp,{recursive:true});
const scratch=mkdtempSync(join(localTemp,'sl-worker-qa-'));
const config=join(scratch,'wrangler.json');
const bundle=join(scratch,'bundle');
writeFileSync(config,JSON.stringify({
  name:'isolated-sl-local-test',main:join(root,'worker/src/index.ts'),
  compatibility_date:'2026-11-01',compatibility_flags:['nodejs_compat'],
  d1_databases:[{binding:'DB',database_name:'local-test-only',database_id:'00000000-0000-4000-8000-000000000000'}],
}));
try {
  execFileSync(process.execPath,[join(root,'worker/node_modules/wrangler/bin/wrangler.js'),
    'deploy','--dry-run','--config',config,'--outdir',bundle,'--tsconfig',join(root,'worker/tsconfig.json')],{
    cwd:join(root,'worker'),stdio:'inherit',
    env:{...process.env,WRANGLER_SEND_METRICS:'false',CLOUDFLARE_API_TOKEN:'',CLOUDFLARE_ACCOUNT_ID:''},
  });
} catch(e) {rmSync(scratch,{recursive:true,force:true});throw e;}
const origin='https://sl-local.invalid';
const hash=(x)=>createHash('sha256').update(x).digest('hex');
const report=(m)=>console.log('PASS: '+m);
const mf=new Miniflare(convertV4MiniflareOptions({
  modules:true,scriptPath:join(bundle,'index.js'),
  compatibilityDate:'2026-11-01',compatibilityFlags:['nodejs_compat'],
  d1Databases:{DB:'local-test-db'},d1Persist:false,bindings:{COMING_SOON:'1'},
  outboundService:async()=>new Response('External traffic disabled in local QA',{status:503}),
  serviceBindings:{ASSETS:async req=>{
    const path=new URL(req.url).pathname;
    if(path==='/.well-known/assetlinks.json')return Response.json([{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:'example.local.qa'}}]);
    if(path==='/coming-soon')return new Response('Local coming soon',{headers:{'content-type':'text/html'}});
    if(path==='/build.json')return Response.json({commit:'0'});
    return new Response('Mock asset',{status:200});
  }}
}));
async function call(path,method='GET',data,session,customOrigin=origin){
  const h={'User-Agent':'SL local QA','Origin':customOrigin,'CF-Connecting-IP':'192.0.2.1'};
  if(session) h.Cookie=session;
  if(data!==undefined)h['Content-Type']='application/json';
  const res=await mf.dispatchFetch(origin+path,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data),redirect:'manual'});
  const txt=await res.text();
  let j;try{j=JSON.parse(txt)}catch{j=txt}
  return {status:res.status,data:j,cookie:res.headers.get('set-cookie'),location:res.headers.get('location')};
}
function status(r,n){assert.equal(r.status,n,JSON.stringify(r.data).slice(0,500))}
const credential=()=>{const salt=randomBytes(16).toString('hex');const verifier=pbkdf2Sync(randomBytes(32),Buffer.from(salt,'hex'),600000,32,'sha256').toString('hex');return {salt,verifier};};
(async()=>{
 const db=await mf.getD1Database('DB');
 for(const name of readdirSync(join(root,'worker/migrations')).sort()){
  const s=readFileSync(join(root,'worker/migrations',name),'utf8').split('\n').filter(l=>!l.trim().startsWith('--')).join('\n');
  for(const statement of s.split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(statement).run();
 }
 // Only the synthetic fixture's category and empty people registry are needed.
 for(const file of ['article-categories.json','people.json']){
  const p='src/content/sources/local/'+file;const bytes=Buffer.from(JSON.stringify(file==='people.json'?[]:[{id:'qa-stories',label:'QA stories',description:'Synthetic local-only category'}]));
  await db.batch([db.prepare("insert into files(path,mime,size,sha256,chunks,created_at,created_by) values(?,?,?,?,1,?,'LOCAL QA')").bind(p,'application/json',bytes.length,hash(bytes),Date.now()),db.prepare('insert into file_chunks(path,idx,data) values(?,0,?)').bind(p,bytes)]);
 }
 // Actual setup route, synthetic one-time code hash only in this ephemeral DB.
 const setupCode=randomBytes(24).toString('hex');
 await db.prepare("update meta set value=? where key='setup_code_hash'").bind(hash(setupCode)).run();
 let r=await call('/api/health');status(r,200);assert(r.data.db);
 r=await call('/api/setup');status(r,200);assert(r.data.needed);
 r=await call('/api/auth/me');status(r,401);
 r=await call('/api/admin/read/entries?collection=articles');status(r,401);
 report('worker health, empty local setup, unauthenticated admin routes refused');
 r=await call('/');status(r,200);assert.equal(r.data,'Local coming soon');
 r=await call('/build.json');status(r,404);
 r=await call('/sitemap.xml');status(r,404);
 r=await call('/.well-known/assetlinks.json');status(r,200);assert.equal(r.data[0].target.package_name,'example.local.qa');
 report('Coming Soon remains private while Android Digital Asset Links stays reachable');
 const ownerCred=credential();
 r=await call('/api/setup','POST',{code:setupCode,email:'qa-owner@example.invalid',name:'Local QA owner',...ownerCred});status(r,201);
 let owner=r.cookie.split(';')[0];assert(r.cookie.includes('HttpOnly')&&r.cookie.includes('Secure')&&r.cookie.includes('SameSite=Strict'));
 r=await call('/api/setup');status(r,200);assert(!r.data.needed);
 r=await call('/api/auth/me','GET',undefined,owner);status(r,200);assert.equal(r.data.user.role,'owner');
 report('local first-owner setup, secure session, setup lockout');
 const edCred=credential();
 r=await call('/api/admin/users','POST',{email:'qa-editor@example.invalid',name:'Local QA editor',role:'editor',...edCred},owner);status(r,201);
 r=await call('/api/auth/salt','POST',{email:'qa-editor@example.invalid'});status(r,200);assert.equal(r.data.salt,edCred.salt);
 r=await call('/api/auth/login','POST',{email:'qa-editor@example.invalid',proof:edCred.verifier});status(r,200);const editor=r.cookie.split(';')[0];
 r=await call('/api/auth/me','GET',undefined,editor);status(r,200);assert.equal(r.data.user.role,'editor');
 r=await call('/api/admin/users','GET',undefined,editor);status(r,403);
 r=await call('/api/admin/build','POST',{},editor);status(r,403);
 report('real login and editor role enforcement without any live accounts');
 const baseData={title:'Local QA draft article',slug:'local-worker-qa',excerpt:'Synthetic test fixture.',category:'qa-stories',author:{name:'Local QA editor'},publishedAt:'2026-12-27',draft:true};
 const payload={mode:'create',data:baseData,body:'Local-only content. Never published to production.'};
 r=await call('/api/admin/content/articles','PUT',payload,editor,'https://other.invalid');status(r,403);
 r=await call('/api/admin/content/articles','PUT',{...payload,data:{...baseData,category:'never-exists'}},editor);status(r,400);
 r=await call('/api/admin/content/articles','PUT',payload,editor);status(r,200);assert(r.data.draft);
 r=await call('/api/admin/read/entries?collection=articles','GET',undefined,editor);status(r,200);assert(r.data.data.find(x=>x.slug==='local-worker-qa'&&x.draft));
 r=await call('/api/admin/read/entry?collection=articles&slug=local-worker-qa','GET',undefined,editor);status(r,200);assert(r.data.data.body.includes('Local-only'));
 r=await call('/api/admin/content/articles','PUT',{mode:'edit',data:{...baseData,title:'Local QA edited article',draft:false},body:'Local-only revision.'},editor);status(r,200);assert.equal(r.data.draft,false);
 r=await call('/api/admin/status','GET',undefined,owner);status(r,200);assert.equal(r.data.autoBuild,false);assert(Number(r.data.latest)>=2);
 r=await call('/api/admin/content/articles/local-worker-qa','DELETE',undefined,editor);status(r,403);
 r=await call('/api/admin/content/articles/local-worker-qa','DELETE',undefined,owner);status(r,200);
 r=await call('/api/admin/read/entry?collection=articles&slug=local-worker-qa','GET',undefined,owner);status(r,200);assert.equal(r.data.data,null);
 const audit=await call('/api/admin/audit','GET',undefined,owner);status(audit,200);assert(audit.data.entries.some(a=>a.action==='articles.delete'));
 report('actual D1 article CRUD, draft/publish state, revision status, validation, CSRF, restricted deletion and audit trail');
 r=await call('/api/contact');status(r,200);assert.equal(r.data.configured,false);
 r=await call('/api/contact','POST',{});status(r,503);
 r=await call('/api/join','POST',{});status(r,503);
 report('unconfigured email services fail honestly (no messages sent)');
 r=await call('/api/track','POST',{v:'local-qa-visitor',p:'/',a:true,k:'view'});status(r,204);
 r=await call('/api/admin/analytics','GET',undefined,owner);status(r,200);assert(r.data.stats);
 r=await call('/download','GET');status(r,307);assert(r.location.endsWith('/app/SL-Mini-Golf.apk'));
 r=await call('/download/admin','GET');status(r,307);assert(r.location.endsWith('/app/SL-Admin.apk'));
 report('local analytics ingestion/read and APK redirects');
 r=await call('/api/auth/logout','POST',{},editor);status(r,200);
 r=await call('/api/auth/me','GET',undefined,editor);status(r,401);
 report('logout invalidates local session');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await mf.dispose();rmSync(scratch,{recursive:true,force:true});});
