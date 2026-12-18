/* It’s My Turn — chat
   One shared room for everyone signed in (email, Google, Apple or an online guest), stored in Cloud Firestore.
   The Firestore SDK (vendor/firebase/) is loaded only the first time the chat is opened.
   Safety (App Store rule 1.2): players agree to the chat rules before posting, rude words are masked,
   any message can be reported (saved for the developer to review) and anyone can be hidden on this device.
   The chat is website-only: the iPhone/iPad app hides it, but still uses deleteMine() when an account is deleted. */
(() => {
"use strict";
const LIMIT = 60, MAX = 500, GAP_MS = 2000;
const AGREED_KEY = "hereiam.chatAgreed", BLOCK_KEY = "hereiam.chatBlocked";
const $ = id => document.getElementById(id);
const C = {
  btn: $("chat-btn"), dot: $("chat-dot"), panel: $("chat"), close: $("chat-close"), list: $("chat-list"),
  form: $("chat-form"), input: $("chat-input"), send: $("chat-send"), gate: $("chat-gate"), rules: $("chat-rules"),
  agree: $("chat-agree"), status: $("chat-status")
};
if (!C.panel || !window.HereAuth) return;
const enabled = !HereAuth.native; // no chat in the App Store app

let fs = null, db = null, unsub = null, me = null, messages = [], lastSent = 0, seenAt = 0, loading = null;

/* ---------- small helpers ---------- */
function load(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch (e) { return fallback; } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
const blocked = () => load(BLOCK_KEY, []);
// common English swear words are masked before posting and when shown (also catches older messages)
const RUDE = /\b(f+u+c+k+\w*|sh[i1]t+\w*|b[i1]tch\w*|c+u+n+t+\w*|a+ss+h[o0]le\w*|bastard\w*|d[i1]ck\w*|p[i1]ss\w*|wh[o0]re\w*|slut\w*|f[a4]gg?[o0]t\w*|n[i1]gg\w*|retard\w*|motherf\w*)\b/gi;
const clean = t => t.replace(RUDE, w => w[0] + "*".repeat(w.length - 1));
function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])); }
function when(d) {
  if (!d) return "now";
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function status(text) { C.status.textContent = text || ""; C.status.hidden = !text; }
function chatName(u) { return u.guest ? "Guest " + u.uid.slice(-4).toUpperCase() : String(u.name || "Player").slice(0, 40); }

/* ---------- Firestore ---------- */
async function start() {
  if (db) return true;
  if (!loading) loading = (async () => {
    await HereAuth.ready;
    if (!HereAuth.firebaseApp) throw new Error("no-firebase");
    fs = await import("./vendor/firebase/firebase-firestore.js");
    db = fs.getFirestore(HereAuth.firebaseApp);
    return true;
  })();
  try { return await loading; } catch (e) { loading = null; throw e; }
}
function listen() {
  if (unsub || !db || !HereAuth.firebaseUser) return;
  status("Loading messages…");
  const q = fs.query(fs.collection(db, "messages"), fs.orderBy("createdAt", "desc"), fs.limit(LIMIT));
  unsub = fs.onSnapshot(q, snap => {
    messages = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })).reverse();
    status(messages.length ? "" : "No messages yet. Say hello!");
    render();
  }, err => { console.warn("Chat:", err); stop(); status("Couldn’t load the chat (" + (err.code || "error") + "). Close and open it to try again."); });
}
function stop() { if (unsub) { unsub(); unsub = null; } }

/* ---------- drawing ---------- */
function render() {
  const hide = new Set(blocked());
  const atBottom = C.list.scrollHeight - C.list.scrollTop - C.list.clientHeight < 60;
  C.list.innerHTML = messages.filter(m => !hide.has(m.uid)).map(m => {
    const mine = me && m.uid === me.uid;
    const d = m.createdAt && m.createdAt.toDate ? m.createdAt.toDate() : null;
    return `<li class="msg${mine ? " mine" : ""}" data-id="${esc(m.id)}">
      <div class="msg-head"><b>${esc(mine ? "You" : m.name)}</b><time>${esc(when(d))}</time>
        <button type="button" class="msg-more" aria-label="Message options" aria-expanded="false">⋯</button></div>
      <p class="msg-text">${esc(clean(String(m.text || "")))}</p>
      <div class="msg-actions" hidden>${mine
        ? `<button type="button" data-act="delete">Delete</button>`
        : `<button type="button" data-act="report">Report</button><button type="button" data-act="block">Hide ${esc(m.name)}</button>`}</div>
    </li>`;
  }).join("");
  if (atBottom || !C.panel.dataset.scrolled) { C.list.scrollTop = C.list.scrollHeight; C.panel.dataset.scrolled = "1"; }
  const newest = messages.length ? messages[messages.length - 1] : null;
  const t = newest && newest.createdAt && newest.createdAt.toMillis ? newest.createdAt.toMillis() : 0;
  if (!C.panel.hidden) seenAt = Math.max(seenAt, t);
  C.dot.hidden = !(C.panel.hidden && newest && t > seenAt && !(me && newest.uid === me.uid));
}
function gate() {
  const online = me && HereAuth.firebaseUser;
  const agreed = load(AGREED_KEY, false);
  C.gate.hidden = !!online;
  C.rules.hidden = !online || agreed;
  C.form.hidden = !online || !agreed;
}

