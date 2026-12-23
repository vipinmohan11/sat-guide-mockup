// The parent's code is a temporary invitation. Reader and writer tokens are independent.
const lifetime = 180 * 86400;
const backupRetention = 30 * 86400;
const newYorkTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', hourCycle: 'h23'
});
const seconds = () => Math.floor(Date.now()/1000);
const hex = bytes => Array.from(bytes, b=>b.toString(16).padStart(2,'0')).join('');
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(value) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
}
function code() {
  const values = crypto.getRandomValues(new Uint32Array(2));
  return Array.from(values,n=>String(Math.floor(n/4294967296*100000)).padStart(5,'0')).join('');
}
function valid(p) {
  return p && Object.keys(p).sort().join(',')==='days,sat,today' &&
    ['mar','may','jun'].includes(p.sat) && Number.isInteger(p.today) && Math.abs(p.today)<100000 &&
    Array.isArray(p.days) && p.days.length===69 && p.days.every(d=>Array.isArray(d) &&
      d.length===2 && Number.isInteger(d[0]) && d[0]>=0 && d[0]<=17 && typeof d[1]==='boolean');
}
async function allow(db,ip,action,now) {
  const bucket=await digest([Math.floor(now/300),ip,action].join(':'));
  const r=await db.prepare(`INSERT INTO limits VALUES(?,?,1)
    ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<12
    RETURNING attempts`).bind(bucket,now+300).first();
  return !!r;
}
async function serve(request,env) {
  const db=env.DB;
  const origin=request.headers.get('Origin');
  const allowed=env.APP_ORIGINS.split(',').includes(origin);
  const cors={'Access-Control-Allow-Origin':allowed?origin:'null','Vary':'Origin',
    'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type, Authorization',
    'Access-Control-Max-Age':'3600','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  const reply=(status,data={})=>Response.json(data,{status,headers:cors});
  if(!allowed)return reply(403);
  const match=/^\/family\/(invite|pair|read|sync|disconnect)$/.exec(new URL(request.url).pathname);
  if(!match)return reply(404);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST'||request.headers.get('Content-Type')!=='application/json')return reply(405);
  const size=Number(request.headers.get('Content-Length'));
  if(!size||size>4096)return reply(400);
  const body=await request.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body))return reply(400);
  const action=match[1],now=seconds();
  if(action==='pair'||action==='invite'){
    if(!await allow(db,request.headers.get('CF-Connecting-IP'),action,now))return reply(429);
  }
  if(action==='invite'){
    const reader=token(),pin=code(),expires=now+600;
    await db.prepare('INSERT INTO links(reader,code,expires) VALUES (?,?,?)')
      .bind(await digest(reader),await digest(pin),expires).run();
    return reply(200,{reader,code:pin,expires});
  }
  if((action==='sync'||action==='pair')&&!valid(body.progress))return reply(400);
  if(action==='pair'){
    if(typeof body.code!=='string'||!/^\d{10}$/.test(body.code))return reply(400);
    const writer=token();
    const result=await db.prepare(`UPDATE links SET writer=?, code=NULL, progress=?, updated=?, expires=?
      WHERE code=? AND expires>? AND writer IS NULL`)
      .bind(await digest(writer),JSON.stringify(body.progress),now,now+lifetime,await digest(body.code),now).run();
    return result.meta.changes===1?reply(200,{writer,updated:now}):reply(404);
  }
  const bearer=/^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization')||'');
  if(!bearer)return reply(403);
  const key=await digest(bearer[1]);
  if(action==='read'){
    const row=await db.prepare('SELECT progress,updated FROM links WHERE reader=? AND expires>?')
      .bind(key,now).first();
    return row?reply(200,{progress:JSON.parse(row.progress),updated:row.updated}):reply(403);
  }
  if(action==='sync'){
    const changed=await db.prepare('UPDATE links SET progress=?,updated=?,expires=? WHERE writer=? AND expires>?')
      .bind(JSON.stringify(body.progress),now,now+lifetime,key,now).run();
    return changed.meta.changes===1?reply(200,{updated:now}):reply(403);
  }
  await db.prepare('DELETE FROM links WHERE reader=? OR writer=?').bind(key,key).run();
  return reply(200);
}
async function backup(env, scheduledTime) {
  const date = Object.fromEntries(newYorkTime.formatToParts(scheduledTime)
    .map(({type,value})=>[type,value]));
  if(date.hour!=='03')return;
  const now=seconds();
  const key=[date.year,date.month,date.day].join('-');
  // Keep the saved progress and an internal record reference. Writer tokens,
  // unused invitations and rate limit rows are intentionally excluded.
  const {results}=await env.DB.prepare(
    'SELECT reader AS record_id, progress, updated FROM links WHERE expires>? AND progress IS NOT NULL'
  ).bind(now).all();
  await env.BACKUPS.batch([
    env.BACKUPS.prepare('INSERT OR IGNORE INTO backup_runs VALUES (?,?,?)')
      .bind(key,now,JSON.stringify(results)),
    env.BACKUPS.prepare('DELETE FROM backup_runs WHERE captured_at<?')
      .bind(now-backupRetention)
  ]);
}
export default {
  async fetch(request,env){
    try{return await serve(request,env)}
    catch{return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}})}
  },
  async scheduled(event,env){
    await backup(env,event.scheduledTime);
    const now=seconds();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM links WHERE expires<=?').bind(now),
      env.DB.prepare('DELETE FROM limits WHERE until<=?').bind(now)
    ]);
  }
};
