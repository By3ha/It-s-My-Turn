(() => {
const TIME = 40, FINISH_AT = 15, POINTS = 100;
const MIN_TEAMS = 1, MAX_TEAMS = 6;
// team colours on offer (the first three are the defaults); teams can also pick any custom colour
const PALETTE = [
  { name:"Green",  hex:"#228b22" }, { name:"Orange", hex:"#ff7a1a" }, { name:"Red",    hex:"#a4161a" },
  { name:"Blue",   hex:"#2f6bff" }, { name:"Purple", hex:"#8b5cf6" }, { name:"Gold",   hex:"#d4a017" },
  { name:"Teal",   hex:"#0fa3a3" }, { name:"Pink",   hex:"#e0457b" }, { name:"Silver", hex:"#9ea3ad" }
];
// saved per signed-in user, so each account (or guest) keeps its own teams and question history
let PREFS_KEY = "hereiam.prefs", SEEN_KEY = "hereiam.seen";

const LINES = {
  idle: ["Take your time… but not too much.", "I believe in you. Mostly.", "Trust your gut. Unless it’s hungry.", "No pressure. Everyone’s just watching.", "Think it through. I’ll wait. For 40 seconds."],
  multi: ["Careful — more than one answer is right here.", "Find them all. One wrong tap and it’s over.", "This one has company. Spot every right answer."],
  nervous: ["Tick tock! I’m sweating!", "Hurry, hurry, hurry!", "Ten seconds! I can’t watch!", "Pick something! Anything!"],
  happy: ["Genius alert!", "Big brain energy.", "Somebody call NASA.", "That was smooth.", "Chef’s kiss."],
  sad: ["Ouch. That one hurt.", "So close. Well… not really.", "I’m not crying, you’re crying.", "That answer took a wrong turn."],
  timeout: ["Hello? Anybody there?", "The clock wins this round.", "Time’s up! I aged a year."],
  party: ["What a game. I need a nap.", "Best. Game. Ever.", "Confetti for everyone!"]
};
const ICON_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_NO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>';

const $ = id => document.getElementById(id);
const els = {
  teams:$("teams"), stage:$("stage"), metaCat:$("meta-cat"), metaCatIcon:$("meta-cat-icon"), metaCatName:$("meta-cat-name"),
  metaNum:$("meta-num"), metaHint:$("meta-hint"),
  timer:$("timer"), timerBar:$("timer-bar"), timerNum:$("timer-num"), mascot:$("mascot"), bubble:$("bubble"),
  question:$("question"), answers:$("answers"), feedback:$("feedback"), fbIcon:$("fb-icon"), fbTitle:$("fb-title"), fbMsg:$("fb-msg"), next:$("next-btn"),
  setup:$("setup"), teamSetup:$("team-setup"), summary:$("summary"), start:$("start-btn"), bankTotal:$("bank-total"),
  turn:$("turn"), turnSub:$("turn-sub"), turnCard:$("turn-card"), turnAvatar:$("turn-avatar"), turnPre:$("turn-pre"), turnName:$("turn-name"),
  end:$("end"), endTitle:$("end-title"), endSub:$("end-sub"), podium:$("podium")
};
const RING = 2 * Math.PI * 42;
els.timerBar.style.strokeDasharray = RING;

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const fmt = n => n.toLocaleString("en-US");
const initial = name => (name.trim().replace(/^team\s+/i, "")[0] || "?").toUpperCase();
function soft(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
// blend a colour toward white (to=255) or black (to=0)
function mix(hex, to, t) { const n = parseInt(hex.slice(1), 16); return "#" + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (to - v) * t).toString(16).padStart(2, "0")).join(""); }
const colorVars = hex => `--tc:${hex};--tg:linear-gradient(135deg,${mix(hex, 255, .22)} 0%,${hex} 55%,${mix(hex, 0, .35)} 100%);--tglow:${soft(hex, .42)}`;
const teamVars = i => colorVars(S.teams[i].color);
const colorName = hex => { const p = PALETTE.find(c => c.hex === hex); return p ? p.name : null; };
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function load(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

/* ---------- question bank ---------- */
const CATS = window.HereImBank.cats;
const CAT = {}; CATS.forEach(c => { CAT[c.id] = c; });
const BANK = window.HereImBank.build();
const COUNT = {}; BANK.forEach(q => { COUNT[q.cat] = (COUNT[q.cat] || 0) + 1; });
els.bankTotal.textContent = fmt(BANK.length);
{ const tt = document.getElementById("topic-total"); if (tt) tt.textContent = CATS.length; }

/* ---------- sound effects (synthesized, no files) ---------- */
let actx = null, master = null, muted = false, unlocked = false;
// iPhone/iPad: play through the speaker even when the silent switch is on (Safari 16.4+)
try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
function audio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch (e) { return null; }
    master = actx.createGain(); master.gain.value = .55; master.connect(actx.destination);
  }
  // "interrupted" happens on iOS after a phone call or switching apps
  if (actx.state !== "running" && actx.resume) actx.resume().catch(() => {});
  return actx;
}
// Mobile browsers only allow sound after a tap: play one silent sample on the first touch/click
function unlockAudio() {
  const a = audio(); if (!a) return;
  if (!unlocked) {
    const src = a.createBufferSource();
    src.buffer = a.createBuffer(1, 1, 22050);
    src.connect(a.destination);
    if (src.start) src.start(0); else if (src.noteOn) src.noteOn(0);
    unlocked = true;
  }
}
["pointerdown", "touchend", "mousedown", "keydown"].forEach(ev => document.addEventListener(ev, unlockAudio, { passive:true }));
function tone({ f = 440, to = 0, d = .2, type = "sine", t = 0, v = .25, vib = 0, cut = 0 }) {
  if (muted) return;
  const a = audio(); if (!a) return;
  const now = a.currentTime + t, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, now);
  if (to) o.frequency.exponentialRampToValueAtTime(to, now + d);
  if (vib) {
    const lfo = a.createOscillator(), depth = a.createGain();
    lfo.frequency.value = vib; depth.gain.value = f * .035;
    // connect() calls are not chained: older Safari returns undefined from connect()
    lfo.connect(depth); depth.connect(o.frequency); lfo.start(now); lfo.stop(now + d + .05);
  }
  g.gain.setValueAtTime(.0001, now);
  g.gain.exponentialRampToValueAtTime(v, now + .02);
  g.gain.setValueAtTime(v, now + Math.max(.03, d - .08));
  g.gain.exponentialRampToValueAtTime(.0001, now + d);
  if (cut) { const fl = a.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = cut; o.connect(fl); fl.connect(g); }
  else o.connect(g);
  g.connect(master); o.start(now); o.stop(now + d + .05);
}
const sfx = {
  pop:     () => tone({ f:700, to:260, d:.09, v:.22 }),
  toggle:  on => tone({ f:on ? 900 : 600, to:on ? 1300 : 400, d:.07, type:"triangle", v:.14 }),
  honk:    () => { tone({ f:233, to:200, d:.18, type:"sawtooth", v:.16, cut:1400 }); tone({ f:233, to:180, d:.28, type:"sawtooth", v:.16, cut:1400, t:.22 }); },
  correct: () => { [523, 659, 784, 1047].forEach((f, i) => tone({ f, d:.13, type:"square", t:i * .08, v:.1 }));
                   tone({ f:1568, to:2637, d:.35, type:"triangle", t:.34, v:.14 }); tone({ f:2093, d:.08, type:"sine", t:.62, v:.12 }); tone({ f:2637, d:.08, type:"sine", t:.7, v:.1 }); },
  partial: () => { tone({ f:880, to:1320, d:.14, type:"triangle", v:.18 }); tone({ f:1320, d:.1, type:"sine", t:.12, v:.12 }); },
  wrong:   () => { [392, 370, 349].forEach((f, i) => tone({ f, to:f * .97, d:.36, type:"sawtooth", t:i * .4, v:.17, cut:900 }));
                   tone({ f:330, to:300, d:1.1, type:"sawtooth", t:1.2, v:.17, cut:900, vib:7 }); },
  timeout: () => { tone({ f:110, d:.65, type:"square", v:.13, cut:700 }); tone({ f:116, d:.65, type:"square", v:.1, cut:700 });
                   tone({ f:620, to:80, d:.55, t:.75, v:.3, vib:16 }); },
  tick:    urgent => tone({ f:urgent ? 1500 : 1050, d:.05, type:"square", v:.05 }),
  whistle: () => { tone({ f:450, to:1600, d:.45, v:.18, vib:9 }); tone({ f:1600, to:700, d:.25, t:.47, v:.14 }); },
  win:     () => { [[523,.14],[523,.14],[523,.14],[659,.3],[587,.14],[659,.14],[784,.55]].reduce((t, [f, d]) => { tone({ f, d, type:"square", t, v:.1 }); tone({ f:f / 2, d, type:"triangle", t, v:.12 }); return t + d + .02; }, 0);
                   tone({ f:1047, to:2093, d:.6, type:"triangle", t:1.7, v:.12 }); }
};

