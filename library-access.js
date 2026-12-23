// Loaded only when the deployment supplies its Firebase web configuration.
const libraryAccess = (() => {
 const config = document.querySelector('meta[name="library-endpoint"]')?.content;
 const firebaseConfig = document.querySelector('meta[name="firebase-library"]')?.content;
 const enabled = !!config && !!firebaseConfig && location.origin==='https://sat-mode.pages.dev';
 const continueURL = {url:'https://sat-mode.pages.dev/'};
 let state, user, ready=false, message='', mode='signup', pendingGoogle;
 function render() {
  if (typeof tab !== 'undefined') draw();
 }
 async function auth() {
  const sdk = await import('./firebase-auth-sdk.js');
  const instance = sdk.getAuth(sdk.initializeApp(JSON.parse(firebaseConfig), 'sat-mode'));
  await instance.authStateReady();
  user = instance.currentUser;
  if (user && !user.emailVerified && navigator.onLine) await user.reload().catch(()=>{});
  if (navigator.onLine && instance.config.authDomain === location.hostname && takeGoogleRedirect()) {
   try {
    const result = await sdk.getRedirectResult(instance);
    if(result)user=result.user;
    else libraryMessage('Google sign-in did not finish. Try again or sign in with email.');
   } catch (error) { explainGoogleError(sdk,error); }
  }
  ready = true;
  sdk.onAuthStateChanged(instance, account => { user = account; render(); });
  render();
  return {sdk, instance};
 }
 function start() {
  state ??= auth();
  return state;
 }
 function status(message) {
  libraryMessage(message);
  const note = document.getElementById('libraryStatus');
  if (note) note.textContent = message;
 }
 function libraryMessage(text){message=text}
 const note=()=>`<p role="status" id="libraryStatus" class="small">${message}</p>`;
 function gate(){
  const intro = !ready ? '<p>Checking your account…</p>' :
   user ? '<p>Open your confirmation email, then return here. Check Spam or Junk if it hasn’t arrived.</p>' :
   '<p>Create an account with your email, or continue with Google.</p>';
  return `<div class="top"><h1 class="title">SAT Mode</h1></div>
   <div class="idea"><h2>${user?'Check your inbox':'Get ready to study'}</h2>${intro}</div>
   ${ready?panel():`<button class="ghost" onclick="libraryAccess.retry()">Retry connection</button>${note()}`}
   <a class="link" href="?mom">For Mom · paired dashboard</a>`;
 }
 function panel() {
  if (user?.emailVerified) return `
   <button class="play" onclick="libraryAccess.open(false)">Open questions</button>
   <button class="ghost" onclick="libraryAccess.open(true)">Check answers</button>
   ${note()}`;
  if (user) return `
   <p class="explanation">Verify your email to start using SAT Mode.</p>
   <button class="ghost" onclick="libraryAccess.refresh()">I’ve verified my email</button>
   <button class="link" onclick="libraryAccess.resend()">Resend verification</button>
   <button class="link" onclick="libraryAccess.signOut()">Use another email</button>
   ${note()}`;
  return `<div class="seg" aria-label="Account action">
   <button aria-pressed="${mode==='signup'}" onclick="libraryAccess.setMode('signup')">Create account</button>
   <button aria-pressed="${mode==='login'}" onclick="libraryAccess.setMode('login')">Sign in</button></div>
  <button class="ghost" onclick="libraryAccess.signInWithGoogle(this)">Continue with Google</button>
  <p class="small explanation">The first time you sign in, Google may email you a summary of what you shared. If you recognize the sign-in, there’s nothing you need to do.</p>
  <p class="small explanation">If Google sign-in fails in an in-app browser, open SAT Mode directly in Safari or Chrome. You can also use email below.</p>
  <form onsubmit="event.preventDefault();libraryAccess.submit(this,event.submitter?.value||'login')">
   <label class="set" for="libraryEmail">Email</label>
   <input id="libraryEmail" name="email" type="email" class="in" autocomplete="username" required>
   <label class="set" for="libraryPassword">Password</label>
   <input id="libraryPassword" name="password" type="password" class="in" autocomplete="${mode==='signup'?'new-password':'current-password'}" minlength="6" required>
   <button class="play" value="${mode==='signup'?'register':'login'}">${mode==='signup'?'Send confirmation link':'Sign in with email'}</button>
   ${mode==='login'?'<button class="link" value="reset" formnovalidate>Forgot password?</button>':''}
   ${note()}
  </form>`;
 }
 async function signInWithGoogle(button) {
  if (button.disabled) return;
  button.disabled = true;
  status('Opening Google sign-in…');
  try {
   const {sdk,instance} = await start();
   const provider=new sdk.GoogleAuthProvider();
   if(instance.config.authDomain===location.hostname && matchMedia('(pointer:coarse)').matches){
    sessionStorage.setItem('sat-mode-google-redirect','1');
    await sdk.signInWithRedirect(instance,provider);
    return
   }
   await sdk.signInWithPopup(instance,provider);
   libraryMessage('');
  } catch (error) {
   takeGoogleRedirect();
   const sdk=await state?.then(result=>result.sdk,()=>null);
   explainGoogleError(sdk,error);
   if(pendingGoogle)render();
   status(message);
  } finally { button.disabled = false; }
 }
 function takeGoogleRedirect(){
  try{
   const pending=sessionStorage.getItem('sat-mode-google-redirect');
   sessionStorage.removeItem('sat-mode-google-redirect');
   return !!pending
  }catch{return false}
 }
 function explainGoogleError(sdk,error) {
   if(sdk && error.code==='auth/account-exists-with-different-credential' && error.customData?.email){
    const credential=sdk.GoogleAuthProvider.credentialFromError(error);
    if(credential)pendingGoogle={credential,email:error.customData.email.toLowerCase()};
    mode='login';
    libraryMessage('Sign in with your password to link Google to this account.');
    return
   }
   const message = {
    'auth/popup-blocked':'Allow the Google pop-up, or sign in with email below.',
    'auth/popup-closed-by-user':'Google sign-in was closed. You can try again.',
    'auth/web-storage-unsupported':'Open SAT Mode in Safari or Chrome, or choose email sign-in below.',
    'auth/unauthorized-domain':'Google sign-in isn’t available on this address.',
    'auth/account-exists-with-different-credential':'Sign in with your existing email and password.'
   }[error.code];
   libraryMessage(message || 'Couldn’t sign in with Google. Try again or use email.');
 }
 async function submit(form, action) {
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (!email || !form.elements.email.checkValidity()) return status('Enter a valid email address.');
  try {
   const {sdk,instance} = await start();
   if (action === 'reset') {
    await sdk.sendPasswordResetEmail(instance,email,continueURL);
    status('If this email has an account, you’ll receive a reset link.');
   } else if (action === 'register') {
    const {user: account} = await sdk.createUserWithEmailAndPassword(instance,email,password);
    await sdk.sendEmailVerification(account,continueURL);
    status('Check your inbox and Spam or Junk for the verification link.');
   } else {
    const {user:account}=await sdk.signInWithEmailAndPassword(instance,email,password);
    if(pendingGoogle && account.emailVerified && account.email?.toLowerCase()===pendingGoogle.email){
     const {credential}=pendingGoogle;
     pendingGoogle=null;
     await sdk.linkWithCredential(account,credential).catch(()=>{});
    }
    libraryMessage('');
   }
  } catch (error) {
   if (action === 'reset' && error.code === 'auth/user-not-found') {
    status('If this email has an account, you’ll receive a reset link.');
   } else {
    status('Couldn’t complete that request. Check your details and try again.');
   }
  }
 }
 async function refresh() {
  try {
   if (!user) return;
   await user.reload();
   await user.getIdToken(true);
   render();
   if (!user.emailVerified) status('Open the verification email first. Check Spam or Junk if you can’t find it.');
  } catch { status('Couldn’t verify right now. Try again.'); }
 }
 async function resend() {
  try {
   const {sdk} = await start();
   await sdk.sendEmailVerification(user,continueURL);
   status('Check your inbox and Spam or Junk for the verification link.');
  } catch { status('Couldn’t send a verification link. Try again later.'); }
 }
 async function signOut() {
  try {
   const {sdk,instance} = await start();
   libraryMessage('');
   mode='login';
   pendingGoogle=null;
   await sdk.signOut(instance);
  } catch { status('Couldn’t sign out. Try again.'); }
 }
 async function open(answer) {
  const handle = window.open('about:blank','_blank');
  if (handle) handle.opener = null;
  const path = '/worksheet/'+skillIndex+'/'+(worksheet+1)+'/'+(answer?'a':'q')+'.pdf';
  const filename = sheetName(answer);
  try {
   status('Opening worksheet…');
   const token = await user.getIdToken();
   const response = await fetch(config + path,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
   if (!response.ok) throw new Error((await response.json()).error);
   const url = URL.createObjectURL(await response.blob());
   if (handle) handle.location.replace(url);
   else {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
   }
   setTimeout(()=>URL.revokeObjectURL(url),120000);
   status('');
  } catch (error) {
   handle?.close();
   status(error.message || 'Couldn’t open this worksheet. Try again.');
  }
 }
 function retry(){
  start().catch(()=>{state=null;status('Can’t reach sign-in. Check your connection and retry.')});
 }
 if (enabled) window.addEventListener('load',retry,{once:true});
 return {enabled,panel,gate,retry,account:()=>user?.emailVerified?user.uid:'',setMode:v=>{mode=v;libraryMessage('');render()},
  submit,refresh,resend,signOut,signInWithGoogle,open};
})();
