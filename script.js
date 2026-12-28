(() => {
const TIME = 40, FINISH_AT = 15, POINTS = 100;
// player colours on offer; players can also pick any custom colour
const PALETTE = [
  { name:"Green",  hex:"#228b22" }, { name:"Orange", hex:"#ff7a1a" }, { name:"Red",    hex:"#a4161a" },
  { name:"Blue",   hex:"#2f6bff" }, { name:"Purple", hex:"#8b5cf6" }, { name:"Gold",   hex:"#d4a017" },
  { name:"Teal",   hex:"#0fa3a3" }, { name:"Pink",   hex:"#e0457b" }, { name:"Silver", hex:"#9ea3ad" }
];
// saved per signed-in user, so each account (or guest) keeps its own name, colour and question history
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
const initial = name => (name.trim().replace(/^(team|player)\s+/i, "")[0] || "?").toUpperCase();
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

/* ---------- game state ----------
   S.teams holds the players: solo, just you; together, everyone in the game in the order they joined.
   Together, each device runs its own turns: it draws its question from its own topics and shares the question,
   the result and whose turn is next with everyone (rooms/{id}). The right answers stay on the answering device. */
const S = { teams:[], cur:0, phase:"setup", q:null, found:new Set(), next:null, used:new Set() };
// a game played together: its id, this device's uid, the latest shared state (st), this device's own topics and
// question queue (me), and the step of the turn this device is running (drove)
const ON = { id:null, uid:null, fs:null, db:null, ref:null, st:null, unsub:null, me:null, drove:0, starting:0, tick:0, busy:false, lobbyOpen:false, shownEnd:false };
const online = () => !!ON.id;
let timerId = 0, endAt = 0, lastSec = -1, bannerId = 0, pausedLeft = 0;

// Solo: pause the clock if the screen locks or the player switches apps, so nobody loses a question to a phone call.
// Together the clock keeps running for everyone.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && actx) audio();
  if (online()) return;
  if (document.hidden) {
    if (S.phase === "question" && timerId) { pausedLeft = Math.max(0, endAt - performance.now()); stopTimer(); }
  } else if (S.phase === "question" && pausedLeft > 0) {
    endAt = performance.now() + pausedLeft; pausedLeft = 0;
    tickTimer(); timerId = setInterval(tickTimer, 100);
  }
});

function setMood(mood, line) {
  els.mascot.setAttribute("data-mood", mood);
  // restart one-shot animations
  els.mascot.style.animation = "none"; void els.mascot.getBoundingClientRect(); els.mascot.style.animation = "";
  if (line) { els.bubble.textContent = line; els.bubble.style.animation = "none"; void els.bubble.offsetWidth; els.bubble.style.animation = ""; }
}

function renderTeams(bumpIdx = -1) {
  const n = S.teams.length, crowd = n > 6;
  // on phones the scoreboard is a grid: 2×2 for four players, otherwise up to three per row; more than six scroll sideways
  els.teams.style.setProperty("--cols", n === 4 ? 2 : Math.min(n, 3));
  els.teams.classList.toggle("many", n > 3 && !crowd);
  els.teams.classList.toggle("crowd", crowd);
  els.teams.innerHTML = S.teams.map((t, i) => {
    const active = i === S.cur && S.phase !== "end" && S.phase !== "setup";
    const sub = t.left ? "Left the game" : t.away ? "Away" : t.cats ? `${t.cats.length} ${t.cats.length === 1 ? "topic" : "topics"}` : "";
    const you = online() && t.id === ON.uid ? " (you)" : "";
    return `<div class="team${active ? " active" : ""}${i === bumpIdx ? " bump" : ""}${t.away || t.left ? " away" : ""}" style="${teamVars(i)}">
      ${active ? '<span class="playing">Playing</span>' : ""}
      <div class="team-top"><span class="avatar">${esc(initial(t.name))}</span>
        <div class="tinfo"><div class="tname">${esc(t.name)}${you}</div><div class="tsub">${sub}${t.streak >= 2 ? ` · <span class="streak">${t.streak} in a row</span>` : ""}</div></div></div>
      <div class="tscore">${t.score}<small>pts</small></div>
      <div class="bar15">${Array.from({ length:FINISH_AT }, (_, k) => `<span class="seg ${t.results[k] || ""}"></span>`).join("")}</div>
    </div>`;
  }).join("");
  if (crowd) { const a = els.teams.querySelector(".team.active"); if (a) els.teams.scrollTo({ left:a.offsetLeft - (els.teams.clientWidth - a.offsetWidth) / 2, behavior:"smooth" }); }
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
  // time's up: the player whose turn it is calls it (together, the others step in if that device has gone quiet)
  if (ms <= 0) { stopTimer(); if (S.q && (!online() || mine())) fail(null); }
}