/* ---------- confetti ---------- */
const cv = $("confetti"), cx = cv.getContext("2d");
let parts = [], raf = 0;
function sizeCanvas() { const r = window.devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; cx.setTransform(r, 0, 0, r, 0, 0); }
sizeCanvas(); addEventListener("resize", sizeCanvas);
// iPad/phone rotation: the new size is only final a moment after the event
addEventListener("orientationchange", () => setTimeout(sizeCanvas, 300));
function confetti(x, y, n = 80, spread = 1) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cols = ["#16c172", "#3b6cff", "#ff7a1a", "#8b5cf6", "#ffc83d", "#ff3b6b", "#5ac8fa"];
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2, sp = (3 + Math.random() * 7) * spread;
    parts.push({ x, y, vx:Math.cos(ang) * sp, vy:Math.sin(ang) * sp - 6, w:6 + Math.random() * 6, h:4 + Math.random() * 4,
      r:Math.random() * 6, vr:(Math.random() - .5) * .4, c:pick(cols), life:120 + Math.random() * 60 });
  }
  if (!raf) raf = requestAnimationFrame(drawConfetti);
}
function drawConfetti() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 40);
  for (const p of parts) {
    p.vy += .25; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--;
    cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.globalAlpha = Math.min(1, p.life / 40);
    cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
  }
  raf = parts.length ? requestAnimationFrame(drawConfetti) : 0;
}

/* ---------- game state ---------- */
const S = { teams:[], cur:0, phase:"setup", q:null, found:new Set(), next:null, used:new Set() };
// online game across devices: the host runs the game and shares each step; joined devices ("guests") show it
// and answer for their own team. role: null (one device), "host" or "guest"
const ON = { role:null, code:null, uid:null, fs:null, db:null, players:{}, lastAct:{}, actN:0, seq:0, qseq:0,
  unsubRoom:null, unsubPlayers:null, state:null, autoNext:0, lobbyTimer:0, lobbyOpen:false, playersSeen:false };
let JOIN = null; // set while a joined device is making its own team: { saved: this device's own setup }
let timerId = 0, endAt = 0, lastSec = -1, bannerId = 0, pausedLeft = 0;

// Pause the clock if the screen locks or the player switches apps/tabs, so nobody loses a question to a phone call
// In an online game the host's clock counts (joined devices only show it), and the pause is shared with everyone.
document.addEventListener("visibilitychange", () => {
  if (ON.role === "guest") { if (!document.hidden && actx) audio(); return; }
  if (document.hidden) {
    if (S.phase === "question" && timerId) { pausedLeft = Math.max(0, endAt - performance.now()); stopTimer(); publish({ paused:true, left:pausedLeft }); }
  } else {
    if (actx) audio();
    if (S.phase === "question" && pausedLeft > 0) {
      endAt = performance.now() + pausedLeft; publish({ paused:false, left:pausedLeft }); pausedLeft = 0;
      tickTimer(); timerId = setInterval(tickTimer, 100);
    }
  }
});

function setMood(mood, line) {
  els.mascot.setAttribute("data-mood", mood);
  // restart one-shot animations
  els.mascot.style.animation = "none"; void els.mascot.getBoundingClientRect(); els.mascot.style.animation = "";
  if (line) { els.bubble.textContent = line; els.bubble.style.animation = "none"; void els.bubble.offsetWidth; els.bubble.style.animation = ""; }
}

function renderTeams(bumpIdx = -1) {
  const n = S.teams.length;
  // on phones the scoreboard is a grid: 2×2 for four teams, otherwise up to three per row
  els.teams.style.setProperty("--cols", n === 4 ? 2 : Math.min(n, 3));
  els.teams.classList.toggle("many", n > 3);
  els.teams.innerHTML = S.teams.map((t, i) => {
    const active = i === S.cur && S.phase !== "end" && S.phase !== "setup";
    const topics = t.cats ? `${t.cats.length} ${t.cats.length === 1 ? "topic" : "topics"}` : "";
    return `<div class="team${active ? " active" : ""}${i === bumpIdx ? " bump" : ""}" style="${teamVars(i)}">
      ${active ? '<span class="playing">Playing</span>' : ""}
      <div class="team-top"><span class="avatar">${esc(initial(t.name))}</span>
        <div class="tinfo"><div class="tname">${esc(t.name)}</div><div class="tsub">${topics}${t.streak >= 2 ? ` · <span class="streak">${t.streak} in a row</span>` : ""}</div></div></div>
      <div class="tscore">${t.score}<small>pts</small></div>
      <div class="bar15">${Array.from({ length:FINISH_AT }, (_, k) => `<span class="seg ${t.results[k] || ""}"></span>`).join("")}</div>
    </div>`;
  }).join("");
}

function startTimer(left) {
  stopTimer(); pausedLeft = 0;
  endAt = performance.now() + (left == null ? TIME * 1000 : left); lastSec = -1;
  tickTimer(); timerId = setInterval(tickTimer, 100);
}
function stopTimer() { clearInterval(timerId); timerId = 0; }
function tickTimer() {
  const ms = Math.max(0, endAt - performance.now()), sec = Math.ceil(ms / 1000);
  els.timerBar.style.strokeDashoffset = RING * (1 - ms / (TIME * 1000));
  els.timer.classList.toggle("warn", sec <= 20 && sec > 10);
  els.timer.classList.toggle("danger", sec <= 10);
  if (sec !== lastSec) {
    lastSec = sec; els.timerNum.textContent = sec;
    if (sec <= 10 && sec > 0) sfx.tick(sec <= 5);
    if (sec === 10 && S.found.size === 0) setMood("nervous", pick(LINES.nervous));
  }
  if (ms <= 0) { stopTimer(); if (ON.role !== "guest") fail(null); } // a joined device waits for the host to call time
}

/* questions not seen on this device come first; the rest follow once a team's topics have all been played.
   The same fact (same question, same right answer) can appear with different wrong answers, so facts not seen
   yet come before another version of one already played. */
const FACT = new Map(BANK.map(q => [q.id, q.q + "\u0001" + q.c.map(i => q.a[i]).sort().join("\u0001")]));
function buildQueue(cats) {
  let seen = new Set(load(SEEN_KEY, []));
  const pool = BANK.filter(q => cats.includes(q.cat));
  let fresh = pool.filter(q => !seen.has(q.id));
  if (fresh.length < FINISH_AT * 3) {
    const keep = Array.from(seen).filter(id => !cats.includes(id.split(":")[0]));
    save(SEEN_KEY, keep);
    seen = new Set(keep);
    fresh = pool;
  }
  const seenFacts = new Set(Array.from(seen, id => FACT.get(id)));
  const firsts = [], repeats = [], taken = new Set();
  shuffle(fresh).forEach(q => {
    const f = FACT.get(q.id);
    if (seenFacts.has(f) || taken.has(f)) repeats.push(q); else { taken.add(f); firsts.push(q); }
  });
  return shuffle(repeats).concat(firsts); // draw() takes from the end, so new facts come first
}
function markSeen(id) {
  const seen = load(SEEN_KEY, []);
  seen.push(id);
  save(SEEN_KEY, seen);
}
// each team draws only from its own topics; S.used (facts) stops two teams getting the same question in one game
function draw(t) {
  for (let pass = 0; pass < 2; pass++) {
    while (t.queue.length) { const q = t.queue.pop(); if (!S.used.has(FACT.get(q.id))) return q; }
    t.queue = buildQueue(t.cats);
  }
  return pick(BANK.filter(q => t.cats.includes(q.cat)));
}

function showQuestion() {
  const t = S.teams[S.cur];
  const raw = draw(t);
  S.used.add(FACT.get(raw.id)); markSeen(raw.id);
  // shuffle answer order every time a question is shown
  const order = shuffle([0, 1, 2, 3]);
  S.q = { id:raw.id, cat:raw.cat, q:raw.q, a:order.map(i => raw.a[i]), c:order.map((i, k) => raw.c.includes(i) ? k : -1).filter(k => k >= 0) };
  S.found = new Set(); S.phase = "question";
  paintQuestion({ cat:S.q.cat, q:S.q.q, a:S.q.a, n:S.q.c.length });
  setMood("idle", pick(S.q.c.length > 1 ? LINES.multi : LINES.idle));
  renderTeams();
  startTimer();
  ON.qseq++;
  publish({ q:{ cat:S.q.cat, q:S.q.q, a:S.q.a, n:S.q.c.length, seq:ON.qseq }, found:[], wrong:-1, correct:[], fb:null, left:TIME * 1000, paused:false });
}
// draws a question (q: { cat, q, a, n = number of right answers }) for the team whose turn it is
function paintQuestion(q) {
  const t = S.teams[S.cur], cat = CAT[q.cat];
  els.metaCat.style.setProperty("--cc", cat.color);
  els.metaCat.style.setProperty("--cs", soft(cat.color, .12));
  els.metaCatIcon.innerHTML = svg(cat.icon);
  els.metaCatName.textContent = cat.name;
  els.stage.setAttribute("style", teamVars(S.cur));
  els.metaNum.textContent = `${t.name} · Question ${t.played + 1} of ${FINISH_AT}`;
  const multi = q.n > 1;
  els.metaHint.textContent = multi ? `Select all ${q.n} correct answers` : "One correct answer";
  els.metaHint.classList.toggle("multi", multi);
  els.question.textContent = q.q;
  els.answers.innerHTML = q.a.map((txt, i) =>
    `<button class="ans" type="button" id="ans-${i}" data-i="${i}"><span class="letter">${"ABCD"[i]}</span><span class="atext">${esc(txt)}</span></button>`).join("");
  els.feedback.hidden = true;
  els.stage.classList.remove("shake", "enter"); void els.stage.offsetWidth; els.stage.classList.add("enter");
  watchState();
}

