import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const temp=mkdtempSync(join(tmpdir(),'spc-cms-test-'));
const port=4198, base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',SPC_LIVE:'1',SPC_CMS_DATA:temp,SPC_CMS_ADMIN_USER:'testadmin',SPC_CMS_ADMIN_PASSWORD:'Testing-only-123!'},stdio:['ignore','pipe','pipe']});
let logs='';child.stderr.on('data',b=>logs+=b);
const request=(path,options={})=>fetch(base+path,{redirect:'manual',...options});
const expect=async(path,status=200,options={})=>{const r=await request(path,options);assert.equal(r.status,status,path+' '+await (r.status===status?Promise.resolve(''):r.clone().text()));return r};
const form=(o,session)=>({method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',...(session?{Cookie:session.cookie}:{})},body:new URLSearchParams(o)});
async function signIn(username,password){const r=await expect('/admin/login',303,form({username,password}));const cookie=r.headers.get('set-cookie').split(';')[0];const html=await (await expect('/admin',200,{headers:{Cookie:cookie}})).text();const csrf=html.match(/name="csrf" value="([^"]+)"/)[1];return{cookie,csrf}}
async function save(session,p,status=200){const r=await expect('/admin/save',status,{method:'POST',headers:{Cookie:session.cookie,'Content-Type':'application/json'},body:JSON.stringify({...p,csrf:session.csrf})});return r.json()}
try{
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error(logs)}),new Promise((_,r)=>setTimeout(()=>r(Error('startup timed out')),5000).unref())]);
 const old=['/index.html','/products.html','/industries.html','/company.html','/contact.html','/industries/industrial-process-plants','/industries/commercial-residential-buildings','/industries/hospitals-institutions'];
 for(const p of [...old,'/resources','/resources/articles','/resources/guides','/resources/case-studies']){const s=await(await expect(p)).text();assert.equal((s.match(/<h1[ >]/g)||[]).length,1,p);assert.ok(!s.includes('{{RESOURCES}}'));console.log('PASS route',p)}
 assert.equal(JSON.parse(await(await expect('/api/products')).text()).length,6);
 assert.match(await(await expect('/contact.html?product=MCC%20%26%20PCC%20panels')).text(),/selected/);
 await expect('/admin/edit?id=1',303);await expect('/admin/save',401,{method:'POST',body:'{}'});
 const admin=await signIn('testadmin','Testing-only-123!');
 const raw=await(await expect('/admin/edit?id=1',200,{headers:{Cookie:admin.cookie}})).text();assert.match(raw,/Industry|industry/);
 const config=JSON.parse(raw.match(/data-config="([^"]+)"/)[1].replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'));
 const original=config.data.intro;config.data.intro='PRIVATE INDUSTRY DRAFT';let industry=await save(admin,{id:1,data:config.data,version:config.version,action:'save'});assert.ok(!(await(await expect('/industries/industrial-process-plants')).text()).includes('PRIVATE INDUSTRY DRAFT'));assert.match(await(await expect('/admin/preview?id=1',200,{headers:{Cookie:admin.cookie}})).text(),/PRIVATE INDUSTRY DRAFT/);
 config.data.intro=original;await save(admin,{id:1,data:config.data,version:industry.version,action:'publish'});
 const data={title:'Test technical article',slug:'test-technical-article',excerpt:'Test excerpt',author:'Test writer',category:'Electrical panels',tags:['Test'],metaTitle:'Test article',metaDescription:'Test description',hero:'hero-switchgear.webp',heroAlt:'Test panel',blocks:[{type:'heading',text:'Test heading'},{type:'paragraph',text:'<script>alert(1)</script> test content'}],faqs:[],sources:[],relatedProducts:['MCC & PCC panels'],relatedIndustries:['industrial-process-plants']};
 let draft=await save(admin,{kind:'article',data,action:'save'});const articlePath='/resources/articles/test-technical-article';await expect(articlePath,404);await expect('/admin/preview?id='+draft.id,303);const preview=await(await expect('/admin/preview?id='+draft.id,200,{headers:{Cookie:admin.cookie}})).text();assert.match(preview,/noindex/);assert.match(preview,/&lt;script&gt;/);assert.ok(!preview.includes('<script>alert(1)</script>'));
 await save(admin,{id:draft.id,data,version:draft.version,action:'publish'},200);
 const published=await(await expect(articlePath)).text();assert.match(published,/Test technical article/);assert.match(published,/application\/ld\+json/);assert.match(await(await expect('/resources?q=Test')).text(),/Test technical article/);assert.match(await(await expect('/index.html')).text(),/Test technical article/);assert.match(await(await expect('/sitemap.xml')).text(),/test-technical-article/);
 const fresh=JSON.parse((await(await expect('/admin/edit?id='+draft.id,200,{headers:{Cookie:admin.cookie}})).text()).match(/data-config="([^"]+)"/)[1].replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'));
 await save(admin,{id:draft.id,data:{...data,slug:'changed'},version:fresh.version,action:'publish'},400);
 await expect('/admin/users',303,form({csrf:admin.csrf,username:'writer',display:'Test Author',role:'author',password:'Test-author-123!'},admin));const author=await signIn('writer','Test-author-123!');
 await expect('/admin/edit?id=1',404,{headers:{Cookie:author.cookie}});
 await save(author,{kind:'guide',data:{...data,slug:'author-guide'},action:'publish'},400);
 const a=await save(author,{kind:'guide',data:{...data,slug:'author-guide'},action:'review'});await expect('/resources/guides/author-guide',404);await expect('/admin/edit?id='+a.id,200,{headers:{Cookie:admin.cookie}});
 await expect('/admin/save',400,{method:'POST',headers:{Cookie:admin.cookie,'Content-Type':'application/json'},body:JSON.stringify({csrf:'incorrect',kind:'article',data,action:'save'})});
 const image=readFileSync(new URL('./certificate-iso.png',import.meta.url));
 const media=await(await expect('/admin/upload',200,{method:'POST',headers:{Cookie:admin.cookie,'Content-Type':'image/png','X-CSRF-Token':admin.csrf,'X-Image-Name':'test.png','X-Image-Alt':'Test image'},body:image})).json();await expect(media.url,404);await expect(media.url,200,{headers:{Cookie:admin.cookie}});
 const archived=await save(admin,{id:draft.id,data,version:fresh.version,action:'archive'});assert.equal(archived.status,'archived');await expect(articlePath,404);assert.ok(!(await(await expect('/sitemap.xml')).text()).includes('test-technical-article'));
 console.log('PASS auth, author permissions, CSRF, draft isolation, preview, publishing, route locks, search, sitemap, media, archive, prior routes and contact preselection');
}finally {child.kill();await once(child,'exit').catch(()=>{});rmSync(temp,{recursive:true,force:true});}
