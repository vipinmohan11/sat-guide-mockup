// Public browser configuration is injected at deployment. The R2 credentials
// and worksheet authorization remain on the separate library Worker.
const firebaseOrigin = 'https://sat-mode.firebaseapp.com';

export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/__/auth/') || url.pathname === '/__/firebase/init.json') {
   if (!['GET','POST'].includes(request.method)) return new Response(null,{status:405});
   const upstream = new URL(firebaseOrigin);
   upstream.pathname = url.pathname;
   upstream.search = url.search;
   const headers = new Headers(request.headers);
   headers.delete('Cookie');
   headers.delete('Authorization');
   return fetch(upstream,{method:request.method,headers,body:request.body,redirect:'manual'});
  }
  const response = await env.ASSETS.fetch(request);
  if (!response.headers.get('Content-Type')?.includes('text/html') || !env.FIREBASE_WEB_CONFIG) {
   return response;
  }
  const config = JSON.parse(env.FIREBASE_WEB_CONFIG);
  if (env.FIREBASE_SAME_ORIGIN === 'true' && url.hostname === 'sat-mode.pages.dev') {
   config.authDomain = url.hostname;
  }
  return new HTMLRewriter().on('meta[name="firebase-library"]',{
   element(element){element.setAttribute('content',JSON.stringify(config))}
  }).transform(response);
 }
};