function choose(i) {
  if (S.phase !== "question") return;
  const btn = els.answers.children[i];
  if (!btn || btn.disabled) return;
  if (S.q.c.includes(i)) {
    btn.classList.add("right"); btn.disabled = true; S.found.add(i);
    if (S.found.size === S.q.c.length) success(btn);
    else { sfx.partial(); setMood("happy", `Nice. ${S.q.c.length - S.found.size} more to find.`); publish({ found:Array.from(S.found) }); }
  } else fail(i);
}

function lockAnswers() {
  [...els.answers.children].forEach(b => { b.disabled = true; if (!b.classList.contains("right") && !b.classList.contains("wrong")) b.classList.add("dim"); });
}
function findNext(from) {
  const n = S.teams.length;
  for (let k = 0; k < n; k++) { const i = (from + k) % n; if (S.teams[i].played < FINISH_AT) return i; }
  return null;
}
// the game ends as soon as any team has played 15 questions
function decideNext(t, keepTurn) {
  if (t.played >= FINISH_AT) return null;
  return keepTurn ? S.cur : findNext(S.cur + 1);
}

function success(btn) {
  stopTimer(); S.phase = "reveal";
  const t = S.teams[S.cur];
  t.score += POINTS; t.streak++; t.results[t.played] = "ok"; t.played++;
  lockAnswers(); sfx.correct();
  const r = btn.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 90);
  S.next = decideNext(t, true);
  const msg = S.next === null ? `+${POINTS} points. ${t.name} has played ${FINISH_AT} questions — that ends the game!` : `+${POINTS} points. ${t.name} keeps the turn.`;
  setMood("happy", t.streak >= 3 ? `${t.streak} in a row! Unstoppable.` : pick(LINES.happy));
  const fb = { kind:"good", title:pick(["Correct", "Nailed it", "Spot on", "That’s right"]), msg, label:nextLabel() };
  showFeedback(fb);
  renderTeams(S.cur);
  revealed({ fb, found:Array.from(S.found), correct:S.q.c, wrong:-1 });
}

function fail(i) {
  stopTimer(); S.phase = "reveal";
  const t = S.teams[S.cur];
  t.streak = 0; t.results[t.played] = "no"; t.played++;
  showWrong(i, S.q.c);
  if (i === null) { sfx.timeout(); setMood("shocked", pick(LINES.timeout)); } else { sfx.wrong(); setMood("sad", pick(LINES.sad)); }
  S.next = decideNext(t, false);
  const msg = S.next === null ? `${t.name} has played ${FINISH_AT} questions — that ends the game.` : `Turn passes to ${S.teams[S.next].name}.`;
  const fb = { kind:"bad", title:i === null ? "Time’s up" : pick(["Wrong", "Not quite", "Nope", "Oops"]), msg, label:nextLabel() };
  showFeedback(fb);
  renderTeams();
  revealed({ fb, found:Array.from(S.found), correct:S.q.c, wrong:i === null ? -1 : i });
}
// marks the wrong pick (i, or null when time ran out), then shows the right answers c
function showWrong(i, c) {
  if (i !== null && i >= 0 && els.answers.children[i]) els.answers.children[i].classList.add("wrong");
  lockAnswers();
  setTimeout(() => c.forEach(k => { const b = els.answers.children[k]; if (b && !b.classList.contains("right")) { b.classList.remove("dim"); b.classList.add("right"); } }), i === null || i < 0 ? 300 : 900);
  els.stage.classList.remove("shake"); void els.stage.offsetWidth; els.stage.classList.add("shake");
}
const nextLabel = () => S.next === null ? "See results" : S.next === S.cur ? "Next question" : `Hand over to ${S.teams[S.next].name}`;

function showFeedback(fb) {
  els.feedback.className = "feedback " + fb.kind; els.feedback.hidden = false;
  els.fbIcon.innerHTML = fb.kind === "good" ? ICON_OK : ICON_NO;
  els.fbTitle.textContent = fb.title; els.fbMsg.textContent = fb.msg;
  els.next.textContent = fb.label;
  els.next.hidden = !canNext();
  setTimeout(() => { if (S.phase === "reveal" && !els.next.hidden) els.next.focus({ preventScroll:true }); }, 50);
}

function proceed() {
  if (S.phase !== "reveal") return;
  if (ON.role === "guest") { if (canNext()) { sfx.pop(); act("next"); els.next.disabled = true; } return; }
  clearTimeout(ON.autoNext);
  sfx.pop();
  if (S.next === null) return endGame();
  if (S.next !== S.cur) { S.cur = S.next; showTurn("Next up"); } else showQuestion();
}

function showTurn(pre) {
  S.phase = "banner"; renderTeams();
  const t = S.teams[S.cur];
  els.turnPre.textContent = pre; els.turnName.textContent = t.name; els.turnAvatar.textContent = initial(t.name);
  els.turnCard.setAttribute("style", teamVars(S.cur));
  els.turnSub.textContent = turnSub();
  els.turn.hidden = false; sfx.whistle();
  clearTimeout(bannerId);
  bannerId = setTimeout(() => { els.turn.hidden = true; showQuestion(); }, 1700);
  publish({ pre, q:null, fb:null });
}

function endGame() {
  S.phase = "end"; stopTimer(); renderTeams();
  showResults();
  publish({});
}
function showResults() {
  const ranked = S.teams.map((t, i) => Object.assign({}, t, { i })).sort((a, b) => b.score - a.score);
  const top = ranked.filter(t => t.score === ranked[0].score);
  els.endTitle.textContent = top.length === 1 ? `${top[0].name} wins` : top.length === 2 ? `${top[0].name} & ${top[1].name} tie` : top.length === S.teams.length ? "Everyone ties" : `${top.length}-way tie`;
  els.endSub.textContent = ranked[0].score === 0 ? "Zero points all round. The host is speechless." : pick(LINES.party);
  let rank = 0, prev = null;
  els.podium.innerHTML = ranked.map((t, k) => {
    if (t.score !== prev) { rank = k + 1; prev = t.score; }
    const right = t.results.filter(r => r === "ok").length;
    return `<li style="${teamVars(t.i)}"><span class="rank">${rank}</span><span class="pname">${esc(t.name)} <small>· ${right}/${t.played} right</small></span><span class="pscore">${t.score}</span></li>`;
  }).join("");
  els.end.hidden = false;
  setMood("party", pick(LINES.party));
  sfx.win();
  [0, 400, 900].forEach(d => setTimeout(() => confetti(innerWidth * (.2 + Math.random() * .6), innerHeight * .35, 120, 1.4), d));
}

/* ---------- setup: number of teams, then each team's name, colour and topics ---------- */
const allIds = CATS.map(c => c.id);
const defaultTeam = i => ({ name:"Team " + PALETTE[i].name, color:PALETTE[i].hex, cats:[] });
// setup keeps all six slots, so lowering the team count and raising it again doesn't lose anything
let setup = { count:3, teams:[] };
function loadSetup() {
  const p = load(PREFS_KEY, {});
  const saved = Array.isArray(p.teams) ? p.teams : [];
  setup = {
    count:Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, p.count || 3)),
    teams:Array.from({ length:MAX_TEAMS }, (_, i) => {
      const d = defaultTeam(i), s = saved[i] || {};
      // names and colours are remembered; topics start empty, so every team picks its own
      return { name:s.name || d.name, color:/^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color.toLowerCase() : d.color, cats:new Set() };
    })
  };
}
function saveSetup() {
  if (JOIN) return; // a joined device's own team is saved in the online game, not here
  save(PREFS_KEY, { count:setup.count, teams:setup.teams.map(t => ({ name:t.name, color:t.color })) });
}

