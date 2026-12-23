const dailyDownloadLimit = 1500;
const dailyAccountLimit = 30;
const allowedOrigin = 'https://sat-mode.pages.dev';
const routes = /^\/worksheet\/(\d{1,2})\/[1-3]\/[qa]\.pdf$/;

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization',
    'Access-Control-Expose-Headers': 'Retry-After',
    'Vary': 'Origin',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  };
}

async function verifiedUser(token, env) {
  if (token.length > 3000 || !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token)) return null;
  let claims;
  try {
    claims = JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
  } catch {
    return null;
  }
  if (claims.aud !== env.FIREBASE_PROJECT || claims.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT) return null;
  // Verify the token with Firebase before trusting any of its claims.
  const endpoint = new URL('https://identitytoolkit.googleapis.com/v1/accounts:lookup');
  endpoint.searchParams.set('key', env.FIREBASE_KEY);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({idToken: token})
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw new Error('Authentication provider unavailable');
  const user = (await response.json()).users?.[0];
  return user?.emailVerified === true && !user.disabled &&
    typeof user.localId === 'string' && user.localId === claims.sub ? user.localId : null;
}

function counter(db, day, id, limit) {
  return db.prepare(`INSERT INTO download_usage (day, account, downloads) VALUES (?, ?, 1)
    ON CONFLICT(day, account) DO UPDATE SET downloads = downloads + 1
    WHERE downloads < ? RETURNING downloads`).bind(day, id, limit).first();
}

async function download(request, env) {
  const origin = request.headers.get('Origin');
  if (origin !== allowedOrigin) return new Response(null,{status:403});
  const headers = cors(origin);
  const reply = (status, error) => Response.json({error},{status,headers});
  const pathname = new URL(request.url).pathname;
  const route = routes.exec(pathname);
  if (!route || Number(route[1]) >= 29) return reply(404, 'Worksheet not found.');
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers});
  if (request.method !== 'GET') return reply(405, 'Method not supported.');
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return reply(401, 'Sign in to open this worksheet.');
  if (!env.FIREBASE_KEY || !env.FIREBASE_PROJECT) return reply(503, 'Worksheet sign-in is being set up.');
  const uid = await verifiedUser(token, env);
  if (!uid) return reply(403, 'Sign in with a verified email address.');
  const day = new Date().toISOString().slice(0,10);
  if (!await counter(env.DB,day,'user:'+uid,dailyAccountLimit) ||
      !await counter(env.DB,day,'total',dailyDownloadLimit)) {
    return reply(429, 'The daily download limit was reached. Try again tomorrow.');
  }
  const object = await env.WORKSHEETS.get(pathname.slice(1));
  if (!object) return reply(404, 'Worksheet not found.');
  return new Response(object.body, {
    headers: {...headers,'Content-Type':'application/pdf','Content-Length':String(object.size),
      'Content-Disposition':'inline', 'X-Robots-Tag':'noindex'}
  });
}

export default {
  async fetch(request,env) {
    try {
      return await download(request,env);
    } catch {
      return Response.json({error:'Worksheet service is temporarily unavailable.'},
        {status:503,headers:cors(allowedOrigin)});
    }
  },
  async scheduled(_event,env) {
    const cutoff = new Date(Date.now() - 3 * 86400000).toISOString().slice(0,10);
    await env.DB.prepare('DELETE FROM download_usage WHERE day < ?').bind(cutoff).run();
  }
};