/* questions not seen on this device come first; the rest follow once a player's topics have all been played.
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
// each player draws only from their own topics; S.used (facts) stops two players getting the same question in one game
function draw(t) {
  const src = online() && t.id === ON.uid && ON.me ? ON.me : t;
  for (let pass = 0; pass < 2; pass++) {
    while (src.queue.length) { const q = src.queue.pop(); if (!S.used.has(FACT.get(q.id))) return q; }
    src.queue = buildQueue(src.cats);
  }
  return pick(BANK.filter(q => src.cats.includes(q.cat)));
}

function showQuestion() {
  const t = S.teams[S.cur];
  const raw = draw(t);
  S.used.add(FACT.get(raw.id)); markSeen(raw.id);
  // shuffle answer order every time a question is shown
  const order = shuffle([0, 1, 2, 3]);
  S.q = { id:raw.id, cat:raw.cat, q:raw.q, a:order.map(i => raw.a[i]), c:order.map((i, k) => raw.c.includes(i) ? k : -1).filter(k => k >= 0) };
  S.found = new Set(); S.phase = "question";
  els.turn.hidden = true;
  paintQuestion({ cat:S.q.cat, q:S.q.q, a:S.q.a, n:S.q.c.length });
  setMood("idle", pick(S.q.c.length > 1 ? LINES.multi : LINES.idle));
  renderTeams();
  startTimer();
  if (online()) shareQuestion(raw.id);
}
// draws a question (q: { cat, q, a, n = number of right answers }) for the player whose turn it is
function paintQuestion(q) {
  const t = S.teams[S.cur], cat = CAT[q.cat] || CATS[0];
  els.metaCat.style.setProperty("--cc", cat.color);
  els.metaCat.style.setProperty("--cs", soft(cat.color, .12));
  els.metaCatIcon.innerHTML = svg(cat.icon);
  els.metaCatName.textContent = cat.name;
  els.stage.setAttribute("style", teamVars(S.cur));
  els.metaNum.textContent = `${t.name} · Question ${Math.min(t.played + 1, FINISH_AT)} of ${FINISH_AT}`;
  const multi = q.n > 1, watching = online() && !mine();
  els.metaHint.textContent = watching ? `${t.name} is answering` : multi ? `Select all ${q.n} correct answers` : "One correct answer";
  els.metaHint.classList.toggle("multi", multi && !watching);
  els.answers.classList.toggle("watching", watching);
  els.question.textContent = q.q;
  els.answers.innerHTML = q.a.map((txt, i) =>
    `<button class="ans" type="button" id="ans-${i}" data-i="${i}"><span class="letter">${"ABCD"[i]}</span><span class="atext">${esc(txt)}</span></button>`).join("");
  els.feedback.hidden = true;
  els.stage.classList.remove("shake", "enter"); void els.stage.offsetWidth; els.stage.classList.add("enter");
}

function choose(i) {
  if (S.phase !== "question" || !S.q) return;
  const btn = els.answers.children[i];
  if (!btn || btn.disabled) return;
  if (S.q.c.includes(i)) {
    btn.classList.add("right"); btn.disabled = true; S.found.add(i);
    if (S.found.size === S.q.c.length) success(btn);
    else { sfx.partial(); setMood("happy", `Nice. ${S.q.c.length - S.found.size} more to find.`); if (online()) shareFound(); }
  } else fail(i);
}
// only the player whose turn it is can answer, on their own device
function tap(i) { if (S.phase === "question" && (!online() || mine())) choose(i); }

function lockAnswers() {
  [...els.answers.children].forEach(b => { b.disabled = true; if (!b.classList.contains("right") && !b.classList.contains("wrong")) b.classList.add("dim"); });
}
function findNext(from) {
  const n = S.teams.length;
  for (let k = 0; k < n; k++) { const i = (from + k) % n; if (S.teams[i].played < FINISH_AT) return i; }
  return null;
}
// the game ends as soon as any player has played 15 questions
function decideNext(t, keepTurn) {
  if (online()) {
    const players = Object.assign({}, ON.st.players, { [t.id]:Object.assign({}, ON.st.players[t.id], { played:t.played, away:false, left:false }) });
    const u = nextUid(Object.assign({}, ON.st, { players }), t.id, keepTurn);
    return u === null ? null : S.teams.findIndex(x => x.id === u);
  }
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
  const msg = S.next === null ? `+${POINTS} points. ${t.name} has played ${FINISH_AT} questions — that ends the game!`
    : S.teams.length === 1 ? `+${POINTS} points. On to the next one.` : `+${POINTS} points. ${t.name} keeps the turn.`;
  setMood("happy", t.streak >= 3 ? `${t.streak} in a row! Unstoppable.` : pick(LINES.happy));
  const fb = { kind:"good", title:pick(["Correct", "Nailed it", "Spot on", "That’s right"]), msg, label:nextLabel() };
  showFeedback(fb);
  renderTeams(S.cur);
  if (online()) shareResult(fb, -1);
}

function fail(i) {
  if (S.phase !== "question") return;
  stopTimer(); S.phase = "reveal";
  const t = S.teams[S.cur];
  t.streak = 0; t.results[t.played] = "no"; t.played++;
  showWrong(i, S.q.c);
  if (i === null) { sfx.timeout(); setMood("shocked", pick(LINES.timeout)); } else { sfx.wrong(); setMood("sad", pick(LINES.sad)); }
  S.next = decideNext(t, false);
  const msg = S.next === null ? `${t.name} has played ${FINISH_AT} questions — that ends the game.`
    : S.next === S.cur ? "On to the next one." : `Turn passes to ${S.teams[S.next].name}.`;
  const fb = { kind:"bad", title:i === null ? "Time’s up" : pick(["Wrong", "Not quite", "Nope", "Oops"]), msg, label:nextLabel() };
  showFeedback(fb);
  renderTeams();
  if (online()) shareResult(fb, i === null ? -1 : i);
}
// marks the wrong pick (i, or null when time ran out), then shows the right answers c
function showWrong(i, c) {
  if (i !== null && i >= 0 && els.answers.children[i]) els.answers.children[i].classList.add("wrong");
  lockAnswers();
  setTimeout(() => c.forEach(k => { const b = els.answers.children[k]; if (b && !b.classList.contains("right")) { b.classList.remove("dim"); b.classList.add("right"); } }), i === null || i < 0 ? 300 : 900);
  els.stage.classList.remove("shake"); void els.stage.offsetWidth; els.stage.classList.add("shake");
}
const nextLabel = () => S.next === null ? "See results" : S.next === S.cur ? "Next question" : `Pass to ${S.teams[S.next].name}`;

function showFeedback(fb) {
  els.feedback.className = "feedback " + fb.kind; els.feedback.hidden = false;
  els.fbIcon.innerHTML = fb.kind === "good" ? ICON_OK : ICON_NO;
  els.fbTitle.textContent = fb.title; els.fbMsg.textContent = fb.msg;
  els.next.textContent = fb.label || "Next";
  els.next.hidden = !canNext(); els.next.disabled = false;
  setTimeout(() => { if (S.phase === "reveal" && !els.next.hidden) els.next.focus({ preventScroll:true }); }, 50);
}

function proceed() {
  if (S.phase !== "reveal") return;
  if (online()) { if (canNext()) { sfx.pop(); els.next.disabled = true; advance(); } return; }
  sfx.pop();
  if (S.next === null) return endGame();
  showQuestion();
}

// the turn card: whose turn it is
function banner(i, pre, sub) {
  const t = S.teams[i];
  els.turnPre.textContent = pre; els.turnName.textContent = t.name; els.turnAvatar.textContent = initial(t.name);
  els.turnCard.setAttribute("style", teamVars(i));
  els.turnSub.textContent = sub;
  els.turn.hidden = false; sfx.whistle();
}
function showTurn(pre) {
  S.phase = "banner"; renderTeams();
  banner(S.cur, pre, "You’re on.");
  clearTimeout(bannerId);
  bannerId = setTimeout(() => { els.turn.hidden = true; showQuestion(); }, 1700);
}

function endGame() {
  S.phase = "end"; stopTimer(); renderTeams();
  showResults();
}
function showResults() {
  const ranked = S.teams.map((t, i) => Object.assign({}, t, { i })).sort((a, b) => b.score - a.score);
  const top = ranked.filter(t => t.score === ranked[0].score), right = t => t.results.filter(r => r === "ok").length;
  if (S.teams.length === 1) {
    const t = S.teams[0];
    els.endTitle.textContent = `${t.score} points`;
    els.endSub.textContent = `${right(t)} of ${t.played} right. ` + (right(t) >= 12 ? "Outstanding!" : right(t) >= 8 ? "Well played." : "Practice makes perfect.");
  } else {
    const you = online() && top.some(t => t.id === ON.uid);
    els.endTitle.textContent = top.length === 1 ? (you ? "You win!" : `${top[0].name} wins`) : top.length === 2 ? `${top[0].name} & ${top[1].name} tie` : top.length === S.teams.length ? "Everyone ties" : `${top.length}-way tie`;
    els.endSub.textContent = ranked[0].score === 0 ? "Zero points all round. Even the mascot is speechless." : pick(LINES.party);
  }
  let rank = 0, prev = null;
  els.podium.innerHTML = ranked.map((t, k) => {
    if (t.score !== prev) { rank = k + 1; prev = t.score; }
    const youTag = online() && t.id === ON.uid ? " (you)" : "";
    return `<li style="${teamVars(t.i)}"><span class="rank">${rank}</span><span class="pname">${esc(t.name)}${youTag} <small>· ${right(t)}/${t.played} right</small></span><span class="pscore">${t.score}</span></li>`;
  }).join("");
  els.podium.classList.toggle("long", ranked.length > 6);
  els.end.hidden = false;
  setMood("party", pick(LINES.party));
  sfx.win();
  [0, 400, 900].forEach(d => setTimeout(() => confetti(innerWidth * (.2 + Math.random() * .6), innerHeight * .35, 120, 1.4), d));
}

/* ---------- home: your name, colour and topics, then play solo or together ---------- */
const allIds = CATS.map(c => c.id);
let setup = { count:1, teams:[] }; // one card: you
const defaultName = hex => { const u = HereAuth.user; return u && !u.guest && u.name ? u.name.trim().slice(0, 20) : "Player " + (colorName(hex) || ""); };
function loadSetup() {
  const p = load(PREFS_KEY, {}), s = p.me || (Array.isArray(p.teams) && p.teams[0]) || {};
  const color = /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color.toLowerCase() : PALETTE[0].hex;
  const name = String(s.name || "").replace(/^team\b/i, "Player").trim().slice(0, 20);
  // your name and colour are remembered; topics start empty, so you pick them each time
  setup = { count:1, teams:[{ name:name || defaultName(color), color, cats:new Set() }] };
}
function saveSetup() { const t = setup.teams[0]; save(PREFS_KEY, { me:{ name:t.name, color:t.color } }); }