// when hosting, teams on other devices take places too (6 teams at most)
const localMax = () => Math.max(MIN_TEAMS, MAX_TEAMS - (ON.role === "host" ? remoteTeams().length : 0));
function renderCount() {
  $("team-count").innerHTML = Array.from({ length:MAX_TEAMS - MIN_TEAMS + 1 }, (_, k) => {
    const n = MIN_TEAMS + k, off = n > localMax() && n !== setup.count;
    return `<button type="button" class="step" role="radio" data-count="${n}" aria-checked="${n === setup.count}"${off ? ` disabled title="The other devices’ teams fill the rest"` : ""}>${n}</button>`;
  }).join("");
}
function renderSetup() {
  renderCount();
  els.teamSetup.innerHTML = setup.teams.slice(0, setup.count).map((t, i) => `
    <section class="tcard" id="tcard-${i}" style="${colorVars(t.color)}">
      <div class="tcard-head">
        <span class="avatar" id="setup-avatar-${i}" aria-hidden="true">${esc(initial(t.name))}</span>
        <div class="field">
          <label for="team-name-${i}">${JOIN ? "Your team" : "Team " + (i + 1)}</label>
          <input type="text" id="team-name-${i}" data-team="${i}" maxlength="20" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Team ${i + 1}" value="${esc(t.name)}">
        </div>
      </div>
      <div class="tcard-body">
        <span class="label">Colour</span>
        <div class="swatches" id="swatches-${i}">${swatchesHtml(i)}</div>
        <div class="tcard-row">
          <span class="label">Question topics</span>
          <span class="links"><button type="button" class="link-btn" data-team="${i}" data-all="1">All</button><button type="button" class="link-btn" data-team="${i}" data-all="0">None</button></span>
        </div>
        <div class="chips">${CATS.map(c => `<button type="button" class="chip" data-team="${i}" data-cat="${c.id}" aria-pressed="${t.cats.has(c.id)}" title="${c.name}"><span class="ci">${svg(c.icon)}</span>${c.name}</button>`).join("")}</div>
        <div class="tcount" id="tcount-${i}"></div>
      </div>
    </section>`).join("");
  for (let i = 0; i < setup.count; i++) updateTeamCount(i);
  updateSummary();
}
function swatchesHtml(i) {
  const t = setup.teams[i];
  const takenBy = hex => setup.teams.slice(0, setup.count).findIndex((o, j) => j !== i && o.color === hex);
  const custom = !colorName(t.color), room = JOIN ? takenColors() : new Set();
  return PALETTE.map(p => {
    if (room.has(p.hex)) return `<button type="button" class="sw taken" disabled title="${p.name} (another team in this game)" aria-label="${p.name}, used by another team" style="--sw:${p.hex}"></button>`;
    const other = takenBy(p.hex);
    const title = other >= 0 ? `${p.name} (used by ${setup.teams[other].name} — tap to swap)` : p.name;
    return `<button type="button" class="sw${other >= 0 ? " taken" : ""}" data-team="${i}" data-color="${p.hex}" aria-pressed="${t.color === p.hex}" title="${esc(title)}" aria-label="${esc(title)}" style="--sw:${p.hex}"></button>`;
  }).join("") +
    `<label class="sw custom" title="Custom colour" style="--sw:${custom ? t.color : "transparent"}" aria-pressed="${custom}"><input type="color" data-team="${i}" value="${t.color}" aria-label="Custom colour for team ${i + 1}"></label>`;
}
function refreshColors() {
  for (let i = 0; i < setup.count; i++) {
    $("tcard-" + i).setAttribute("style", colorVars(setup.teams[i].color));
    // keep the custom colour picker element alive while it is open
    const picker = document.activeElement && document.activeElement.type === "color" && +document.activeElement.dataset.team === i;
    if (!picker) $("swatches-" + i).innerHTML = swatchesHtml(i);
  }
}
// picking a colour another team already has swaps the two teams' colours; default names follow their colour
function setColor(i, hex) {
  const t = setup.teams[i], old = t.color;
  if (old === hex || (JOIN && takenColors().has(hex))) return;
  const other = setup.teams.slice(0, setup.count).findIndex((o, j) => j !== i && o.color === hex);
  if (other >= 0) { setup.teams[other].color = old; renameIfDefault(other, hex, old); }
  t.color = hex; renameIfDefault(i, old, hex);
  refreshColors();
}
function renameIfDefault(i, oldHex, newHex) {
  const t = setup.teams[i], oldName = colorName(oldHex), newName = colorName(newHex);
  if (oldName && newName && t.name === "Team " + oldName) {
    t.name = "Team " + newName;
    const input = $("team-name-" + i); if (input) input.value = t.name;
    const av = $("setup-avatar-" + i); if (av) av.textContent = initial(t.name);
  }
}
function updateTeamCount(i) {
  const cats = Array.from(setup.teams[i].cats), n = cats.reduce((s, c) => s + (COUNT[c] || 0), 0), el = $("tcount-" + i);
  el.classList.toggle("warn", !cats.length);
  el.textContent = cats.length ? `${cats.length} ${cats.length === 1 ? "topic" : "topics"} · ${fmt(n)} questions` : "Pick at least one topic";
}
const teamName = i => setup.teams[i].name.trim() || `Team ${i + 1}`;
function updateSummary() {
  const live = setup.teams.slice(0, setup.count);
  const missing = live.map((t, i) => i).filter(i => !live[i].cats.size);
  els.summary.classList.toggle("warn", missing.length > 0);
  const total = setup.count + (ON.role === "host" ? Math.min(remoteTeams().length, MAX_TEAMS - setup.count) : 0), online = total - setup.count;
  els.summary.textContent = JOIN
    ? (missing.length ? "Pick at least one topic for your team." : "Your team is ready. The host starts the game for everyone.")
    : missing.length ? `${missing.map(teamName).join(", ")} ${missing.length === 1 ? "needs" : "need"} at least one topic.`
    : `${total} ${total === 1 ? "team" : "teams"} ready${online ? ` (${online} on other ${online === 1 ? "device" : "devices"})` : ""}. Each team picks its own topics.`;
  els.start.disabled = missing.length > 0;
  if (ON.role === "host") { clearTimeout(ON.lobbyTimer); ON.lobbyTimer = setTimeout(publishLobby, 700); }
}

$("team-count").addEventListener("click", e => {
  const b = e.target.closest(".step"); if (!b || b.disabled) return;
  setup.count = +b.dataset.count; sfx.toggle(true); renderSetup();
});
// a picked topic blinks gold three times
function flash(el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
els.teamSetup.addEventListener("animationend", e => { if (e.target.classList.contains("chip")) e.target.classList.remove("flash"); });
els.teamSetup.addEventListener("click", e => {
  const chip = e.target.closest(".chip"), link = e.target.closest(".link-btn"), sw = e.target.closest("button.sw");
  if (sw) { setColor(+sw.dataset.team, sw.dataset.color); sfx.toggle(true); return; }
  if (chip) {
    const t = setup.teams[+chip.dataset.team], id = chip.dataset.cat, on = !t.cats.has(id);
    if (on) t.cats.add(id); else t.cats.delete(id);
    chip.setAttribute("aria-pressed", String(on)); sfx.toggle(on);
    if (on) flash(chip);
  } else if (link) {
    const i = +link.dataset.team, on = link.dataset.all === "1";
    setup.teams[i].cats = new Set(on ? allIds : []);
    els.teamSetup.querySelectorAll(`.chip[data-team="${i}"]`).forEach(c => { c.setAttribute("aria-pressed", String(on)); if (on) flash(c); });
    sfx.toggle(on);
  } else return;
  updateTeamCount(chip ? +chip.dataset.team : +link.dataset.team);
  updateSummary();
});
els.teamSetup.addEventListener("input", e => {
  const i = +e.target.dataset.team;
  if (e.target.type === "color") { setColor(i, e.target.value.toLowerCase()); return; }
  if (e.target.type === "text") { setup.teams[i].name = e.target.value; $("setup-avatar-" + i).textContent = initial(teamName(i)); updateSummary(); }
});
els.teamSetup.addEventListener("change", e => { if (e.target.type === "color") { e.target.blur(); refreshColors(); } });

function newGame() {
  if (JOIN) { saveOwnTeam(); return; }
  const live = setup.teams.slice(0, setup.count);
  if (live.some(t => !t.cats.size)) return;
  live.forEach((t, i) => { t.name = teamName(i); });
  saveSetup();
  S.teams = onlineTeams().map(t => ({ id:t.id, name:t.name, color:t.color, cats:t.cats, queue:buildQueue(t.cats), score:0, streak:0, played:0, results:[] }));
  S.used = new Set(); S.cur = 0; S.next = null;
  els.setup.hidden = true; els.end.hidden = true; document.body.classList.remove("in-setup");
  showTurn("First up");
}

function openSetup() {
  // the host quitting a game takes everyone back to the lobby, and that game's chat is deleted
  if (ON.role === "host" && S.phase !== "setup") { clearTimeout(ON.autoNext); backToLobby(); }
  stopTimer(); clearTimeout(bannerId); S.phase = "setup";
  els.turn.hidden = true; els.end.hidden = true;
  renderSetup(); els.setup.hidden = false; els.setup.scrollTop = 0;
  document.body.classList.add("in-setup"); // keeps the top bar (sound, account menu) on top of the setup page
  els.timer.classList.remove("warn", "danger");
}

/* ---------- accounts ---------- */
const A = {
  auth:$("auth"), splash:$("splash"), form:$("auth-form"), msg:$("auth-msg"), submit:$("auth-submit"),
  name:$("auth-name"), nameFld:$("name-fld"), email:$("auth-email"), pass:$("auth-pass"), forgot:$("forgot-btn"),
  google:$("google-btn"), apple:$("apple-btn"), guest:$("guest-btn"), note:$("auth-note"),
  user:$("user"), userBtn:$("user-btn"), userAvatar:$("user-avatar"), userName:$("user-name"),
  menu:$("user-menu"), menuName:$("menu-name"), menuEmail:$("menu-email")
};
let authMode = "signin", busy = false, lastUid = null;
function setMode(mode) {
  authMode = mode;
  document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-selected", String(t.dataset.mode === mode)));
  A.nameFld.hidden = mode !== "signup";
  A.forgot.hidden = mode !== "signin";
  A.submit.textContent = mode === "signup" ? "Create account" : "Sign in";
  A.pass.setAttribute("autocomplete", mode === "signup" ? "new-password" : "current-password");
  showMsg("");
}
function showMsg(text, ok) { A.msg.textContent = text || ""; A.msg.classList.toggle("ok", !!ok); }
async function run(btn, label, fn) {
  if (busy) return;
  busy = true; const old = btn.innerHTML; btn.disabled = true;
  if (label) btn.textContent = label;
  showMsg("");
  try { await fn(); }
  catch (err) { const m = HereAuth.message(err); if (m) showMsg(m); }
  finally { busy = false; btn.disabled = false; btn.innerHTML = old; }
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => setMode(t.dataset.mode)));
A.form.addEventListener("submit", e => {
  e.preventDefault();
  const email = A.email.value.trim(), pass = A.pass.value;
  if (!/^\S+@\S+\.\S+$/.test(email)) { showMsg("Enter a valid email address."); A.email.focus(); return; }
  if (pass.length < 6) { showMsg("Use a password with at least 6 characters."); A.pass.focus(); return; }
  run(A.submit, authMode === "signup" ? "Creating account…" : "Signing in…", () =>
    authMode === "signup" ? HereAuth.signUp(A.name.value.trim(), email, pass) : HereAuth.signIn(email, pass));
});
A.forgot.addEventListener("click", () => {
  const email = A.email.value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) { showMsg("Type your email above, then tap “Forgot password?” again."); A.email.focus(); return; }
  run(A.forgot, "Sending…", async () => { await HereAuth.resetPassword(email); showMsg(`We sent a password reset link to ${email}.`, true); });
});
A.google.addEventListener("click", () => run(A.google, "", () => HereAuth.google()));
A.apple.addEventListener("click", () => run(A.apple, "", () => HereAuth.apple()));
A.apple.hidden = !HereAuth.appleAvailable;
A.guest.addEventListener("click", () => run(A.guest, "Starting…", () => HereAuth.guest()));
if (!HereAuth.configured) A.note.textContent = "Email and Google sign-in switch on once the Firebase keys are added (see SETUP.md). Guests can play now — their teams stay on this device.";
else HereAuth.ready.then(ok => { if (!ok) A.note.textContent = HereAuth.message({ code: "app/start-failed" }); });

