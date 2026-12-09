/* It’s My Turn — accounts
   Email & password, Google and guest sign-in through Firebase Authentication.
   If firebase-config.js has no keys (or Firebase can't load, e.g. offline), guests can still play: their account lives only on this device. */
(() => {
"use strict";
const FB_VERSION = "10.12.2";
const cfg = window.HERE_I_AM_FIREBASE;
const configured = !!(cfg && cfg.apiKey && cfg.authDomain);
const LOCAL_KEY = "hereiam.localGuest";

let auth = null, current = null, settled = false;
const listeners = [];
function emit(user) { current = user; settled = true; listeners.forEach(fn => fn(user)); }

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error("Could not load " + src));
    document.head.appendChild(s);
  });
}
function readLocal() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY)); } catch (e) { return null; } }
function writeLocal(u) { try { if (u) localStorage.setItem(LOCAL_KEY, JSON.stringify(u)); else localStorage.removeItem(LOCAL_KEY); } catch (e) {} }

function fromFirebase(u) {
  const google = (u.providerData || []).some(p => p && p.providerId === "google.com");
  return {
    uid: u.uid,
    email: u.email || "",
    name: u.displayName || (u.email ? u.email.split("@")[0] : "Guest"),
    photo: u.photoURL || "",
    guest: u.isAnonymous,
    provider: u.isAnonymous ? "guest" : google ? "google" : "email"
  };
}

const ready = (configured
  ? loadScript(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app-compat.js`)
      .then(() => loadScript(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-auth-compat.js`))
      .then(() => {
        firebase.initializeApp(cfg);
        auth = firebase.auth();
        // finishes a Google sign-in that had to use a full-page redirect (iPhone home-screen apps, blocked pop-ups)
        auth.getRedirectResult().catch(err => { window.HereAuth.lastError = err; listeners.forEach(fn => fn(current, err)); });
        auth.onAuthStateChanged(u => emit(u ? fromFirebase(u) : readLocal()));
        return true;
      })
  : Promise.resolve(false)
).catch(() => false).then(ok => { if (!ok) emit(readLocal()); return ok; });

async function need() {
  await ready;
  if (!auth) { const e = new Error("not configured"); e.code = navigator.onLine === false ? "auth/network-request-failed" : "app/not-configured"; throw e; }
}

const MESSAGES = {
  "auth/invalid-email": "That email address doesn’t look right.",
  "auth/missing-email": "Enter your email address first.",
  "auth/missing-password": "Enter your password.",
  "auth/weak-password": "Use a password with at least 6 characters.",
  "auth/email-already-in-use": "An account with this email already exists. Sign in instead.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/invalid-login-credentials": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/user-not-found": "There’s no account with that email. Create one instead.",
  "auth/user-disabled": "This account has been switched off.",
  "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
  "auth/network-request-failed": "No internet connection. Check it and try again, or play as a guest.",
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/unauthorized-domain": "This web address isn’t on the Firebase project’s list of authorized domains yet (SETUP.md, step 5).",
  "auth/operation-not-allowed": "This sign-in method is switched off in the Firebase project (SETUP.md, step 2).",
  "auth/admin-restricted-operation": "This sign-in method is switched off in the Firebase project (SETUP.md, step 2).",
  "app/not-configured": "Email and Google sign-in aren’t set up yet — add the Firebase keys to firebase-config.js (see SETUP.md). You can play as a guest meanwhile."
};

window.HereAuth = {
  configured,
  ready,
  lastError: null,
  get user() { return current; },
  // fn(user, error?) runs now (once the first state is known) and on every change
  onChange(fn) { listeners.push(fn); if (settled) fn(current); },
  async signIn(email, password) { await need(); await auth.signInWithEmailAndPassword(email, password); },
  async signUp(name, email, password) {
    await need();
    const cred = await auth.createUserWithEmailAndPassword(email, password);
    if (name) { await cred.user.updateProfile({ displayName: name }); emit(fromFirebase(auth.currentUser)); }
  },
  async google() {
    await need();
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try { await auth.signInWithPopup(provider); }
    catch (e) {
      if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported"].includes(e.code)) await auth.signInWithRedirect(provider);
      else throw e;
    }
  },
  async guest() {
    await ready;
    if (auth && navigator.onLine !== false) {
      try { await auth.signInAnonymously(); return; }
      catch (e) { if (!["auth/operation-not-allowed", "auth/admin-restricted-operation", "auth/network-request-failed"].includes(e.code)) throw e; }
    }
    // device-only guest (no Firebase, offline, or guest sign-in switched off)
    const u = { uid: "local-" + Math.random().toString(36).slice(2, 10), email: "", name: "Guest", photo: "", guest: true, provider: "guest" };
    writeLocal(u); emit(u);
  },
  async resetPassword(email) { await need(); await auth.sendPasswordResetEmail(email); },
  async signOut() {
    writeLocal(null);
    if (auth && auth.currentUser) await auth.signOut(); else emit(null);
  },
  message(err) {
    const code = err && err.code;
    if (code && code in MESSAGES) return MESSAGES[code];
    return "Something went wrong" + (code ? ` (${code})` : "") + ". Please try again.";
  }
};
})();
