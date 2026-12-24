/* It’s My Turn — game chat
   Each online game has its own chat for the players in it (Cloud Firestore: rooms/{code}/chat). The chat button
   only shows while you are in an online game; when the host ends the game, its chat is deleted; an abandoned
   game’s chat is hidden after 12 hours (firestore.rules) and deleted when the host’s app next opens. The Firestore SDK is loaded only when it is first needed.
   Chat rules: 16+ only, no sexual talk, no abuse, nothing offensive.
   Players confirm they are 16 or older and agree to the rules before posting; messages with sexual, abusive or
   offensive words are not sent (and are hidden if one ever gets through); any message can be reported (saved for
   the developer to review) and anyone can be hidden on this device. */
(() => {
"use strict";
const LIMIT = 60, MAX = 500, GAP_MS = 2000;
const AGREED_KEY = "hereiam.chatAgreed16", UNDER_KEY = "hereiam.chatUnder16", BLOCK_KEY = "hereiam.chatBlocked";
const $ = id => document.getElementById(id);
const C = {
  btn: $("chat-btn"), dot: $("chat-dot"), panel: $("chat"), close: $("chat-close"), list: $("chat-list"),
  form: $("chat-form"), input: $("chat-input"), send: $("chat-send"), gate: $("chat-gate"), rules: $("chat-rules"),
  sub: $("chat-sub"), agree: $("chat-agree"), under: $("chat-under"), young: $("chat-young"), reminder: $("chat-reminder"), status: $("chat-status")
};
if (!C.panel || !window.HereAuth) return;

let fs = null, db = null, unsub = null, me = null, messages = [], lastSent = 0, seenAt = 0;
let room = null; // the online game this device is in: { code, host }
const EXPIRES_MS = 12 * 3600 * 1000;

/* ---------- small helpers ---------- */
function load(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch (e) { return fallback; } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
const blocked = () => load(BLOCK_KEY, []);

/* ---------- chat rules filter: sexual talk, abuse and offensive words (English and Arabic) ---------- */
// whole words
const EXACT = {
  sexual: "sex sexy sexting porn porno nude nudes naked horny boob boobs tits titty titties penis vagina pussy cock cocks dick dicks " +
    "cum cumming blowjob handjob orgasm erotic fetish xxx nsfw onlyfans hookup milf bdsm stripper anal dildo threesome slutty hentai condom " +
    "سكس نيك نيج زب كس طيز شرموطه قحبه منيوك منيوكه سحاق لواط",
  abuse: "idiot idiots stupid moron morons dumb dumbass loser losers ugly fatso trash retard retarded bitch bitches bastard bastards slut sluts " +
    "whore whores cunt twat wanker prick jerk scum freak ass asshole arse shit shits shitty shitting shithead piss kys nigger nigga niggas faggot fag chink spic kike " +
    "tranny paki raghead gook wetback coon dyke خول عرص معرص لوطي حقير حقيره غبي غبيه حمار كلب كلبه تافه وسخ زبالة زباله"
};
// beginnings of words
const STEMS = {
  sexual: "porn masturb blowj handj orgasm erotic onlyfan hentai dildo sexting nsfw",
  abuse: "fuck motherf bitch cunt asshol bastard whor slut nigg fagg retard dumbass jackass dipshit bullshit wank يلعن"
};
// phrases (checked on the whole message)
const PHRASES = {
  sexual: ["send nudes", "send pics", "send me pics", "suck my", "sleep with me", "take off your clothes"],
  abuse: ["kill yourself", "kill urself", "go die", "shut up", "hate you", "you suck", "ابن الكلب", "يا كلب", "اسكت"]
};
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i" };
function norm(t) {
  return String(t).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "") // accents, Arabic marks, tatweel
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[013457@$!8]/g, ch => LEET[ch] || ch);
}
// “fuuuck”, “b00bs”: each letter may repeat, so stretched words still match
const stretch = w => norm(w).replace(/(.)\1*/gu, run => run[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (run.length > 1 ? "{" + run.length + ",}" : "+"));
const words = s => s.split(/\s+/).filter(Boolean);
const TESTS = ["sexual", "abuse"].map(k => ({
  kind: k,
  exact: new RegExp("^(?:" + words(EXACT[k]).map(stretch).join("|") + ")$", "u"),
  stem: new RegExp("^(?:ال)?(?:" + words(STEMS[k]).map(stretch).join("|") + ")", "u"),
  exactAl: new RegExp("^ال(?:" + words(EXACT[k]).filter(w => /[\u0600-\u06ff]/.test(w)).map(stretch).join("|") + ")$", "u"),
  phrases: PHRASES[k].map(norm)
}));
// returns "sexual", "abuse" or "" (fine)
function breaksRules(text) {
  const n = norm(text);
  let tokens = n.match(/[\p{L}\p{N}]+/gu) || [];
  // “s e x”, “s.e.x”: runs of single letters are joined into one word too
  const joined = []; let run = "";
  tokens.forEach(t => { if (t.length === 1) run += t; else { if (run.length > 2) joined.push(run); run = ""; } });
  if (run.length > 2) joined.push(run);
  tokens = tokens.concat(joined);
  // “f*ck”, “sh*t”: a starred word is checked against the lists with the stars as any one or two letters
  const starred = (n.match(/[\p{L}*]+/gu) || []).filter(w => w.includes("*") && w.replace(/\*/g, "").length >= 2);
  const flat = " " + tokens.join(" ") + " ";
  for (const t of TESTS) {
    if (tokens.some(w => t.exact.test(w) || t.stem.test(w) || t.exactAl.test(w))) return t.kind;
    if (starred.some(w => {
      const re = new RegExp("^" + w.replace(/\*+/g, ".{1,2}"), "u");
      return words(EXACT[t.kind]).some(x => re.test(norm(x)) && norm(x).length <= w.length + 1) || words(STEMS[t.kind]).some(x => re.test(norm(x)));
    })) return t.kind;
    if (t.phrases.some(ph => flat.includes(" " + ph + " ") || flat.includes(" " + ph))) return t.kind;
  }
  return "";
}
const RULE_TEXT = { sexual: "no sexual talk", abuse: "no abuse or offensive words" };
function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])); }
function when(d) {
  if (!d) return "now";
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
// kind "info" (loading, empty room) is replaced by live updates; other notices stay until the next action
let statusSeq = 0;
function status(text, kind) { statusSeq++; C.status.textContent = text || ""; C.status.hidden = !text; C.status.dataset.kind = text ? kind || "notice" : ""; }
function chatName(u) {
  const tag = u.uid.slice(-4).toUpperCase(), name = String(u.name || "").trim().slice(0, 40);
  return u.guest || !name ? "Guest " + tag : breaksRules(name) ? "Player " + tag : name;
}

/* ---------- Firestore ---------- */
async function start() {
  if (db) return true;
  ({ fs, db } = await HereAuth.firestore());
  return true;
}
const chatCol = () => fs.collection(db, "rooms", room.code, "chat");
function listen() {
  if (unsub || !db || !HereAuth.firebaseUser || !room) return;
  status("Loading messages…", "info");
  const q = fs.query(chatCol(), fs.orderBy("createdAt", "desc"), fs.limit(LIMIT));
  unsub = fs.onSnapshot(q, snap => {
    messages = snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })).reverse();
    if (!messages.length) status("No messages yet. Say hello!", "info");
    else if (C.status.dataset.kind === "info") status("");
    render();
  }, err => { console.warn("Chat:", err); stop(); status("Couldn’t load the chat (" + (err.code || "error") + "). Close and open it to try again."); });
}
function stop() { if (unsub) { unsub(); unsub = null; } }