A.userBtn.addEventListener("click", e => {
  e.stopPropagation();
  const open = A.menu.hidden;
  if (!open) { closeMenu(); return; }
  showDelete(false); A.menu.hidden = false; A.userBtn.setAttribute("aria-expanded", "true");
});
document.addEventListener("click", e => { if (!A.menu.hidden && !A.user.contains(e.target)) closeMenu(); });
function closeMenu() { A.menu.hidden = true; A.userBtn.setAttribute("aria-expanded", "false"); showDelete(false); }
function showDelete(on) {
  $("menu-main").hidden = on; $("delete-confirm").hidden = !on; $("delete-msg").textContent = "";
  if (on) $("delete-cancel").focus();
}
$("signout-btn").addEventListener("click", () => { closeMenu(); HereAuth.signOut(); });
$("delete-btn").addEventListener("click", e => { e.stopPropagation(); showDelete(true); });
$("delete-cancel").addEventListener("click", e => { e.stopPropagation(); showDelete(false); });
$("delete-yes").addEventListener("click", async e => {
  e.stopPropagation();
  const btn = e.currentTarget, keys = [PREFS_KEY, SEEN_KEY];
  btn.disabled = true; btn.textContent = "Deleting…";
  try {
    if (!(await HereAuth.deleteAccount())) return; // they cancelled the confirmation sign-in
    keys.forEach(k => { try { localStorage.removeItem(k); } catch (_) {} });
    closeMenu();
  } catch (err) { $("delete-msg").textContent = HereAuth.message(err); }
  finally { btn.disabled = false; btn.textContent = "Delete"; }
});

HereAuth.onChange((user, err) => {
  A.splash.hidden = true;
  if (err) { const m = HereAuth.message(err); if (m) showMsg(m); }
  if (!user) {
    if (ON.role) leaveGame(true);
    lastUid = null;
    stopTimer(); clearTimeout(bannerId); S.phase = "setup";
    els.setup.hidden = true; els.turn.hidden = true; els.end.hidden = true; document.body.classList.remove("in-setup");
    A.user.hidden = true; A.pass.value = ""; setMode(authMode);
    A.auth.hidden = false;
    return;
  }
  PREFS_KEY = "hereiam.prefs." + user.uid; SEEN_KEY = "hereiam.seen." + user.uid;
  A.auth.hidden = true; A.user.hidden = false;
  const label = user.guest ? "Guest" : user.name;
  A.userName.textContent = label; A.userAvatar.textContent = initial(label);
  A.menuName.textContent = user.guest ? "Playing as a guest" : user.name;
  A.menuEmail.textContent = user.guest ? "Sign out to create an account" : user.email;
  $("delete-btn").textContent = user.guest ? "Delete guest data" : "Delete account";
  $("delete-text").textContent = user.guest
    ? "Forget this guest and the teams saved for it on this device? This can’t be undone."
    : "Delete your account and the teams saved with it? This can’t be undone.";
  if (user.uid === lastUid) return; // same person, e.g. their name was just saved
  lastUid = user.uid;
  if (!user.guest || HereAuth.firebaseUser) cleanupHosted(user.uid);
  loadSetup();
  S.teams = setup.teams.slice(0, setup.count).map(t => ({ name:t.name, color:t.color, score:0, streak:0, played:0, results:[] }));
  renderTeams(); openSetup();
});

/* ---------- online game: teams play together from different devices ----------
   rooms/{code}            the game: host uid, status (lobby / playing / ended) and the shared state of the game
   rooms/{code}/players    one document per device: name, team (−1 = watching) and its last tap (act)
   rooms/{code}/chat       the game's chat (chat.js)
   Every document carries expiresAt: after 12 hours nobody can open a game nobody ended, and the host's device
   deletes it the next time the app opens (cleanupHosted). */
const HOSTING_KEY = "hereiam.hosting.", ROOM_MS = 12 * 3600 * 1000, CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const L = {
  overlay:$("lobby"), join:$("lobby-join"), room:$("lobby-room"), close:$("lobby-close"), joinForm:$("join-form"), joinCode:$("join-code"),
  joinMsg:$("join-msg"), joinBtn:$("join-submit"), code:$("room-code"), help:$("lobby-help"), pick:$("team-pick"), players:$("players"),
  status:$("lobby-status"), start:$("lobby-start"), edit:$("lobby-edit"), leave:$("lobby-leave"), msg:$("lobby-msg"),
  own:$("lobby-own"), card:$("online-card"), sub:$("online-sub"), hostBtn:$("host-btn"), joinOpen:$("join-btn"), show:$("show-code-btn"), end:$("end-online-btn"),
  toast:$("toast")
};
const roomRef = () => ON.fs.doc(ON.db, "rooms", ON.code);
const playerRef = uid => ON.fs.doc(ON.db, "rooms", ON.code, "players", uid || ON.uid);
const expiry = () => ON.fs.Timestamp.fromMillis(Date.now() + ROOM_MS);
// each device plays for a team id ("" = watching): "h0"…"h5" are the host's teams, a uid is the team that device made
const myId = () => { const p = ON.players[ON.uid]; return p && typeof p.team === "string" ? p.team : ""; };
const myTeam = () => { const id = myId(); return id ? S.teams.findIndex(t => t.id === id) : -1; };
const guestsOn = ti => { const id = S.teams[ti] && S.teams[ti].id; return Object.keys(ON.players).some(uid => uid !== ON.uid && ON.players[uid].team === id); };
const joinedAt = p => (p.joinedAt && p.joinedAt.seconds) || 0;
// host: the teams other devices made for themselves (in the order they joined)
function remoteTeams() {
  return Object.entries(ON.players)
    .filter(([uid, p]) => uid !== ON.uid && p.own && p.team === uid)
    .sort((a, b) => joinedAt(a[1]) - joinedAt(b[1]))
    .map(([uid, p]) => {
      const name = String(p.own.name || "").trim().slice(0, 20), color = /^#[0-9a-f]{6}$/.test(p.own.color || "") ? p.own.color : PALETTE[0].hex;
      return { id:uid, name:!name || HereChat.breaksRules(name) ? "Team " + (colorName(color) || "Guest") : name, color, cats:(p.own.cats || []).filter(id => allIds.includes(id)) };
    })
    .filter(t => t.cats.length);
}
// every team in the game: this device's teams, then (when hosting) the other devices' teams, 6 at most, no two the same colour
function onlineTeams() {
  const local = setup.teams.slice(0, setup.count).map((t, i) => ({ id:"h" + i, name:teamName(i), color:t.color, cats:allIds.filter(id => t.cats.has(id)) }));
  const all = local.concat(ON.role === "host" ? remoteTeams() : []).slice(0, MAX_TEAMS), used = new Set();
  all.forEach(t => { if (used.has(t.color)) { const free = PALETTE.find(c => !used.has(c.hex)); if (free) t.color = free.hex; } used.add(t.color); });
  return all;
}
// who may answer on this device: anyone on one device; the current team's devices online
// (the host also answers for teams that have no device of their own)
function canAnswer() {
  if (ON.role === "guest") return myTeam() === S.cur;
  if (ON.role === "host") return myTeam() === S.cur || !guestsOn(S.cur);
  return true;
}
const canNext = () => ON.role !== "guest" || myTeam() === S.cur;
function turnSub() {
  if (!ON.role) return "You’re on.";
  return canAnswer() ? "You’re on." : ON.role === "host" && myTeam() < 0 ? "Answering on their device." : "Watch along — it’s their turn.";
}
// on devices that are only watching this turn, the answers are locked and the hint says who is answering
function watchState() {
  if (!ON.role || S.phase !== "question" && ON.role !== "guest") return;
  const mine = canAnswer();
  els.answers.classList.toggle("watching", !mine);
  if (!mine) els.metaHint.textContent = `${S.teams[S.cur].name} is answering`;
}
function tap(i) {
  if (S.phase !== "question" || !canAnswer()) return;
  if (ON.role === "guest") {
    const b = els.answers.children[i]; if (!b || b.disabled || b.classList.contains("pending")) return;
    b.classList.add("pending"); act("answer", i); return;
  }
  choose(i);
}
function act(type, i) {
  ON.actN = Math.max(ON.actN + 1, Date.now());
  ON.fs.updateDoc(playerRef(), { act:{ type, i:i == null ? -1 : i, q:ON.state && ON.state.q ? ON.state.q.seq : 0, n:ON.actN } })
    .catch(e => toast("Couldn’t reach the game (" + (e.code || "error") + ")."));
}
function toast(text) {
  L.toast.textContent = text; L.toast.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { L.toast.hidden = true; }, 4200);
}
const shareTeams = () => S.teams.map(t => ({ id:t.id || "", name:t.name, color:t.color, score:t.score, streak:t.streak, played:t.played, results:t.results.map(r => r || ""), ncats:(t.cats || []).length }));
const lobbyTeams = () => onlineTeams().map(t => ({ id:t.id, name:t.name, color:t.color, score:0, streak:0, played:0, results:[], ncats:t.cats.length }));

