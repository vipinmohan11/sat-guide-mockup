// Keeps a copy of the app so it opens without internet. Online, it always tries the newest version first.
// Bump with the app-version meta tag and its data-updated date in index.html.
const NAME='satguide-15',FILES=['./','icon-180.png','family.js','library-access.js','firebase-auth-sdk.js','studio.min.js','robot-studio.js','lab-0.webp','lab-1.webp','lab-2.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const old=(await caches.keys()).filter(n=>n.startsWith('satguide-')&&n!==NAME);
  await Promise.all(old.map(n=>caches.delete(n)));await self.clients.claim();
  if(old.length)for(const c of await self.clients.matchAll({type:'window'}))if(c.url.startsWith(self.registration.scope))c.navigate?.(c.url).catch(()=>{});
})()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
  const url=new URL(e.request.url);
  if(url.pathname.startsWith('/__/')||url.pathname.includes('/worksheet/')||url.pathname.endsWith('/preview')||url.searchParams.has('demo')||url.searchParams.has('check-update'))return;
  const key=e.request.mode==='navigate'?'./':e.request;
  const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{if(r.ok){const c=await caches.open(NAME);await c.put(key,r.clone())}return r});
  const slow=new Promise(ok=>setTimeout(ok,3000)).then(()=>caches.match(key));
  e.respondWith(Promise.race([net,slow]).then(r=>r||net).catch(()=>caches.match(key)));
  e.waitUntil(net.catch(()=>{}));
});
