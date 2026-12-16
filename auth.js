'use strict';
// Public identifier, not a credential. Database RLS enforces the same identity.
const ADMIN_UID = '495e8a28-709d-4bee-afd3-7db4c2ec6203';
const gate = $('authGate'), app = $('privateApp'), msg = $('authMessage');
let activated = false;
function lockApp(message) {
  authorized = false; clearTimeout(timer); app.hidden = true; app.inert = true;
  gate.hidden = false; msg.textContent = message;
}
async function activate(session) {
  if (session?.user?.id !== ADMIN_UID) { lockApp('Sign in with the authorized business account.'); return; }
  authorized = true; gate.hidden = true; app.hidden = false; app.inert = false;
  if (!activated) { activated = true; await loadAuthenticatedInvoices(); }
}
$('authForm').addEventListener('submit', async e => {
  e.preventDefault(); $('authSubmit').disabled = true;
  try {
    if (!db) throw Error('Supabase configuration missing.');
    const {data,error} = await db.auth.signInWithPassword({email:$('authEmail').value.trim(),password:$('authPassword').value});
    if (error) throw error;
    if (data.user?.id !== ADMIN_UID) { await db.auth.signOut(); throw Error('This account is not authorized.'); }
    await activate(data.session);
  } catch(e) { lockApp(e.message || 'Login failed.'); }
  finally { $('authPassword').value = ''; $('authSubmit').disabled = false; }
});
$('authLogout').addEventListener('click', async () => {
  if (busy || pendingWrite) { alert('Wait for syncing to finish.'); return; }
  if (dirty && !confirm('Unsaved changes exist. Sign out and discard them?')) return;
  clearTimeout(timer);
  const {error} = await db.auth.signOut({scope:'local'});
  if (error) { alert(error.message); return; }
  dirty = false; location.reload();
});
(async () => {
  if (!db) { lockApp('Supabase configuration missing.'); return; }
  db.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (session && session.user.id !== ADMIN_UID)) {
      lockApp('Session ended. Sign in again.');
      if (activated) { dirty = false; location.reload(); }
    }
  });
  try { const {data,error} = await db.auth.getSession(); if(error) throw error; await activate(data.session); }
  catch(e) { lockApp(e.message || 'Session check failed.'); }
})();

$('passwordToggle').addEventListener('click',()=>{const p=$('authPassword'),b=$('passwordToggle');const show=p.type==='password';p.type=show?'text':'password';b.setAttribute('aria-label',show?'Hide password':'Show password');b.title=show?'Hide password':'Show password';b.setAttribute('aria-pressed',String(show));});