// host: share the current step of the game with every device
function publish(patch) {
  if (ON.role !== "host" || !ON.code) return;
  const st = Object.assign({
    status:S.phase === "end" ? "ended" : "playing", phase:S.phase, cur:S.cur, teams:shareTeams(),
    mood:els.mascot.getAttribute("data-mood") || "idle", line:els.bubble.textContent, seq:++ON.seq
  }, patch);
  ON.fs.updateDoc(roomRef(), st).catch(e => toast("The online game didn’t update (" + (e.code || "error") + ")."));
}
// host: after an answer, devices see the result; the game moves on by itself if nobody taps Next
function revealed(patch) {
  publish(Object.assign({ phase:"reveal" }, patch));
  if (ON.role === "host") { clearTimeout(ON.autoNext); const q = ON.qseq; ON.autoNext = setTimeout(() => { if (S.phase === "reveal" && ON.qseq === q) proceed(); }, 12000); }
}
function publishLobby() {
  if (ON.role !== "host" || S.phase !== "setup") return;
  ON.fs.updateDoc(roomRef(), { status:"lobby", phase:"lobby", teams:lobbyTeams(), q:null, fb:null, seq:++ON.seq }).catch(() => {});
}
// host: back to the lobby (players stay connected); the finished game's chat is deleted
function backToLobby() {
  S.phase = "setup";
  HereChat.clear();
  publishLobby();
  purgeChat(ON.code);
}
async function purgeChat(code, fs = ON.fs, db = ON.db) {
  if (!fs || !code) return;
  for (let k = 0; k < 20; k++) {
    const snap = await fs.getDocs(fs.query(fs.collection(db, "rooms", code, "chat"), fs.limit(200))).catch(() => null);
    if (!snap || !snap.size) return;
    await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref).catch(() => {})));
  }
}

// the host deletes a game with everything in it: devices are told first, then the chat, the players and the game go
async function deleteRoom(fs, db, code) {
  await fs.updateDoc(fs.doc(db, "rooms", code), { status:"closed", teams:[] }).catch(() => {});
  await purgeChat(code, fs, db);
  const snap = await fs.getDocs(fs.collection(db, "rooms", code, "players")).catch(() => null);
  if (snap) await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref).catch(() => {})));
  await fs.deleteDoc(fs.doc(db, "rooms", code)).catch(() => {});
}
// a game this device hosted but never ended (the app was closed or crashed) is deleted the next time it opens
async function cleanupHosted(uid) {
  let code = null; try { code = localStorage.getItem(HOSTING_KEY + uid); } catch (_) {}
  if (!code || ON.role) return;
  try {
    const { fs, db } = await HereAuth.firestore();
    if (ON.role || !HereAuth.firebaseUser || HereAuth.firebaseUser.uid !== uid) return;
    await deleteRoom(fs, db, code);
    localStorage.removeItem(HOSTING_KEY + uid);
  } catch (_) {}
}

