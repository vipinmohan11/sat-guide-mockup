// The only shared fields are a test date choice, the plan day, topic codes and completion flags.
const familySync=(()=>{
 const params=new URLSearchParams(location.search);
 const demo=params.has('demo')&&['localhost','127.0.0.1'].includes(location.hostname);
 const prefix=demo?(params.get('demo')==='practice'?'practice-family:':'sample-family:'):'sat-mode-family:';
 let accountScope='';
 const accountKey=k=>prefix+(accountScope&&k==='writer'?accountScope+':':'')+k;
 const get=k=>{try{return localStorage.getItem(accountKey(k))||''}catch{return ''}};
 const set=(k,v)=>{if(v)localStorage.setItem(accountKey(k),v);else localStorage.removeItem(accountKey(k))};
 const cloud=location.origin==='https://sat-mode.pages.dev'||location.origin==='https://vipinmohan11.github.io'&&location.pathname.startsWith('/sat-mode/');
 const endpoint=cloud?'https://sat-mode-family.ews--aper.workers.dev/family/':'./family/';
 const available=cloud||(location.protocol!=='file:'&&!location.hostname.endsWith('.github.io'));
 const viewer=available&&(params.has('mom')||(!demo&&!!get('reader')&&!get('writer')));
 const topics=['Equations','Transitions','Systems','Punctuation','Quadratics','Verbs','Words','Percents','Evidence','Triangles','Main idea','Mix','Full test','Bloopers','Class','Off','Night before','Finale'];
 const key=viewer?'reader':'writer';
 let invite=null,remote=null,updated=0,lastSent='',error='',busy=false,queued=false,request=0;
 function snapshot(){
  return {sat,today:real,days:Array.from({length:69},(_,i)=>{
   const completed=done[dk(i)],id=typeof completed==='string'&&topics.includes(completed)?completed:topic(i);
   return [topics.indexOf(id),!!completed]
  })}
 }
 function dashboard(data){
  const first=SATS[data.sat][1]-68*DAY;
  const dayName=(d,options=SHORT)=>new Date(first+d*DAY).toLocaleDateString('en-US',{...options,timeZone:'UTC'});
  const row=i=>{
   const [id,complete]=data.days[i]||[15,false],t=topics[id];
   return {i,t,complete,planned:id<14,title:NAMES[t]||t}
  };
  const last=data.today,nowRow=row(last),week=Array.from({length:7},(_,i)=>row(last-6+i));
  const history=data.days.map((_,i)=>row(i)).filter(r=>r.planned&&r.i<=last).reverse();
  const recent=history.filter(r=>r.complete),missed=history.filter(r=>!r.complete&&r.i<last);
  const study=week.filter(r=>r.planned),count=study.filter(r=>r.complete).length;
  const list=rows=>rows.map(r=>`<div class="history"><b>${r.title}</b><small>${dayName(r.i)}</small></div>`).join('');
  const summary=study.length?`${count} of ${study.length} sessions done`:last<0?'Getting ready':last>68?'Plan complete':'No sessions scheduled';
  const status=last<0?`Practice begins ${dayName(0)}.`:missed.length?`${missed.length} earlier ${missed.length===1?'session':'sessions'} to catch up on.`:'No earlier sessions outstanding.';
  const label=last<0?'Getting ready':last>68?'Plan complete':nowRow.t==='Off'?'Rest day':nowRow.title;
  const note=last<0?'Choose class days and practice skills.':last>68?'The test date has passed.':nowRow.complete?'Completed':MIN(nowRow.t)?`${MIN(nowRow.t)} min scheduled`:'No extra practice scheduled.';
  return `<p class="lead">${dayName(last)} · SAT ${SATS[data.sat][0]}</p>
   <div class="idea"><small>Last 7 days · ${dayName(last-6,{month:'short',day:'numeric'})} – ${dayName(last,{month:'short',day:'numeric'})}</small>
   <h2>${summary}</h2>
   ${study.length?`<div class="track">${week.map(r=>`<div><b class="dotday ${r.planned?r.complete?'okday':'late':'rest'}" aria-label="${r.planned?r.complete?'Done':'Open':'No practice'}">${r.planned?r.complete?'✓':'○':'–'}</b><small>${dayName(r.i,{weekday:'short'})}</small></div>`).join('')}</div>`:''}
   <p class="small">${status}</p></div>
   <div class="lookup"><small>Plan for ${dayName(last)}</small><h2>${label}</h2><p>${note}</p></div>
   ${recent.length?card('Recently completed','Latest sessions by scheduled date',list(recent.slice(0,7)),true):''}
   ${missed.length?card('Still to do',missed.slice(0,2).map(r=>r.title).join(' · '),list(missed)):''}
   <p class="small explanation">Based on sessions marked complete in SAT Mode. External tests and PDF activity aren’t tracked.</p>`
 }
 function panel(){
  const connected=get(key);
  const title=`<div class="top"><h1 class="title">For Mom</h1>${viewer?'<b class="small">Read only</b>':'<button class="pill" onclick="go(\'You\')">Done</button>'}</div>`;
  if(!available)return title+dashboard(snapshot())+'<p class="small explanation">This dashboard shows progress on this device only. Phone pairing needs the family service.</p>';
  const message=`<p class="status small" role="status">${error}</p>`;
  const stop=label=>`<button class="ghost" onclick="familySync.disconnect()">${label}</button>`;
  const time=updated?`Last synced ${new Date(updated*1000).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}`:'Connecting…';
  if(viewer){
   if(remote)return title+message+dashboard(remote)+`<p class="small">${time}</p>`+stop('Disconnect this device');
   if(connected&&!invite)return title+message+'<p class="lead">Checking your connection…</p>'+stop('Disconnect this device');
   if(invite)return title+`<div class="idea"><small>One-time pairing code</small><h2 class="paircode">${invite.code.slice(0,5)} ${invite.code.slice(5)}</h2><p>Expires at ${new Date(invite.expires*1000).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}.</p></div><p>On the student’s device, open <b>You → For Mom</b>. Enter this code and tap <b>Start sharing</b>.</p><p class="lead">Keep this screen open. The dashboard will appear here automatically.</p>`+message+stop('Cancel code');
   return title+`<div class="idea"><small>Family connection</small><h2>Follow the study plan</h2><p>See completed sessions, what’s coming up and what’s left to review. No messages to write.</p></div>
   <p class="lead">Use this screen on Mom’s own device. Only pair with the student’s permission.</p><button class="play" onclick="familySync.invite()">Get pairing code</button>${message}
   <p class="small explanation">Use the same browser each time. Clearing its storage requires a new pairing.</p><a class="link" href="./">Back to student app</a>`
  }
  const controls=connected?`<div class="lookup"><b>Sharing with Mom</b><p class="small">${time}</p>${message}${stop('Stop sharing')}</div>`:
  `<div class="lookup"><b>Sharing is off</b><p class="small">On Mom’s phone, open SAT Mode and choose <b>I’m Mom → Get pairing code</b>. Enter her code here within 10 minutes.</p>
   <form onsubmit="event.preventDefault();familySync.pair(this.elements.code.value)">
   <label class="set" for="pairCode">Mom’s one-time code</label>
   <input id="pairCode" class="in" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="00000 00000" maxlength="11" required>
   <p class="small explanation">Share your SAT date, study plan and completed sessions with Mom. Scores and answers stay private. Stop sharing anytime to remove the shared copy.</p>
   <button class="play">Start sharing</button></form>${message}
   <a class="link" href="?mom${demo?'&demo':''}">I’m Mom · get a code</a></div>`;
  return title+controls+dashboard(snapshot())
 }
 async function api(action,body={},token=''){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
   const response=await fetch(endpoint+action,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw {status:response.status};
   return await response.json()
  }finally{clearTimeout(timer)}
 }
 function refresh(){
  if(!viewer&&(tab!=='Family'||run))return;
  const open=m.querySelector('details[open] summary span')?.firstChild?.textContent;
  const y=m.scrollTop;
  m.innerHTML=panel();
  if(open)for(const d of m.querySelectorAll('details'))d.open=d.querySelector('summary span')?.firstChild?.textContent===open;
  m.scrollTop=y
 }
 function problem(e){
  return e.status===429?'Too many attempts. Try again in five minutes.':e.status===404||e.status===400?'Check the code or ask Mom for a new one.':'Family sync is unavailable. Check your connection and try again.'
 }
 async function link(action,code){
  if(busy||get(key))return;
  busy=true;
  try{
   set('check','1');set('check','');
   const data=viewer?null:snapshot();
   const result=await api(action,viewer?{}:{code:code.replace(/\s/g,''),progress:data});
   set(key,result[key]);error='';
   if(viewer){invite=result;try{sessionStorage.setItem(prefix+'invite',JSON.stringify({code:result.code,expires:result.expires}))}catch{}}
   else{lastSent=JSON.stringify(data);updated=result.updated}
  }catch(e){error=problem(e)}
  finally{busy=false;refresh()}
 }
 async function disconnect(){
  const token=get(key);
  if(!token||!confirm('Disconnect both devices and remove the shared progress? Your local study plan will stay intact.'))return;
  request++;
  try{
   await api('disconnect',{},token);
   set(key,'');invite=remote=null;lastSent='';updated=0;error='Disconnected.'
  }catch{error='Still connected. Go online and try disconnecting again.'}
  refresh()
 }
 async function poll(force=false){
  const token=get(key);
  if(!available||!token||document.hidden||(!viewer&&libraryAccess.enabled&&!accountScope))return;
  if(busy){queued=true;return}
  const data=viewer?null:snapshot(),payload=JSON.stringify(data);
  if(!viewer&&!force&&lastSent===payload&&!error)return;
  const id=++request;
  busy=true;
  try{
   const result=await api(viewer?'read':'sync',viewer?{}:{progress:data},token);
   if(id!==request||token!==get(key))return;
   const changed=error||updated!==result.updated||viewer&&JSON.stringify(result.progress)!==JSON.stringify(remote);
   if(viewer){
    remote=result.progress;
    if(remote){invite=null;try{sessionStorage.removeItem(prefix+'invite')}catch{}}
    else if(!invite){await api('disconnect',{},token);set(key,'');error='Request a fresh code.';refresh();return}
   }else lastSent=payload;
   error='';updated=result.updated;
   if(changed)refresh()
  }catch(e){
   if(id!==request)return;
   if(e.status===403){set(key,'');remote=invite=null;error='Pairing ended or the code expired.'}
   else error='Offline or unable to sync. Retrying automatically.';
   refresh()
  }finally{
   busy=false;
   if(queued){queued=false;poll()}
  }
 }
 function start(){
  if(viewer&&get('reader')){
   try{
    const saved=JSON.parse(sessionStorage.getItem(prefix+'invite'));
    if(saved&&/^[0-9]{10}$/.test(saved.code)&&saved.expires>Date.now()/1000)invite=saved
   }catch{}
  }
  poll(true);
  setInterval(()=>poll(!viewer&&Date.now()/1000-updated>90),viewer?(cloud?8000:4000):15000);
  document.addEventListener('visibilitychange',()=>poll(true));
  window.addEventListener('online',()=>poll(true))
 }
 function useAccount(account){
  if(viewer||accountScope===account)return;
  accountScope=account;
  request++;
  lastSent='';updated=0;error='';
  if(account)poll(true)
 }
 function importLocalPairing(){
  if(!accountScope||get('writer'))return;
  try{
   const token=localStorage.getItem(prefix+'writer');
   if(token){set('writer',token);localStorage.removeItem(prefix+'writer')}
  }catch{}
 }
 return {available,viewer,demo,panel,start,poll,useAccount,importLocalPairing,invite:()=>link('invite'),pair:code=>link('pair',code),disconnect,sharing:()=>!!get('writer')}
})();
