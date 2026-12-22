// Keeps a copy of the app so it opens without internet. Online, it always tries the newest version first.
const NAME='satguide-1',FILES=['./','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('satguide-')&&n!==NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  const key=e.request.mode==='navigate'?'./':e.request;
  const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{if(r.ok){const c=await caches.open(NAME);await c.put(key,r.clone())}return r});
  const slow=new Promise(ok=>setTimeout(ok,3000)).then(()=>caches.match(key));
  e.respondWith(Promise.race([net,slow]).then(r=>r||net).catch(()=>caches.match(key)));
  e.waitUntil(net.catch(()=>{}));
});