async function hostGame() {
  const u = HereAuth.firebaseUser;
  if (!u) { toast("Online games need an online account. Sign out, then sign in or play as a guest while connected."); return; }
  L.hostBtn.disabled = true;
  try {
    Object.assign(ON, await HereAuth.firestore());
    ON.uid = u.uid; ON.role = "host"; ON.seq = 0; ON.qseq = 0; ON.players = {}; ON.lastAct = {}; ON.playersSeen = false;
    for (let tries = 0; ; tries++) {
      ON.code = Array.from({ length:6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
      try {
        await ON.fs.setDoc(roomRef(), { host:u.uid, status:"lobby", phase:"lobby", cur:0, seq:0, teams:lobbyTeams(), createdAt:ON.fs.serverTimestamp(), expiresAt:expiry() });
        break;
      } catch (e) { if (e.code !== "permission-denied" || tries >= 4) throw e; } // that code is taken: try another
    }
    if (setup.count > MAX_TEAMS - 1) { setup.count = MAX_TEAMS - 1; renderSetup(); } // keep a place for another device
    await ON.fs.setDoc(playerRef(), { name:HereChat.name(HereAuth.user), team:"h0", joinedAt:ON.fs.serverTimestamp(), expiresAt:expiry() });
    try { localStorage.setItem(HOSTING_KEY + u.uid, ON.code); } catch (_) {}
    listenPlayers();
    HereChat.setRoom(ON.code, true);
    openLobby();
  } catch (e) {
    ON.role = null; ON.code = null;
    toast(navigator.onLine === false ? "You’re offline. Online games need a connection." : "Couldn’t start an online game (" + (e.code || "error") + ").");
  } finally { L.hostBtn.disabled = false; }
}

async function joinGame(raw) {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const u = HereAuth.firebaseUser;
  L.joinMsg.textContent = "";
  if (!u) { L.joinMsg.textContent = "Online games need an online account. Sign out, then sign in or play as a guest while connected."; return; }
  if (code.length !== 6) { L.joinMsg.textContent = "Game codes have 6 letters and numbers."; return; }
  L.joinBtn.disabled = true; L.joinBtn.textContent = "Joining…";
  try {
    Object.assign(ON, await HereAuth.firestore());
    const snap = await ON.fs.getDoc(ON.fs.doc(ON.db, "rooms", code));
    if (!snap.exists()) { L.joinMsg.textContent = "There’s no game with that code. Check it on the host’s screen."; return; }
    if (snap.data().host === u.uid) { L.joinMsg.textContent = "That’s the game you’re hosting on this account — join from another account or device."; return; }
    ON.code = code; ON.uid = u.uid; ON.role = "guest"; ON.players = {}; ON.state = null; ON.actN = Date.now();
    await ON.fs.setDoc(playerRef(), { name:HereChat.name(HereAuth.user), team:"", joinedAt:ON.fs.serverTimestamp(), expiresAt:expiry() });
    listenPlayers();
    ON.unsubRoom = ON.fs.onSnapshot(roomRef(), s => {
      if (!s.exists()) { leaveGame(false, "The host ended the online game."); return; }
      applyState(s.data());
    }, () => leaveGame(false, "Lost the connection to the online game."));
    HereChat.setRoom(code, false);
    document.body.classList.add("online-guest"); $("restart-btn").textContent = "Leave game"; $("again-btn").textContent = "Leave game";
    // straight on to making their own team, while the game is still being set up and has room for one more
    const st = snap.data();
    if ((st.status === "lobby" || st.phase === "lobby") && (st.teams || []).length < MAX_TEAMS) { ON.state = st; openTeamEditor(); }
    else openLobby();
  } catch (e) {
    ON.role = null; ON.code = null;
    L.joinMsg.textContent = navigator.onLine === false ? "You’re offline. Joining needs a connection." : "Couldn’t join (" + (e.code || "error") + "). Try again.";
  } finally { L.joinBtn.disabled = false; L.joinBtn.textContent = "Join"; }
}

function listenPlayers() {
  ON.playersSeen = false;
  ON.unsubPlayers = ON.fs.onSnapshot(ON.fs.collection(ON.db, "rooms", ON.code, "players"), snap => {
    const first = !ON.playersSeen; ON.playersSeen = true;
    ON.players = {};
    snap.docs.forEach(d => { ON.players[d.id] = d.data(); });
    if (ON.role === "host") snap.docs.forEach(d => {
      const p = d.data(), a = p.act;
      if (!a || d.id === ON.uid || !(a.n > (ON.lastAct[d.id] || 0))) return;
      ON.lastAct[d.id] = a.n;
      if (!first) hostAction(p, a);
    });
    if (ON.role === "guest" && !ON.players[ON.uid]) { leaveGame(false, "You were removed from the online game."); return; }
    if (ON.role === "host" && S.phase === "setup") { renderCount(); updateSummary(); } // other devices' teams are in the lobby
    renderLobby();
    if (S.phase === "question") watchState();
  }, () => {});
}
// host: a tap from another device counts only for the team whose turn it is, and only for the current question
function hostAction(p, a) {
  if (!S.teams[S.cur] || p.team !== S.teams[S.cur].id) return;
  if (a.type === "answer" && S.phase === "question" && a.q === ON.qseq && Number.isInteger(a.i) && a.i >= 0 && a.i < 4) choose(a.i);
  else if (a.type === "next" && S.phase === "reveal" && a.q === ON.qseq) proceed();
}

// guest: show the host's game exactly as it is now
function applyState(st) {
  const prev = ON.state; ON.state = st;
  S.teams = (st.teams || []).map(t => Object.assign({}, t, { cats:new Array(t.ncats || 0), results:t.results || [] }));
  S.cur = st.cur || 0;
  if (st.status === "closed") { leaveGame(false, "The host ended the online game."); return; }
  if (st.status === "lobby" || st.phase === "lobby") {
    if (prev && prev.status !== "lobby" && prev.phase !== "lobby") HereChat.clear(); // that game is over: its chat goes
    stopTimer(); clearTimeout(bannerId);
    S.phase = "setup"; els.turn.hidden = true; els.end.hidden = true;
    renderTeams();
    if (JOIN) {
      // another team took this colour meanwhile: move to a free one
      const t = setup.teams[0], taken = takenColors();
      if (taken.has(t.color)) { const free = PALETTE.find(c => !taken.has(c.hex)); if (free) { const old = t.color; t.color = free.hex; renameIfDefault(0, old, free.hex); } }
      refreshColors(); renderLobby();
    } else openLobby();
    return;
  }
  if (JOIN) { closeTeamEditor(); toast("The host started the game — you’re watching this one."); }
  if (ON.lobbyOpen && prev && (prev.status === "lobby" || prev.phase === "lobby")) closeLobby(); // the host started the game
  els.setup.hidden = true; document.body.classList.remove("in-setup");
  const newQ = st.q && (!prev || !prev.q || prev.q.seq !== st.q.seq);
  if (st.line && (!prev || prev.line !== st.line)) setMood(st.mood || "idle", st.line);
  if (st.phase === "banner") {
    stopTimer(); els.end.hidden = true;
    if (!prev || prev.phase !== "banner" || prev.cur !== st.cur) {
      S.phase = "banner";
      const t = S.teams[S.cur];
      els.turnPre.textContent = st.pre || "Next up"; els.turnName.textContent = t.name; els.turnAvatar.textContent = initial(t.name);
      els.turnCard.setAttribute("style", teamVars(S.cur)); els.turnSub.textContent = turnSub();
      els.turn.hidden = false; sfx.whistle();
    }
    S.phase = "banner"; renderTeams();
  } else if (st.phase === "question" && st.q) {
    els.turn.hidden = true; els.end.hidden = true;
    S.phase = "question";
    if (newQ || !prev || prev.phase !== "question") { paintQuestion(st.q); startTimer(st.left); }
    const before = prev && !newQ ? (prev.found || []).length : 0;
    (st.found || []).forEach(k => { const b = els.answers.children[k]; if (b) { b.classList.add("right"); b.disabled = true; } });
    if ((st.found || []).length > before) sfx.partial();
    [...els.answers.children].forEach(b => b.classList.remove("pending"));
    if (st.paused) { stopTimer(); endAt = performance.now() + (st.left || 0); tickTimer(); stopTimer(); }
    else if (prev && prev.paused && !newQ) startTimer(st.left);
    watchState(); renderTeams();
  } else if (st.phase === "reveal" && st.q && st.fb) {
    els.turn.hidden = true; els.end.hidden = true;
    const first = newQ || !prev || prev.phase !== "reveal";
    if (newQ || !prev || !prev.q || prev.phase === "banner") paintQuestion(st.q);
    S.phase = "reveal"; stopTimer();
    if (first) {
      [...els.answers.children].forEach(b => b.classList.remove("pending"));
      (st.found || []).forEach(k => { const b = els.answers.children[k]; if (b) b.classList.add("right"); });
      if (st.fb.kind === "good") {
        lockAnswers(); sfx.correct();
        const b = els.answers.children[(st.found || [])[0]];
        if (b) { const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 90); }
      } else {
        showWrong(st.wrong >= 0 ? st.wrong : null, st.correct || []);
        if (st.wrong >= 0) sfx.wrong(); else sfx.timeout();
      }
      els.next.disabled = false;
      showFeedback(st.fb);
      renderTeams(st.fb.kind === "good" ? S.cur : -1);
    }
  } else if (st.phase === "end") {
    stopTimer(); els.turn.hidden = true;
    if (!prev || prev.phase !== "end") { S.phase = "end"; renderTeams(); showResults(); }
  }
}

// a joined device makes its own team on the setup page: name, colour and its own topics (the device's own setup comes back after)
const takenColors = () => new Set(((ON.state && ON.state.teams) || []).filter(t => t.id !== ON.uid).map(t => t.color));
const SETUP_TEXT = { title:$("setup-title").textContent, sub:$("setup-sub").textContent };
function openTeamEditor() {
  if (ON.role !== "guest") return;
  const p = ON.players[ON.uid] || {}, own = p.own, taken = takenColors();
  const color = own && !taken.has(own.color) ? own.color : (PALETTE.find(c => !taken.has(c.hex)) || PALETTE[0]).hex;
  if (!JOIN) JOIN = { saved:setup };
  setup = { count:1, teams:[{ name:own ? own.name : "Team " + colorName(color), color, cats:new Set(own ? (own.cats || []).filter(id => allIds.includes(id)) : []) }] };
  document.body.classList.add("join-mode", "in-setup");
  $("setup-title").textContent = "Your team in game " + ON.code;
  $("setup-sub").textContent = "Pick your team’s name, colour and your own topics. Up to 6 teams play together, each on its own phone or tablet.";
  els.start.textContent = own && p.team === ON.uid ? "Save my team" : "Join with this team";
  closeLobby(); renderSetup(); els.setup.hidden = false; els.setup.scrollTop = 0;
}
function closeTeamEditor() {
  if (!JOIN) return;
  setup = JOIN.saved; JOIN = null;
  document.body.classList.remove("join-mode");
  $("setup-title").textContent = SETUP_TEXT.title; $("setup-sub").textContent = SETUP_TEXT.sub;
  els.start.textContent = "Start game";
  renderSetup();
}
async function saveOwnTeam() {
  const t = setup.teams[0], name = teamName(0).slice(0, 20);
  if (!t.cats.size || ON.role !== "guest") return;
  if (HereChat.breaksRules(name)) { toast("Please pick a friendlier team name."); $("team-name-0").focus(); return; }
  const own = { name, color:t.color, cats:allIds.filter(id => t.cats.has(id)) };
  els.start.disabled = true;
  try {
    await ON.fs.updateDoc(playerRef(), { own, team:ON.uid });
    ON.players[ON.uid] = Object.assign({}, ON.players[ON.uid], { own, team:ON.uid });
    closeTeamEditor(); els.setup.hidden = true; document.body.classList.remove("in-setup");
    sfx.honk(); openLobby();
  } catch (e) { toast("Couldn’t save your team (" + (e.code || "error") + "). Try again."); }
  finally { els.start.disabled = false; }
}

// lobby: the game code, who has joined, and which team each device plays for
function openLobby() { ON.lobbyOpen = true; L.overlay.hidden = false; document.body.classList.add("lobby-open"); L.join.hidden = !!ON.role; L.room.hidden = !ON.role; renderLobby(); }
function closeLobby() { ON.lobbyOpen = false; L.overlay.hidden = true; document.body.classList.remove("lobby-open"); }
function renderLobby() {
  renderOnlineCard();
  if (!ON.role || !ON.lobbyOpen) return;
  const host = ON.role === "host", st = ON.state;
  const teams = host ? lobbyTeams() : (st && st.teams) || [];
  const mine = myId(), playing = !host && st && st.status !== "lobby" && st.phase !== "lobby";
  const ownWaiting = !host && mine === ON.uid && !teams.some(t => t.id === ON.uid); // made a team, but the game is full
  L.code.textContent = ON.code;
  L.help.textContent = host ? "On the other phones or tablets: open It’s My Turn, tap “Join a game”, enter this code and make a team (up to 6 teams)."
    : mine === ON.uid && !ownWaiting ? "You’re in with your own team. You can also play for another team instead." : "You’re in. Make your own team, or pick a team to play for.";
  L.pick.innerHTML = teams.map(t => `<button type="button" class="tpick" data-team="${esc(t.id || "")}" aria-pressed="${!!mine && mine === t.id}" style="${colorVars(t.color)}"><span class="avatar sm">${esc(initial(t.name))}</span>${esc(t.name)}${t.id === ON.uid ? " (yours)" : ""}</button>`).join("") +
    `<button type="button" class="tpick watch" data-team="" aria-pressed="${!mine}">${host ? "Just host" : "Just watch"}</button>`;
  const list = Object.entries(ON.players).sort((a, b) => joinedAt(a[1]) - joinedAt(b[1]));
  const hostUid = host ? ON.uid : null;
  L.players.innerHTML = list.map(([uid, p]) => {
    const t = teams.find(x => x.id && x.id === p.team);
    return `<li><span class="pdot" style="${t ? colorVars(t.color) : ""}"></span><b>${esc(p.name)}${uid === ON.uid ? " (you)" : ""}</b><span>${t ? esc(t.name) : "Watching"}${uid === hostUid ? " · host" : ""}</span></li>`;
  }).join("");
  const others = list.length - 1;
  L.status.textContent = host
    ? `${teams.length} of ${MAX_TEAMS} teams. ` + (others ? `${others} ${others === 1 ? "device has" : "devices have"} joined.` : "Waiting for the other devices to join…") + " Teams without a device are played on this screen."
    : ownWaiting ? `This game already has ${MAX_TEAMS} teams — pick one of them to play for.`
    : playing ? "The game is on." : `${teams.length} of ${MAX_TEAMS} teams. Waiting for the host to start the game…`;
  L.own.hidden = host || playing || (teams.length >= MAX_TEAMS && mine !== ON.uid);
  L.own.textContent = teams.some(t => t.id === ON.uid) ? "Edit my team" : "Make my own team";
  L.start.hidden = !host && !playing;
  L.start.textContent = host ? "Start game" : "Go to the game";
  L.edit.hidden = !host;
  L.leave.textContent = host ? "End online game" : "Leave game";
  L.close.hidden = !host;
}
function renderOnlineCard() {
  const hosting = ON.role === "host";
  L.hostBtn.hidden = L.joinOpen.hidden = hosting;
  L.show.hidden = L.end.hidden = !hosting;
  const n = Object.keys(ON.players).length - 1, r = hosting ? remoteTeams().length : 0;
  L.sub.textContent = hosting
    ? `Online game ${ON.code} · ${n > 0 ? n + (n === 1 ? " device" : " devices") + " joined" : "no other devices yet"}${r ? `, ${r} ${r === 1 ? "team" : "teams"} of their own` : ""}. “Start game” starts it on every device.`
    : "Host the game here, and the other teams join from their own phones or tablets.";
}
async function setMyTeam(id) {
  if (!ON.role) return;
  sfx.toggle(true);
  if (ON.players[ON.uid]) ON.players[ON.uid].team = id;
  renderLobby();
  try { await ON.fs.updateDoc(playerRef(), { team:id }); } catch (e) { toast("Couldn’t change team (" + (e.code || "error") + ")."); }
}

// leaving: a guest removes itself; the host ending the game deletes the game, its players and its chat
async function leaveGame(quiet, notice) {
  const role = ON.role, code = ON.code, uid = ON.uid, fs = ON.fs, db = ON.db;
  if (!role) return;
  if (ON.unsubRoom) ON.unsubRoom(); if (ON.unsubPlayers) ON.unsubPlayers();
  clearTimeout(ON.autoNext); clearTimeout(ON.lobbyTimer);
  Object.assign(ON, { role:null, code:null, players:{}, lastAct:{}, state:null, unsubRoom:null, unsubPlayers:null });
  closeTeamEditor();
  HereChat.setRoom(null);
  document.body.classList.remove("online-guest"); $("restart-btn").textContent = "New game"; $("again-btn").textContent = "Play again";
  if (role === "guest") { S.teams = setup.teams.slice(0, setup.count).map(t => ({ name:t.name, color:t.color, score:0, streak:0, played:0, results:[] })); renderTeams(); }
  els.answers.classList.remove("watching"); els.next.hidden = false; els.next.disabled = false;
  closeLobby();
  if (notice) toast(notice);
  if (role === "guest") fs.deleteDoc(fs.doc(db, "rooms", code, "players", uid)).catch(() => {});
  else {
    try { localStorage.removeItem(HOSTING_KEY + uid); } catch (_) {}
    await deleteRoom(fs, db, code);
  }
  if (!quiet && S.phase !== "setup") { S.phase = "ended"; openSetup(); }
  else if (!quiet && role === "guest") openSetup();
  renderOnlineCard();
}

L.hostBtn.addEventListener("click", () => { sfx.pop(); hostGame(); });
L.joinOpen.addEventListener("click", () => { sfx.pop(); openLobby(); L.joinMsg.textContent = ""; setTimeout(() => L.joinCode.focus(), 50); });
L.show.addEventListener("click", () => { sfx.pop(); openLobby(); });
L.end.addEventListener("click", () => { sfx.pop(); leaveGame(); });
L.close.addEventListener("click", () => { sfx.pop(); closeLobby(); if (ON.role === "host" && S.phase !== "setup") openSetup(); });
L.joinForm.addEventListener("submit", e => { e.preventDefault(); joinGame(L.joinCode.value); });
L.joinCode.addEventListener("input", () => { L.joinCode.value = L.joinCode.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); });
L.pick.addEventListener("click", e => { const b = e.target.closest(".tpick"); if (b) setMyTeam(b.dataset.team); });
L.own.addEventListener("click", () => { sfx.pop(); openTeamEditor(); });
$("join-other-btn").addEventListener("click", () => { sfx.pop(); closeTeamEditor(); els.setup.hidden = true; document.body.classList.remove("in-setup"); openLobby(); });
L.start.addEventListener("click", () => {
  sfx.pop();
  if (ON.role === "guest") { closeLobby(); if (ON.state) { const st = ON.state; ON.state = null; applyState(st); } return; }
  if (setup.teams.slice(0, setup.count).some(t => !t.cats.size)) { closeLobby(); updateSummary(); toast("Pick the topics for the teams on this device first."); return; }
  closeLobby(); audio(); sfx.honk(); newGame();
});
L.edit.addEventListener("click", () => { sfx.pop(); closeLobby(); });
L.leave.addEventListener("click", () => { sfx.pop(); leaveGame(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && ON.lobbyOpen && (!ON.role || ON.role === "host")) { closeLobby(); } });

