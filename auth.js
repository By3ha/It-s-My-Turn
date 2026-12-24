/* It’s My Turn — accounts
   Email & password, Google, Apple (iPhone/iPad app) and guest sign-in through Firebase Authentication.
   The Firebase JS SDK (modular build, v10.12.2) ships with the app in vendor/firebase/, so nothing is loaded from a CDN.
   In the App Store build (Capacitor), Google and Apple use the native sign-in sheets and hand their
   tokens to the Firebase JS SDK, so the rest of the app works the same as on the web.
   If firebase-config.js has no keys (or Firebase can't start), guests can still play: their account lives only on this device. */
(() => {
"use strict";
const cfg = window.HERE_I_AM_FIREBASE;
const configured = !!(cfg && cfg.apiKey && cfg.authDomain);
const LOCAL_KEY = "hereiam.localGuest";
const cap = window.Capacitor;
const native = !!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
// calls the native FirebaseAuthentication plugin through the Capacitor bridge (no bundler needed)
function plugin(method, options) { return cap.nativePromise("FirebaseAuthentication", method, options || {}); }

let fsReady = null, fb = null, auth = null, app = null, current = null, settled = false, startError = null;
const listeners = [];
function emit(user, err) { current = user; settled = true; listeners.forEach(fn => fn(user, err)); }

function readLocal() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY)); } catch (e) { return null; } }
function writeLocal(u) { try { if (u) localStorage.setItem(LOCAL_KEY, JSON.stringify(u)); else localStorage.removeItem(LOCAL_KEY); } catch (e) {} }

function fromFirebase(u) {
  const has = id => (u.providerData || []).some(p => p && p.providerId === id);
  return {
    uid: u.uid,
    email: u.email || "",
    name: u.displayName || (u.email ? u.email.split("@")[0] : "Guest"),
    photo: u.photoURL || "",
    guest: u.isAnonymous,
    provider: u.isAnonymous ? "guest" : has("apple.com") ? "apple" : has("google.com") ? "google" : "email"
  };
}

const ready = (configured
  ? Promise.all([import("./vendor/firebase/firebase-app.js"), import("./vendor/firebase/firebase-auth.js")])
      .then(([appSdk, authSdk]) => {
        fb = authSdk;
        app = appSdk.initializeApp(cfg);
        // In the iPhone/iPad app there is no web pop-up/redirect sign-in (the native sheets do that), and
        // leaving the resolver out keeps the SDK from waiting on a Google iframe that never loads there.
        auth = fb.initializeAuth(app, native
          ? { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence] }
          : { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence], popupRedirectResolver: fb.browserPopupRedirectResolver });
        // finishes a Google sign-in that had to use a full-page redirect (iPhone home-screen apps, blocked pop-ups)
        if (!native) fb.getRedirectResult(auth).catch(err => { window.HereAuth.lastError = err; listeners.forEach(fn => fn(current, err)); });
        fb.onAuthStateChanged(auth, u => emit(u ? fromFirebase(u) : readLocal()));
        return true;
      })
  : Promise.resolve(false)
).catch(err => { startError = err; console.error("Firebase sign-in couldn't start:", err); return false; })
 .then(ok => { if (!ok) emit(readLocal()); return ok; });

async function need() {
  await ready;
  if (!auth) {
    const e = new Error(configured ? "Firebase sign-in couldn't start" : "not configured");
    e.code = navigator.onLine === false ? "auth/network-request-failed" : configured ? "app/start-failed" : "app/not-configured";
    throw e;
  }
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
  "SIGN_IN_CANCELED": "",
  "auth/account-exists-with-different-credential": "This email already has an account that uses a different sign-in method. Sign in that way instead.",
  "auth/requires-recent-login": "For your security, sign out and sign in again, then delete the account.",
  "auth/operation-not-allowed": "This sign-in method is switched off in the Firebase project (SETUP.md, step 2).",
  "auth/admin-restricted-operation": "This sign-in method is switched off in the Firebase project (SETUP.md, step 2).",
  "app/not-configured": "Email and Google sign-in aren’t set up yet — add the Firebase keys to firebase-config.js (see SETUP.md). You can play as a guest meanwhile."
};

function canceled(e) { return !!e && (e.code === "SIGN_IN_CANCELED" || /cancel/i.test(e.message || "")); }
function noToken(what) { return Object.assign(new Error(what + " sign-in returned no token"), { code: "auth/internal-error" }); }
async function googleCredential() {
  const r = await plugin("signInWithGoogle");
  const c = r && r.credential;
  if (!c || !c.idToken) throw noToken("Google");
  return fb.GoogleAuthProvider.credential(c.idToken, c.accessToken || null);
}
async function appleCredential() {
  const r = await plugin("signInWithApple", { scopes: ["email", "name"] });
  const c = r && r.credential;
  if (!c || !c.idToken) throw noToken("Apple");
  const p = r.additionalUserInfo && r.additionalUserInfo.profile || {};
  return {
    cred: new fb.OAuthProvider("apple.com").credential({ idToken: c.idToken, rawNonce: c.nonce }),
    name: [p.firstName, p.lastName].filter(Boolean).join(" ") || (r.user && r.user.displayName) || "",
    code: c.authorizationCode || ""
  };
}
async function quietly(p) { try { await p; } catch (e) {} }

