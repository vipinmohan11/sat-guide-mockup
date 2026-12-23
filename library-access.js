// Loaded only when the deployment supplies its Firebase web configuration.
const libraryAccess = (() => {
 const config = document.querySelector('meta[name="library-endpoint"]')?.content;
 const firebaseConfig = document.querySelector('meta[name="firebase-library"]')?.content;
 const enabled = !!config && !!firebaseConfig;
 let state, user;
 function render() {
  if (typeof tab !== 'undefined' && tab === 'Library') draw();
 }
 async function auth() {
  const [app, sdk] = await Promise.all([
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
  ]);
  const instance = sdk.getAuth(app.initializeApp(JSON.parse(firebaseConfig), 'sat-mode'));
  await instance.authStateReady();
  user = instance.currentUser;
  sdk.onAuthStateChanged(instance, account => { user = account; render(); });
  return {sdk, instance};
 }
 function start() {
  state ??= auth();
  return state;
 }
 function status(message) {
  const note = document.getElementById('libraryStatus');
  if (note) note.textContent = message;
 }
 function panel() {
  if (user?.emailVerified) return `
   <button class="play" onclick="libraryAccess.open(false)">Open questions</button>
   <button class="ghost" onclick="libraryAccess.open(true)">Check answers</button>
   <button class="link" onclick="libraryAccess.signOut()">Sign out of worksheets</button>
   <p role="status" id="libraryStatus" class="small"></p>`;
  if (user) return `
   <p class="explanation">Verify your email to open the worksheets.</p>
   <button class="ghost" onclick="libraryAccess.refresh()">I’ve verified my email</button>
   <button class="link" onclick="libraryAccess.resend()">Resend verification</button>
   <button class="link" onclick="libraryAccess.signOut()">Sign out of worksheets</button>
   <p role="status" id="libraryStatus" class="small"></p>`;
  return `<button class="play" onclick="libraryAccess.signInWithGoogle(this)">Continue with Google</button>
  <form onsubmit="event.preventDefault();libraryAccess.submit(this,event.submitter?.value||'login')">
   <label class="set" for="libraryEmail">Email</label>
   <input id="libraryEmail" name="email" type="email" class="in" autocomplete="username" required>
   <label class="set" for="libraryPassword">Password</label>
   <input id="libraryPassword" name="password" type="password" class="in" autocomplete="current-password" required>
   <button class="ghost" value="login">Sign in with email</button>
   <button class="ghost" value="register">Create account</button>
   <button class="link" value="reset" formnovalidate>Forgot password?</button>
   <p role="status" id="libraryStatus" class="small"></p>
  </form>`;
 }
 async function signInWithGoogle(button) {
  if (button.disabled) return;
  button.disabled = true;
  status('Opening Google sign-in…');
  try {
   const {sdk,instance} = await start();
   await sdk.signInWithPopup(instance,new sdk.GoogleAuthProvider());
  } catch (error) {
   const message = {
    'auth/popup-blocked':'Allow the Google pop-up, or sign in with email below.',
    'auth/popup-closed-by-user':'Google sign-in was closed. You can try again.',
    'auth/unauthorized-domain':'Google sign-in isn’t available on this address.',
    'auth/account-exists-with-different-credential':'Sign in using the method you used to create your account.'
   }[error.code];
   status(message || 'Couldn’t sign in with Google. Try again or use email.');
  } finally { button.disabled = false; }
 }
 async function submit(form, action) {
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  if (!email || !form.elements.email.checkValidity()) return status('Enter a valid email address.');
  try {
   const {sdk,instance} = await start();
   if (action === 'reset') {
    await sdk.sendPasswordResetEmail(instance,email);
    status('If this email has an account, you’ll receive a reset link.');
   } else if (action === 'register') {
    const {user: account} = await sdk.createUserWithEmailAndPassword(instance,email,password);
    await sdk.sendEmailVerification(account);
    status('Check your inbox for the verification link.');
   } else {
    await sdk.signInWithEmailAndPassword(instance,email,password);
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
   if (!user.emailVerified) status('Check your inbox and open the verification link first.');
  } catch { status('Couldn’t verify right now. Try again.'); }
 }
 async function resend() {
  try {
   const {sdk} = await start();
   await sdk.sendEmailVerification(user);
   status('Check your inbox for the verification link.');
  } catch { status('Couldn’t send a verification link. Try again later.'); }
 }
 async function signOut() {
  try {
   const {sdk,instance} = await start();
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
 if (enabled) window.addEventListener('load',()=>start().catch(()=>{state=null;}),{once:true});
 return {enabled,panel,submit,refresh,resend,signOut,signInWithGoogle,open};
})();