/* ---------- wiring ---------- */
$("setup-form").addEventListener("submit", e => { e.preventDefault(); audio(); sfx.honk(); newGame(); });
els.answers.addEventListener("click", e => { const b = e.target.closest(".ans"); if (b) tap(+b.dataset.i); });
els.next.addEventListener("click", proceed);
$("again-btn").addEventListener("click", () => { sfx.pop(); if (ON.role === "guest") leaveGame(); else openSetup(); });
$("restart-btn").addEventListener("click", () => { sfx.pop(); if (ON.role === "guest") leaveGame(); else openSetup(); });
$("mute-btn").addEventListener("click", e => {
  muted = !muted;
  e.currentTarget.setAttribute("aria-pressed", String(muted));
  e.currentTarget.setAttribute("aria-label", muted ? "Sound off" : "Sound on");
  $("wave").style.display = muted ? "none" : "";
  if (!muted) { audio(); sfx.pop(); }
});
document.addEventListener("keydown", e => {
  if (e.target.matches("input")) return;
  if (e.key === "Escape" && !A.menu.hidden) { A.menu.hidden = true; A.userBtn.setAttribute("aria-expanded", "false"); return; }
  if (S.phase === "question") {
    const k = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
    if (k >= 0 && e.key.length === 1) { e.preventDefault(); tap(k); }
  } else if (S.phase === "reveal" && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault(); proceed();
  }
});

// a sample question behind the setup page
const sample = BANK[0], sc = CAT[sample.cat];
els.metaCat.style.setProperty("--cc", sc.color); els.metaCat.style.setProperty("--cs", soft(sc.color, .12));
els.metaCatIcon.innerHTML = svg(sc.icon); els.metaCatName.textContent = sc.name;
els.question.textContent = sample.q;
els.answers.innerHTML = sample.a.map((txt, i) => `<button class="ans" type="button" disabled><span class="letter">${"ABCD"[i]}</span><span class="atext">${esc(txt)}</span></button>`).join("");
})();