window.HereAuth = {
  configured,
  native,
  get startError() { return startError; },
  // Sign in with Apple is offered in the iPhone/iPad app (App Store rule 4.8, because Google sign-in is offered)
  appleAvailable: native && configured,
  ready,
  lastError: null,
  // the Firebase app and the signed-in Firebase user (null for device-only guests), used by the chat
  get firebaseApp() { return app; },
  get firebaseUser() { return auth && auth.currentUser; },
  // Cloud Firestore (online games and their chat), loaded the first time it is needed
  async firestore() {
    await ready;
    if (!app) throw Object.assign(new Error("Firebase isn’t available"), { code: "app/start-failed" });
    if (!fsReady) fsReady = import("./vendor/firebase/firebase-firestore.js").then(m => ({ fs: m, db: m.getFirestore(app) }));
    try { return await fsReady; } catch (e) { fsReady = null; throw e; }
  },
  get user() { return current; },
  // fn(user, error?) runs now (once the first state is known) and on every change
  onChange(fn) { listeners.push(fn); if (settled) fn(current); },
  async signIn(email, password) { await need(); await fb.signInWithEmailAndPassword(auth, email, password); },
  async signUp(name, email, password) {
    await need();
    const cred = await fb.createUserWithEmailAndPassword(auth, email, password);
    if (name) { await fb.updateProfile(cred.user, { displayName: name }); emit(fromFirebase(auth.currentUser)); }
  },
  async google() {
    await need();
    if (native) {
      let cred;
      try { cred = await googleCredential(); } catch (e) { if (canceled(e)) return; throw e; }
      await fb.signInWithCredential(auth, cred);
      return;
    }
    const provider = new fb.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try { await fb.signInWithPopup(auth, provider); }
    catch (e) {
      if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported"].includes(e.code)) await fb.signInWithRedirect(auth, provider);
      else throw e;
    }
  },
  async apple() {
    await need();
    if (!native) throw Object.assign(new Error("Apple sign-in is only in the app"), { code: "auth/operation-not-supported-in-this-environment" });
    let a;
    try { a = await appleCredential(); } catch (e) { if (canceled(e)) return; throw e; }
    const res = await fb.signInWithCredential(auth, a.cred);
    // Apple shares the person's name only the first time; keep it
    if (a.name && res.user && !res.user.displayName) { await quietly(fb.updateProfile(res.user, { displayName: a.name })); emit(fromFirebase(auth.currentUser)); }
  },
  async guest() {
    await ready;
    if (auth && navigator.onLine !== false) {
      try { await fb.signInAnonymously(auth); return; }
      catch (e) { if (!["auth/operation-not-allowed", "auth/admin-restricted-operation", "auth/network-request-failed"].includes(e.code)) throw e; }
    }
    // device-only guest (no Firebase, offline, or guest sign-in switched off)
    const u = { uid: "local-" + Math.random().toString(36).slice(2, 10), email: "", name: "Guest", photo: "", guest: true, provider: "guest" };
    writeLocal(u); emit(u);
  },
  async resetPassword(email) { await need(); await fb.sendPasswordResetEmail(auth, email); },
  async signOut() {
    writeLocal(null);
    if (native && configured) quietly(plugin("signOut")); // forget the Google account picked in the native sheet
    if (auth && auth.currentUser) await fb.signOut(auth); else emit(null);
  },
  // Deletes the signed-in account for good (App Store rule 5.1.1(v)). Device-only guests are simply forgotten.
  // Resolves false if the person cancelled the confirmation sign-in, true once the account is gone.
  async deleteAccount() {
    await ready;
    const u = auth && auth.currentUser;
    if (!u) { writeLocal(null); emit(null); return true; }
    const provider = fromFirebase(u).provider;
    // their chat messages go with the account
    const purge = () => window.HereChat ? quietly(window.HereChat.deleteMine()) : null;
    if (provider === "apple" && native) {
      // Apple asks apps to revoke the Sign in with Apple token when the account is deleted,
      // and that needs a fresh authorization code, so confirm with Apple first
      let a;
      try { a = await appleCredential(); } catch (e) { if (canceled(e)) return false; throw e; }
      await fb.reauthenticateWithCredential(u, a.cred);
      if (a.code) await quietly(fb.revokeAccessToken(auth, a.code));
      await purge();
      await fb.deleteUser(u);
    } else {
      try { await purge(); await fb.deleteUser(u); }
      catch (e) {
        if (e.code !== "auth/requires-recent-login" || provider !== "google") throw e;
        // confirm it's really them, then try again
        if (native) {
          let cred;
          try { cred = await googleCredential(); } catch (err) { if (canceled(err)) return false; throw err; }
          await fb.reauthenticateWithCredential(u, cred);
        } else {
          try { await fb.reauthenticateWithPopup(u, new fb.GoogleAuthProvider()); }
          catch (err) { if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(err.code)) return false; throw err; }
        }
        await fb.deleteUser(u);
      }
    }
    if (native && configured) quietly(plugin("signOut"));
    writeLocal(null);
    return true;
  },
  message(err) {
    const code = err && err.code;
    if (code && code in MESSAGES) return MESSAGES[code];
    if (code === "app/start-failed") {
      const why = startError ? (startError.code || startError.message || String(startError)) : "unknown reason";
      return `Sign-in couldn’t start on this device (${why}). Reload the page; if it keeps happening, play as a guest and tell us what this says.`;
    }
    if (code === "auth/unauthorized-domain") {
      const host = location.hostname || location.protocol.replace(":", "");
      return `This web address (${host}) isn’t on the Firebase project’s list of authorized domains yet — add “${host}” in Firebase → Authentication → Settings → Authorized domains (SETUP.md, step 5).`;
    }
    if (code && code.startsWith("auth/api-key-not-valid")) return "The Firebase key in firebase-config.js isn’t valid — copy it again from the Firebase console (SETUP.md).";
    return "Something went wrong" + (code ? ` (${code})` : "") + ". Please try again.";
  }
};
})();