/* ---------- actions ---------- */
async function open() {
  C.panel.hidden = false; C.btn.setAttribute("aria-expanded", "true");
  document.body.classList.add("chat-open");
  gate();
  if (!me || !HereAuth.firebaseUser) { status(""); C.list.innerHTML = ""; return; }
  try { await start(); listen(); render(); }
  catch (e) { status(navigator.onLine === false ? "You’re offline. The chat needs a connection." : "The chat couldn’t start. Check your connection and try again."); }
  if (!C.form.hidden && matchMedia("(hover:hover)").matches) C.input.focus();
}
function close() {
  C.panel.hidden = true; C.btn.setAttribute("aria-expanded", "false");
  document.body.classList.remove("chat-open");
  render();
}
async function post(text) {
  text = clean(text.replace(/\s+\n/g, "\n").trim()).slice(0, MAX);
  if (!text || !HereAuth.firebaseUser) return;
  const wait = lastSent + GAP_MS - Date.now();
  if (wait > 0) { status("Slow down a little…"); setTimeout(() => status(""), wait); return; }
  lastSent = Date.now();
  C.input.value = ""; C.send.disabled = true;
  try {
    await start();
    await fs.addDoc(fs.collection(db, "messages"), { uid: HereAuth.firebaseUser.uid, name: chatName(me), text: text, createdAt: fs.serverTimestamp() });
    status("");
  } catch (e) {
    C.input.value = text;
    status("Couldn’t send (" + (e.code || "error") + "). Try again.");
  } finally { C.send.disabled = false; }
}
async function act(li, what) {
  const m = messages.find(x => x.id === li.dataset.id); if (!m) return;
  li.querySelector(".msg-actions").hidden = true; li.querySelector(".msg-more").setAttribute("aria-expanded", "false");
  try {
    if (what === "delete") { await fs.deleteDoc(fs.doc(db, "messages", m.id)); }
    else if (what === "report") {
      await fs.addDoc(fs.collection(db, "reports"), { msgId: m.id, uid: m.uid, name: String(m.name).slice(0, 40), text: String(m.text).slice(0, MAX), by: HereAuth.firebaseUser.uid, createdAt: fs.serverTimestamp() });
      status("Thanks — the message was reported and will be reviewed. You can also hide this person.");
    } else if (what === "block") {
      save(BLOCK_KEY, blocked().concat(m.uid).slice(-500));
      status("You won’t see messages from " + m.name + " on this device.");
      render();
    }
  } catch (e) { status("That didn’t work (" + (e.code || "error") + "). Try again."); }
}

/* ---------- wiring ---------- */
C.btn.addEventListener("click", () => (C.panel.hidden ? open() : close()));
C.close.addEventListener("click", close);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !C.panel.hidden) close(); });
C.agree.addEventListener("click", () => { save(AGREED_KEY, true); gate(); C.input.focus(); });
C.form.addEventListener("submit", e => { e.preventDefault(); post(C.input.value); });
C.input.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
C.list.addEventListener("click", e => {
  const li = e.target.closest(".msg"); if (!li) return;
  const more = e.target.closest(".msg-more"), btn = e.target.closest("[data-act]");
  if (more) {
    const box = li.querySelector(".msg-actions"), show = box.hidden;
    C.list.querySelectorAll(".msg-actions").forEach(b => { b.hidden = true; });
    C.list.querySelectorAll(".msg-more").forEach(b => b.setAttribute("aria-expanded", "false"));
    box.hidden = !show; more.setAttribute("aria-expanded", String(show));
  } else if (btn) act(li, btn.dataset.act);
});

HereAuth.onChange(user => {
  const changed = (user && user.uid) !== (me && me.uid);
  me = user;
  C.btn.hidden = !user || !enabled;
  if (changed) { stop(); messages = []; seenAt = 0; C.list.innerHTML = ""; delete C.panel.dataset.scrolled; }
  if (!user || !enabled) { close(); return; }
  if (!C.panel.hidden) open();
});

// removes everything this player posted (called before their account is deleted)
window.HereChat = {
  async deleteMine() {
    const u = HereAuth.firebaseUser; if (!u) return 0;
    await start();
    stop();
    const snap = await fs.getDocs(fs.query(fs.collection(db, "messages"), fs.where("uid", "==", u.uid), fs.limit(200)));
    await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref)));
    return snap.size;
  }
};
})();