/* ---------- drawing ---------- */
function render() {
  const hide = new Set(blocked());
  const atBottom = C.list.scrollHeight - C.list.scrollTop - C.list.clientHeight < 60;
  C.list.innerHTML = messages.filter(m => !hide.has(m.uid) && !breaksRules(m.text) && !breaksRules(m.name)).map(m => {
    const mine = me && m.uid === me.uid;
    const d = m.createdAt && m.createdAt.toDate ? m.createdAt.toDate() : null;
    return `<li class="msg${mine ? " mine" : ""}" data-id="${esc(m.id)}">
      <div class="msg-head"><b>${esc(mine ? "You" : m.name)}</b><time>${esc(when(d))}</time>
        <button type="button" class="msg-more" aria-label="Message options" aria-expanded="false">⋯</button></div>
      <p class="msg-text">${esc(String(m.text || ""))}</p>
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
  const online = !!(me && HereAuth.firebaseUser), young = load(UNDER_KEY, false), agreed = !young && load(AGREED_KEY, false);
  C.young.hidden = !young;
  C.gate.hidden = online || young;
  C.rules.hidden = !online || young || agreed;
  C.form.hidden = C.reminder.hidden = !online || !agreed;
  C.list.hidden = !online || !agreed; // nothing to read until they confirm 16+ and agree
  return online && agreed;
}

/* ---------- actions ---------- */
async function open() {
  C.panel.hidden = false; C.btn.setAttribute("aria-expanded", "true");
  document.body.classList.add("chat-open");
  if (!room) { close(); return; }
  if (!gate()) { stop(); status(""); C.list.innerHTML = ""; return; }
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
  text = text.replace(/\s+\n/g, "\n").trim().slice(0, MAX);
  if (!text || !HereAuth.firebaseUser || !load(AGREED_KEY, false) || load(UNDER_KEY, false)) return;
  const bad = breaksRules(text);
  if (bad) { status("Not sent — chat rules: " + RULE_TEXT[bad] + ". Please change your message."); return; }
  const wait = lastSent + GAP_MS - Date.now();
  if (wait > 0) { status("Slow down a little…"); setTimeout(() => status(""), wait); return; }
  lastSent = Date.now();
  // the box clears straight away; the server’s answer can arrive later, so it only replaces notices older than this message
  C.input.value = "";
  const seq = statusSeq;
  try {
    await start();
    if (!room) return;
    await fs.addDoc(chatCol(), { uid: HereAuth.firebaseUser.uid, name: chatName(me), text: text, createdAt: fs.serverTimestamp(), expiresAt: fs.Timestamp.fromMillis(Date.now() + EXPIRES_MS) });
    if (seq === statusSeq) status("");
  } catch (e) {
    if (!C.input.value) C.input.value = text;
    status("Couldn’t send (" + (e.code || "error") + "). Try again.");
  }
}
async function act(li, what) {
  const m = messages.find(x => x.id === li.dataset.id); if (!m) return;
  li.querySelector(".msg-actions").hidden = true; li.querySelector(".msg-more").setAttribute("aria-expanded", "false");
  try {
    if (what === "delete") { await fs.deleteDoc(fs.doc(db, "rooms", room.code, "chat", m.id)); }
    else if (what === "report") {
      await fs.addDoc(fs.collection(db, "reports"), { msgId: room.code + "/" + m.id, uid: m.uid, name: String(m.name).slice(0, 40), text: String(m.text).slice(0, MAX), by: HereAuth.firebaseUser.uid, createdAt: fs.serverTimestamp() });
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
C.agree.addEventListener("click", () => { save(AGREED_KEY, true); open(); });
C.under.addEventListener("click", () => { save(UNDER_KEY, true); save(AGREED_KEY, false); open(); });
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

function reset() { stop(); messages = []; seenAt = 0; C.list.innerHTML = ""; delete C.panel.dataset.scrolled; status(""); C.dot.hidden = true; }
HereAuth.onChange(user => {
  const changed = (user && user.uid) !== (me && me.uid);
  me = user;
  C.btn.hidden = !user || !room;
  if (changed) reset();
  if (!user) { close(); return; }
  if (!C.panel.hidden) open();
});

// removes everything this player posted (called before their account is deleted)
window.HereChat = {
  breaksRules,
  name: u => chatName(u),
  // a game ended or was quit: close the chat and forget its messages (the host deletes them from the database)
  clear() { reset(); close(); },
  // the online game whose chat to show (code), or null when this device leaves the game: the chat closes and empties
  setRoom(code, host) {
    const next = code ? { code, host: !!host } : null;
    if ((next && next.code) === (room && room.code)) { room = next; return; }
    room = next; reset(); close();
    C.btn.hidden = !me || !room;
    C.sub.textContent = room ? "Players in game " + room.code : "";
  },
  // removes everything this player posted (called before their account is deleted): the current game’s chat
  // and the old shared chat from earlier versions
  async deleteMine() {
    const u = HereAuth.firebaseUser; if (!u) return 0;
    await start();
    stop();
    const cols = [fs.collection(db, "messages")].concat(room ? [chatCol()] : []);
    let n = 0;
    for (const col of cols) {
      const snap = await fs.getDocs(fs.query(col, fs.where("uid", "==", u.uid), fs.limit(200)));
      await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref))); n += snap.size;
    }
    return n;
  }
};
})();
