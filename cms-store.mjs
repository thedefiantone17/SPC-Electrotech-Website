import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
export const dataDir = resolve(process.env.SPC_CMS_DATA || resolve(root, '.cms-data'));
mkdirSync(dataDir, { recursive: true });
export const db = new DatabaseSync(resolve(dataDir, 'cms.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, display TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','editor','author')), password TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), csrf TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, slug TEXT NOT NULL, owner INTEGER REFERENCES users(id), status TEXT NOT NULL, draft TEXT NOT NULL, published TEXT, updated TEXT NOT NULL, published_at TEXT, UNIQUE(kind,slug));
CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY, content_id INTEGER NOT NULL REFERENCES content(id), snapshot TEXT NOT NULL, actor TEXT NOT NULL, created TEXT NOT NULL, action TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, filename TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, alt TEXT NOT NULL, created TEXT NOT NULL, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
`);
export const now = () => new Date().toISOString();
export const hash = x => createHash('sha256').update(x).digest('hex');
export const token = () => randomBytes(32).toString('hex');
export function passwordHash(password) {
 const salt = randomBytes(16).toString('hex');
 return salt + ':' + scryptSync(password,salt,64).toString('hex');
}
export function checkPassword(password, saved) {
 const [salt, digest] = saved.split(':');
 return timingSafeEqual(scryptSync(password,salt,64),Buffer.from(digest,'hex'));
}
export function addUser(username, display, role, password) {
 if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username) || !display.trim() || display.length>80 || password.length<12 || password.length>128 || !['admin','editor','author'].includes(role)) throw Error('Use a valid username, display name, role and password (12–128 characters).');
 db.prepare('INSERT INTO users(username,display,role,password,created) VALUES(?,?,?,?,?)').run(username,display,role,passwordHash(password),now());
}
export const userCount = () => db.prepare('SELECT count(*) n FROM users').get().n;
if(!userCount() && process.env.SPC_CMS_ADMIN_PASSWORD) addUser(process.env.SPC_CMS_ADMIN_USER || 'admin','SPC Administrator','admin',process.env.SPC_CMS_ADMIN_PASSWORD);
const originals = JSON.parse(readFileSync(resolve(root,'industry-articles.json'),'utf8'));
db.exec('BEGIN');
try {
 for(const a of originals) {
  const result=db.prepare('INSERT OR IGNORE INTO content(kind,slug,status,draft,published,updated,published_at) VALUES(?,?,?,?,?,?,?)').run('industry',a.slug,'published',JSON.stringify(a),JSON.stringify(a),now(),null);
  if(result.changes)db.prepare('INSERT INTO revisions(content_id,snapshot,actor,created,action) VALUES(?,?,?,?,?)').run(result.lastInsertRowid,JSON.stringify(a),'Migration',now(),'import');
 }
 db.exec('COMMIT');
} catch(e) {db.exec('ROLLBACK');throw e;}
export const kinds = {article:'Articles',guide:'Technical guides',case:'Case studies',industry:'Industry pages'};
export const routeKinds = {article:'articles',guide:'guides',case:'case-studies'};
export const pathFor = row => row.kind==='industry' ? '/industries/'+row.slug : '/resources/'+routeKinds[row.kind]+'/'+row.slug;
export const publicRows = () => db.prepare('SELECT * FROM content WHERE published IS NOT NULL ORDER BY published_at DESC,id DESC').all().map(r=>({...r,data:JSON.parse(r.published)}));
export const rowByPath = path => publicRows().find(r=>pathFor(r)===path);
export const rowById = id => db.prepare('SELECT * FROM content WHERE id=?').get(id);
export const canEdit = (u,r) => !!u && (u.role!=='author'||r.owner===u.id);
export const canPublish = u => u && u.role!=='author';
export const categories = () => JSON.parse(db.prepare("SELECT value FROM settings WHERE key='categories'").get()?.value || '["Electrical panels","Power distribution","Industrial applications","Building services","Standby power"]');
export const tags = () => JSON.parse(db.prepare("SELECT value FROM settings WHERE key='tags'").get()?.value || '[]');
export const saveSetting = (key,value) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
export const mediaRows = () => db.prepare('SELECT id,filename,mime,bytes,alt,created FROM media ORDER BY created DESC').all();
export const slugify = s=>String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100);
export const asset = x => typeof x==='string' && /^(?:[a-z0-9-]+\.(?:webp|png|jpg|jpeg)|\/media\/[a-f0-9]{32})$/.test(x);
export const imageUrl = x => asset(x) ? (x.startsWith('/')?x:'/'+x) : '/hero-switchgear.webp';
const str = (v,max=5000) => typeof v==='string' ? v.trim().slice(0,max) : '';
const list = (v,max=40) => Array.isArray(v)?v.slice(0,max):[];
export function cleanContent(kind,d,previous) {
 if(!d||typeof d!=='object') throw Error('Invalid content.');
 if(kind==='industry') {
  const a={...previous};
  for(const k of ['name','title','description','h1','intro','overviewHeading','overviewAlt','challengesHeading','solutionsHeading','sectors','ctaTitle','ctaText','solutionAlt']) a[k]=str(d[k]);
  for(const k of ['hero','overviewPhoto','solutionPhoto']) a[k]=asset(d[k])?d[k]:previous[k];
  a.overview=list(d.overview).map(v=>str(v)).filter(Boolean);
  a.challenges=list(d.challenges).map(v=>[str(v?.[0],30),str(v?.[1],150),str(v?.[2])]).filter(v=>v[1]&&v[2]);
  a.solutions=list(d.solutions).map(v=>[str(v?.[0],150),str(v?.[1])]).filter(v=>v.every(Boolean));
  a.faqs=list(d.faqs).map(v=>[str(v?.[0],250),str(v?.[1])]).filter(v=>v.every(Boolean));
  a.products=list(d.products,6).map(v=>str(v,100));
  if(!a.title||!a.h1||!a.description||!a.overview.length) throw Error('Title, H1, description and overview are required.');
  return a;
 }
 const a={title:str(d.title,180),slug:slugify(d.slug||d.title),excerpt:str(d.excerpt,500),author:str(d.author,80),category:str(d.category,80),tags:list(d.tags,20).map(v=>str(v,50)).filter(Boolean),metaTitle:str(d.metaTitle,180),metaDescription:str(d.metaDescription,320),hero:asset(d.hero)?d.hero:'hero-switchgear.webp',heroAlt:str(d.heroAlt,250),relatedProducts:list(d.relatedProducts,6).map(v=>str(v,100)),relatedIndustries:list(d.relatedIndustries,3).map(v=>str(v,100)),sources:list(d.sources,20).map(v=>str(v,500)).filter(v=>/^https?:\/\//i.test(v)),faqs:list(d.faqs,20).map(v=>[str(v?.[0],250),str(v?.[1])]).filter(v=>v.every(Boolean)),ctaTitle:str(d.ctaTitle,150)||'Discuss your project',ctaText:str(d.ctaText,500)||'Share your panel schedule or electrical requirements with SPC.'};
 a.blocks=list(d.blocks,100).map(b=>({type:['paragraph','heading','list','quote','table','image','link'].includes(b?.type)?b.type:'paragraph',text:str(b?.text,12000),alt:str(b?.alt,250),url:str(b?.url,500)})).filter(b=>b.text||b.type==='image');
 if(!a.title||!a.slug||!a.excerpt) throw Error('Title, slug and excerpt are required.');
 for(const b of a.blocks) {if(b.type==='image'&&(!asset(b.url)||!b.alt))throw Error('Image blocks need a valid image and alt text.');if(b.type==='link'&&!/^https?:\/\//i.test(b.url)&&!/^\/(?!\/)[a-z0-9]/i.test(b.url))throw Error('Links must use HTTP(S) or an internal path.');}
 return a;
}
export function saveContent(u,{id,kind,data,action,version}) {
 let row=id?rowById(id):null;
 if(id&&!row)throw Error('Content not found.');
 if(row&&!canEdit(u,row))throw Error('You do not have access to this content.');
 if(row&&version!==row.updated)throw Error('This item changed since you opened it. Reload before saving.');
 if(row)kind=row.kind;
 if(!Object.hasOwn(kinds,kind)||(!row&&kind==='industry'))throw Error('Invalid content type.');
 if(!['save','review','publish','archive'].includes(action))throw Error('Invalid action.');
 if(['publish','archive'].includes(action)&&!canPublish(u))throw Error('Publishing requires an editor or administrator.');
 if(kind==='industry'&&action==='archive')throw Error('Existing industry pages must remain available.');
 const a=cleanContent(kind,data,row?JSON.parse(row.draft):null);
 if(row&&row.published_at&&kind!=='industry'&&a.slug!==row.slug)throw Error('Published URLs are locked to preserve SEO.');
 if(action==='publish'&&kind!=='industry'&&(!a.blocks.length||!a.author||!a.heroAlt||!a.metaDescription||!a.metaTitle||!a.category))throw Error('Complete the body, author, image alt text and SEO metadata before publishing.');
 const timestamp=now(), snapshot=JSON.stringify(a), status=action==='save'?'draft':action==='review'?'review':action==='publish'?'published':'archived';
 db.exec('BEGIN');
 try {
  if(!row){const result=db.prepare('INSERT INTO content(kind,slug,owner,status,draft,updated) VALUES(?,?,?,?,?,?)').run(kind,a.slug,u.id,status,snapshot,timestamp);row=rowById(result.lastInsertRowid);}
  const published=action==='publish'?snapshot:action==='archive'?null:row.published;
  db.prepare('UPDATE content SET slug=?,status=?,draft=?,published=?,updated=?,published_at=? WHERE id=?').run(kind==='industry'?row.slug:a.slug,status,snapshot,published,timestamp,action==='publish'?timestamp:row.published_at,row.id);
  db.prepare('INSERT INTO revisions(content_id,snapshot,actor,created,action) VALUES(?,?,?,?,?)').run(row.id,snapshot,u.display,timestamp,action);
  db.exec('COMMIT');return rowById(row.id);
 }catch(e){db.exec('ROLLBACK');throw e;}
}