function renderSetup() {
  els.teamSetup.innerHTML = setup.teams.slice(0, setup.count).map((t, i) => `
    <section class="tcard" id="tcard-${i}" style="${colorVars(t.color)}">
      <div class="tcard-head">
        <span class="avatar" id="setup-avatar-${i}" aria-hidden="true">${esc(initial(t.name))}</span>
        <div class="field">
          <label for="team-name-${i}">Your player name</label>
          <input type="text" id="team-name-${i}" data-team="${i}" maxlength="20" autocomplete="nickname" autocapitalize="words" spellcheck="false" placeholder="Player" value="${esc(t.name)}">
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
  const t = setup.teams[i], custom = !colorName(t.color);
  return PALETTE.map(p => `<button type="button" class="sw" data-team="${i}" data-color="${p.hex}" aria-pressed="${t.color === p.hex}" title="${p.name}" aria-label="${p.name}" style="--sw:${p.hex}"></button>`).join("") +
    `<label class="sw custom" title="Custom colour" style="--sw:${custom ? t.color : "transparent"}" aria-pressed="${custom}"><input type="color" data-team="${i}" value="${t.color}" aria-label="Custom colour"></label>`;
}
function refreshColors() {
  for (let i = 0; i < setup.count; i++) {
    $("tcard-" + i).setAttribute("style", colorVars(setup.teams[i].color));
    // keep the custom colour picker element alive while it is open
    const picker = document.activeElement && document.activeElement.type === "color" && +document.activeElement.dataset.team === i;
    if (!picker) $("swatches-" + i).innerHTML = swatchesHtml(i);
  }
}
// a default name follows its colour (“Player Green” → “Player Blue”)
function setColor(i, hex) {
  const t = setup.teams[i], old = t.color;
  if (old === hex) return;
  t.color = hex; renameIfDefault(i, old, hex);
  refreshColors();
}
function renameIfDefault(i, oldHex, newHex) {
  const t = setup.teams[i], oldName = colorName(oldHex), newName = colorName(newHex);
  if (oldName && newName && t.name === "Player " + oldName) {
    t.name = "Player " + newName;
    const input = $("team-name-" + i); if (input) input.value = t.name;
    const av = $("setup-avatar-" + i); if (av) av.textContent = initial(t.name);
  }
}
function updateTeamCount(i) {
  const cats = Array.from(setup.teams[i].cats), n = cats.reduce((s, c) => s + (COUNT[c] || 0), 0), el = $("tcount-" + i);
  el.classList.toggle("warn", !cats.length);
  el.textContent = cats.length ? `${cats.length} ${cats.length === 1 ? "topic" : "topics"} · ${fmt(n)} questions` : "Pick at least one topic";
}
const teamName = i => setup.teams[i].name.trim().slice(0, 20) || "Player";
function updateSummary() {
  const none = !setup.teams[0].cats.size;
  els.summary.classList.toggle("warn", none);
  els.summary.textContent = none ? "Pick at least one topic to play." : `Play on your own, or online with up to ${MAX_PLAYERS} players.`;
  els.start.disabled = none; L.together.disabled = none;
}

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
  if (e.target.type === "text") { setup.teams[i].name = e.target.value; $("setup-avatar-" + i).textContent = initial(teamName(i)); }
});
els.teamSetup.addEventListener("change", e => { if (e.target.type === "color") { e.target.blur(); refreshColors(); } });

// solo: just you, on this device
function newGame() {
  const t = setup.teams[0];
  if (!t.cats.size) return;
  t.name = teamName(0); saveSetup();
  const cats = allIds.filter(id => t.cats.has(id));
  S.teams = [{ id:"me", name:t.name, color:t.color, cats, queue:buildQueue(cats), score:0, streak:0, played:0, results:[] }];
  S.used = new Set(); S.cur = 0; S.next = null;
  els.setup.hidden = true; els.end.hidden = true; document.body.classList.remove("in-setup");
  showTurn("Get ready");
}
const homeTeams = () => { const t = setup.teams[0]; S.teams = [{ id:"me", name:t.name, color:t.color, score:0, streak:0, played:0, results:[] }]; S.cur = 0; };

function openSetup() {
  stopTimer(); clearTimeout(bannerId); S.phase = "setup";
  els.turn.hidden = true; els.end.hidden = true;
  renderSetup(); els.setup.hidden = false; els.setup.scrollTop = 0;
  document.body.classList.add("in-setup"); // keeps the top bar (chat, sound, account menu) on top of the home page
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
if (!HereAuth.configured) A.note.textContent = "Email and Google sign-in switch on once the Firebase keys are added (see SETUP.md). Guests can play now — their name and settings stay on this device.";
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
    if (online()) leaveRoom(true);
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
    ? "Forget this guest and the name and colour saved for it on this device? This can’t be undone."
    : "Delete your account and the name and colour saved with it? This can’t be undone.";
  if (user.uid === lastUid) return; // same person, e.g. their name was just saved
  lastUid = user.uid;
  if (online()) leaveRoom(true);
  if (!user.guest || HereAuth.firebaseUser) cleanupRoom(user.uid);
  loadSetup(); homeTeams();
  renderTeams(); openSetup();
});

/* ---------- play together: open online games for up to 20 players, no host and no code ----------
   rooms/{id}       one game: status (waiting → playing → ended), its players in the order they joined (order, up to 20),
                    their names, colours and scores (players), whose turn it is and what is on screen (turn), and the
                    questions already asked (used)
   rooms/{id}/chat  the game's chat (chat.js)
   “Play together” joins the oldest game that is still waiting for players, or opens a new one, so the 1st player
   opens a game, the 2nd joins it, and so on; the 21st opens the next game. A game starts 30 seconds after its 2nd
   player arrives (anyone can tap “Start now”), or as soon as it has 20 players.
   Each device runs its own turns. If a device goes quiet, the others call time for it (one at a time, oldest
   first), and a player who misses two turns in a row is skipped until they are back. */
const MAX_PLAYERS = 20, START_WAIT = 30000, ROOM_MS = 12 * 3600 * 1000, REVEAL_MS = 4000, BANNER_MS = 1700, GRACE = 6000, ROOM_KEY = "hereiam.room.";
const L = {
  overlay:$("lobby"), count:$("lobby-count"), players:$("players"), status:$("lobby-status"),
  start:$("lobby-start"), leave:$("lobby-leave"), together:$("together-btn"), toast:$("toast")
};
const mine = () => online() && !!S.teams[S.cur] && S.teams[S.cur].id === ON.uid;
// the Next button belongs to the player whose turn it is, once their answer is in
const canNext = () => !online() || (mine() && !!ON.st && !!ON.st.turn && ON.st.turn.by === ON.uid && ON.drove === ON.st.turn.seq);
const ms = t => t && t.toMillis ? t.toMillis() : 0;
const safeName = (n, uid) => { n = String(n || "").trim().slice(0, 20); return !n || HereChat.breaksRules(n) ? "Player " + String(uid).slice(-4).toUpperCase() : n; };
const okColor = c => /^#[0-9a-f]{6}$/i.test(c || "") ? c : PALETTE[0].hex;
function toast(text) {
  L.toast.textContent = text; L.toast.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { L.toast.hidden = true; }, 4200);
}

// whose turn is next after uid: the same player after a right answer, otherwise the next player in join order who
// is still here; players who are away are skipped while anyone else can play. null ends the game.
function nextUid(st, uid, keepTurn) {
  const p = st.players[uid];
  if (p && p.played >= FINISH_AT) return null;
  if (keepTurn && p && !p.left) return uid;
  const order = st.order, i = order.indexOf(uid);
  for (const skipAway of [true, false]) {
    for (let k = 1; k <= order.length; k++) {
      const u = order[(i + k) % order.length], q = st.players[u];
      if (q && !q.left && !(skipAway && q.away) && (q.played || 0) < FINISH_AT) return u;
    }
  }
  return null;
}
// the shared game as the scoreboard shows it
function syncTeams(st) {
  S.teams = st.order.map(uid => {
    const p = st.players[uid] || {};
    return { id:uid, name:safeName(p.name, uid), color:okColor(p.color), cats:new Array(p.ncats || 0), score:p.score || 0, streak:p.streak || 0,
      played:p.played || 0, results:Array.isArray(p.results) ? p.results.slice() : [], away:!!p.away, left:!!p.left };
  });
  const i = st.turn ? S.teams.findIndex(t => t.id === st.turn.uid) : -1;
  S.cur = i < 0 ? 0 : i;
  S.used = new Set((st.used || []).map(id => FACT.get(id)).filter(Boolean));
}

// changes the shared game in a transaction: fn gets the current state and returns the fields to change (or null)
function roomTx(fn) {
  const { fs, db, ref } = ON; if (!ref) return Promise.resolve(null);
  return fs.runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const patch = fn(snap.data());
    if (patch) tx.update(ref, Object.assign(patch, { touched:fs.serverTimestamp() }));
    return patch;
  });
}
// one step at a time from this device (the watchdog and the countdown run twice a second)
function once(fn) {
  if (ON.busy) return Promise.resolve(null);
  ON.busy = true;
  return roomTx(fn).catch(() => null).finally(() => { ON.busy = false; });
}
const turnOf = (st, t) => Object.assign({ by:ON.uid, q:null, found:[], correct:[], wrong:-1, fb:null, next:null, nextAt:0, deadline:0, pre:"" }, t);

// my turn: share the question I drew (the right answers stay here)
function shareQuestion(id) {
  const seq = ON.st.turn.seq, q = { cat:S.q.cat, q:S.q.q, a:S.q.a, n:S.q.c.length };
  ON.drove = seq + 1;
  roomTx(st => {
    if (st.status !== "playing" || !st.turn || st.turn.seq !== seq || st.turn.uid !== ON.uid) return null;
    return { turn:turnOf(st, { seq:seq + 1, uid:ON.uid, phase:"question", q, deadline:Date.now() + TIME * 1000 }), used:(st.used || []).concat(id).slice(-600) };
  }).then(p => { if (!p) lostTurn(); }).catch(() => lostTurn());
}
function shareFound() {
  const seq = ON.drove, found = Array.from(S.found);
  roomTx(st => st.turn && st.turn.seq === seq && st.turn.by === ON.uid ? { turn:Object.assign({}, st.turn, { found }) } : null).catch(() => {});
}
function shareResult(fb, wrong) {
  const seq = ON.drove, t = S.teams[S.cur], found = Array.from(S.found), correct = S.q.c.slice();
  const next = S.next === null ? null : S.teams[S.next].id;
  ON.drove = seq + 1;
  roomTx(st => {
    if (st.status !== "playing" || !st.turn || st.turn.seq !== seq || st.turn.by !== ON.uid) return null;
    const p = Object.assign({}, st.players[ON.uid], { score:t.score, streak:t.streak, played:t.played, results:t.results.slice(0, FINISH_AT).map(r => r || "no"), misses:0, away:false });
    return { players:Object.assign({}, st.players, { [ON.uid]:p }),
      turn:turnOf(st, { seq:seq + 1, uid:ON.uid, phase:"reveal", q:st.turn.q, found, correct, wrong, fb, next, nextAt:Date.now() + REVEAL_MS }) };
  }).then(p => { if (!p) lostTurn(); }).catch(() => lostTurn());
}
// the others called time on this turn before this device could share it (it was too slow or offline)
function lostTurn() {
  ON.drove = 0; S.q = null; stopTimer();
  if (ON.st) { const st = ON.st; ON.st = null; applyRoom(st); }
}
// after the result: the same player draws again, or the turn passes on (or the game ends)
function advance() {
  const t = ON.st && ON.st.turn; if (!t || t.phase !== "reveal") return;
  if (t.next === ON.uid && t.uid === ON.uid && t.by === ON.uid) { showQuestion(); return; }
  once(st => stepOn(st, t.seq));
}
function stepOn(st, seq) {
  const u = st.turn;
  if (st.status !== "playing" || !u || u.seq !== seq || u.phase !== "reveal") return null;
  if (u.next === null || !st.players[u.next]) return { status:"ended", turn:Object.assign({}, u, { seq:seq + 1, phase:"end", by:ON.uid }) };
  return { turn:turnOf(st, { seq:seq + 1, uid:u.next, phase:"banner", pre:u.next === u.uid ? "Still" : "Next up", nextAt:Date.now() + BANNER_MS }) };
}
// the device whose turn it is has gone quiet: its question counts as missed and the turn passes on
function skipTurn(seq) {
  once(st => {
    const u = st.turn; if (st.status !== "playing" || !u || u.seq !== seq || u.phase === "reveal") return null;
    const old = st.players[u.uid] || {}, results = (old.results || []).slice();
    results[old.played || 0] = "no";
    const p = Object.assign({}, old, { results:results.slice(0, FINISH_AT), played:(old.played || 0) + 1, streak:0, misses:(old.misses || 0) + 1 });
    p.away = p.misses >= 2;
    const players = Object.assign({}, st.players, { [u.uid]:p }), next = nextUid(Object.assign({}, st, { players }), u.uid, false), name = safeName(p.name, u.uid);
    const msg = next === null ? `${name} didn’t answer — that ends the game.` : `${name} didn’t answer. Turn passes to ${safeName(st.players[next].name, next)}.`;
    return { players, turn:turnOf(st, { seq:seq + 1, uid:u.uid, phase:"reveal", q:u.q, found:u.found || [], fb:{ kind:"bad", title:"Time’s up", msg, label:"" }, next, nextAt:Date.now() + 2500 }) };
  });
}
function startGame(now) {
  once(st => {
    if (st.status !== "waiting" || st.order.length < 2) return null;
    if (!now && !(st.order.length >= MAX_PLAYERS || (st.startAt && Date.now() >= st.startAt - 1000))) return null;
    return { status:"playing", startAt:0, turn:turnOf(st, { seq:1, uid:st.order[0], phase:"banner", pre:"First up", nextAt:Date.now() + BANNER_MS }) };
  });
}

// twice a second: start the game when it's time, run this device's turn, and step in for a device that's gone quiet
function onlineTick() {
  const st = ON.st; if (!st || ON.busy) return;
  const now = Date.now(), rank = Math.max(0, st.order.filter(u => !(st.players[u] || {}).left).indexOf(ON.uid));
  if (st.status === "waiting") {
    renderLobby();
    if (st.order.length >= MAX_PLAYERS || (st.order.length >= 2 && st.startAt && now >= st.startAt + rank * 700)) startGame(false);
    else if (now - ms(st.touched) > 60000 + rank * 3000) once(s => s.status === "waiting" ? {} : null); // keeps the game findable
    return;
  }
  if (st.status !== "playing" || !st.turn) return;
  const t = st.turn;
  if (t.uid === ON.uid) {
    if (t.phase === "banner" && now >= t.nextAt && ON.starting !== t.seq) { ON.starting = t.seq; els.turn.hidden = true; showQuestion(); return; }
    if (t.phase === "reveal" && t.by === ON.uid && ON.drove === t.seq && now >= t.nextAt) { advance(); return; }
  }
  const wait = GRACE + rank * 1500;
  if (t.phase === "banner" && now > t.nextAt + wait + 2000) skipTurn(t.seq);
  else if (t.phase === "question" && now > t.deadline + wait) skipTurn(t.seq);
  else if (t.phase === "reveal" && now > t.nextAt + wait) once(s => stepOn(s, t.seq));
}

// show the shared game on this device
function applyRoom(st) {
  const prev = ON.st; ON.st = st;
  if (!Array.isArray(st.order) || !st.order.includes(ON.uid)) { leaveRoom(false, "You’re no longer in that game."); return; }
  syncTeams(st);
  const mePlayer = st.players[ON.uid] || {};
  if (st.status === "playing" && mePlayer.away && !mePlayer.left && !document.hidden)
    once(s => s.players[ON.uid] && s.players[ON.uid].away ? { players:Object.assign({}, s.players, { [ON.uid]:Object.assign({}, s.players[ON.uid], { away:false, misses:0 }) }) } : null); // back again
  if (st.status === "waiting") { S.phase = "setup"; renderTeams(); openLobby(); return; }
  if (ON.lobbyOpen) closeLobby();
  els.setup.hidden = true; document.body.classList.remove("in-setup");
  if (st.status === "ended") {
    if (!ON.shownEnd) {
      ON.shownEnd = true; stopTimer(); clearTimeout(bannerId); els.turn.hidden = true; S.phase = "end";
      HereChat.setRoom(null); renderTeams(); showResults();
      // the chat ends with the game: the first player still here deletes it
      if (st.order.find(u => !(st.players[u] || {}).left) === ON.uid) purgeChat(ON.fs, ON.db, ON.id, null);
    }
    return;
  }
  const t = st.turn || {}, pt = (prev && prev.status === "playing" && prev.turn) || {};
  if (t.by === ON.uid && ON.drove === t.seq && t.uid === ON.uid) { renderTeams(); return; } // my own move: already on screen
  if (t.seq === pt.seq) { // the same step: more right answers may have been found
    if (t.phase === "question") markFound(t.found, (pt.found || []).length);
    renderTeams(); return;
  }
  if (t.phase === "banner") {
    stopTimer(); S.phase = "banner"; S.q = null; els.end.hidden = true;
    const self = t.uid === ON.uid;
    banner(S.cur, self ? "Your turn" : t.pre === "Still" ? "Still" : t.pre || "Next up", self ? "You’re on." : "Watch along — it’s their turn.");
    renderTeams();
  } else if (t.phase === "question" && t.q) {
    els.turn.hidden = true; els.end.hidden = true; S.phase = "question"; S.q = null; S.found = new Set();
    paintQuestion(t.q); markFound(t.found, 0);
    startTimer(Math.max(0, t.deadline - Date.now()));
    setMood("idle", `${S.teams[S.cur].name} is thinking…`);
    renderTeams();
  } else if (t.phase === "reveal" && t.fb) {
    els.turn.hidden = true; els.end.hidden = true; stopTimer();
    const sameQ = pt.q && t.q && pt.q.q === t.q.q && (pt.phase === "question" || pt.phase === "reveal");
    if (!sameQ) {
      if (t.q) paintQuestion(t.q);
      else { paintQuestion({ cat:CATS[0].id, q:`${S.teams[S.cur].name} didn’t take their turn.`, a:[], n:1 }); }
    }
    S.phase = "reveal"; S.q = null;
    (t.found || []).forEach(k => { const b = els.answers.children[k]; if (b) b.classList.add("right"); });
    if (t.fb.kind === "good") {
      lockAnswers(); sfx.correct();
      const b = els.answers.children[(t.found || [])[0]];
      if (b) { const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 90); }
      setMood("happy", pick(LINES.happy));
    } else {
      showWrong(t.wrong >= 0 ? t.wrong : null, t.correct || []);
      if (t.wrong >= 0) { sfx.wrong(); setMood("sad", pick(LINES.sad)); } else { sfx.timeout(); setMood("shocked", pick(LINES.timeout)); }
    }
    showFeedback(t.fb);
    renderTeams(t.fb.kind === "good" ? S.cur : -1);
  }
}
function markFound(found, before) {
  (found || []).forEach(k => { const b = els.answers.children[k]; if (b) { b.classList.add("right"); b.disabled = true; } });
  if ((found || []).length > before) sfx.partial();
}

// joining a game: take a colour nobody there is using (the least used once all are taken), and number a name
// that's already there (“Player Green 2”)
function fitIn(player, players) {
  const others = Object.values(players || {}), used = c => others.filter(p => String(p.color).toLowerCase() === c).length;
  const color = used(player.color.toLowerCase()) ? PALETTE.map(p => p.hex).sort((a, b) => used(a) - used(b))[0] : player.color;
  let name = colorName(player.color) && player.name === "Player " + colorName(player.color) && color !== player.color ? "Player " + colorName(color) : player.name;
  const names = new Set(others.map(p => String(p.name).toLowerCase()));
  for (let k = 2; names.has(name.toLowerCase()) && k <= 21; k++) name = (player.name.slice(0, 17) + " " + k);
  return Object.assign({}, player, { color, name });
}
// “Play together”: join the oldest game still waiting for players, or open a new one
async function playTogether() {
  const u = HereAuth.firebaseUser, t = setup.teams[0];
  if (!u) { toast("Playing together needs an online account. Sign out, then sign in or play as a guest while connected."); return; }
  if (!t.cats.size || online()) return;
  t.name = teamName(0); saveSetup();
  const label = L.together.textContent;
  L.together.disabled = true; L.together.textContent = "Finding players…";
  try {
    Object.assign(ON, await HereAuth.firestore()); ON.uid = u.uid;
    const { fs, db } = ON, cats = allIds.filter(id => t.cats.has(id)), now = Date.now();
    ON.me = { cats, queue:buildQueue(cats) };
    const player = { name:safeName(t.name, u.uid), color:t.color, ncats:cats.length, score:0, streak:0, played:0, results:[], misses:0, away:false, left:false };
    const snap = await fs.getDocs(fs.query(fs.collection(db, "rooms"), fs.where("status", "==", "waiting"), fs.limit(10)));
    const rooms = snap.docs.map(d => ({ id:d.id, d:d.data() })).filter(r => Array.isArray(r.d.order));
    rooms.filter(r => now - ms(r.d.touched) > 10 * 60000).forEach(r => removeRoom(r.id)); // games everyone walked away from
    const open = rooms.filter(r => r.d.order.length < MAX_PLAYERS && now - ms(r.d.touched) < 3 * 60000).sort((a, b) => ms(a.d.createdAt) - ms(b.d.createdAt));
    let id = null;
    for (const r of open) {
      const ref = fs.doc(db, "rooms", r.id);
      const ok = await fs.runTransaction(db, async tx => {
        const s = await tx.get(ref); if (!s.exists()) return false;
        const d = s.data();
        if (d.status !== "waiting" || !Array.isArray(d.order) || d.order.length >= MAX_PLAYERS || d.order.includes(u.uid)) return false;
        const order = d.order.concat(u.uid);
        tx.update(ref, { order, players:Object.assign({}, d.players, { [u.uid]:fitIn(player, d.players) }), startAt:d.startAt || (order.length >= 2 ? Date.now() + START_WAIT : 0), touched:fs.serverTimestamp() });
        return true;
      }).catch(() => false);
      if (ok) { id = r.id; break; }
    }
    if (!id) {
      const ref = fs.doc(fs.collection(db, "rooms"));
      await fs.setDoc(ref, { status:"waiting", order:[u.uid], players:{ [u.uid]:player }, startAt:0, used:[], turn:null,
        createdAt:fs.serverTimestamp(), touched:fs.serverTimestamp(), expiresAt:fs.Timestamp.fromMillis(Date.now() + ROOM_MS) });
      id = ref.id;
    }
    enterRoom(id);
  } catch (e) {
    toast(navigator.onLine === false ? "You’re offline. Playing together needs a connection." : "Couldn’t find a game (" + (e.code || "error") + "). Try again.");
  } finally { L.together.textContent = label; updateSummary(); }
}
function enterRoom(id) {
  Object.assign(ON, { id, ref:ON.fs.doc(ON.db, "rooms", id), st:null, drove:0, starting:0, shownEnd:false, busy:false });
  try { localStorage.setItem(ROOM_KEY + ON.uid, id); } catch (_) {}
  HereChat.setRoom(id);
  document.body.classList.add("online"); $("restart-btn").textContent = "Leave game";
  els.setup.hidden = true; document.body.classList.remove("in-setup"); els.end.hidden = true;
  openLobby();
  ON.unsub = ON.fs.onSnapshot(ON.ref, s => {
    if (!s.exists()) { leaveRoom(false, "That game has finished."); return; }
    applyRoom(s.data());
  }, () => leaveRoom(false, "Lost the connection to the game."));
  clearInterval(ON.tick); ON.tick = setInterval(onlineTick, 500);
}

// leaving: in the waiting room your place is freed; during a game you're marked as gone and skipped.
// The last player out deletes the game and its chat.
async function leaveRoom(stay, notice) {
  if (!ON.id) return;
  const id = ON.id, uid = ON.uid, fs = ON.fs, db = ON.db;
  if (ON.unsub) ON.unsub(); clearInterval(ON.tick);
  Object.assign(ON, { id:null, ref:null, st:null, unsub:null, drove:0, starting:0, tick:0, me:null, busy:false });
  try { localStorage.removeItem(ROOM_KEY + uid); } catch (_) {}
  HereChat.setRoom(null);
  document.body.classList.remove("online"); $("restart-btn").textContent = "New game";
  els.answers.classList.remove("watching"); els.next.hidden = false; els.next.disabled = false;
  closeLobby(); stopTimer(); clearTimeout(bannerId); els.turn.hidden = true;
  if (notice) toast(notice);
  if (!stay) { homeTeams(); renderTeams(); openSetup(); }
  await leaveTx(fs, db, id, uid);
}
async function leaveTx(fs, db, id, uid) {
  const ref = fs.doc(db, "rooms", id);
  let last = false;
  try {
    const own = purgeChat(fs, db, id, uid).catch(() => {}); // this player's messages, while leaving
    await fs.runTransaction(db, async tx => {
      const s = await tx.get(ref); if (!s.exists()) return;
      const d = s.data(); if (!Array.isArray(d.order) || !d.order.includes(uid)) return;
      // players still here: those whose device went quiet (away) don't keep a finished game alive
      const others = d.order.filter(u => u !== uid && !(d.players[u] || {}).left && (d.status === "waiting" || !(d.players[u] || {}).away));
      if (!others.length) { last = true; tx.update(ref, { status:"ended", touched:fs.serverTimestamp() }); return; }
      if (d.status === "waiting") {
        const players = Object.assign({}, d.players); delete players[uid];
        const order = d.order.filter(u => u !== uid);
        tx.update(ref, { order, players, startAt:order.length >= 2 ? d.startAt : 0, touched:fs.serverTimestamp() });
      } else {
        tx.update(ref, { players:Object.assign({}, d.players, { [uid]:Object.assign({}, d.players[uid], { left:true, away:true }) }), touched:fs.serverTimestamp() });
      }
    });
    await own;
    if (last) { await purgeChat(fs, db, id, null); await fs.deleteDoc(ref); }
  } catch (_) {}
}
// deletes chat messages: one player's (uid), or all of them (uid null; once the game has ended, or it was abandoned)
async function purgeChat(fs, db, id, uid) {
  const col = fs.collection(db, "rooms", id, "chat");
  for (let k = 0; k < 20; k++) {
    const q = uid ? fs.query(col, fs.where("uid", "==", uid), fs.limit(200)) : fs.query(col, fs.limit(200));
    const snap = await fs.getDocs(q).catch(() => null);
    if (!snap || !snap.size) return;
    await Promise.all(snap.docs.map(d => fs.deleteDoc(d.ref).catch(() => {})));
  }
}
// a waiting game nobody has touched for 10 minutes: anyone may clear it away
async function removeRoom(id) {
  const { fs, db } = ON;
  try { await purgeChat(fs, db, id, null); await fs.deleteDoc(fs.doc(db, "rooms", id)); } catch (_) {}
}
// a game this device was in when the app closed: leave it properly the next time the app opens
async function cleanupRoom(uid) {
  let id = null; try { id = localStorage.getItem(ROOM_KEY + uid); } catch (_) {}
  if (!id || online()) return;
  try {
    const { fs, db } = await HereAuth.firestore();
    if (online() || !HereAuth.firebaseUser || HereAuth.firebaseUser.uid !== uid) return;
    await leaveTx(fs, db, id, uid);
    localStorage.removeItem(ROOM_KEY + uid);
  } catch (_) {}
}

// the waiting room: who has joined, and when the game starts
function openLobby() { ON.lobbyOpen = true; L.overlay.hidden = false; document.body.classList.add("lobby-open"); renderLobby(); }
function closeLobby() { ON.lobbyOpen = false; L.overlay.hidden = true; document.body.classList.remove("lobby-open"); }
function renderLobby() {
  const st = ON.st; if (!ON.lobbyOpen) return;
  const n = st ? st.order.length : 1;
  L.count.textContent = n;
  const html = !st ? "" : S.teams.map(t => `<li><span class="avatar sm" style="${colorVars(t.color)}">${esc(initial(t.name))}</span><b>${esc(t.name)}</b>${t.id === ON.uid ? "<span>you</span>" : ""}</li>`).join("");
  if (L.players.innerHTML !== html) L.players.innerHTML = html;
  const secs = st && st.startAt ? Math.max(0, Math.ceil((st.startAt - Date.now()) / 1000)) : 0;
  L.status.textContent = !st ? "Finding players…" : n < 2 ? "Waiting for another player… The game starts 30 seconds after the 2nd player joins. You can chat while you wait."
    : n >= MAX_PLAYERS ? "The game is full — starting now!" : secs > 0 ? `Starting in ${secs} s. More players can still join.` : "Starting…";
  L.start.hidden = n < 2;
}
L.together.addEventListener("click", () => { audio(); sfx.pop(); playTogether(); });
L.start.addEventListener("click", () => { sfx.honk(); startGame(true); });
L.leave.addEventListener("click", () => { sfx.pop(); leaveRoom(false); });

/* ---------- wiring ---------- */
$("setup-form").addEventListener("submit", e => { e.preventDefault(); audio(); sfx.honk(); newGame(); });
els.answers.addEventListener("click", e => { const b = e.target.closest(".ans"); if (b) tap(+b.dataset.i); });
els.next.addEventListener("click", proceed);
// Play again: solo goes back home; together finds the next game
$("again-btn").addEventListener("click", () => { sfx.pop(); if (online()) { leaveRoom(false); playTogether(); } else openSetup(); });
$("restart-btn").addEventListener("click", () => { sfx.pop(); if (online()) leaveRoom(false); else openSetup(); });
$("home-btn").addEventListener("click", () => { sfx.pop(); if (online()) leaveRoom(false); else openSetup(); });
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
