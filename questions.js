/* It’s My Turn — question bank
   50,050 questions, built when the page loads: 2,730 in each of the 11 original categories (30,030)
   and 2,860 in each of the 7 newer ones (20,020: Engineering and the UAE / RTA / DHA topics). Sources:
   - hand-written questions (the witty and tricky ones)
   - fact tables asked in both directions (“Who painted X?” / “Which of these did Y paint?”)
   - “which pair is correctly matched?” questions built from the same fact tables
   - generators for maths, binary/hex, years, and “which of these…” sets
   A seeded random generator makes the bank identical on every device, so question ids stay stable. */
(function () {
"use strict";
const TARGET = 2730, TARGET_NEW = 2860, TARGET_BIG = 5000; // TARGET_BIG: the 12 general topics, Engineering and English

/* ---------- helpers ---------- */
function rng(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const uniq = a => Array.from(new Set(a));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// one call per family of related groups, so “NOT one of…” distractors come from neighbouring groups (trickier)
function familyGroups(b, families) {
  const all = g => "Which of these are " + g + "?", one = g => "Which of these is one of the " + g + "?", not = g => "Which of these is NOT one of the " + g + "?";
  return families.reduce((gens, G) => gens.concat(b.groups(G, all, one, not)), []);
}
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
function fmtYear(y) { return y < 0 ? (-y) + " BC" : y < 1000 ? "AD " + y : String(y); }
function century(y) { return y < 0 ? ordinal(Math.floor((-y - 1) / 100) + 1) + " century BC" : ordinal(Math.floor((y - 1) / 100) + 1) + " century"; }
function roman(n) {
  const m = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let s = ""; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s;
}
const fmtNum = n => n.toLocaleString("en-US");

function builder(cat, target) {
  const T = target || TARGET;
  const r = rng(hash(cat));
  const items = [], seen = new Set();
  const ri = n => Math.floor(r() * n);
  const pick = a => a[ri(a.length)];
  function sample(a, n) { const c = a.slice(), out = []; while (out.length < n && c.length) out.push(c.splice(ri(c.length), 1)[0]); return out; }

  function add(q, correct, wrong) {
    const a = correct.concat(wrong).map(String);
    if (!correct.length || a.length !== 4 || new Set(a).size !== 4) return false;
    const key = q + "\u0000" + a.slice().sort().join("\u0000");
    if (seen.has(key)) return false;
    seen.add(key);
    items.push({ id: cat + ":" + items.length, cat: cat, q: q, a: a, c: correct.map((_, i) => i) });
    return true;
  }
  // ["Question", "*right", "wrong", "*also right", "wrong"]
  function hw(list) {
    list.forEach(row => {
      const q = row[0], opts = row.slice(1);
      add(q, opts.filter(o => o[0] === "*").map(o => o.slice(1)), opts.filter(o => o[0] !== "*"));
    });
  }
  // distractors that look like the answer (same first letter / similar length) make questions trickier
  function similar(cands, target, n) {
    const t = String(target);
    return cands.map(v => { const s = String(v); return { v: v, s: (s[0] === t[0] ? 2 : 0) + (Math.abs(s.length - t.length) <= 3 ? 1 : 0) + r() * 2.5 }; })
      .sort((a, b) => b.s - a.s).slice(0, n).map(o => o.v);
  }
  // rows [x, y]: one question per row asking for y; never offers another valid y for the same x
  function pairs(rows, qFn) {
    const P = new Set(rows.map(row => row[0] + "\u0001" + row[1]));
    const ys = uniq(rows.map(row => row[1]));
    rows.forEach(([x, y]) => {
      const cands = ys.filter(v => v !== y && !P.has(x + "\u0001" + v));
      if (cands.length >= 3) add(qFn(x, y), [y], similar(cands, y, 3));
    });
  }
  // rows [x, y] → “Which pair is correctly matched?” (1 true pair, 3 mismatched) and its NOT version (3 true, 1 mismatched)
  const matchGens = [];
  function match(rows) {
    const avg = rows.reduce((s, row) => s + String(row[0]).length + String(row[1]).length, 0) / rows.length;
    if (rows.length < 6 || avg > 75) return; // long descriptions make unreadable pairs
    const P = new Set(rows.map(row => row[0] + "\u0001" + row[1]));
    const ys = uniq(rows.map(row => row[1]));
    const fmt = (x, y) => cap(String(x)) + " → " + y;
    // a mismatched pair whose wrong value looks like the real one (e.g. “Tm → Thorium” instead of Thulium)
    function fake(usedX, usedY) {
      for (let t = 0; t < 30; t++) {
        const a = pick(rows);
        if (usedX.includes(a[0])) continue;
        const cands = ys.filter(v => !P.has(a[0] + "\u0001" + v) && !usedY.includes(v));
        if (cands.length) return [a[0], similar(cands, a[1], 3)[ri(3) % Math.min(3, cands.length)]];
      }
      return null;
    }
    matchGens.push(() => {
      const right = pick(rows), used = [right[0]], usedY = [right[1]], wrong = [];
      while (wrong.length < 3) { const f = fake(used, usedY); if (!f) return false; used.push(f[0]); usedY.push(f[1]); wrong.push(fmt(f[0], f[1])); }
      return add("Which of these pairs is correctly matched?", [fmt(right[0], right[1])], wrong);
    });
    matchGens.push(() => {
      const rs = sample(rows, 3); if (new Set(rs.map(row => row[0])).size < 3) return false;
      const f = fake(rs.map(row => row[0]), []); if (!f) return false;
      return add("Which of these pairs is NOT correctly matched?", [fmt(f[0], f[1])], rs.map(row => fmt(row[0], row[1])));
    });
  }
  function both(rows, fwd, rev) { pairs(rows, fwd); pairs(rows.map(row => [row[1], row[0]]), rev); match(rows); }
  function nearNums(v, n, steps) {
    const out = new Set(); let guard = 0;
    steps = steps || [1, 2, 3, 4, 5, 10];
    while (out.size < n && guard++ < 300) { const w = v + pick(steps) * (r() < .5 ? -1 : 1); if (w !== v && (w >= 0 || v < 0)) out.add(w); }
    return Array.from(out);
  }
  // common mistakes first, then near values
  function wrongNums(v, mistakes, steps) {
    const out = uniq((mistakes || []).filter(m => m !== v && isFinite(m) && m >= 0));
    nearNums(v, 6, steps).forEach(w => { if (!out.includes(w)) out.push(w); });
    return out.slice(0, 3);
  }
  function years(rows, qFn) { rows.forEach(([e, y]) => add(qFn(e), [fmtYear(y)], nearNums(y, 3, [1, 2, 3, 4, 5, 10, 20]).map(fmtYear))); match(rows.map(([e, y]) => [e, fmtYear(y)])); }
  function centuries(rows, qFn) {
    rows.forEach(([e, y]) => {
      const step = y < 0 ? -100 : 100;
      const ws = uniq([y - step, y + step, y + 2 * step, y - 2 * step].filter(w => (w > 0) === (y > 0) || y < 0).map(century)).filter(c => c !== century(y));
      if (ws.length >= 3) add(qFn(e), [century(y)], ws.slice(0, 3));
    });
  }
  // rows [name, value] → “which of these has the highest / lowest …”
  function most(rows, hiStem, loStem) {
    return () => {
      const s = sample(rows, 4), vals = s.map(x => x[1]);
      const hi = loStem ? r() < .5 : true;
      const best = hi ? Math.max.apply(null, vals) : Math.min.apply(null, vals);
      if (vals.filter(v => v === best).length > 1) return false;
      const c = s.find(x => x[1] === best);
      return add(hi ? hiStem : loStem, [c[0]], s.filter(x => x !== c).map(x => x[0]));
    };
  }
  function order(list, firstStem, lastStem) { return most(list.map((n, i) => [n, i]), lastStem, firstStem); }
  // groups {label: [members]} → select-all, single pick, and odd-one-out generators
  function groups(G, allStem, oneStem, notStem) {
    const names = Object.keys(G), inG = {};
    names.forEach(g => G[g].forEach(it => { (inG[it] = inG[it] || new Set()).add(g); }));
    const all = Object.keys(inG), outs = g => all.filter(it => !inG[it].has(g));
    const gens = [];
    if (allStem) gens.push(() => { const g = pick(names), k = r() < .35 ? 3 : 2, o = outs(g); if (G[g].length < k || o.length < 4 - k) return false; return add(allStem(g), sample(G[g], k), sample(o, 4 - k)); });
    if (oneStem) gens.push(() => { const g = pick(names), o = outs(g); if (o.length < 3) return false; return add(oneStem(g), sample(G[g], 1), sample(o, 3)); });
    if (notStem) gens.push(() => { const g = pick(names), o = outs(g); if (G[g].length < 3 || !o.length) return false; return add(notStem(g), sample(o, 1), sample(G[g], 3)); });
    return gens;
  }
  function fill(gens) {
    gens = gens.concat(matchGens);
    const fails = gens.map(() => 0); let i = 0;
    while (items.length < T && fails.some(f => f < 400)) {
      const k = i++ % gens.length;
      if (fails[k] >= 400) continue;
      if (gens[k]()) fails[k] = 0; else fails[k]++;
    }
    if (items.length > T) items.length = T;
  }
  return { r, ri, pick, sample, add, hw, pairs, both, match, nearNums, wrongNums, years, centuries, most, order, groups, fill, items };
}

/* =====================================================================
   SCIENCE
   ===================================================================== */
const ELEMENTS = ("H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Fr Francium,Ra Radium,Ac Actinium,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium,Bk Berkelium,Cf Californium,Es Einsteinium,Fm Fermium,Md Mendelevium,No Nobelium,Lr Lawrencium,Rf Rutherfordium,Db Dubnium,Sg Seaborgium,Bh Bohrium,Hs Hassium,Mt Meitnerium,Ds Darmstadtium,Rg Roentgenium,Cn Copernicium,Nh Nihonium,Fl Flerovium,Mc Moscovium,Lv Livermorium,Ts Tennessine,Og Oganesson")
  .split(",").map((s, i) => { const p = s.split(" "); return { sym: p[0], name: p[1], z: i + 1 }; });

function science() {
  const b = builder("science", TARGET_BIG);
  b.hw([
    ["Which of these foods is naturally (very slightly) radioactive?", "*Bananas, thanks to potassium-40", "Ice cubes", "Table sugar", "Distilled water"],
    ["Which is denser: ice or liquid water?", "*Liquid water, which is why ice floats", "Ice", "They’re exactly the same", "Depends on the glass"],
    ["Mix explosive sodium with poisonous chlorine gas and you get…", "*Table salt", "Bleach", "Baking soda", "A lawsuit"],
    ["Which travels faster through steel than through air?", "*Sound", "Light", "Both", "Neither"],
    ["Absolute zero is approximately…", "*−273.15 °C", "−459.67 °C", "−100 °C", "0 °C"],
    ["Roughly how much DNA do humans share with chimpanzees?", "*About 98–99%", "About 50%", "About 75%", "About 90%"],
    ["What is the most abundant gas in Earth’s atmosphere?", "*Nitrogen", "Oxygen", "Carbon dioxide", "Argon"],
    ["What is the pH of pure water at 25 °C?", "*7", "0", "14", "1"],
    ["Which of these are genuine states of matter?", "*Plasma", "*Bose–Einstein condensate", "Vacuum", "Energy"],
    ["Diamond and graphite are both made of pure…", "*Carbon", "Silicon", "Boron", "Pressure"],
    ["What does a Geiger counter detect?", "*Ionizing radiation", "Earthquakes", "Magnetic fields", "Ghosts"],
    ["In a vacuum, a hammer and a feather are dropped together. Which lands first?", "*Neither — they land together", "The hammer", "The feather", "Neither ever lands"],
    ["Approximately how fast does light travel in a vacuum?", "*300,000 km per second", "300 km per second", "30,000 km per second", "3 million km per second"],
    ["Which gas makes your voice squeaky when inhaled?", "*Helium", "Neon", "Hydrogen", "Nitrous oxide"],
    ["Which of these is NOT a mixture?", "*Pure water", "Air", "Sea water", "Salad dressing"],
    ["What kind of energy does a stretched rubber band store?", "*Elastic potential energy", "Kinetic energy", "Nuclear energy", "Thermal energy"],
    ["Which scientist’s famous equation is E = mc²?", "*Albert Einstein", "Isaac Newton", "Niels Bohr", "Marie Curie"],
    ["What is the hardest known natural material?", "*Diamond", "Quartz", "Titanium", "Graphene sheets in your pencil"],
    ["A chameleon changes color mainly by…", "*Rearranging nanocrystals in its skin cells", "Changing its blood color", "Absorbing paint from leaves", "Holding its breath"],
    ["Which of these is the best conductor of electricity?", "*Silver", "Copper", "Gold", "Aluminium"],
    ["Which part of an atom has no electric charge?", "*Neutron", "Proton", "Electron", "Nucleus"],
    ["Water boils at a lower temperature on a mountain because…", "*Air pressure is lower up there", "It’s closer to the Sun", "Mountain water is purer", "Gravity is stronger"],
    ["What do you call an animal that eats both plants and meat?", "*Omnivore", "Herbivore", "Carnivore", "Insectivore"],
    ["Which organelle is known as the powerhouse of the cell?", "*Mitochondrion", "Nucleus", "Ribosome", "Golgi apparatus"],
    ["Which force keeps the Moon in orbit around Earth?", "*Gravity", "Magnetism", "Friction", "Centrifugal glue"]
  ]);
  const E = ELEMENTS;
  b.both(E.map(e => [e.sym, e.name]), x => "Which element has the chemical symbol “" + x + "”?", y => "What is the chemical symbol for " + y + "?");
  b.pairs(E.map(e => [e.z, e.name]), x => "Which element has atomic number " + x + "?");
  E.forEach(e => b.add("What is the atomic number of " + e.name + "?", [e.z], b.nearNums(e.z, 3, [1, 2, 3, 8, 18])));
  const FORMULAS = [["water", "H₂O"], ["table salt", "NaCl"], ["carbon dioxide", "CO₂"], ["methane", "CH₄"], ["ammonia", "NH₃"], ["glucose", "C₆H₁₂O₆"], ["sulfuric acid", "H₂SO₄"], ["hydrochloric acid", "HCl"], ["baking soda (sodium bicarbonate)", "NaHCO₃"], ["ozone", "O₃"], ["hydrogen peroxide", "H₂O₂"], ["chalk (calcium carbonate)", "CaCO₃"], ["laughing gas (nitrous oxide)", "N₂O"], ["carbon monoxide", "CO"], ["caustic soda (sodium hydroxide)", "NaOH"], ["nitric acid", "HNO₃"], ["propane", "C₃H₈"], ["butane", "C₄H₁₀"], ["table sugar (sucrose)", "C₁₂H₂₂O₁₁"], ["quartz (silicon dioxide)", "SiO₂"], ["rust (iron(III) oxide)", "Fe₂O₃"], ["potassium chloride", "KCl"], ["magnesium oxide", "MgO"], ["ethanol", "C₂H₅OH"], ["acetic acid (vinegar)", "CH₃COOH"], ["sulfur dioxide", "SO₂"], ["nitrogen gas", "N₂"], ["oxygen gas", "O₂"]];
  b.both(FORMULAS, x => "What is the chemical formula of " + x + "?", y => "Which substance has the formula " + y + "?");
  const SCIENTISTS = [["the discovery of penicillin", "Alexander Fleming"], ["the theory of general relativity", "Albert Einstein"], ["the three laws of motion", "Isaac Newton"], ["the theory of evolution by natural selection", "Charles Darwin"], ["pioneering research on radioactivity", "Marie Curie"], ["creating the periodic table", "Dmitri Mendeleev"], ["discovering electromagnetic induction", "Michael Faraday"], ["the heliocentric (Sun-centred) model", "Nicolaus Copernicus"], ["the laws of planetary motion", "Johannes Kepler"], ["discovering the electron", "J. J. Thomson"], ["discovering the atomic nucleus", "Ernest Rutherford"], ["discovering the neutron", "James Chadwick"], ["the laws of inheritance using pea plants", "Gregor Mendel"], ["discovering X-rays", "Wilhelm Röntgen"], ["the uncertainty principle", "Werner Heisenberg"], ["the wave equation of quantum mechanics", "Erwin Schrödinger"], ["the equations of electromagnetism", "James Clerk Maxwell"], ["describing blood circulation", "William Harvey"], ["coining the word “cell”", "Robert Hooke"], ["first observing microorganisms", "Antonie van Leeuwenhoek"], ["proposing continental drift", "Alfred Wegener"], ["the quantum hypothesis", "Max Planck"], ["the exclusion principle", "Wolfgang Pauli"], ["naming oxygen and hydrogen", "Antoine Lavoisier"], ["pasteurization", "Louis Pasteur"], ["the X-ray image “Photo 51” of DNA", "Rosalind Franklin"], ["telescopic discovery of Jupiter’s four big moons", "Galileo Galilei"], ["the law of buoyancy (“Eureka!”)", "Archimedes"]];
  b.both(SCIENTISTS, x => "Who is credited with " + x + "?", y => "Which of these is " + y + " best known for?");
  const UNITS = [["force", "newton"], ["energy", "joule"], ["power", "watt"], ["pressure", "pascal"], ["electric charge", "coulomb"], ["electrical resistance", "ohm"], ["frequency", "hertz"], ["electric current", "ampere"], ["voltage", "volt"], ["thermodynamic temperature", "kelvin"], ["amount of substance", "mole"], ["luminous intensity", "candela"], ["mass", "kilogram"], ["magnetic flux density", "tesla"], ["capacitance", "farad"], ["inductance", "henry"], ["radioactivity", "becquerel"], ["absorbed radiation dose", "gray"], ["magnetic flux", "weber"], ["electrical conductance", "siemens"]];
  b.both(UNITS, x => "What is the SI unit of " + x + "?", y => "The " + y + " is the SI unit of…");
  const G = {
    "noble gases": ["Helium", "Neon", "Argon", "Krypton", "Xenon", "Radon"],
    "alkali metals": ["Lithium", "Sodium", "Potassium", "Rubidium", "Caesium", "Francium"],
    "halogens": ["Fluorine", "Chlorine", "Bromine", "Iodine", "Astatine"],
    "alkaline earth metals": ["Beryllium", "Magnesium", "Calcium", "Strontium", "Barium", "Radium"],
    "lanthanides": E.filter(e => e.z >= 57 && e.z <= 71).map(e => e.name),
    "actinides": E.filter(e => e.z >= 89 && e.z <= 103).map(e => e.name),
    "elements that are liquid at room temperature": ["Mercury", "Bromine"],
    "precious (noble) metals": ["Gold", "Silver", "Platinum", "Palladium", "Rhodium", "Iridium", "Osmium", "Ruthenium"]
  };
  b.fill([b.most(E.map(e => [e.name, e.z]), "Which of these elements has the highest atomic number?", "Which of these elements has the lowest atomic number?")]
    .concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   TECH
   ===================================================================== */
function tech() {
  const b = builder("tech", TARGET_BIG);
  b.hw([
    ["What was the first computer “bug”?", "*A moth stuck in the Harvard Mark II (1947)", "A typo in early Fortran", "A beetle inside ENIAC", "A spider in a UNIVAC"],
    ["What does an HTTP 404 error mean?", "*Page not found", "Server overheated", "Access forbidden", "Too many requests"],
    ["Which HTTP status code means “I’m a teapot”?", "*418", "404", "500", "451"],
    ["What was the first .com domain ever registered (1985)?", "*symbolics.com", "ibm.com", "apple.com", "google.com"],
    ["Which of these is a markup language rather than a programming language?", "*HTML", "Python", "C", "Rust"],
    ["What does “Wi-Fi” officially stand for?", "*Nothing — it’s a brand name", "Wireless Fidelity", "Wide Fiber", "Wireless Finder"],
    ["In binary, what is 1 + 1?", "*10", "2", "11", "1"],
    ["Moore’s Law says transistor counts double roughly every…", "*Two years", "Six months", "Ten years", "Time you buy a laptop"],
    ["Which of these are web browsers?", "*Firefox", "*Safari", "Python", "Linux"],
    ["Ada Lovelace is often called the world’s first…", "*Computer programmer", "Robot", "Video game designer", "Hacker"],
    ["What does “open source” software mean?", "*Its source code is public to use and modify", "It’s always free of bugs", "It runs only on Linux", "Anyone can open the computer case"],
    ["In most programming languages, 0.1 + 0.2 equals…", "*0.30000000000000004", "0.3 exactly", "0.12", "An error"],
    ["What is the name of the “@” symbol in an email address?", "*At sign", "Hashtag", "Ampersand", "Asterisk"],
    ["Which keyboard shortcut undoes your last action on most computers?", "*Ctrl/Cmd + Z", "Ctrl/Cmd + U", "Ctrl/Cmd + X", "Ctrl/Cmd + Q"],
    ["What does a “firewall” do?", "*Filters network traffic in and out", "Cools the processor", "Backs up your files", "Speeds up Wi-Fi"],
    ["Which of these is a type of malware that locks your files for payment?", "*Ransomware", "Firmware", "Shareware", "Freeware"],
    ["Which number system uses digits 0–9 and letters A–F?", "*Hexadecimal", "Binary", "Octal", "Roman"],
    ["What does “phishing” refer to?", "*Tricking people into revealing passwords or data", "Downloading music", "Cleaning a hard drive", "Fishing with a drone"],
    ["Which company created the Android operating system before Google bought it?", "*Android Inc.", "Samsung", "Nokia", "BlackBerry"],
    ["Which of these is the largest unit of storage?", "*Petabyte", "Terabyte", "Gigabyte", "Megabyte"]
  ]);
  const ACRONYMS = [["HTML", "HyperText Markup Language"], ["CSS", "Cascading Style Sheets"], ["HTTP", "Hypertext Transfer Protocol"], ["URL", "Uniform Resource Locator"], ["CPU", "Central Processing Unit"], ["GPU", "Graphics Processing Unit"], ["RAM", "Random-Access Memory"], ["ROM", "Read-Only Memory"], ["SSD", "Solid-State Drive"], ["HDD", "Hard Disk Drive"], ["USB", "Universal Serial Bus"], ["LAN", "Local Area Network"], ["WAN", "Wide Area Network"], ["VPN", "Virtual Private Network"], ["DNS", "Domain Name System"], ["IP", "Internet Protocol"], ["TCP", "Transmission Control Protocol"], ["UDP", "User Datagram Protocol"], ["SQL", "Structured Query Language"], ["API", "Application Programming Interface"], ["JSON", "JavaScript Object Notation"], ["XML", "Extensible Markup Language"], ["PDF", "Portable Document Format"], ["GIF", "Graphics Interchange Format"], ["JPEG", "Joint Photographic Experts Group"], ["PNG", "Portable Network Graphics"], ["SaaS", "Software as a Service"], ["IoT", "Internet of Things"], ["BIOS", "Basic Input/Output System"], ["LED", "Light-Emitting Diode"], ["LCD", "Liquid Crystal Display"], ["OLED", "Organic Light-Emitting Diode"], ["NFC", "Near-Field Communication"], ["GPS", "Global Positioning System"], ["SIM", "Subscriber Identity Module"], ["FTP", "File Transfer Protocol"], ["SSH", "Secure Shell"], ["SMTP", "Simple Mail Transfer Protocol"], ["IMAP", "Internet Message Access Protocol"], ["ISP", "Internet Service Provider"], ["CLI", "Command-Line Interface"], ["GUI", "Graphical User Interface"], ["IDE", "Integrated Development Environment"], ["CDN", "Content Delivery Network"], ["DDoS", "Distributed Denial of Service"], ["SSL", "Secure Sockets Layer"], ["TLS", "Transport Layer Security"], ["MAC (address)", "Media Access Control"], ["QR (code)", "Quick Response"], ["RAID", "Redundant Array of Independent Disks"], ["ASCII", "American Standard Code for Information Interchange"], ["NAS", "Network-Attached Storage"], ["OCR", "Optical Character Recognition"], ["UX", "User Experience"], ["CMS", "Content Management System"], ["CRM", "Customer Relationship Management"], ["ERP", "Enterprise Resource Planning"], ["VR", "Virtual Reality"], ["AR", "Augmented Reality"], ["RFID", "Radio-Frequency Identification"], ["HDMI", "High-Definition Multimedia Interface"], ["DRAM", "Dynamic Random-Access Memory"], ["SoC", "System on a Chip"], ["FPGA", "Field-Programmable Gate Array"], ["ASIC", "Application-Specific Integrated Circuit"], ["CAPTCHA", "Completely Automated Public Turing test to tell Computers and Humans Apart"], ["OS", "Operating System"], ["PHP", "PHP: Hypertext Preprocessor"], ["WWW", "World Wide Web"], ["Wi-Fi WPA", "Wi-Fi Protected Access"]];
  b.both(ACRONYMS, x => "What does " + x + " stand for?", y => "Which acronym stands for “" + y + "”?");
  const CREATORS = [["the World Wide Web", "Tim Berners-Lee"], ["the Linux kernel", "Linus Torvalds"], ["Git", "Linus Torvalds"], ["Python", "Guido van Rossum"], ["the C programming language", "Dennis Ritchie"], ["JavaScript", "Brendan Eich"], ["Java", "James Gosling"], ["C++", "Bjarne Stroustrup"], ["Ruby", "Yukihiro Matsumoto"], ["PHP", "Rasmus Lerdorf"], ["Rust", "Graydon Hoare"], ["Swift", "Chris Lattner"], ["the Analytical Engine design", "Charles Babbage"], ["the Turing machine concept", "Alan Turing"], ["the first published algorithm for a machine", "Ada Lovelace"], ["Bitcoin", "Satoshi Nakamoto"], ["Amazon", "Jeff Bezos"], ["Facebook", "Mark Zuckerberg"], ["the first email between computers (1971)", "Ray Tomlinson"], ["Moore’s Law", "Gordon Moore"], ["COBOL (and the word “debugging”)", "Grace Hopper"], ["the telephone patent (1876)", "Alexander Graham Bell"], ["the first practical long-lasting light bulb", "Thomas Edison"], ["the computer mouse", "Douglas Engelbart"], ["Wikipedia", "Jimmy Wales and Larry Sanger"], ["Google", "Larry Page and Sergey Brin"], ["Microsoft", "Bill Gates and Paul Allen"], ["Apple", "Steve Jobs and Steve Wozniak"], ["Instagram", "Kevin Systrom and Mike Krieger"], ["WhatsApp", "Jan Koum and Brian Acton"], ["Netflix", "Reed Hastings and Marc Randolph"], ["Intel", "Robert Noyce and Gordon Moore"], ["the Unix operating system", "Ken Thompson and Dennis Ritchie"], ["the transistor (1947)", "Bardeen, Brattain and Shockley"]];
  b.both(CREATORS, x => "Who created " + x + "?", y => "Which of these did " + y + " create or found?");
  const YEARS = [["the first iPhone went on sale", 2007], ["Tim Berners-Lee proposed the World Wide Web", 1989], ["Ray Tomlinson sent the first network email", 1971], ["Google was founded", 1998], ["Facebook launched", 2004], ["YouTube launched", 2005], ["Wikipedia launched", 2001], ["Amazon was founded", 1994], ["Windows 95 was released", 1995], ["the Linux kernel was first released", 1991], ["Java was released", 1995], ["the C language was created", 1972], ["ARPANET sent its first message", 1969], ["the Bitcoin white paper was published", 2008], ["Twitter launched", 2006], ["Instagram launched", 2010], ["WhatsApp was founded", 2009], ["the first Android phone went on sale", 2008], ["ChatGPT was released", 2022], ["Netflix was founded", 1997], ["Apple was founded", 1976], ["Microsoft was founded", 1975], ["Nintendo was founded", 1889], ["Sony was founded", 1946], ["Intel was founded", 1968], ["Nvidia was founded", 1993], ["the Game Boy was released", 1989], ["the first Macintosh was released", 1984], ["the IBM PC (model 5150) was released", 1981], ["Git was created", 2005], ["the QR code was invented", 1994], ["the first SMS text message was sent", 1992], ["Tetris was created", 1984], ["Atari’s Pong was released", 1972], ["Minecraft was first released publicly", 2009], ["the USB 1.0 standard was released", 1996], ["the first Wi-Fi standard (802.11) was published", 1997]];
  b.years(YEARS, e => "When did this happen? " + cap(e) + ".");
  const units = ["Bit", "Byte", "Kilobyte", "Megabyte", "Gigabyte", "Terabyte", "Petabyte", "Exabyte", "Zettabyte", "Yottabyte"];
  const EXT = [[".py", "Python"], [".js", "JavaScript"], [".rb", "Ruby"], [".java", "Java"], [".cpp", "C++"], [".cs", "C#"], [".go", "Go"], [".rs", "Rust"], [".swift", "Swift"], [".kt", "Kotlin"], [".php", "PHP"], [".ts", "TypeScript"], [".sql", "SQL"], [".sh", "Shell script"], [".md", "Markdown"], [".csv", "Comma-separated values"], [".exe", "Windows program"], [".apk", "Android app package"], [".dmg", "macOS disk image"], [".svg", "Scalable vector graphic"], [".mp3", "Compressed audio"], [".zip", "Compressed archive"]];
  b.both(EXT, x => "A file ending in " + x + " is most likely…", y => "Which file extension is used for: " + y + "?");
  const PORTS = [["HTTP", 80], ["HTTPS", 443], ["SSH", 22], ["FTP (control)", 21], ["SMTP", 25], ["DNS", 53], ["Telnet", 23], ["Remote Desktop (RDP)", 3389], ["MySQL", 3306], ["PostgreSQL", 5432]];
  b.both(PORTS, x => "Which port does " + x + " use by default?", y => "Which protocol uses port " + y + " by default?");
  const yearRows = YEARS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([
    () => { const n = 5 + b.ri(251), bin = n.toString(2); return b.add("What is binary " + bin + " in decimal?", [n], b.wrongNums(n, [n ^ 1, n ^ 2, n ^ 4, n ^ 8].filter(x => x > 0), [1, 2, 4])); },
    () => { const n = 5 + b.ri(251), bin = n.toString(2), w = uniq([n ^ 1, n ^ 2, n ^ 4, n + 1, n - 1].filter(x => x > 0 && x !== n)).slice(0, 3).map(x => x.toString(2)); return w.length === 3 && b.add("What is " + n + " written in binary?", [bin], w); },
    () => { const n = 16 + b.ri(240), hex = n.toString(16).toUpperCase(); return b.add("What is hexadecimal 0x" + hex + " in decimal?", [n], b.wrongNums(n, [n + 16, n - 16, parseInt(hex.split("").reverse().join(""), 16)], [1, 2, 6])); },
    () => { const n = 16 + b.ri(240), h = x => x.toString(16).toUpperCase(), w = uniq([h(n + 1), h(n - 1), h(n + 16), h(n - 16), h(n).split("").reverse().join("")]).filter(x => x !== h(n) && !/^-/.test(x)); return w.length >= 3 && b.add("What is " + n + " written in hexadecimal?", [h(n)], b.sample(w, 3)); },
    () => { const n = 2 + b.ri(63); return b.add("How many bits are in " + n + " bytes?", [n * 8], b.wrongNums(n * 8, [n * 10, n * 4, n * 16], [8])); },
    b.order(units, "Which of these units of data is the smallest?", "Which of these units of data is the largest?"),
    b.most(yearRows, "Which of these happened most recently?", "Which of these happened first?")
  ]);
  return b.items;
}

/* =====================================================================
   AI
   ===================================================================== */
function ai() {
  const b = builder("ai", TARGET_BIG);
  b.hw([
    ["What does the “T” in GPT stand for?", "*Transformer", "Turing", "Token", "Training"],
    ["What does GPT stand for?", "*Generative Pre-trained Transformer", "General Purpose Thinker", "Global Prediction Tool", "Graphical Processing Transformer"],
    ["When an AI confidently states something false, it’s called…", "*A hallucination", "A dream", "A glitch", "Creative accounting"],
    ["Which board game did DeepMind’s AlphaGo master?", "*Go", "Chess", "Poker", "Monopoly"],
    ["Which of these make a model more likely to overfit?", "*Too little training data", "*Far more parameters than the data supports", "A held-out validation set", "Regularization"],
    ["“Garbage in, garbage out” in machine learning means…", "*Bad training data produces bad models", "Models must delete old data", "Recycling servers saves energy", "Outputs are always messy"],
    ["The 2017 paper that introduced the Transformer was titled…", "*Attention Is All You Need", "Transformers: More Than Meets the AI", "Deep Learning Is Enough", "Neural Networks Rise"],
    ["Roughly how does a large language model write text?", "*By predicting the next token, one at a time", "By searching the web for each sentence", "By copying whole pages from memory", "By asking a hidden human"],
    ["Which 1966 program imitated a psychotherapist?", "*ELIZA", "SHRDLU", "Deep Blue", "Watson"],
    ["The “AI winter” refers to…", "*Periods when AI funding and interest dried up", "AI that only runs in cold data centres", "A 1990s chess robot", "Neural networks freezing up"],
    ["In a language model, a higher “temperature” makes output…", "*More random and varied", "More accurate", "Shorter", "Slower to load"],
    ["To a language model, a “token” is…", "*A chunk of text, often part of a word", "A cryptocurrency", "A password", "A single pixel"],
    ["Which chess champion lost a match to IBM’s Deep Blue in 1997?", "*Garry Kasparov", "Magnus Carlsen", "Bobby Fischer", "Anatoly Karpov"],
    ["Which of these are generative models?", "*GANs", "*Diffusion models", "k-means clustering", "Linear regression"],
    ["A “CAPTCHA” is a kind of reverse…", "*Turing test", "Search engine", "Firewall", "Neural network"],
    ["What does “training” a neural network actually adjust?", "*Its weights (parameters)", "Its screen brightness", "The size of its data centre", "Its programming language"],
    ["Which company developed the Claude family of AI models?", "*Anthropic", "OpenAI", "Google", "Meta"],
    ["What is “RLHF”?", "*Reinforcement learning from human feedback", "Recursive language hyper-filtering", "Real-life hardware feedback", "Rapid learning, high frequency"],
    ["What does “AGI” usually stand for?", "*Artificial general intelligence", "Automated graphics interface", "Advanced Google index", "Algorithmic gradient iteration"],
    ["Which kind of AI learns by trial, error and rewards?", "*Reinforcement learning", "Supervised learning", "Unsupervised learning", "Rule-based expert systems"]
  ]);
  const TERMS = [["Overfitting", "a model memorizes its training data and fails on new data"], ["Underfitting", "a model is too simple to capture the pattern in the data"], ["Gradient descent", "repeatedly nudging parameters downhill to reduce error"], ["Backpropagation", "passing error signals backward through a network to update weights"], ["Transformer", "a neural network architecture built around attention"], ["Attention", "letting a model weigh which parts of the input matter most"], ["Embedding", "representing words or items as vectors of numbers"], ["Large language model", "a huge neural network trained to predict text"], ["Reinforcement learning", "learning by trial and error from rewards"], ["Supervised learning", "learning from examples that come with correct labels"], ["Unsupervised learning", "finding structure in data that has no labels"], ["Fine-tuning", "further training a pre-trained model on a narrower task"], ["Epoch", "one full pass through the training data"], ["Learning rate", "how big a step the model takes on each update"], ["Loss function", "a number measuring how wrong the model’s predictions are"], ["Activation function", "a function that adds non-linearity to a neuron’s output"], ["Dropout", "randomly switching off neurons during training to reduce overfitting"], ["Convolutional neural network", "a network specialized for grid data like images"], ["Recurrent neural network", "a network that processes sequences step by step with memory"], ["Generative adversarial network", "two networks competing: a generator and a discriminator"], ["Diffusion model", "a model that creates images by gradually removing noise"], ["Turing test", "judging whether a machine’s conversation is indistinguishable from a human’s"], ["Test set", "data held back to evaluate a model after training"], ["Precision", "of everything predicted positive, the share that really was positive"], ["Recall", "of everything truly positive, the share the model found"], ["Batch size", "how many examples are processed before each weight update"], ["Hyperparameter", "a setting chosen before training, like the learning rate"], ["Feature", "an input variable the model uses to make predictions"], ["Label", "the correct answer attached to a training example"], ["Classification", "predicting which category something belongs to"], ["Regression", "predicting a continuous number"], ["Clustering", "grouping similar items without predefined labels"], ["Transfer learning", "reusing knowledge from one task to help with another"], ["Zero-shot learning", "doing a task without any examples of it"], ["Few-shot prompting", "showing a model a handful of examples in the prompt"], ["Chain-of-thought", "having a model reason step by step before answering"], ["Context window", "the maximum amount of text a model can consider at once"], ["Retrieval-augmented generation", "fetching relevant documents and feeding them to a model before it answers"], ["Inference", "using a trained model to make predictions"], ["Parameter", "a learned weight inside a model"], ["Softmax", "turning raw scores into probabilities that sum to 1"], ["Tokenizer", "the tool that splits text into tokens"], ["Computer vision", "the field of teaching machines to understand images"], ["Natural language processing", "the field of teaching machines to understand human language"], ["Benchmark", "a standard test used to compare models"], ["Data augmentation", "creating extra training examples by tweaking existing ones"], ["Quantization", "storing model weights with fewer bits to save memory"], ["Distillation", "training a small model to imitate a bigger one"], ["Prompt injection", "hiding instructions in input to hijack a model’s behaviour"], ["Alignment", "making AI systems act in line with human intentions and values"], ["Bias (in data)", "systematic skew in data that leads to unfair predictions"], ["Vanishing gradient", "error signals shrinking to almost nothing in deep networks"]];
  b.both(TERMS, x => "What does “" + x + "” mean in AI?", y => "Which AI term matches: “" + y + "”?");
  const PEOPLE = [["proposing the Imitation Game (Turing test)", "Alan Turing"], ["coining the term “artificial intelligence”", "John McCarthy"], ["building the Perceptron (1958)", "Frank Rosenblatt"], ["creating the ELIZA chatbot", "Joseph Weizenbaum"], ["the Three Laws of Robotics", "Isaac Asimov"], ["introducing the word “robot” in the play R.U.R.", "Karel Čapek"], ["inventing generative adversarial networks", "Ian Goodfellow"], ["co-inventing LSTM networks", "Sepp Hochreiter and Jürgen Schmidhuber"], ["pioneering convolutional networks (LeNet)", "Yann LeCun"], ["popularizing backpropagation and winning the 2024 Physics Nobel", "Geoffrey Hinton"], ["co-founding DeepMind and sharing the 2024 Chemistry Nobel for AlphaFold", "Demis Hassabis"], ["creating the ImageNet dataset", "Fei-Fei Li"], ["inventing Hopfield networks", "John Hopfield"], ["leading the AlexNet breakthrough (2012)", "Alex Krizhevsky"], ["early work on deep learning that shared the 2018 Turing Award with Hinton and LeCun", "Yoshua Bengio"], ["the Dartmouth workshop co-organizer who wrote “The Society of Mind”", "Marvin Minsky"]];
  b.both(PEOPLE, x => "Who is known for " + x + "?", y => "What is " + y + " known for?");
  const MAKERS = [["GPT models", "OpenAI"], ["Claude", "Anthropic"], ["Gemini", "Google"], ["Llama", "Meta"], ["AlphaGo", "DeepMind"], ["Watson (Jeopardy! champion)", "IBM"], ["Deep Blue", "IBM"], ["Siri", "Apple"], ["Alexa", "Amazon"], ["Grok", "xAI"], ["Le Chat", "Mistral AI"], ["DALL·E", "OpenAI"], ["Stable Diffusion", "Stability AI"], ["Cortana", "Microsoft"], ["AlphaFold", "DeepMind"], ["Copilot (the Windows/Office assistant)", "Microsoft"]];
  b.both(MAKERS, x => "Which organization created " + x + "?", y => "Which of these was made by " + y + "?");
  const YEARS = [["Turing published “Computing Machinery and Intelligence”", 1950], ["the Dartmouth workshop launched AI as a field", 1956], ["the Perceptron was introduced", 1958], ["ELIZA was created", 1966], ["the backpropagation paper by Rumelhart, Hinton and Williams appeared", 1986], ["Deep Blue beat Garry Kasparov", 1997], ["IBM Watson won Jeopardy!", 2011], ["AlexNet won the ImageNet challenge", 2012], ["GANs were introduced", 2014], ["AlphaGo beat Lee Sedol", 2016], ["“Attention Is All You Need” was published", 2017], ["BERT was released", 2018], ["GPT-3 was announced", 2020], ["ChatGPT was released", 2022], ["AI pioneers won Nobel Prizes in physics and chemistry", 2024], ["the word “robot” first appeared in R.U.R.", 1920], ["Asimov’s Three Laws first appeared in a story", 1942], ["the ImageNet dataset was presented", 2009], ["word2vec was published", 2013], ["DeepMind’s Atari-playing DQN appeared in Nature", 2015], ["GPT-2 was announced", 2019], ["GPT-4 was released", 2023], ["the first Roomba robot vacuum went on sale", 2002], ["Stanford’s car Stanley won the DARPA Grand Challenge", 2005]];
  b.years(YEARS, e => "When did this happen? " + cap(e) + ".");
  const G = {
    "activation functions": ["ReLU", "Sigmoid", "Tanh", "GELU", "Leaky ReLU", "Swish"],
    "optimizers": ["SGD", "Adam", "RMSprop", "Adagrad", "AdamW"],
    "loss functions": ["Cross-entropy", "Mean squared error", "Hinge loss", "Mean absolute error", "Huber loss"],
    "neural network architectures": ["Transformer", "CNN", "RNN", "LSTM", "Autoencoder", "U-Net", "ResNet"],
    "supervised learning methods": ["Linear regression", "Logistic regression", "Support vector machine", "Random forest"],
    "unsupervised learning methods": ["k-means clustering", "Principal component analysis", "Hierarchical clustering", "DBSCAN"],
    "reinforcement learning methods": ["Q-learning", "SARSA", "Policy gradient", "Actor–critic"]
  };
  const yearRows = YEARS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([
    b.most(yearRows, "Which of these happened most recently?", "Which of these happened first?"),
    // confusion-matrix arithmetic
    () => { const tp = 5 * (2 + b.ri(19)), fp = 5 * b.ri(12); if (!fp) return false; const p = Math.round(100 * tp / (tp + fp)); return b.add("A spam filter flags " + (tp + fp) + " emails; " + tp + " really are spam. What is its precision (rounded)?", [p + "%"], b.wrongNums(p, [Math.round(100 * fp / (tp + fp))], [3, 5, 10]).map(x => x + "%")); },
    () => { const tp = 5 * (2 + b.ri(19)), fn = 5 * b.ri(12); if (!fn) return false; const rc = Math.round(100 * tp / (tp + fn)); return b.add("There are " + (tp + fn) + " cats in a photo set and the model finds " + tp + " of them. What is its recall (rounded)?", [rc + "%"], b.wrongNums(rc, [Math.round(100 * fn / (tp + fn))], [3, 5, 10]).map(x => x + "%")); },
    () => { const total = 50 * (2 + b.ri(19)), right = Math.round(total * (0.5 + b.r() * 0.49)); const acc = Math.round(100 * right / total); return b.add("A model gets " + right + " of " + total + " test examples right. What is its accuracy (rounded)?", [acc + "%"], b.wrongNums(acc, [100 - acc], [2, 4, 7]).map(x => x + "%")); },
    () => { const n = 1000 * (1 + b.ri(40)), batch = [8, 16, 32, 50, 100, 125, 250][b.ri(7)]; if (n % batch) return false; const s = n / batch; return b.add("With " + fmtNum(n) + " training examples and a batch size of " + batch + ", how many steps make one epoch?", [fmtNum(s)], b.wrongNums(s, [n * batch, s * 2, Math.round(s / 2)], [1, 10]).map(fmtNum)); }
  ].concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   MATH
   ===================================================================== */
function math() {
  const b = builder("math", TARGET_BIG);
  b.hw([
    ["A bat and a ball cost $1.10. The bat costs $1 more than the ball. How much is the ball?", "*5 cents", "10 cents", "15 cents", "1 cent"],
    ["Lily pads double every day and cover a pond on day 48. When was it half covered?", "*Day 47", "Day 24", "Day 12", "Day 46"],
    ["5 machines make 5 widgets in 5 minutes. How long do 100 machines take to make 100 widgets?", "*5 minutes", "100 minutes", "20 minutes", "1 minute"],
    ["How many times can you subtract 5 from 25?", "*Once — after that it’s 20", "5 times", "4 times", "Infinitely"],
    ["What is 0.999… (repeating forever) equal to?", "*Exactly 1", "Slightly less than 1", "0.9", "It’s undefined"],
    ["Which is bigger: 2¹⁰ or 10³?", "*2¹⁰ (it’s 1,024)", "10³", "They’re equal", "Impossible to tell"],
    ["A farmer has 17 sheep. All but 9 run away. How many are left?", "*9", "8", "17", "0"],
    ["What is the sum of all whole numbers from 1 to 100?", "*5,050", "5,000", "10,100", "4,950"],
    ["Which number is neither prime nor composite?", "*1", "0 only", "2", "9"],
    ["What is 0! (zero factorial)?", "*1", "0", "Undefined", "Infinity"],
    ["Divide 30 by one half, then add 10. What do you get?", "*70", "25", "15", "40"],
    ["How many squares of any size are on a standard chessboard?", "*204", "64", "128", "256"],
    ["Monty Hall: you pick door 1, the host opens a goat door. Should you switch?", "*Yes — switching wins 2/3 of the time", "No — staying is better", "It’s exactly 50/50", "Only on Tuesdays"],
    ["How many people are needed for a better-than-even chance two share a birthday?", "*23", "183", "50", "366"],
    ["Which of these are irrational numbers?", "*√2", "*π", "0.5", "22/7"],
    ["At 3:15, what is the angle between a clock’s hour and minute hands?", "*7.5°", "0°", "15°", "90°"],
    ["A price rises 50%, then falls 50%. Overall it has…", "*Fallen 25%", "Returned to the start", "Risen 25%", "Fallen 50%"],
    ["What is the only even prime number?", "*2", "4", "0", "There isn’t one"],
    ["If you write all numbers from 1 to 100, how many times do you write the digit 9?", "*20", "10", "11", "19"],
    ["Which shape has the largest area for a fixed perimeter?", "*A circle", "A square", "An equilateral triangle", "A regular hexagon"],
    ["What do you get if you multiply every digit 0–9 together?", "*0", "362,880", "3,628,800", "45"],
    ["A snail climbs 3 m up a 10 m wall each day and slips 2 m each night. On which day does it reach the top?", "*Day 8", "Day 10", "Day 7", "Day 9"],
    ["What is 1 ÷ 0?", "*Undefined", "0", "1", "Infinity, exactly"],
    ["What is the next prime after 89?", "*97", "91", "93", "95"],
    ["A rectangle is 8 by 2. A square has the same perimeter. Which has more area?", "*The square (25 vs 16)", "The rectangle", "They’re equal", "Can’t tell"]
  ]);
  const primes = [], comps = [];
  for (let n = 11; n < 250; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) primes.push(n); else if (n % 2 && n % 5) comps.push(n); }
  const frac = (n, d) => { const g = gcd(n, d); n /= g; d /= g; return d === 1 ? String(n) : n + "/" + d; };
  const angle = (h, m) => { const a = Math.abs(30 * (h % 12) - 5.5 * m); return Math.min(a, 360 - a); };
  const fmtDeg = a => (Number.isInteger(a) ? a : a.toFixed(1)) + "°";
  for (let n = 3; n <= 20; n++) b.add("What is the sum of the interior angles of a " + n + "-sided polygon?", [((n - 2) * 180) + "°"], b.wrongNums((n - 2) * 180, [n * 180, (n - 1) * 180, (n - 3) * 180], [180]).map(x => x + "°"));
  [3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45, 60, 72, 90].forEach(n => { const a = 180 - 360 / n; b.add("Each interior angle of a regular " + n + "-sided polygon measures…", [a + "°"], b.wrongNums(a, [360 / n, 180 - 180 / n].filter(Number.isInteger), [1, 2, 4, 6]).map(x => x + "°")); });
  for (let n = 5; n <= 20; n++) b.add("What is 2 to the power of " + n + "?", [fmtNum(2 ** n)], b.wrongNums(2 ** n, [2 ** (n - 1), 2 ** (n + 1), 2 * n, n * n]).map(fmtNum));
  for (let n = 4; n <= 10; n++) { let f = 1; for (let i = 2; i <= n; i++) f *= i; b.add("What is " + n + "! (" + n + " factorial)?", [fmtNum(f)], b.wrongNums(f, [f / n, f * (n + 1), n * n], [1, 10]).map(fmtNum)); }
  b.fill([
    () => { const p = [5, 10, 15, 20, 25, 30, 35, 40, 45, 60, 75, 80, 120, 125, 150, 200][b.ri(16)], n = 20 * (1 + b.ri(45)), a = p * n / 100; return b.add("What is " + p + "% of " + n + "?", [fmtNum(a)], b.wrongNums(a, [n * 100 / p, a * 2, a / 2, n - a].filter(Number.isInteger)).map(fmtNum)); },
    () => { const a = 2 + b.ri(15), x = 2 + b.ri(10), y = 2 + b.ri(10), d = 1 + b.ri(15), v = a + x * y - d; if (v < 0) return false; return b.add("What is " + a + " + " + x + " × " + y + " − " + d + "?", [v], b.wrongNums(v, [(a + x) * y - d, a + x * (y - d)].filter(t => t >= 0))); },
    () => { const x = 2 + b.ri(12), y = 2 + b.ri(9), q = 2 + b.ri(9), c = q * (2 + b.ri(9)), v = x * y - c / q; if (v < 0) return false; return b.add("What is " + x + " × " + y + " − " + c + " ÷ " + q + "?", [v], b.wrongNums(v, [(x * y - c) / q].filter(t => Number.isInteger(t) && t >= 0))); },
    () => { const n = 11 + b.ri(89); return b.add("What is " + n + "²?", [fmtNum(n * n)], b.wrongNums(n * n, [(n - 1) * (n - 1), (n + 1) * (n + 1), n * 2], [10, 20]).map(fmtNum)); },
    () => { const n = 11 + b.ri(50); return b.add("What is the square root of " + fmtNum(n * n) + "?", [n], b.wrongNums(n, [], [1, 2, 3])); },
    () => b.add("Which of these numbers is prime?", [b.pick(primes)], b.sample(comps, 3)),
    () => b.add("Which of these numbers is NOT prime?", [b.pick(comps)], b.sample(primes, 3)),
    () => b.add("Which of these numbers are prime?", b.sample(primes, 2), b.sample(comps, 2)),
    () => { const s = 2 + b.ri(40), d = 3 + b.ri(15), seq = [0, 1, 2, 3].map(i => s + i * d); return b.add("What comes next: " + seq.join(", ") + ", …?", [s + 4 * d], b.wrongNums(s + 4 * d, [s + 4 * d - 1, s + 3 * d + d * 2], [1, 2, d])); },
    () => { const s = 1 + b.ri(5), q = 2 + b.ri(3), seq = [0, 1, 2, 3].map(i => s * q ** i); return b.add("What comes next: " + seq.join(", ") + ", …?", [s * q ** 4], b.wrongNums(s * q ** 4, [seq[3] + (seq[3] - seq[2]), seq[3] * (q + 1)], [q, 2 * q])); },
    () => { const n = 1 + b.ri(25), seq = [0, 1, 2, 3].map(i => (n + i) ** 2); return b.add("What comes next: " + seq.join(", ") + ", …?", [(n + 4) ** 2], b.wrongNums((n + 4) ** 2, [seq[3] + (seq[3] - seq[2])], [1, 2, 4])); },
    () => { let x = 1 + b.ri(12), y = 1 + b.ri(12); const seq = [x, y]; for (let i = 0; i < 4; i++) seq.push(seq[seq.length - 1] + seq[seq.length - 2]); const nx = seq[4] + seq[5]; return b.add("What comes next: " + seq.join(", ") + ", …?", [nx], b.wrongNums(nx, [seq[5] * 2, seq[5] + (seq[5] - seq[4])], [1, 2, 3])); },
    () => { const x = 2 + b.ri(24), a = 2 + b.ri(11), c = 1 + b.ri(40), sign = b.r() < .5, rhs = sign ? a * x + c : a * x - c; if (rhs <= 0) return false; return b.add("Solve for x: " + a + "x " + (sign ? "+" : "−") + " " + c + " = " + rhs, [x], b.wrongNums(x, [Math.round((rhs + (sign ? c : -c)) / a), rhs - c].filter(t => t > 0 && Number.isInteger(t)), [1, 2, 3])); },
    () => { const p = 2 + b.ri(8), q = 2 + b.ri(8), m = 1 + b.ri(p - 1), n = 1 + b.ri(q - 1), num = m * q + n * p, den = p * q, ans = frac(num, den); const w = uniq([frac(m + n, p + q), frac(num + 1, den), frac(num - 1, den), frac(m + n, p * q), frac(num, den + 1)]).filter(x => x !== ans); return w.length >= 3 && b.add("What is " + m + "/" + p + " + " + n + "/" + q + "?", [ans], b.sample(w, 3)); },
    () => { const g = 2 + b.ri(14), x = 2 + b.ri(9), y = 2 + b.ri(9); if (gcd(x, y) !== 1 || x === y) return false; const A = g * x, B = g * y; return b.add("What is the greatest common divisor of " + A + " and " + B + "?", [g], b.wrongNums(g, [g * 2, Math.min(x, y), g / 2].filter(Number.isInteger), [1, 2, 3])); },
    () => { const A = 2 + b.ri(24), B = 2 + b.ri(24); if (A === B) return false; const l = A * B / gcd(A, B); return b.add("What is the least common multiple of " + A + " and " + B + "?", [l], b.wrongNums(l, [A * B, gcd(A, B), l * 2].filter(t => t !== l), [A, B])); },
    () => { const n = 1 + b.ri(3999); return b.add("What number is the Roman numeral " + roman(n) + "?", [n], b.nearNums(n, 3, [1, 4, 5, 9, 10, 40, 50, 90, 100])); },
    () => { const n = 1 + b.ri(3999), w = uniq(b.nearNums(n, 6, [1, 4, 5, 9, 10, 50, 100]).filter(x => x > 0 && x < 4000).map(roman)).slice(0, 3); return w.length === 3 && b.add("How is " + n + " written in Roman numerals?", [roman(n)], w); },
    () => { const h = 1 + b.ri(12), m = 5 * b.ri(12), a = angle(h, m), w = uniq([angle(h, 0), Math.abs(30 * (h % 12) - 6 * m) % 360, a + 15, a + 30, Math.abs(a - 15)].map(fmtDeg)).filter(x => x !== fmtDeg(a)); return w.length >= 3 && b.add("What is the smaller angle between the hands of a clock at " + h + ":" + String(m).padStart(2, "0") + "?", [fmtDeg(a)], w.slice(0, 3)); },
    () => { const n = 3 + b.ri(3), xs = Array.from({ length: n }, () => 1 + b.ri(40)), s = xs.reduce((p, c) => p + c, 0); if (s % n) return false; const sorted = xs.slice().sort((p, c) => p - c); return b.add("What is the average (mean) of " + xs.join(", ") + "?", [s / n], b.wrongNums(s / n, [s, sorted[Math.floor(n / 2)]].filter(t => t !== s / n), [1, 2, 3])); },
    () => { const c = 5 * b.ri(21) - 20, f = c * 9 / 5 + 32; if (!Number.isInteger(f)) return false; return b.add("What is " + c + " °C in Fahrenheit?", [f + " °F"], b.wrongNums(f, [c + 32, c * 2 + 30, Math.round(c * 5 / 9 + 32)].filter(t => t !== f), [2, 4, 9]).map(x => x + " °F")); },
    () => { const sp = 10 * (3 + b.ri(10)), t = [0.5, 1.5, 2, 2.5, 3, 4][b.ri(6)], d = sp * t; if (!Number.isInteger(d)) return false; return b.add("A train travels at " + sp + " km/h for " + t + " hours. How far does it go?", [d + " km"], b.wrongNums(d, [sp + t * 10, sp / t].filter(Number.isInteger), [10, 15, 20]).map(x => x + " km")); }
  ]);
  return b.items;
}

/* =====================================================================
   SPACE
   ===================================================================== */
function space() {
  const b = builder("space", TARGET_BIG);
  b.hw([
    ["Which planet spins on its side, tilted about 98°?", "*Uranus", "Neptune", "Saturn", "Venus"],
    ["On which planet is a day longer than its year?", "*Venus", "Mercury", "Mars", "Neptune"],
    ["What is the hottest planet in the Solar System?", "*Venus", "Mercury", "Mars", "Jupiter"],
    ["How long does sunlight take to reach Earth?", "*About 8 minutes 20 seconds", "Instantly", "About 8 seconds", "About 8 hours"],
    ["A light-year is a measure of…", "*Distance", "Time", "Brightness", "Speed"],
    ["What is the closest star to Earth?", "*The Sun", "Proxima Centauri", "Sirius", "Polaris"],
    ["Olympus Mons, the tallest volcano in the Solar System, is on…", "*Mars", "Venus", "Io", "Earth"],
    ["Which element makes up most of the Sun’s mass?", "*Hydrogen", "Helium", "Oxygen", "Iron"],
    ["What sits at the centre of the Milky Way?", "*A supermassive black hole, Sagittarius A*", "The Sun", "A giant white star", "Nothing at all"],
    ["Where is the Great Red Spot?", "*Jupiter", "Mars", "Saturn", "Neptune"],
    ["Which planet would float in a (very) big bathtub?", "*Saturn — it’s less dense than water", "Jupiter", "Neptune", "None of them"],
    ["In 2006, Pluto was reclassified as…", "*A dwarf planet", "A moon", "An asteroid", "A comet"],
    ["What causes Earth’s seasons?", "*The tilt of Earth’s axis", "Earth’s distance from the Sun", "The Moon’s gravity", "Sunspots"],
    ["A day on Mars is called a…", "*Sol", "Marsday", "Rotation", "Red day"],
    ["Which galaxy is on course to merge with the Milky Way?", "*Andromeda", "Triangulum", "The Large Magellanic Cloud", "Sombrero"],
    ["The Kármán line, a common boundary of space, is about how high?", "*100 km", "10 km", "1,000 km", "36,000 km"],
    ["How long could astronaut footprints last on the Moon?", "*Millions of years — no wind or rain", "About a week", "About 10 years", "Until the next full moon"],
    ["Can you hear an explosion in space?", "*No — sound needs a medium to travel", "Yes, but quieter", "Only near planets", "Only in movies, so yes"],
    ["Which planet has the strongest winds measured in the Solar System?", "*Neptune", "Jupiter", "Earth", "Mars"],
    ["What is a shooting star really?", "*A meteor burning up in the atmosphere", "A star falling to Earth", "A satellite", "A comet hitting the Moon"],
    ["Which of these is the largest object in the Solar System?", "*The Sun", "Jupiter", "Saturn’s rings", "The asteroid belt"],
    ["Roughly how old is the universe?", "*About 13.8 billion years", "About 4.5 billion years", "About 1 million years", "About 100 billion years"],
    ["Which spacecraft is the most distant human-made object?", "*Voyager 1", "Voyager 2", "New Horizons", "The Hubble telescope"],
    ["What colour is the sunset on Mars?", "*Bluish", "Deep red", "Green", "Purple"]
  ]);
  const PLANETS = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
  b.both(PLANETS.map((p, i) => [ordinal(i + 1), p]), x => "Which is the " + x + " planet from the Sun?", y => "Counting from the Sun, " + y + " is the…");
  const DIAM = [["Mercury", 4879], ["Venus", 12104], ["Earth", 12756], ["Mars", 6792], ["Jupiter", 142984], ["Saturn", 120536], ["Uranus", 51118], ["Neptune", 49528], ["Pluto", 2377], ["the Moon", 3475], ["Ganymede", 5268], ["Titan", 5150]];
  const DAY = [["Mercury", 1408], ["Venus", 5832], ["Earth", 24], ["Mars", 24.6], ["Jupiter", 9.9], ["Saturn", 10.7], ["Uranus", 17.2], ["Neptune", 16.1]];
  const MOONS = [["the Moon", "Earth"], ["Phobos", "Mars"], ["Deimos", "Mars"], ["Io", "Jupiter"], ["Europa", "Jupiter"], ["Ganymede", "Jupiter"], ["Callisto", "Jupiter"], ["Amalthea", "Jupiter"], ["Titan", "Saturn"], ["Enceladus", "Saturn"], ["Mimas", "Saturn"], ["Rhea", "Saturn"], ["Iapetus", "Saturn"], ["Dione", "Saturn"], ["Tethys", "Saturn"], ["Hyperion", "Saturn"], ["Miranda", "Uranus"], ["Ariel", "Uranus"], ["Umbriel", "Uranus"], ["Titania", "Uranus"], ["Oberon", "Uranus"], ["Triton", "Neptune"], ["Nereid", "Neptune"], ["Proteus", "Neptune"], ["Charon", "Pluto"], ["Nix", "Pluto"], ["Hydra", "Pluto"]];
  b.both(MOONS, x => "Which world does " + x + " orbit?", y => "Which of these is a moon of " + y + "?");
  const STARS = [["Sirius", "Canis Major"], ["Canopus", "Carina"], ["Arcturus", "Boötes"], ["Vega", "Lyra"], ["Capella", "Auriga"], ["Rigel", "Orion"], ["Betelgeuse", "Orion"], ["Procyon", "Canis Minor"], ["Altair", "Aquila"], ["Aldebaran", "Taurus"], ["Antares", "Scorpius"], ["Spica", "Virgo"], ["Pollux", "Gemini"], ["Castor", "Gemini"], ["Deneb", "Cygnus"], ["Regulus", "Leo"], ["Fomalhaut", "Piscis Austrinus"], ["Polaris", "Ursa Minor"], ["Achernar", "Eridanus"], ["Alpha Centauri", "Centaurus"], ["Mira", "Cetus"], ["Algol", "Perseus"]];
  b.both(STARS, x => "In which constellation is the star " + x + "?", y => "Which bright star is in " + y + "?");
  const YEARS = [["Sputnik 1 became the first artificial satellite", 1957], ["Yuri Gagarin became the first human in space", 1961], ["Valentina Tereshkova became the first woman in space", 1963], ["Alexei Leonov made the first spacewalk", 1965], ["Apollo 11 landed on the Moon", 1969], ["Apollo 13 had its famous “problem”", 1970], ["Skylab was launched", 1973], ["Voyager 1 was launched", 1977], ["the Space Shuttle first flew", 1981], ["Mir’s core module was launched", 1986], ["the Hubble Space Telescope was launched", 1990], ["Mars Pathfinder landed", 1997], ["the first ISS module (Zarya) was launched", 1998], ["Cassini arrived at Saturn", 2004], ["Pluto was reclassified as a dwarf planet", 2006], ["Curiosity landed on Mars", 2012], ["Philae landed on a comet", 2014], ["New Horizons flew past Pluto", 2015], ["Chang’e 4 landed on the Moon’s far side", 2019], ["SpaceX flew its first crew to the ISS", 2020], ["the James Webb Space Telescope was launched", 2021], ["Chandrayaan-3 landed near the Moon’s south pole", 2023], ["Luna 2 became the first probe to hit the Moon", 1959], ["Luna 9 made the first soft Moon landing", 1966], ["Viking 1 landed on Mars", 1976], ["Pioneer 10 was launched", 1972], ["Galileo first saw Jupiter’s four big moons", 1610], ["Neptune was discovered", 1846], ["William Herschel discovered Uranus", 1781], ["Clyde Tombaugh discovered Pluto", 1930], ["the first image of a black hole was released", 2019], ["gravitational waves were first detected", 2015], ["the Juno probe was launched to Jupiter", 2011], ["the Galileo probe was launched", 1989]];
  b.years(YEARS, e => "When did this happen? " + cap(e) + ".");
  const G = [{
    "rocky (terrestrial) planets": ["Mercury", "Venus", "Earth", "Mars"],
    "gas giants": ["Jupiter", "Saturn"],
    "ice giants": ["Uranus", "Neptune"],
    "dwarf planets": ["Pluto", "Ceres", "Eris", "Haumea", "Makemake"],
    "planets with no moons": ["Mercury", "Venus"]
  }, {
    "Galilean moons of Jupiter": ["Io", "Europa", "Ganymede", "Callisto"],
    "moons of Saturn": ["Titan", "Enceladus", "Mimas", "Rhea", "Iapetus", "Dione", "Tethys"],
    "moons of Uranus": ["Miranda", "Ariel", "Umbriel", "Titania", "Oberon"],
    "moons of Neptune": ["Triton", "Nereid", "Proteus"]
  }, {
    "constellations of the zodiac": ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpius", "Sagittarius", "Capricornus", "Aquarius", "Pisces"],
    "constellations outside the zodiac": ["Orion", "Ursa Major", "Cassiopeia", "Cygnus", "Lyra", "Andromeda", "Perseus", "Centaurus", "Ophiuchus"]
  }];
  const yearRows = YEARS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([
    b.most(DIAM, "Which of these has the largest diameter?", "Which of these has the smallest diameter?"),
    b.order(PLANETS, "Which of these planets is closest to the Sun?", "Which of these planets is farthest from the Sun?"),
    b.most(DAY, "Which of these planets takes longest to spin once on its axis?", "Which of these planets spins fastest (shortest day)?"),
    b.most(yearRows, "Which of these happened most recently?", "Which of these happened first?")
  ].concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   PSYCHOLOGY
   ===================================================================== */
function psychology() {
  const b = builder("psychology", TARGET_BIG);
  b.hw([
    ["Pavlov’s dogs learned to drool at the sound of…", "*A bell or metronome", "A doorbell app", "Their owner’s voice", "Rain"],
    ["In Milgram’s 1960s obedience study, about how many went to the maximum shock?", "*About 65%", "About 5%", "About 25%", "Nearly 100%"],
    ["George Miller’s “magical number seven” is about…", "*How many items short-term memory holds (7 ± 2)", "The days it takes to form a habit", "The ideal number of friends", "Hours of sleep you need"],
    ["In Freud’s model, which part acts as the moral conscience?", "*Superego", "Id", "Ego", "Libido"],
    ["What is the (ironically long) word for fear of long words?", "*Hippopotomonstrosesquippedaliophobia", "Glossophobia", "Arachnophobia", "Nomophobia"],
    ["The word “psychology” comes from Greek words meaning…", "*Study of the soul or mind", "Study of dreams", "Fear of thinking", "Healing of the brain"],
    ["What does the “marshmallow test” measure in children?", "*Delayed gratification", "Sugar tolerance", "IQ", "Hand-eye coordination"],
    ["In the Stanford prison experiment, students were assigned to be…", "*Guards and prisoners", "Doctors and patients", "Teachers and learners", "Judges and lawyers"],
    ["About how long does it take to form a habit, according to a well-known 2009 study?", "*Around 66 days on average (with wide variation)", "Exactly 21 days", "7 days", "1 year"],
    ["Which of these is the “fight-or-flight” hormone?", "*Adrenaline", "Melatonin", "Insulin", "Oxytocin"],
    ["Which type of memory holds how to ride a bike?", "*Procedural memory", "Episodic memory", "Semantic memory", "Sensory memory"],
    ["What did Harlow’s monkeys prefer?", "*A soft cloth “mother” over a wire one with food", "A wire mother with food", "No mother at all", "Bananas over everything"],
    ["Which test uses inkblots?", "*Rorschach test", "Myers–Briggs", "Stroop test", "Turing test"],
    ["Saying the ink colour of the word “RED” printed in blue is hard because of…", "*The Stroop effect", "The Mandela effect", "The placebo effect", "The halo effect"],
    ["The “Mandela effect” describes…", "*Many people sharing the same false memory", "Forgiving your enemies", "Forgetting names", "Remembering only good news"]
  ]);
  const BIASES = [["Confirmation bias", "You only read reviews that agree with the phone you already bought."], ["Anchoring", "Seeing $999 first makes a $499 price feel like a steal."], ["Availability heuristic", "After a shark documentary, you’re sure shark attacks are common."], ["Dunning–Kruger effect", "After one YouTube video, your uncle is sure he could perform surgery."], ["Hindsight bias", "“I knew it all along!” — said after the match ended."], ["Sunk cost fallacy", "You sit through a terrible movie because you paid for the ticket."], ["Bandwagon effect", "You suddenly love a song because everyone at school does."], ["Fundamental attribution error", "A waiter is slow, so you decide they’re lazy rather than that the kitchen is swamped."], ["Halo effect", "A good-looking candidate is assumed to be smart and kind too."], ["Framing effect", "“90% fat-free” sells better than “10% fat”."], ["Placebo effect", "A sugar pill makes your headache feel better."], ["Barnum effect", "A horoscope “perfectly” describes you… and everyone else."], ["Spotlight effect", "You’re sure everyone noticed the tiny stain on your shirt."], ["Bystander effect", "In a crowd, nobody helps because everyone assumes someone else will."], ["Cognitive dissonance", "A smoker who knows it’s harmful decides the studies are exaggerated."], ["Mere-exposure effect", "A song you hated grows on you after hearing it 20 times."], ["Negativity bias", "One rude comment outweighs ten compliments."], ["Gambler’s fallacy", "Red came up six times, so black is “due” next."], ["Loss aversion", "Losing $50 hurts more than finding $50 feels good."], ["Status quo bias", "You keep the default phone plan for years though a cheaper one exists."], ["Self-serving bias", "You aced the test because you’re smart; you failed because the test was unfair."], ["Peak–end rule", "You judge a whole holiday by its best moment and how it ended."], ["Zeigarnik effect", "You can’t stop thinking about the episode that ended on a cliffhanger."], ["Pygmalion effect", "Students do better simply because their teacher expects them to."], ["Hawthorne effect", "Workers become more productive just because they know they’re being watched."], ["Frequency illusion", "You buy a yellow car and suddenly see yellow cars everywhere."], ["IKEA effect", "You value the wobbly shelf you built more than a better store-bought one."], ["Endowment effect", "You won’t sell your old mug for $5 but wouldn’t pay $5 to buy it."], ["Decoy effect", "A $7 medium popcorn makes the $7.50 large look like a bargain."], ["Survivorship bias", "“My grandpa smoked and lived to 95, so smoking is fine.”"], ["Planning fallacy", "“This essay will take an hour.” It takes all weekend."], ["Groupthink", "Nobody objects to a bad plan in the meeting, to keep the peace."], ["Social loafing", "In a group project, one person does the work while the rest coast."], ["Curse of knowledge", "An expert can’t see why beginners find their explanation confusing."], ["Choice overload", "Faced with 40 ice-cream flavours, you leave with nothing."], ["Learned helplessness", "After repeated failures, you stop trying even when success becomes possible."], ["Reactance", "Being told “don’t press the button” makes you want to press it."], ["Impostor phenomenon", "A top performer secretly feels like a fraud about to be exposed."], ["Ben Franklin effect", "You like someone more after doing them a favour."], ["Pratfall effect", "A highly competent person becomes more likable after spilling coffee on themselves."], ["Serial position effect", "You remember the first and last items on a list but forget the middle."], ["Just-world hypothesis", "Believing people who suffer bad luck must have deserved it."], ["False consensus effect", "Assuming everyone shares your opinion on pineapple pizza."], ["Optimism bias", "“Accidents happen to other people, not me.”"], ["Illusory correlation", "You’re convinced it always rains right after you wash your car."], ["Contrast effect", "A $60 shirt seems cheap right after you looked at a $300 jacket."]];
  b.both(BIASES, x => "Which situation is an example of “" + x + "”?", y => "Which bias or effect is this? “" + y + "”");
  const PEOPLE = [["Ivan Pavlov", "classical conditioning"], ["B. F. Skinner", "operant conditioning"], ["Stanley Milgram", "the obedience-to-authority experiments"], ["Philip Zimbardo", "the Stanford prison experiment"], ["Solomon Asch", "the line-length conformity experiments"], ["Sigmund Freud", "founding psychoanalysis"], ["Carl Jung", "archetypes and the collective unconscious"], ["Jean Piaget", "stages of cognitive development in children"], ["Abraham Maslow", "the hierarchy of needs"], ["Albert Bandura", "the Bobo doll experiment and social learning"], ["Harry Harlow", "attachment studies with rhesus monkeys"], ["John Bowlby", "attachment theory"], ["Mary Ainsworth", "the Strange Situation test"], ["Daniel Kahneman", "prospect theory and “Thinking, Fast and Slow”"], ["Leon Festinger", "cognitive dissonance theory"], ["Martin Seligman", "learned helplessness and positive psychology"], ["Erik Erikson", "the eight psychosocial stages"], ["Lawrence Kohlberg", "stages of moral development"], ["Carl Rogers", "client-centred therapy"], ["Aaron Beck", "cognitive therapy for depression"], ["John B. Watson", "the “Little Albert” experiment"], ["Elizabeth Loftus", "research on false memories"], ["Lev Vygotsky", "the zone of proximal development"], ["Wilhelm Wundt", "opening the first psychology laboratory (1879)"], ["William James", "writing “The Principles of Psychology”"], ["Howard Gardner", "the theory of multiple intelligences"], ["Walter Mischel", "the marshmallow test"], ["Hermann Ebbinghaus", "the forgetting curve"], ["Edward Thorndike", "the law of effect"], ["Elisabeth Kübler-Ross", "the five stages of grief"], ["Carol Dweck", "growth mindset"], ["Mihaly Csikszentmihalyi", "the concept of “flow”"], ["George A. Miller", "the magical number seven, plus or minus two"], ["Robert Sternberg", "the triangular theory of love"], ["Albert Ellis", "rational emotive behaviour therapy"]];
  b.both(PEOPLE, x => "What is " + x + " best known for?", y => "Who is best known for " + y + "?");
  const DEFENSES = [["Denial", "Insisting you don’t have a problem despite clear evidence."], ["Repression", "Unconsciously blocking out a painful memory."], ["Projection", "Accusing others of the feelings you secretly have."], ["Displacement", "Yelling at your dog after a bad day at work."], ["Sublimation", "Channelling aggression into boxing practice."], ["Rationalization", "“I didn’t want that job anyway” — after being rejected."], ["Reaction formation", "Being extra nice to someone you actually dislike."], ["Regression", "An adult throwing a toddler-style tantrum under stress."], ["Intellectualization", "Discussing your own diagnosis in cold, clinical terms to avoid feeling it."]];
  b.both(DEFENSES, x => "Which is an example of the defence mechanism “" + x + "”?", y => "Which defence mechanism is this? “" + y + "”");
  const PHOBIAS = [["Arachnophobia", "spiders"], ["Acrophobia", "heights"], ["Claustrophobia", "enclosed spaces"], ["Glossophobia", "public speaking"], ["Nomophobia", "being without your phone"], ["Trypophobia", "clusters of small holes"], ["Ophidiophobia", "snakes"], ["Cynophobia", "dogs"], ["Ailurophobia", "cats"], ["Aerophobia", "flying"], ["Nyctophobia", "the dark"], ["Coulrophobia", "clowns"], ["Triskaidekaphobia", "the number 13"], ["Hemophobia", "blood"], ["Trypanophobia", "needles"], ["Mysophobia", "germs"], ["Emetophobia", "vomiting"], ["Somniphobia", "sleep"], ["Arachibutyrophobia", "peanut butter sticking to the roof of your mouth"], ["Pogonophobia", "beards"], ["Ombrophobia", "rain"], ["Astraphobia", "thunder and lightning"], ["Philophobia", "falling in love"], ["Ergophobia", "work"], ["Alektorophobia", "chickens"], ["Globophobia", "balloons"], ["Catoptrophobia", "mirrors"], ["Phobophobia", "fear itself"], ["Ablutophobia", "bathing"], ["Xenophobia", "strangers or foreigners"], ["Hippopotomonstrosesquippedaliophobia", "long words"]];
  b.both(PHOBIAS, x => "What is “" + x + "” a fear of?", y => "What is the fear of " + y + " called?");
  const ERIKSON = ["Trust vs. mistrust", "Autonomy vs. shame and doubt", "Initiative vs. guilt", "Industry vs. inferiority", "Identity vs. role confusion", "Intimacy vs. isolation", "Generativity vs. stagnation", "Integrity vs. despair"];
  const MASLOW = ["Physiological needs", "Safety needs", "Love and belonging", "Esteem", "Self-actualization"];
  const G = {
    "Big Five personality traits": ["Openness", "Conscientiousness", "Extraversion", "Agreeableness", "Neuroticism"],
    "stages in Piaget’s theory of development":["Sensorimotor", "Preoperational", "Concrete operational", "Formal operational"],
    "levels of Maslow’s hierarchy": MASLOW,
    "Freudian defence mechanisms": DEFENSES.map(d => d[0]),
    "cognitive biases and effects": BIASES.map(x => x[0]),
    "stages in Erikson’s psychosocial theory": ERIKSON,
    "parts of Freud’s model of the mind": ["Id", "Ego", "Superego"]
  };
  b.fill([
    b.order(ERIKSON, "Which of these Erikson stages comes first in life?", "Which of these Erikson stages comes last in life?"),
    b.order(MASLOW, "Which of these is the most basic level of Maslow’s hierarchy?", "Which of these is the highest level of Maslow’s hierarchy?")
  ].concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   MEDICINE
   ===================================================================== */
function medicine() {
  const b = builder("medicine", TARGET_BIG);
  b.hw([
    ["What is the largest organ of the human body?", "*The skin", "The liver", "The brain", "The lungs"],
    ["How many bones does a typical adult human have?", "*206", "186", "226", "300"],
    ["What is the smallest bone in the human body?", "*The stapes, in the ear", "The pinky toe bone", "The coccyx", "The hyoid"],
    ["What is the longest bone in the human body?", "*The femur", "The tibia", "The humerus", "The spine"],
    ["Which blood type is the universal red-cell donor?", "*O negative", "AB positive", "A positive", "B negative"],
    ["Which blood type is the universal red-cell recipient?", "*AB positive", "O negative", "O positive", "A negative"],
    ["Antibiotics are useless against…", "*Viruses, like the common cold", "Bacteria", "Strep throat", "Infected wounds"],
    ["Which organ can regrow substantially after part of it is removed?", "*The liver", "The heart", "The brain", "The pancreas"],
    ["How many chambers does the human heart have?", "*4", "2", "3", "6"],
    ["The “funny bone” is actually…", "*The ulnar nerve", "The humerus (no joke)", "The radius", "A tendon"],
    ["Hiccups are caused by spasms of the…", "*Diaphragm", "Stomach", "Throat", "Lungs"],
    ["Which vitamin does your skin make in sunlight?", "*Vitamin D", "Vitamin C", "Vitamin A", "Vitamin B12"],
    ["A normal resting adult heart rate is roughly…", "*60–100 beats per minute", "20–40 beats per minute", "120–160 beats per minute", "200 beats per minute"],
    ["Normal human body temperature is about…", "*37 °C (98.6 °F)", "35 °C (95 °F)", "39 °C (102 °F)", "40 °C (104 °F)"],
    ["Who is often called the “father of medicine”?", "*Hippocrates", "Galen", "Aristotle", "Avicenna"],
    ["What is the medical name for “brain freeze”?", "*Sphenopalatine ganglioneuralgia", "Cryo-cephalitis", "Frontal frostbite", "Gelato syndrome"],
    ["Which part of the eye is transplanted most often?", "*The cornea", "The retina", "The lens", "The iris"],
    ["What is the hardest substance in the human body?", "*Tooth enamel", "Bone", "Fingernails", "Cartilage"],
    ["Red blood cells carry oxygen using which protein?", "*Haemoglobin", "Insulin", "Keratin", "Collagen"],
    ["Which organ produces insulin?", "*The pancreas", "The liver", "The kidneys", "The spleen"],
    ["Roughly how much of the adult body is water?", "*About 60%", "About 30%", "About 90%", "About 10%"],
    ["What does a sphygmomanometer measure?", "*Blood pressure", "Lung capacity", "Blood sugar", "Bone density"]
  ]);
  const ORGANS = [["heart", "pumps blood around the body"], ["liver", "makes bile and filters toxins from the blood"], ["kidneys", "filter blood and make urine"], ["lungs", "swap oxygen for carbon dioxide"], ["pancreas", "releases insulin to control blood sugar"], ["gallbladder", "stores bile"], ["spleen", "filters old red blood cells and supports immunity"], ["thyroid gland", "sets the pace of metabolism with hormones"], ["stomach", "breaks down food with acid and enzymes"], ["small intestine", "absorbs most nutrients from food"], ["large intestine", "absorbs water and forms stool"], ["bladder", "stores urine"], ["adrenal glands", "release adrenaline and cortisol"], ["pituitary gland", "acts as the “master gland” controlling other glands"], ["pineal gland", "releases melatonin"], ["thymus", "helps T cells mature"], ["cochlea", "turns sound vibrations into nerve signals"], ["epiglottis", "stops food going down the windpipe"], ["diaphragm", "contracts to pull air into the lungs"], ["retina", "detects light at the back of the eye"], ["skin", "acts as the body’s waterproof, germ-blocking barrier"], ["appendix", "may store helpful gut bacteria"]];
  b.both(ORGANS, x => "What is the main job of the " + x + "?", y => "Which body part " + y + "?");
  const VITAMINS = [["vitamin C", "Scurvy"], ["vitamin D", "Rickets"], ["vitamin B1 (thiamine)", "Beriberi"], ["vitamin B3 (niacin)", "Pellagra"], ["vitamin B12", "Pernicious anaemia"], ["vitamin A", "Night blindness"], ["vitamin K", "Poor blood clotting"], ["iodine", "Goitre"], ["iron", "Iron-deficiency anaemia"], ["folate", "Neural tube defects in babies"]];
  b.both(VITAMINS, x => "A long-term lack of " + x + " causes…", y => "“" + y + "” is caused by a lack of…");
  const AFFIX = [["-itis", "inflammation"], ["-ectomy", "surgical removal"], ["-otomy", "cutting into"], ["-ostomy", "making an opening"], ["-algia", "pain"], ["-emia", "a blood condition"], ["-oma", "tumour or mass"], ["-plasty", "surgical repair"], ["-scopy", "looking inside with an instrument"], ["-pathy", "disease"], ["hepato-", "liver"], ["nephro-", "kidney"], ["cardio-", "heart"], ["derm-", "skin"], ["osteo-", "bone"], ["neuro-", "nerve"], ["gastro-", "stomach"], ["pulmo-", "lung"], ["hemat-", "blood"], ["cephal-", "head"], ["arthro-", "joint"], ["myo-", "muscle"], ["ophthalm-", "eye"], ["oto-", "ear"], ["rhino-", "nose"], ["brady-", "slow"], ["tachy-", "fast"], ["hyper-", "above or excessive"], ["hypo-", "below or deficient"], ["-penia", "deficiency"], ["-megaly", "enlargement"], ["leuko-", "white"], ["erythro-", "red"], ["cyano-", "blue"], ["dys-", "difficult or abnormal"]];
  b.both(AFFIX, x => "In medical words, what does “" + x + "” mean?", y => "Which word part means “" + y + "”?");
  const TERMS = [["Hepatitis", "liver inflammation"], ["Myocardial infarction", "a heart attack"], ["Cerebrovascular accident", "a stroke"], ["Hypertension", "high blood pressure"], ["Hypoglycaemia", "low blood sugar"], ["Tachycardia", "a fast heart rate"], ["Bradycardia", "a slow heart rate"], ["Rhinorrhoea", "a runny nose"], ["Epistaxis", "a nosebleed"], ["Pruritus", "itching"], ["Syncope", "fainting"], ["Dyspnoea", "shortness of breath"], ["Cephalalgia", "a headache"], ["Emesis", "vomiting"], ["Pyrexia", "a fever"], ["Conjunctivitis", "pink eye"], ["Varicella", "chickenpox"], ["Pertussis", "whooping cough"], ["Rubeola", "measles"], ["Dysphagia", "difficulty swallowing"], ["Alopecia", "hair loss"], ["Myopia", "short-sightedness"], ["Hyperopia", "long-sightedness"], ["Tinnitus", "ringing in the ears"], ["Nephrolithiasis", "kidney stones"], ["Cholelithiasis", "gallstones"], ["Oedema", "swelling from fluid"], ["Contusion", "a bruise"], ["Laceration", "a cut or tear in the skin"], ["Arthralgia", "joint pain"], ["Myalgia", "muscle pain"], ["Hyperhidrosis", "excessive sweating"], ["Halitosis", "bad breath"], ["Singultus", "hiccups"], ["Sternutation", "sneezing"], ["Borborygmi", "stomach rumbling"], ["Eructation", "burping"], ["Insomnia", "trouble sleeping"], ["Vertigo", "a spinning sensation"], ["Osteoporosis", "weak, brittle bones"], ["Anaemia", "too few healthy red blood cells"], ["Piloerection", "goosebumps"], ["Lacrimation", "producing tears"], ["Xerostomia", "dry mouth"], ["Otalgia", "earache"]];
  b.both(TERMS, x => "What is “" + x + "” in plain English?", y => "What is the medical term for " + y + "?");
  const PEOPLE = [["discovering penicillin", "Alexander Fleming"], ["isolating insulin for treating diabetes", "Frederick Banting and Charles Best"], ["the first smallpox vaccine", "Edward Jenner"], ["the first widely used polio vaccine", "Jonas Salk"], ["discovering blood groups", "Karl Landsteiner"], ["the first human heart transplant", "Christiaan Barnard"], ["promoting handwashing to stop childbed fever", "Ignaz Semmelweis"], ["inventing the stethoscope", "René Laennec"], ["antiseptic surgery with carbolic acid", "Joseph Lister"], ["identifying the tuberculosis bacterium", "Robert Koch"], ["the rabies vaccine", "Louis Pasteur"], ["founding modern nursing", "Florence Nightingale"], ["showing H. pylori causes stomach ulcers", "Barry Marshall and Robin Warren"], ["CRISPR gene editing", "Jennifer Doudna and Emmanuelle Charpentier"], ["the first public demonstration of ether anaesthesia", "William Morton"], ["“The Canon of Medicine”", "Avicenna (Ibn Sina)"], ["the first successful IVF birth", "Robert Edwards and Patrick Steptoe"], ["discovering X-rays", "Wilhelm Röntgen"], ["HeLa cells, the first immortal human cell line", "Henrietta Lacks"], ["the oral polio vaccine", "Albert Sabin"]];
  b.both(PEOPLE, x => "Who is credited with " + x + "?", y => "Which of these is " + y + " known for?");
  const YEARS = [["Edward Jenner tested the first smallpox vaccine", 1796], ["the stethoscope was invented", 1816], ["ether anaesthesia was first demonstrated publicly", 1846], ["Semmelweis introduced handwashing in his clinic", 1847], ["Lister published on antiseptic surgery", 1867], ["Röntgen discovered X-rays", 1895], ["aspirin was first synthesized at Bayer", 1897], ["blood groups were discovered", 1901], ["Fleming discovered penicillin", 1928], ["insulin was first isolated", 1921], ["Salk’s polio vaccine was declared safe", 1955], ["the DNA double helix was described", 1953], ["the first human heart transplant took place", 1967], ["the first IVF baby was born", 1978], ["smallpox was declared eradicated", 1980], ["the first successful kidney transplant took place", 1954], ["Dolly the sheep was cloned", 1996], ["the World Health Organization was founded", 1948], ["Koch identified the tuberculosis bacterium", 1882], ["Pasteur first used his rabies vaccine on a person", 1885], ["the Human Genome Project was completed", 2003], ["the CRISPR gene-editing paper was published", 2012], ["the first mRNA vaccines were authorized", 2020], ["Florence Nightingale opened her nursing school", 1860]];
  b.years(YEARS, e => "When did this happen? " + cap(e) + ".");
  const G = [{
    "bones of the arm": ["Humerus", "Radius", "Ulna"],
    "bones of the leg": ["Femur", "Tibia", "Fibula", "Patella"],
    "bones of the skull": ["Frontal bone", "Parietal bone", "Temporal bone", "Occipital bone", "Sphenoid", "Mandible", "Maxilla"],
    "bones of the foot": ["Calcaneus", "Talus", "Navicular", "Cuboid"],
    "bones of the chest and shoulder": ["Sternum", "Clavicle", "Scapula", "Ribs"]
  }, {
    "viral diseases": ["Influenza", "Measles", "Chickenpox", "HIV", "COVID-19", "Rabies", "Polio", "Mumps", "Common cold"],
    "bacterial diseases": ["Tuberculosis", "Cholera", "Tetanus", "Strep throat", "Lyme disease", "Typhoid", "Whooping cough", "Plague"],
    "parasitic diseases": ["Malaria", "Giardiasis", "Toxoplasmosis", "Sleeping sickness"],
    "fungal infections": ["Ringworm", "Athlete’s foot", "Thrush (candidiasis)", "Histoplasmosis"]
  }, {
    "types of white blood cell": ["Neutrophil", "Lymphocyte", "Monocyte", "Eosinophil", "Basophil"],
    "other blood components": ["Red blood cell", "Platelet", "Plasma"]
  }];
  const yearRows = YEARS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([b.most(yearRows, "Which of these happened most recently?", "Which of these happened first?")]
    .concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   NEUROSCIENCE
   ===================================================================== */
function neuroscience() {
  const b = builder("neuroscience", TARGET_BIG);
  b.hw([
    ["Roughly how many neurons are in the human brain?", "*About 86 billion", "About 86 million", "About 1 trillion", "About 10,000"],
    ["The brain is about 2% of body weight. Roughly what share of the body’s energy does it use?", "*About 20%", "About 2%", "About 50%", "About 5%"],
    ["“We only use 10% of our brains.” True?", "*False — we use virtually all of it", "True", "True, but only when asleep", "Only on Mondays"],
    ["Can brain tissue itself feel pain?", "*No — it has no pain receptors", "Yes, very strongly", "Only the left side", "Only when thinking hard"],
    ["Which hemisphere mainly controls the right side of your body?", "*The left hemisphere", "The right hemisphere", "Both equally", "The cerebellum"],
    ["What is neuroplasticity?", "*The brain’s ability to rewire itself", "Brain surgery with plastic", "A brain disease", "The brain’s stretchiness"],
    ["Nerve signals can travel at up to about…", "*120 m/s (about 430 km/h)", "1 m/s", "The speed of light", "3,000 m/s"],
    ["Roughly how much of the brain (by dry weight) is fat?", "*About 60%", "About 10%", "About 25%", "About 90%"],
    ["Caffeine keeps you awake mainly by blocking receptors for…", "*Adenosine", "Dopamine", "Serotonin", "Melatonin"],
    ["Phineas Gage famously survived…", "*An iron rod through his skull", "A lightning strike", "Falling off a cliff", "A shark bite"],
    ["“Grey matter” is mostly made of…", "*Neuron cell bodies", "Myelinated axons", "Blood vessels", "Cerebrospinal fluid"],
    ["What is the gap between two neurons called?", "*The synapse", "The axon", "The dendrite", "The myelin"],
    ["Which sense does NOT pass through the thalamus first?", "*Smell", "Vision", "Hearing", "Touch"],
    ["About how much does an adult human brain weigh?", "*About 1.4 kg", "About 400 g", "About 3 kg", "About 5 kg"],
    ["Which lobe sits at the very back of the brain?", "*Occipital", "Frontal", "Temporal", "Parietal"],
    ["Brain cells that fire both when you act and when you watch someone act are called…", "*Mirror neurons", "Copy neurons", "Echo cells", "Twin neurons"]
  ]);
  const REGIONS = [["Hippocampus", "forming new long-term memories"], ["Amygdala", "fear and emotional reactions"], ["Cerebellum", "balance and coordination"], ["Medulla oblongata", "breathing and heart rate"], ["Hypothalamus", "body temperature, hunger and thirst"], ["Thalamus", "relaying sensory signals to the cortex"], ["Broca’s area", "producing speech"], ["Wernicke’s area", "understanding language"], ["Occipital lobe", "vision"], ["Temporal lobe", "hearing"], ["Parietal lobe", "touch and spatial awareness"], ["Prefrontal cortex", "planning and decision-making"], ["Primary motor cortex", "starting voluntary movements"], ["Corpus callosum", "connecting the two hemispheres"], ["Basal ganglia", "movement control and habits"], ["Substantia nigra", "producing dopamine for movement"], ["Suprachiasmatic nucleus", "the body’s master circadian clock"], ["Fusiform face area", "recognizing faces"], ["Insula", "sensing the body’s internal state, including disgust"], ["Anterior cingulate cortex", "detecting errors and conflict"], ["Olfactory bulb", "processing smell"], ["Nucleus accumbens", "reward and pleasure"], ["Pons", "relaying signals and regulating sleep"], ["Reticular formation", "arousal and alertness"], ["Pineal gland", "releasing melatonin"], ["Spinal cord", "carrying signals between brain and body"], ["Somatosensory cortex", "processing touch, pain and temperature"], ["Visual cortex (V1)", "processing basic visual features"]];
  b.both(REGIONS, x => "What is the " + x + " mainly associated with?", y => "Which brain structure is most associated with " + y + "?");
  const NT = [["Dopamine", "reward, motivation and movement"], ["Serotonin", "mood, sleep and appetite"], ["Acetylcholine", "triggering muscle contraction and aiding memory"], ["GABA", "being the brain’s main inhibitory (calming) signal"], ["Glutamate", "being the brain’s main excitatory signal"], ["Norepinephrine", "alertness and fight-or-flight"], ["Endorphins", "natural pain relief"], ["Oxytocin", "bonding and trust"], ["Melatonin", "signalling that it’s time to sleep"], ["Histamine", "wakefulness (why some antihistamines cause drowsiness)"], ["Adenosine", "building up “sleep pressure” during the day"], ["Glycine", "inhibition in the spinal cord"], ["Substance P", "transmitting pain signals"], ["Anandamide", "being the body’s own cannabis-like “bliss” molecule"]];
  b.both(NT, x => "What is " + x + " best known for?", y => "Which chemical messenger is best known for " + y + "?");
  const PARTS = [["dendrite", "receives signals from other neurons"], ["axon", "carries signals away from the cell body"], ["myelin sheath", "insulates the axon to speed up signals"], ["node of Ranvier", "is a gap in the myelin where the signal jumps"], ["synapse", "is the junction where neurons communicate"], ["soma", "is the cell body containing the nucleus"], ["axon terminal", "releases neurotransmitters"], ["Schwann cell", "makes myelin in the peripheral nervous system"], ["oligodendrocyte", "makes myelin in the brain and spinal cord"], ["astrocyte", "supports neurons and helps form the blood–brain barrier"], ["microglial cell", "acts as the brain’s immune defender"]];
  b.both(PARTS, x => "In the nervous system, what does the " + x + " do?", y => "Which part of the nervous system " + y + "?");
  const CN = ["Olfactory", "Optic", "Oculomotor", "Trochlear", "Trigeminal", "Abducens", "Facial", "Vestibulocochlear", "Glossopharyngeal", "Vagus", "Accessory", "Hypoglossal"];
  b.both(CN.map((n, i) => [roman(i + 1), n + " nerve"]), x => "Which cranial nerve is number " + x + "?", y => "What number is the " + y.toLowerCase() + " among the cranial nerves?");
  const CNF = [["Olfactory nerve", "smell"], ["Optic nerve", "vision"], ["Oculomotor nerve", "most eye movements and pupil size"], ["Trochlear nerve", "the eye’s superior oblique muscle"], ["Trigeminal nerve", "facial sensation and chewing"], ["Abducens nerve", "moving the eye outward"], ["Facial nerve", "facial expressions and taste at the front of the tongue"], ["Vestibulocochlear nerve", "hearing and balance"], ["Glossopharyngeal nerve", "taste at the back of the tongue and swallowing"], ["Vagus nerve", "slowing the heart and controlling digestion"], ["Accessory nerve", "shrugging the shoulders and turning the head"], ["Hypoglossal nerve", "moving the tongue"]];
  b.both(CNF, x => "What does the " + x.toLowerCase() + " control?", y => "Which cranial nerve handles " + y + "?");
  const DIS = [["Parkinson’s disease", "loss of dopamine neurons in the substantia nigra"], ["Alzheimer’s disease", "amyloid plaques and tau tangles"], ["Huntington’s disease", "an expanded CAG repeat in one gene"], ["Multiple sclerosis", "the immune system attacking myelin"], ["ALS (motor neurone disease)", "the death of motor neurons"], ["Epilepsy", "recurrent seizures"], ["Aphasia", "loss of language ability"], ["Prosopagnosia", "an inability to recognize faces"], ["Synaesthesia", "one sense triggering another, like seeing colours in music"], ["Narcolepsy", "sudden, uncontrollable attacks of sleep"], ["Anosmia", "loss of smell"], ["Ataxia", "loss of coordination"], ["Hemispatial neglect", "ignoring one side of space after brain damage"], ["Anterograde amnesia", "being unable to form new memories"], ["Migraine", "severe headaches, sometimes with visual aura"]];
  b.both(DIS, x => "Which is a defining feature of " + x + "?", y => "Which condition involves " + y + "?");
  const SCI = [["Santiago Ramón y Cajal", "the neuron doctrine"], ["Camillo Golgi", "the silver staining method for neurons"], ["Alan Hodgkin and Andrew Huxley", "modelling the action potential in squid axons"], ["David Hubel and Torsten Wiesel", "discovering how the visual cortex processes edges"], ["Wilder Penfield", "mapping the cortical homunculus"], ["Charles Sherrington", "coining the word “synapse”"], ["Eric Kandel", "the cellular basis of memory in sea slugs"], ["Otto Loewi", "proving chemical neurotransmission (“vagus substance”)"], ["Roger Sperry", "split-brain research"], ["Benjamin Libet", "timing experiments on free will"], ["John O’Keefe", "discovering place cells"], ["May-Britt and Edvard Moser", "discovering grid cells"], ["Paul Broca", "locating a speech-production area"], ["Carl Wernicke", "locating a language-comprehension area"], ["Henry Molaison (patient H.M.)", "showing the hippocampus is key to new memories"]];
  b.both(SCI, x => "What is " + x + " known for?", y => "Who is known for " + y + "?");
  const G = [{
    "lobes of the cerebral cortex": ["Frontal lobe", "Parietal lobe", "Temporal lobe", "Occipital lobe"],
    "parts of the brainstem": ["Midbrain", "Pons", "Medulla oblongata"],
    "parts of the limbic system": ["Hippocampus", "Amygdala", "Cingulate gyrus", "Fornix"],
    "parts of the basal ganglia": ["Caudate nucleus", "Putamen", "Globus pallidus", "Subthalamic nucleus", "Substantia nigra"]
  }, {
    "glial cells": ["Astrocyte", "Oligodendrocyte", "Microglia", "Schwann cell", "Ependymal cell"],
    "parts of a neuron": ["Dendrite", "Axon", "Soma", "Axon terminal"]
  }, {
    "monoamine neurotransmitters": ["Dopamine", "Serotonin", "Norepinephrine", "Epinephrine", "Histamine"],
    "amino-acid neurotransmitters": ["Glutamate", "GABA", "Glycine", "Aspartate"],
    "neuropeptides": ["Oxytocin", "Vasopressin", "Substance P", "Endorphins", "Neuropeptide Y"]
  }, {
    "brain-wave types measured by EEG": ["Delta waves", "Theta waves", "Alpha waves", "Beta waves", "Gamma waves"],
    "stages of sleep": ["N1 sleep", "N2 sleep", "N3 (deep) sleep", "REM sleep"]
  }];
  b.fill([b.order(CN.map(n => n + " nerve"), "Which of these cranial nerves has the lowest number?", "Which of these cranial nerves has the highest number?")]
    .concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   SPORTS
   ===================================================================== */
function sports() {
  const b = builder("sports", TARGET_BIG);
  b.hw([
    ["In tennis, what does “love” mean?", "*Zero", "A tie", "Match point", "A perfect serve"],
    ["How long is a marathon?", "*42.195 km", "40 km", "26 km", "50 km"],
    ["What is the maximum break in snooker (without a free ball)?", "*147", "155", "180", "100"],
    ["What is a perfect score in ten-pin bowling?", "*300", "100", "200", "250"],
    ["What is the highest score possible with three darts?", "*180", "150", "171", "300"],
    ["Judo originated in which country?", "*Japan", "China", "Korea", "Brazil"],
    ["Taekwondo originated in which country?", "*Korea", "Japan", "China", "Thailand"],
    ["The five Olympic rings are blue, yellow, black, green and…", "*Red", "Orange", "Purple", "White"],
    ["Who holds the record for most Olympic medals ever?", "*Michael Phelps", "Usain Bolt", "Larisa Latynina", "Carl Lewis"],
    ["What is Usain Bolt’s 100 m world record?", "*9.58 s", "9.69 s", "9.63 s", "9.72 s"],
    ["The Stanley Cup is awarded in which sport?", "*Ice hockey", "Basketball", "American football", "Baseball"],
    ["Which country has won the most men’s FIFA World Cups?", "*Brazil", "Germany", "Italy", "Argentina"],
    ["How many dimples does a typical golf ball have?", "*About 300–500", "About 50", "About 1,000", "None — they’re smooth"],
    ["How high is a standard basketball hoop?", "*10 feet (3.05 m)", "8 feet", "12 feet", "9 feet"],
    ["How many holes are in a standard round of golf?", "*18", "9", "12", "21"],
    ["How many points is a touchdown worth (before the extra point)?", "*6", "7", "3", "5"],
    ["How many points is a try worth in rugby union?", "*5", "4", "3", "6"],
    ["How many events are in a decathlon?", "*10", "7", "5", "12"],
    ["How many minutes are in a standard soccer match (not counting stoppage time)?", "*90", "80", "100", "60"],
    ["Which sport is played at Wimbledon?", "*Tennis", "Cricket", "Golf", "Polo"],
    ["How many overs per side are in a T20 cricket match?", "*20", "50", "10", "40"],
    ["Which is the only country to play at every men’s FIFA World Cup?", "*Brazil", "Germany", "Argentina", "Italy"],
    ["In which sport would you perform a “Fosbury Flop”?", "*High jump", "Diving", "Gymnastics", "Pole vault"],
    ["Who scored the first-ever perfect 10 in Olympic gymnastics (1976)?", "*Nadia Comăneci", "Simone Biles", "Olga Korbut", "Mary Lou Retton"]
  ]);
  const SIZES = [["soccer", 11], ["basketball", 5], ["volleyball", 6], ["ice hockey", 6], ["rugby union", 15], ["rugby league", 13], ["baseball", 9], ["American football", 11], ["water polo", 7], ["handball", 7], ["netball", 7], ["cricket", 11], ["polo", 4], ["field hockey", 11], ["men’s field lacrosse", 10], ["Australian rules football", 18], ["Gaelic football", 15], ["beach volleyball", 2], ["ultimate frisbee", 7], ["kabaddi", 7], ["rugby sevens", 7], ["curling", 4]];
  SIZES.forEach(([s, n]) => b.add("How many players per side are in play at once in " + s + "?", [n], b.nearNums(n, 3, [1, 2, 4])));
  const TERMS = [["Albatross", "Golf"], ["Deuce", "Tennis"], ["Slam dunk", "Basketball"], ["Touchdown", "American football"], ["Home run", "Baseball"], ["Spare", "Bowling"], ["Wicket", "Cricket"], ["Googly", "Cricket"], ["Yorker", "Cricket"], ["Icing", "Ice hockey"], ["Ippon", "Judo"], ["Bullseye", "Darts"], ["Peloton", "Cycling"], ["Axel", "Figure skating"], ["Salchow", "Figure skating"], ["Scrum", "Rugby"], ["Penalty corner", "Field hockey"], ["Hole in one", "Golf"], ["Bogey", "Golf"], ["Riposte", "Fencing"], ["Touché", "Fencing"], ["Hail Mary", "American football"], ["Sack", "American football"], ["Shuttlecock", "Badminton"], ["Puck", "Ice hockey"], ["Sweeping the ice", "Curling"], ["Wipeout", "Surfing"], ["Telemark landing", "Ski jumping"], ["Checkmate", "Chess"], ["Maiden over", "Cricket"], ["Grand slam (home run)", "Baseball"], ["Butterfly stroke", "Swimming"], ["Uppercut", "Boxing"], ["Clean and jerk", "Weightlifting"], ["Pit stop", "Formula 1"]];
  b.both(TERMS, x => "In which sport would you hear the term “" + x + "”?", y => "Which term comes from " + y.toLowerCase() + "?");
  const SUMMER = [[1896, "Athens"], [1900, "Paris"], [1904, "St. Louis"], [1908, "London"], [1912, "Stockholm"], [1920, "Antwerp"], [1924, "Paris"], [1928, "Amsterdam"], [1932, "Los Angeles"], [1936, "Berlin"], [1948, "London"], [1952, "Helsinki"], [1956, "Melbourne"], [1960, "Rome"], [1964, "Tokyo"], [1968, "Mexico City"], [1972, "Munich"], [1976, "Montreal"], [1980, "Moscow"], [1984, "Los Angeles"], [1988, "Seoul"], [1992, "Barcelona"], [1996, "Atlanta"], [2000, "Sydney"], [2004, "Athens"], [2008, "Beijing"], [2012, "London"], [2016, "Rio de Janeiro"], [2020, "Tokyo"], [2024, "Paris"]];
  const WINTER = [[1924, "Chamonix"], [1928, "St. Moritz"], [1932, "Lake Placid"], [1936, "Garmisch-Partenkirchen"], [1948, "St. Moritz"], [1952, "Oslo"], [1956, "Cortina d’Ampezzo"], [1960, "Squaw Valley"], [1964, "Innsbruck"], [1968, "Grenoble"], [1972, "Sapporo"], [1976, "Innsbruck"], [1980, "Lake Placid"], [1984, "Sarajevo"], [1988, "Calgary"], [1992, "Albertville"], [1994, "Lillehammer"], [1998, "Nagano"], [2002, "Salt Lake City"], [2006, "Turin"], [2010, "Vancouver"], [2014, "Sochi"], [2018, "PyeongChang"], [2022, "Beijing"], [2026, "Milan–Cortina"]];
  b.both(SUMMER, x => "Which city hosted the " + x + " Summer Olympics" + (x === 2020 ? " (held in 2021)" : "") + "?", y => "In which of these years did " + y + " host the Summer Olympics?");
  b.both(WINTER, x => "Which city hosted the " + x + " Winter Olympics?", y => "In which of these years did " + y + " host the Winter Olympics?");
  const WC_WIN = [[1930, "Uruguay"], [1934, "Italy"], [1938, "Italy"], [1950, "Uruguay"], [1954, "West Germany"], [1958, "Brazil"], [1962, "Brazil"], [1966, "England"], [1970, "Brazil"], [1974, "West Germany"], [1978, "Argentina"], [1982, "Italy"], [1986, "Argentina"], [1990, "West Germany"], [1994, "Brazil"], [1998, "France"], [2002, "Brazil"], [2006, "Italy"], [2010, "Spain"], [2014, "Germany"], [2018, "France"], [2022, "Argentina"]];
  b.pairs(WC_WIN, x => "Who won the " + x + " men’s FIFA World Cup?");
  const WC_HOST = [[1930, "Uruguay"], [1934, "Italy"], [1938, "France"], [1950, "Brazil"], [1954, "Switzerland"], [1958, "Sweden"], [1962, "Chile"], [1966, "England"], [1970, "Mexico"], [1974, "West Germany"], [1978, "Argentina"], [1982, "Spain"], [1986, "Mexico"], [1990, "Italy"], [1994, "United States"], [1998, "France"], [2002, "South Korea and Japan"], [2006, "Germany"], [2010, "South Africa"], [2014, "Brazil"], [2018, "Russia"], [2022, "Qatar"], [2026, "United States, Canada and Mexico"]];
  b.pairs(WC_HOST, x => "Which country (or countries) hosted the " + x + " men’s FIFA World Cup?");
  b.match(WC_WIN.map(([y, c]) => [y + " World Cup winner", c]));
  b.match(WC_HOST.map(([y, c]) => [y + " World Cup host", c]));
  b.match(SIZES.map(([s, n]) => [s, n + " players per side"]));
  const YEARS = [["the first modern Olympic Games were held", 1896], ["the first FIFA World Cup was played", 1930], ["the first Wimbledon Championships were held", 1877], ["the first Tour de France was raced", 1903], ["the first Super Bowl was played", 1967], ["the first Rugby World Cup was held", 1987], ["the first men’s Cricket World Cup was held", 1975], ["the first Winter Olympics were held", 1924], ["the first FIFA Women’s World Cup was played", 1991], ["the first Paralympic Games were held", 1960], ["James Naismith invented basketball", 1891], ["volleyball was invented", 1895], ["the first Boston Marathon was run", 1897], ["the first Indianapolis 500 was raced", 1911], ["the first Formula 1 World Championship season ran", 1950], ["Roger Bannister ran the first sub-4-minute mile", 1954], ["Usain Bolt set the 100 m record of 9.58 s", 2009], ["Jesse Owens won four golds in Berlin", 1936], ["Bob Beamon made his famous long jump in Mexico City", 1968], ["Nadia Comăneci scored the first perfect 10", 1976], ["the “Miracle on Ice” happened", 1980], ["the first Ryder Cup was played", 1927], ["the first Ashes Test series was played", 1882], ["the Stanley Cup was first awarded", 1893], ["the first Masters golf tournament was played", 1934]];
  b.years(YEARS, e => "When did this happen? " + cap(e) + ".");
  const G = [{
    "racket sports": ["Tennis", "Badminton", "Squash", "Table tennis", "Padel", "Racquetball"],
    "combat sports": ["Judo", "Boxing", "Wrestling", "Taekwondo", "Karate", "Fencing"],
    "Winter Olympic sports": ["Biathlon", "Curling", "Luge", "Skeleton", "Bobsleigh", "Ski jumping", "Figure skating", "Ice hockey"]
  }, {
    "events in the heptathlon": ["100 m hurdles", "High jump", "Shot put", "200 m", "Long jump", "Javelin throw", "800 m"],
    "decathlon-only events": ["100 m", "400 m", "110 m hurdles", "Discus throw", "Pole vault", "1500 m"]
  }, {
    "Grand Slam tennis tournaments": ["Wimbledon", "US Open", "French Open", "Australian Open"],
    "major championships in men’s golf":["The Masters", "PGA Championship", "U.S. Open", "The Open Championship"],
    "cycling Grand Tours": ["Tour de France", "Giro d’Italia", "Vuelta a España"]
  }];
  const yearRows = YEARS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([
    b.most(SIZES.map(([s, n]) => [s.charAt(0).toUpperCase() + s.slice(1), n]), "Which of these sports has the most players per side in play?", "Which of these sports has the fewest players per side in play?"),
    b.most(yearRows, "Which of these happened most recently?", "Which of these happened first?"),
    b.most(SUMMER.map(([y, c]) => [c + " " + y, y]), "Which of these Summer Olympics was held most recently?", "Which of these Summer Olympics was held earliest?")
  ].concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   HISTORY
   ===================================================================== */
function history() {
  const b = builder("history", TARGET_BIG);
  b.hw([
    ["Was Napoleon really unusually short?", "*No — about 1.69 m, average for his time", "Yes, about 1.50 m", "Yes, about 1.40 m", "He was a giant at 2 m"],
    ["Who first reached the South Pole?", "*Roald Amundsen", "Robert Falcon Scott", "Ernest Shackleton", "Edmund Hillary"],
    ["Cleopatra lived closer in time to…", "*The Moon landing than to the building of the Great Pyramid", "The Great Pyramid than to the Moon landing", "The dinosaurs", "Julius Caesar’s great-grandparents only"],
    ["Teaching at Oxford University began before…", "*The Aztec capital Tenochtitlan was founded", "The Roman Empire", "Ancient Egypt", "The invention of writing"],
    ["How long did the Hundred Years’ War last?", "*116 years", "100 years", "99 years", "150 years"],
    ["Which was the largest contiguous land empire in history?", "*The Mongol Empire", "The Roman Empire", "The British Empire", "The Ottoman Empire"],
    ["Did Vikings wear horned helmets into battle?", "*No — there’s no evidence they did", "Yes, always", "Only their kings", "Only in winter"],
    ["What was the shortest war in recorded history?", "*The Anglo-Zanzibar War, about 40 minutes", "The Six-Day War", "The Falklands War", "The Football War"],
    ["Who wrote “The Art of War”?", "*Sun Tzu", "Confucius", "Machiavelli", "Genghis Khan"],
    ["What language did ancient Romans mainly speak?", "*Latin", "Italian", "Greek only", "Etruscan"],
    ["Is the Great Wall of China visible from space with the naked eye?", "*No — that’s a myth", "Yes, easily", "Only at night", "Only from the Moon"],
    ["Which of the Seven Wonders of the Ancient World still stands?", "*The Great Pyramid of Giza", "The Colossus of Rhodes", "The Lighthouse of Alexandria", "The Hanging Gardens of Babylon"],
    ["Which ship carried the Pilgrims to America in 1620?", "*The Mayflower", "The Santa María", "The Endeavour", "The Victory"],
    ["What did the Rosetta Stone help scholars decode?", "*Egyptian hieroglyphs", "Mayan glyphs", "Linear B", "Cuneiform"],
    ["Who was the first emperor of a unified China?", "*Qin Shi Huang", "Kublai Khan", "Sun Yat-sen", "Emperor Wu of Han"],
    ["Which city was buried by Mount Vesuvius in AD 79?", "*Pompeii", "Rome", "Athens", "Naples"],
    ["Who was the first woman to win a Nobel Prize?", "*Marie Curie", "Mother Teresa", "Rosalind Franklin", "Florence Nightingale"],
    ["Which wall fell in 1989?", "*The Berlin Wall", "Hadrian’s Wall", "The Great Wall", "The Western Wall"],
    ["The Black Death was mainly spread by…", "*Fleas carried by rats and other animals", "Contaminated water", "Mosquitoes", "Bad smells (“miasma”)"],
    ["Which ancient civilization built Machu Picchu?", "*The Inca", "The Maya", "The Aztecs", "The Olmecs"]
  ]);
  const EVENTS = [["the Western Roman Empire fell", 476], ["the Magna Carta was sealed", 1215], ["Columbus first reached the Americas", 1492], ["Constantinople fell to the Ottomans", 1453], ["Martin Luther published his 95 Theses", 1517], ["the Battle of Hastings was fought", 1066], ["the US Declaration of Independence was signed", 1776], ["the Bastille was stormed", 1789], ["the Battle of Waterloo was fought", 1815], ["World War I began", 1914], ["World War I ended", 1918], ["the Russian Revolution took place", 1917], ["the Wall Street Crash happened", 1929], ["World War II began", 1939], ["the D-Day landings took place", 1944], ["World War II ended", 1945], ["India gained independence", 1947], ["the People’s Republic of China was proclaimed", 1949], ["the Korean War began", 1950], ["the Cuban Missile Crisis happened", 1962], ["President John F. Kennedy was assassinated", 1963], ["humans first walked on the Moon", 1969], ["the Berlin Wall fell", 1989], ["the Soviet Union dissolved", 1991], ["Nelson Mandela became president of South Africa", 1994], ["the September 11 attacks took place", 2001], ["the Black Death reached Europe", 1347], ["the First Crusade was launched", 1096], ["Julius Caesar was assassinated", -44], ["the Battle of Marathon was fought", -490], ["the Spanish Armada was defeated", 1588], ["the Peace of Westphalia was signed", 1648], ["the American Civil War began", 1861], ["Abraham Lincoln was assassinated", 1865], ["the Meiji Restoration began", 1868], ["Germany was unified", 1871], ["the Titanic sank", 1912], ["the Treaty of Versailles was signed", 1919], ["the Great Fire of London broke out", 1666], ["the Battle of Trafalgar was fought", 1805], ["the Louisiana Purchase was made", 1803], ["Napoleon crowned himself emperor", 1804], ["the Chernobyl disaster happened", 1986], ["the Rosetta Stone was found", 1799], ["Tutankhamun’s tomb was discovered", 1922], ["the US Constitution was signed", 1787], ["the Boston Tea Party took place", 1773], ["the Republic of Turkey was proclaimed", 1923], ["Mount Vesuvius destroyed Pompeii", 79], ["Genghis Khan was proclaimed ruler of the Mongols", 1206], ["Alexander the Great died", -323], ["Rome was founded, according to legend", -753], ["Magellan’s expedition completed the first circumnavigation", 1522], ["the Mayflower reached America", 1620], ["Jamestown was founded", 1607], ["Charlemagne was crowned emperor", 800], ["Saladin recaptured Jerusalem", 1187], ["the Taj Mahal’s construction began", 1632], ["the United Nations was founded", 1945], ["the Easter Rising took place in Dublin", 1916], ["the Battle of Gettysburg was fought", 1863], ["the Suez Canal opened", 1869], ["the Panama Canal opened", 1914], ["the euro banknotes and coins entered circulation", 2002], ["the Hundred Years’ War began", 1337], ["Gutenberg’s movable-type press era began in Mainz (Gutenberg Bible printed)", 1455], ["the Battle of Agincourt was fought", 1415], ["the Glorious Revolution took place in England", 1688]];
  b.years(EVENTS, e => "When did this happen? " + cap(e) + ".");
  b.centuries(EVENTS, e => "In which century did this happen? " + cap(e) + ".");
  const FIGURES = [["Margaret Thatcher", "the British prime minister nicknamed “the Iron Lady”"], ["Louis XIV", "the French king known as “the Sun King”"], ["Richard I of England", "the crusader king called “the Lionheart”"], ["Mahatma Gandhi", "the leader of India’s non-violent independence movement"], ["Genghis Khan", "the founder of the Mongol Empire"], ["George Washington", "the first president of the United States"], ["Qin Shi Huang", "the first emperor of a unified China"], ["Elizabeth II", "the longest-reigning British monarch"], ["Cleopatra VII", "the last active ruler of Ptolemaic Egypt"], ["Hammurabi", "the Babylonian king known for an early law code"], ["Charlemagne", "the Frankish king crowned emperor in 800"], ["Saladin", "the sultan who recaptured Jerusalem in 1187"], ["Mansa Musa", "the Mali emperor famed as perhaps history’s richest person"], ["Suleiman the Magnificent", "the Ottoman sultan of the empire’s golden age"], ["Joan of Arc", "the French peasant girl who led armies and was burned at 19"], ["Spartacus", "the gladiator who led a great slave revolt against Rome"], ["Hannibal", "the Carthaginian general who crossed the Alps with elephants"], ["Martin Luther King Jr.", "the civil-rights leader who gave the “I Have a Dream” speech"], ["Winston Churchill", "the wartime prime minister who promised to “fight on the beaches”"], ["Abraham Lincoln", "the president who delivered the Gettysburg Address"], ["Ashoka", "the Mauryan emperor who embraced Buddhism after a bloody war"], ["Tokugawa Ieyasu", "the founder of Japan’s last shogunate"], ["Simón Bolívar", "“the Liberator” of much of South America"], ["Giuseppe Garibaldi", "the general who led the Redshirts to unify Italy"], ["Otto von Bismarck", "the “Iron Chancellor” who unified Germany"], ["Nelson Mandela", "South Africa’s first democratically elected president"], ["Catherine the Great", "the longest-ruling female leader of Russia"], ["Ramesses II", "the pharaoh often called the greatest of the New Kingdom"], ["Akbar", "the Mughal emperor known for religious tolerance"], ["Cyrus the Great", "the founder of the Achaemenid Persian Empire"], ["Mustafa Kemal Atatürk", "the founder of the Republic of Turkey"], ["Florence Nightingale", "the nurse known as “the Lady with the Lamp”"], ["Harriet Tubman", "the conductor on the Underground Railroad"], ["Rosa Parks", "the woman whose bus protest sparked the Montgomery boycott"], ["Leif Erikson", "the Norse explorer who reached North America around 1000"], ["Marco Polo", "the Venetian whose travels to Kublai Khan’s court became famous"], ["Ibn Battuta", "the Moroccan traveller who journeyed about 120,000 km in the 1300s"], ["Alexander the Great", "the Macedonian king whose empire stretched to India"], ["Julius Caesar", "the Roman general who crossed the Rubicon"], ["Augustus", "the first Roman emperor"]];
  b.both(FIGURES, x => "Which of these describes " + x + "?", y => "Who was " + y + "?");
  const CAPITALS = [["the Inca Empire", "Cusco"], ["the Aztec Empire", "Tenochtitlan"], ["the Byzantine Empire", "Constantinople"], ["the Abbasid Caliphate", "Baghdad"], ["the Umayyad Caliphate", "Damascus"], ["the Babylonian Empire", "Babylon"], ["the Mongol Empire (under Ögedei)", "Karakorum"], ["ancient Carthage", "Carthage"], ["the Achaemenid Empire (ceremonial capital)", "Persepolis"], ["the Roman Empire", "Rome"]];
  b.both(CAPITALS, x => "What was the capital of " + x + "?", y => "Which empire had " + y + " as its capital?");
  const G = [{
    "Seven Wonders of the Ancient World": ["Great Pyramid of Giza", "Hanging Gardens of Babylon", "Statue of Zeus at Olympia", "Temple of Artemis at Ephesus", "Mausoleum at Halicarnassus", "Colossus of Rhodes", "Lighthouse of Alexandria"],
    "other famous ancient sites (not official Wonders)": ["Colosseum", "Stonehenge", "Parthenon", "Petra", "Great Wall of China", "Machu Picchu"]
  }, {
    "Allied powers in World War II": ["United Kingdom", "Soviet Union", "United States", "China"],
    "Axis powers in World War II": ["Germany", "Japan", "Italy"],
    "Central Powers in World War I": ["Germany", "Austria-Hungary", "Ottoman Empire", "Bulgaria"]
  }, {
    "famous ancient Greek philosophers": ["Socrates", "Plato", "Aristotle", "Pythagoras", "Diogenes"],
    "Roman emperors": ["Augustus", "Nero", "Trajan", "Hadrian", "Marcus Aurelius", "Caligula"]
  }, {
    "Tudor monarchs of England": ["Henry VII", "Henry VIII", "Edward VI", "Mary I", "Elizabeth I"],
    "Stuart monarchs": ["James I", "Charles I", "Charles II", "James II", "Anne"]
  }, {
    "civilizations of Mesoamerica": ["Maya", "Aztec", "Olmec", "Zapotec", "Toltec"],
    "civilizations of the Andes": ["Inca", "Moche", "Nazca", "Chavín", "Tiwanaku"]
  }];
  const evRows = EVENTS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([b.most(evRows, "Which of these happened most recently?", "Which of these happened first?"), b.most(evRows, "Which of these happened most recently?", "Which of these happened first?")]
    .concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* =====================================================================
   ARTS
   ===================================================================== */
function arts() {
  const b = builder("arts", TARGET_BIG);
  b.hw([
    ["How many symphonies did Beethoven complete?", "*9", "5", "12", "41"],
    ["Which painter cut off part of his own ear in 1888?", "*Vincent van Gogh", "Paul Gauguin", "Claude Monet", "Edvard Munch"],
    ["Who painted the ceiling of the Sistine Chapel?", "*Michelangelo", "Raphael", "Leonardo da Vinci", "Botticelli"],
    ["Where does the Mona Lisa hang?", "*The Louvre, Paris", "The Uffizi, Florence", "The Prado, Madrid", "The National Gallery, London"],
    ["Which composer was profoundly deaf when he wrote his Ninth Symphony?", "*Ludwig van Beethoven", "Wolfgang Amadeus Mozart", "Johann Sebastian Bach", "Franz Schubert"],
    ["What are the three primary colours of light?", "*Red, green and blue", "Red, yellow and blue", "Cyan, magenta and yellow", "Black, white and grey"],
    ["What is the syllable pattern of a traditional haiku?", "*5-7-5", "7-5-7", "3-5-3", "5-5-5"],
    ["“To be, or not to be” comes from which play?", "*Hamlet", "Macbeth", "King Lear", "Othello"],
    ["How many lines does a sonnet traditionally have?", "*14", "12", "10", "16"],
    ["How many keys does a standard piano have?", "*88", "76", "61", "100"],
    ["What does “a cappella” mean?", "*Singing without instruments", "Singing in a chapel only", "Singing very loudly", "Singing in Italian"],
    ["Which of these instruments belongs to the woodwind family, despite being made of brass?", "*Saxophone", "Trumpet", "Trombone", "Tuba"],
    ["The Mona Lisa has no visible…", "*Eyebrows", "Hands", "Smile", "Background"],
    ["Which artist is famous for paintings of soup cans?", "*Andy Warhol", "Roy Lichtenstein", "Jackson Pollock", "Keith Haring"],
    ["What is a “self-portrait”?", "*A picture an artist makes of themselves", "A portrait painted by a robot", "A photo taken by a pet", "A blank canvas"],
    ["Which architect designed the still-unfinished Sagrada Família?", "*Antoni Gaudí", "Le Corbusier", "Frank Gehry", "Zaha Hadid"],
    ["What is the name of the theatre where many of Shakespeare’s plays were first staged?", "*The Globe", "The Old Vic", "The Royal Albert Hall", "La Scala"],
    ["Which Dutch artist painted “The Night Watch”?", "*Rembrandt", "Vermeer", "Van Gogh", "Mondrian"],
    ["The art of beautiful handwriting is called…", "*Calligraphy", "Typography", "Lithography", "Cartography"],
    ["Which famous painting was stolen from the Louvre in 1911?", "*The Mona Lisa", "Liberty Leading the People", "The Raft of the Medusa", "Venus de Milo"]
  ]);
  const ART = [["Mona Lisa", "Leonardo da Vinci"], ["The Last Supper", "Leonardo da Vinci"], ["The Starry Night", "Vincent van Gogh"], ["Sunflowers", "Vincent van Gogh"], ["Café Terrace at Night", "Vincent van Gogh"], ["The Scream", "Edvard Munch"], ["Guernica", "Pablo Picasso"], ["Les Demoiselles d’Avignon", "Pablo Picasso"], ["The Persistence of Memory", "Salvador Dalí"], ["Girl with a Pearl Earring", "Johannes Vermeer"], ["The Night Watch", "Rembrandt"], ["The Birth of Venus", "Sandro Botticelli"], ["Primavera", "Sandro Botticelli"], ["The Creation of Adam", "Michelangelo"], ["David (marble statue)", "Michelangelo"], ["The Thinker", "Auguste Rodin"], ["The Kiss (gold-leaf painting)", "Gustav Klimt"], ["Water Lilies", "Claude Monet"], ["Impression, Sunrise", "Claude Monet"], ["American Gothic", "Grant Wood"], ["Nighthawks", "Edward Hopper"], ["The Great Wave off Kanagawa", "Katsushika Hokusai"], ["Campbell’s Soup Cans", "Andy Warhol"], ["Marilyn Diptych", "Andy Warhol"], ["Las Meninas", "Diego Velázquez"], ["The Garden of Earthly Delights", "Hieronymus Bosch"], ["Liberty Leading the People", "Eugène Delacroix"], ["The Third of May 1808", "Francisco Goya"], ["Whistler’s Mother", "James McNeill Whistler"], ["A Sunday Afternoon on the Island of La Grande Jatte", "Georges Seurat"], ["The Son of Man", "René Magritte"], ["The Treachery of Images (“This is not a pipe”)", "René Magritte"], ["Composition with Red, Blue and Yellow", "Piet Mondrian"], ["Balloon Dog", "Jeff Koons"], ["Fountain (the urinal)", "Marcel Duchamp"], ["The School of Athens", "Raphael"], ["The Arnolfini Portrait", "Jan van Eyck"], ["Olympia", "Édouard Manet"], ["Luncheon on the Grass", "Édouard Manet"], ["The Hay Wain", "John Constable"], ["Wanderer above the Sea of Fog", "Caspar David Friedrich"], ["The Fighting Temeraire", "J. M. W. Turner"], ["Christina’s World", "Andrew Wyeth"], ["The Two Fridas", "Frida Kahlo"], ["Girl with Balloon", "Banksy"], ["The Raft of the Medusa", "Théodore Géricault"], ["Bal du moulin de la Galette", "Pierre-Auguste Renoir"], ["The Dance (La Danse)", "Henri Matisse"], ["Whaam!", "Roy Lichtenstein"], ["Number 1A, 1948 (drip painting)", "Jackson Pollock"]];
  b.both(ART, x => "Who created “" + x + "”?", y => "Which of these works is by " + y + "?");
  const MUSIC = [["Symphony No. 9 (“Ode to Joy”)", "Ludwig van Beethoven"], ["Moonlight Sonata", "Ludwig van Beethoven"], ["Für Elise", "Ludwig van Beethoven"], ["The Magic Flute", "Wolfgang Amadeus Mozart"], ["Eine kleine Nachtmusik", "Wolfgang Amadeus Mozart"], ["The Four Seasons", "Antonio Vivaldi"], ["The Brandenburg Concertos", "Johann Sebastian Bach"], ["Swan Lake", "Pyotr Ilyich Tchaikovsky"], ["The Nutcracker", "Pyotr Ilyich Tchaikovsky"], ["1812 Overture", "Pyotr Ilyich Tchaikovsky"], ["The Planets", "Gustav Holst"], ["Boléro", "Maurice Ravel"], ["Clair de lune", "Claude Debussy"], ["Rhapsody in Blue", "George Gershwin"], ["The Rite of Spring", "Igor Stravinsky"], ["Messiah", "George Frideric Handel"], ["Water Music", "George Frideric Handel"], ["La traviata", "Giuseppe Verdi"], ["Aida", "Giuseppe Verdi"], ["La bohème", "Giacomo Puccini"], ["Madama Butterfly", "Giacomo Puccini"], ["Carmen", "Georges Bizet"], ["Ride of the Valkyries", "Richard Wagner"], ["In the Hall of the Mountain King", "Edvard Grieg"], ["New World Symphony", "Antonín Dvořák"], ["William Tell Overture", "Gioachino Rossini"], ["Canon in D", "Johann Pachelbel"], ["Carmina Burana", "Carl Orff"], ["The Carnival of the Animals", "Camille Saint-Saëns"], ["Pictures at an Exhibition", "Modest Mussorgsky"], ["Flight of the Bumblebee", "Nikolai Rimsky-Korsakov"], ["The Blue Danube", "Johann Strauss II"], ["Minute Waltz", "Frédéric Chopin"], ["Hungarian Rhapsody No. 2", "Franz Liszt"], ["Adagio for Strings", "Samuel Barber"], ["Gymnopédies", "Erik Satie"], ["Requiem in D minor", "Wolfgang Amadeus Mozart"], ["The Barber of Seville", "Gioachino Rossini"]];
  b.both(MUSIC, x => "Who composed “" + x + "”?", y => "Which of these pieces did " + y + " compose?");
  const BOOKS = [["1984", "George Orwell"], ["Animal Farm", "George Orwell"], ["Pride and Prejudice", "Jane Austen"], ["Hamlet", "William Shakespeare"], ["Macbeth", "William Shakespeare"], ["Don Quixote", "Miguel de Cervantes"], ["War and Peace", "Leo Tolstoy"], ["Anna Karenina", "Leo Tolstoy"], ["Crime and Punishment", "Fyodor Dostoevsky"], ["Moby-Dick", "Herman Melville"], ["The Great Gatsby", "F. Scott Fitzgerald"], ["To Kill a Mockingbird", "Harper Lee"], ["One Hundred Years of Solitude", "Gabriel García Márquez"], ["Frankenstein", "Mary Shelley"], ["Dracula", "Bram Stoker"], ["Ulysses", "James Joyce"], ["The Odyssey", "Homer"], ["The Divine Comedy", "Dante Alighieri"], ["Les Misérables", "Victor Hugo"], ["The Hobbit", "J. R. R. Tolkien"], ["Brave New World", "Aldous Huxley"], ["Fahrenheit 451", "Ray Bradbury"], ["The Catcher in the Rye", "J. D. Salinger"], ["Jane Eyre", "Charlotte Brontë"], ["Wuthering Heights", "Emily Brontë"], ["The Little Prince", "Antoine de Saint-Exupéry"], ["The Metamorphosis", "Franz Kafka"], ["In Search of Lost Time", "Marcel Proust"], ["The Old Man and the Sea", "Ernest Hemingway"], ["Things Fall Apart", "Chinua Achebe"], ["Beloved", "Toni Morrison"], ["The Tale of Genji", "Murasaki Shikibu"], ["The Alchemist", "Paulo Coelho"], ["Alice’s Adventures in Wonderland", "Lewis Carroll"], ["Gulliver’s Travels", "Jonathan Swift"], ["Robinson Crusoe", "Daniel Defoe"], ["Great Expectations", "Charles Dickens"], ["A Christmas Carol", "Charles Dickens"], ["The Picture of Dorian Gray", "Oscar Wilde"], ["Lord of the Flies", "William Golding"], ["Of Mice and Men", "John Steinbeck"], ["The Grapes of Wrath", "John Steinbeck"], ["Catch-22", "Joseph Heller"], ["Slaughterhouse-Five", "Kurt Vonnegut"], ["Midnight’s Children", "Salman Rushdie"], ["The Stranger", "Albert Camus"], ["Faust", "Johann Wolfgang von Goethe"], ["Madame Bovary", "Gustave Flaubert"], ["The Handmaid’s Tale", "Margaret Atwood"], ["Harry Potter and the Philosopher’s Stone", "J. K. Rowling"]];
  b.both(BOOKS, x => "Who wrote “" + x + "”?", y => "Which of these did " + y + " write?");
  const BUILD = [["the Sagrada Família", "Antoni Gaudí"], ["Fallingwater", "Frank Lloyd Wright"], ["the Guggenheim Museum Bilbao", "Frank Gehry"], ["the Sydney Opera House", "Jørn Utzon"], ["the Louvre Pyramid", "I. M. Pei"], ["the Villa Savoye", "Le Corbusier"], ["the dome of Florence Cathedral", "Filippo Brunelleschi"], ["St Paul’s Cathedral, London", "Christopher Wren"], ["the Seagram Building", "Ludwig Mies van der Rohe"], ["the Heydar Aliyev Center", "Zaha Hadid"], ["30 St Mary Axe (“the Gherkin”)", "Norman Foster"], ["the Centre Pompidou", "Renzo Piano and Richard Rogers"], ["the Guggenheim Museum, New York", "Frank Lloyd Wright"], ["the Walt Disney Concert Hall", "Frank Gehry"]];
  b.both(BUILD, x => "Who designed " + x + "?", y => "Which of these did " + y + " design?");
  const YEARS = [["Michelangelo finished the Sistine Chapel ceiling", 1512], ["Van Gogh painted The Starry Night", 1889], ["Munch painted the first version of The Scream", 1893], ["Picasso painted Guernica", 1937], ["Dalí painted The Persistence of Memory", 1931], ["Hopper painted Nighthawks", 1942], ["Grant Wood painted American Gothic", 1930], ["Picasso painted Les Demoiselles d’Avignon", 1907], ["Warhol showed Campbell’s Soup Cans", 1962], ["Beethoven’s Ninth Symphony premiered", 1824], ["The Rite of Spring premiered (and caused a riot)", 1913], ["the first part of Don Quixote was published", 1605], ["Pride and Prejudice was published", 1813], ["Frankenstein was published", 1818], ["Moby-Dick was published", 1851], ["Les Misérables was published", 1862], ["Dracula was published", 1897], ["The Great Gatsby was published", 1925], ["Nineteen Eighty-Four was published", 1949], ["Animal Farm was published", 1945], ["To Kill a Mockingbird was published", 1960], ["The Hobbit was published", 1937], ["One Hundred Years of Solitude was published", 1967], ["The Catcher in the Rye was published", 1951], ["Brave New World was published", 1932], ["Ulysses was published", 1922], ["Alice’s Adventures in Wonderland was published", 1865], ["Gulliver’s Travels was published", 1726], ["Robinson Crusoe was published", 1719], ["Things Fall Apart was published", 1958], ["Harry Potter and the Philosopher’s Stone was published", 1997], ["the Sydney Opera House opened", 1973], ["the Eiffel Tower was completed", 1889], ["the Louvre Pyramid was completed", 1989], ["the Guggenheim Museum Bilbao opened", 1997], ["Handel’s Messiah premiered", 1742], ["Swan Lake premiered", 1877], ["The Nutcracker premiered", 1892], ["Carmen premiered", 1875], ["Rhapsody in Blue premiered", 1924], ["Ravel’s Boléro premiered", 1928], ["The Mona Lisa was stolen from the Louvre", 1911]];
  b.years(YEARS, e => "When did this happen? " + cap(e) + ".");
  const G = [{
    "Impressionist painters": ["Claude Monet", "Pierre-Auguste Renoir", "Edgar Degas", "Camille Pissarro", "Alfred Sisley", "Berthe Morisot"],
    "Cubist painters": ["Pablo Picasso", "Georges Braque", "Juan Gris"],
    "Surrealist artists": ["Salvador Dalí", "René Magritte", "Max Ernst", "Joan Miró"],
    "Pop Art artists": ["Andy Warhol", "Roy Lichtenstein", "Claes Oldenburg", "Richard Hamilton"],
    "Italian Renaissance artists": ["Leonardo da Vinci", "Michelangelo", "Raphael", "Sandro Botticelli", "Titian", "Donatello"],
    "Baroque artists": ["Caravaggio", "Rembrandt", "Peter Paul Rubens", "Gian Lorenzo Bernini", "Diego Velázquez"],
    "Abstract Expressionists": ["Jackson Pollock", "Mark Rothko", "Willem de Kooning", "Lee Krasner"]
  }, {
    "woodwind instruments": ["Flute", "Clarinet", "Oboe", "Bassoon", "Saxophone", "Piccolo"],
    "brass instruments": ["Trumpet", "Trombone", "Tuba", "French horn", "Euphonium"],
    "string instruments": ["Violin", "Viola", "Cello", "Double bass", "Harp"],
    "percussion instruments": ["Timpani", "Xylophone", "Snare drum", "Cymbals", "Triangle"]
  }, {
    "Shakespeare tragedies": ["Hamlet", "Macbeth", "Othello", "King Lear", "Romeo and Juliet"],
    "Shakespeare comedies": ["A Midsummer Night’s Dream", "Twelfth Night", "Much Ado About Nothing", "As You Like It", "The Taming of the Shrew"]
  }];
  const yearRows = YEARS.map(([e, y]) => [e.charAt(0).toUpperCase() + e.slice(1), y]);
  b.fill([b.most(yearRows, "Which of these happened most recently?", "Which of these happened first?")]
    .concat(familyGroups(b, Array.isArray(G) ? G : [G])));
  return b.items;
}

/* like familyGroups, but the decoy items only ever appear as wrong answers (no “NOT one of the non-…” double negatives) */
function decoyGroups(b, G, decoys) {
  const names = Object.keys(G), inG = {};
  names.forEach(g => G[g].forEach(it => { (inG[it] = inG[it] || new Set()).add(g); }));
  const all = Object.keys(inG).concat(decoys.filter(d => !inG[d]));
  const outs = g => all.filter(it => !(inG[it] && inG[it].has(g)));
  return [
    () => { const g = b.pick(names), k = b.r() < .35 ? 3 : 2, o = outs(g); if (G[g].length < k || o.length < 4 - k) return false; return b.add("Which of these are " + g + "?", b.sample(G[g], k), b.sample(o, 4 - k)); },
    () => { const g = b.pick(names), o = outs(g); if (o.length < 3) return false; return b.add("Which of these is one of the " + g + "?", b.sample(G[g], 1), b.sample(o, 3)); },
    () => { const g = b.pick(names), o = outs(g); if (G[g].length < 3 || !o.length) return false; return b.add("Which of these is NOT one of the " + g + "?", b.sample(o, 1), b.sample(G[g], 3)); }
  ];
}

/* =====================================================================
   ENGINEERING
   ===================================================================== */
function engineering() {
  const b = builder("engineering", TARGET_BIG);
  b.hw([
    ["What is the SI unit of force?", "*Newton (N)", "Joule (J)", "Pascal (Pa)", "Watt (W)"],
    ["What is the SI unit of pressure?", "*Pascal (Pa)", "Newton (N)", "Bar", "Joule (J)"],
    ["What is the SI unit of power?", "*Watt (W)", "Joule (J)", "Volt (V)", "Newton-metre (N·m)"],
    ["Ohm’s law states that voltage equals…", "*Current × resistance", "Current ÷ resistance", "Power × current", "Resistance ÷ current"],
    ["Stress in a loaded bar is calculated as…", "*Force ÷ cross-sectional area", "Force × area", "Change in length ÷ original length", "Mass × acceleration"],
    ["Strain is defined as…", "*Change in length ÷ original length", "Force ÷ area", "Stress × modulus", "Load ÷ deflection"],
    ["Young’s modulus is the ratio of…", "*Stress to strain", "Strain to stress", "Force to mass", "Shear to bending"],
    ["What does “FOS” stand for in design calculations?", "*Factor of safety", "Force of stress", "Failure onset strength", "Frame of support"],
    ["A factor of safety of 2 means the part can carry…", "*Twice the expected working load before failing", "Half the expected load", "Exactly the expected load", "Two different loads at once"],
    ["What does CAD stand for?", "*Computer-aided design", "Calculated area drawing", "Central axis diagram", "Computer-automated drilling"],
    ["What does CNC stand for in machining?", "*Computer numerical control", "Central numeric cutting", "Coordinated nozzle control", "Computer network connection"],
    ["What does HVAC stand for?", "*Heating, ventilation and air conditioning", "High-voltage alternating current", "Heavy vehicle access control", "Hydraulic valve and compressor"],
    ["What does PLC stand for in industrial automation?", "*Programmable logic controller", "Power line conductor", "Pressure limiting chamber", "Primary load circuit"],
    ["Which material is strong in compression but weak in tension, so it is reinforced with steel?", "*Concrete", "Timber", "Aluminium", "Glass fibre"],
    ["In reinforced concrete, the steel bars are called…", "*Rebar", "Joists", "Purlins", "Studs"],
    ["A beam fixed at one end and free at the other is called a…", "*Cantilever", "Simply supported beam", "Continuous beam", "Truss"],
    ["Which shape makes trusses rigid?", "*Triangles", "Squares", "Circles", "Hexagons"],
    ["What is the main alloying element added to iron to make steel?", "*Carbon", "Copper", "Tin", "Zinc"],
    ["Stainless steel resists rust mainly because it contains…", "*Chromium", "Lead", "Carbon only", "Sulfur"],
    ["Brass is an alloy of copper and…", "*Zinc", "Tin", "Nickel", "Iron"],
    ["Bronze is traditionally an alloy of copper and…", "*Tin", "Zinc", "Aluminium", "Silver"],
    ["Galvanizing protects steel by coating it with…", "*Zinc", "Copper", "Chrome paint", "Tin"],
    ["What is the efficiency of a machine?", "*Useful output energy ÷ input energy", "Input energy ÷ output energy", "Output power × time", "Work × distance"],
    ["Why can no real machine be 100% efficient?", "*Some energy is always lost, mostly as heat", "Energy is destroyed inside machines", "Gravity cancels part of the work", "Machines create extra energy"],
    ["A transformer works only with…", "*Alternating current (AC)", "Direct current (DC)", "Static charge", "Batteries"],
    ["In a series circuit, the current is…", "*The same through every component", "Split between the branches", "Zero in the last component", "Highest in the largest resistor"],
    ["In a parallel circuit, the voltage across each branch is…", "*The same", "Split equally between branches", "Zero", "Added together"],
    ["Which device protects a circuit by melting when the current is too high?", "*A fuse", "A capacitor", "A diode", "A transformer"],
    ["Which component lets current flow in only one direction?", "*A diode", "A resistor", "An inductor", "A capacitor"],
    ["Which component stores energy in an electric field?", "*A capacitor", "An inductor", "A resistor", "A fuse"],
    ["Which component stores energy in a magnetic field?", "*An inductor", "A capacitor", "A diode", "A thermistor"],
    ["The mains electricity supply in the UAE is…", "*230 V at 50 Hz", "110 V at 60 Hz", "400 V at 60 Hz", "120 V at 50 Hz"],
    ["The Burj Khalifa’s Y-shaped plan was designed mainly to…", "*Reduce wind forces by “confusing the wind”", "Fit more lifts", "Save concrete in the foundations", "Point towards Mecca"],
    ["Roughly how tall is the Burj Khalifa?", "*828 m", "632 m", "1,008 m", "541 m"],
    ["In thermodynamics, which law says energy cannot be created or destroyed?", "*The first law", "The second law", "The third law", "The zeroth law"],
    ["Which law says heat flows naturally from hot to cold, and entropy tends to increase?", "*The second law of thermodynamics", "The first law of thermodynamics", "Hooke’s law", "Newton’s first law"],
    ["Hooke’s law says that, within the elastic limit, extension is proportional to…", "*The applied force", "The square of the force", "The temperature", "The length squared"],
    ["Bernoulli’s principle says that where a fluid flows faster, its pressure is…", "*Lower", "Higher", "Unchanged", "Zero"],
    ["Which number tells you whether pipe flow is likely to be laminar or turbulent?", "*Reynolds number", "Mach number", "Prandtl number", "Euler number"],
    ["Mach 1 means travelling at…", "*The speed of sound", "The speed of light", "1,000 km/h exactly", "Twice the speed of sound"],
    ["A pump that pushes fluid by trapping a fixed volume each cycle is called…", "*Positive displacement", "Centrifugal", "Axial", "Jet"],
    ["Cavitation in a pump is caused by…", "*Vapour bubbles forming and collapsing at low pressure", "Too much oil", "Electrical faults", "Rust on the casing"],
    ["Which welding process uses a consumable wire fed through a gun with shielding gas?", "*MIG (GMAW)", "TIG (GTAW)", "Oxy-acetylene", "Forge welding"],
    ["Which welding process uses a non-consumable tungsten electrode?", "*TIG (GTAW)", "MIG (GMAW)", "Stick (SMAW)", "Spot welding"],
    ["A Gantt chart is mainly used to…", "*Schedule project tasks over time", "Measure material hardness", "Calculate beam loads", "Draw electrical circuits"],
    ["The critical path in a project is…", "*The longest chain of dependent tasks, which sets the finish date", "The cheapest set of tasks", "The tasks with the most staff", "The path fire exits must follow"],
    ["What does PPE stand for on a construction site?", "*Personal protective equipment", "Primary project estimate", "Portable power equipment", "Planned pre-engineering"],
    ["Which drawing view shows an object as if cut through to reveal its inside?", "*A section view", "An isometric view", "A plan view", "An elevation"],
    ["In engineering drawings, a dimension of 50 ± 0.1 mm describes the part’s…", "*Tolerance", "Scale", "Surface finish", "Material grade"],
    ["Which test measures a material’s resistance to indentation?", "*Hardness test", "Tensile test", "Fatigue test", "Creep test"],
    ["Failure caused by many repeated cycles of loading, each below the breaking stress, is called…", "*Fatigue", "Creep", "Buckling", "Yielding"],
    ["Slow, permanent deformation under constant load, especially when hot, is called…", "*Creep", "Fatigue", "Corrosion", "Brittle fracture"],
    ["A long, slender column suddenly bowing sideways under compression is…", "*Buckling", "Shearing", "Torsion", "Necking"],
    ["What is the approximate density of water?", "*1,000 kg/m³", "100 kg/m³", "10,000 kg/m³", "1 kg/m³"],
    ["What is the acceleration due to gravity on Earth, approximately?", "*9.81 m/s²", "8.91 m/s²", "10.81 m/s²", "6.67 m/s²"],
    ["1 kilowatt-hour (kWh) is equal to…", "*3.6 million joules", "1,000 joules", "3,600 joules", "60,000 joules"],
    ["1 horsepower is roughly…", "*746 watts", "1,000 watts", "100 watts", "500 watts"],
    ["1 bar of pressure is equal to…", "*100,000 Pa (100 kPa)", "1,000 Pa", "10 Pa", "1 MPa"],
    ["Which renewable source does Dubai’s Mohammed bin Rashid Al Maktoum Solar Park use?", "*Solar power", "Wind power", "Tidal power", "Geothermal power"],
    ["The UAE’s Barakah plant generates electricity from…", "*Nuclear fission", "Coal", "Wind", "Tidal energy"],
    ["What does a strain gauge measure?", "*Tiny changes in length (strain)", "Temperature", "Fluid flow", "Light intensity"],
    ["What does a thermocouple measure?", "*Temperature", "Pressure", "Current", "Humidity"],
    ["A lever with the fulcrum between the effort and the load (like a seesaw) is a…", "*First-class lever", "Second-class lever", "Third-class lever", "Compound pulley"],
    ["A wheelbarrow, with the load between the fulcrum and the effort, is a…", "*Second-class lever", "First-class lever", "Third-class lever", "Screw"]
  ]);
  const UNITS = [["force", "newton (N)"], ["energy", "joule (J)"], ["power", "watt (W)"], ["pressure", "pascal (Pa)"], ["electric current", "ampere (A)"], ["voltage", "volt (V)"], ["electrical resistance", "ohm (Ω)"], ["electric charge", "coulomb (C)"], ["capacitance", "farad (F)"], ["inductance", "henry (H)"], ["frequency", "hertz (Hz)"], ["magnetic flux", "weber (Wb)"], ["magnetic flux density", "tesla (T)"], ["thermodynamic temperature", "kelvin (K)"], ["mass", "kilogram (kg)"], ["length", "metre (m)"], ["time", "second (s)"], ["amount of substance", "mole (mol)"], ["luminous intensity", "candela (cd)"], ["electrical conductance", "siemens (S)"], ["luminous flux", "lumen (lm)"], ["illuminance", "lux (lx)"], ["torque", "newton-metre (N·m)"], ["dynamic viscosity", "pascal-second (Pa·s)"], ["plane angle", "radian (rad)"]];
  b.both(UNITS, x => "What is the SI unit of " + x + "?", y => "The " + y + " is the SI unit of…");
  const FORMULAS = [["Ohm’s law", "V = I × R"], ["electrical power", "P = V × I"], ["Newton’s second law", "F = m × a"], ["pressure", "p = F ÷ A"], ["density", "ρ = m ÷ V"], ["kinetic energy", "E = ½ m v²"], ["gravitational potential energy", "E = m g h"], ["work done", "W = F × d"], ["power from work", "P = W ÷ t"], ["momentum", "p = m × v"], ["mechanical stress", "σ = F ÷ A"], ["Young’s modulus", "E = σ ÷ ε"], ["torque", "τ = F × r"], ["flow rate in a pipe", "Q = A × v"], ["wave speed", "v = f × λ"], ["heat energy to warm a mass", "Q = m c ΔT"], ["electrical energy", "E = P × t"], ["electric charge", "Q = I × t"], ["resistors in series", "R = R₁ + R₂ + …"], ["ideal gas law", "pV = nRT"]];
  b.both(FORMULAS, x => "Which formula describes " + x + "?", y => "What does the formula “" + y + "” describe?");
  const DISC = [["Civil engineering", "roads, bridges, dams and buildings"], ["Mechanical engineering", "machines, engines and moving parts"], ["Electrical engineering", "power generation, circuits and motors"], ["Chemical engineering", "large-scale chemical and process plants"], ["Aerospace engineering", "aircraft and spacecraft"], ["Petroleum engineering", "finding and extracting oil and gas"], ["Environmental engineering", "clean water, waste and pollution control"], ["Biomedical engineering", "medical devices and implants"], ["Structural engineering", "making structures strong enough to carry loads"], ["Geotechnical engineering", "soil, rock and foundations"], ["Marine engineering", "ships and offshore vessels"], ["Mechatronics", "systems combining mechanics, electronics and software"], ["Software engineering", "designing and building computer programs"], ["Industrial engineering", "making processes and factories more efficient"], ["Materials engineering", "developing metals, polymers and composites"], ["Transportation engineering", "traffic flow and transport networks"]];
  b.both(DISC, x => "What does " + x.toLowerCase() + " mainly deal with?", y => "Which branch of engineering mainly deals with " + y + "?");
  const ENGINEERS = [["the steam engine improvements that powered the Industrial Revolution", "James Watt"], ["the Clifton Suspension Bridge and the Great Western Railway", "Isambard Kingdom Brunel"], ["alternating-current motors and power systems", "Nikola Tesla"], ["the Eiffel Tower’s construction", "Gustave Eiffel"], ["the first powered, controlled aeroplane flight in 1903", "Orville and Wilbur Wright"], ["the diesel engine", "Rudolf Diesel"], ["the first commercially successful steam locomotive line (Stockton & Darlington)", "George Stephenson"], ["the Analytical Engine design", "Charles Babbage"], ["the Burj Khalifa’s structural engineering", "Bill Baker"], ["the World Wide Web", "Tim Berners-Lee"], ["the jet engine (patented in 1930)", "Frank Whittle"], ["the Saturn V rocket", "Wernher von Braun"], ["the screw pump and the law of the lever", "Archimedes"], ["the transistor (with Bardeen and Brattain)", "William Shockley"], ["the telephone patent of 1876", "Alexander Graham Bell"], ["the four-stroke cycle engine (1876)", "Nikolaus Otto"]];
  b.both(ENGINEERS, x => "Which engineer is best known for " + x + "?", y => "What is " + y + " best remembered for?");
  const TOOLS = [["Vernier caliper", "measuring lengths precisely, to about 0.02 mm"], ["Micrometer", "measuring very small thicknesses, to about 0.01 mm"], ["Multimeter", "measuring voltage, current and resistance"], ["Oscilloscope", "displaying how a signal changes over time"], ["Torque wrench", "tightening a bolt to an exact turning force"], ["Spirit level", "checking a surface is horizontal"], ["Theodolite", "measuring horizontal and vertical angles in surveying"], ["Plumb bob", "checking a line is truly vertical"], ["Manometer", "measuring fluid pressure with a column of liquid"], ["Tachometer", "measuring rotational speed"], ["Anemometer", "measuring wind speed"], ["Pyrometer", "measuring very high temperatures from a distance"], ["Feeler gauge", "measuring narrow gaps"], ["Dial indicator", "measuring small movements and run-out"], ["Megger (insulation tester)", "testing insulation resistance"], ["Clamp meter", "measuring current without breaking the circuit"]];
  b.both(TOOLS, x => "What is a " + x.toLowerCase() + " used for?", y => "Which instrument is used for " + y + "?");
  const PREFIX = [["giga (G)", "10⁹"], ["mega (M)", "10⁶"], ["kilo (k)", "10³"], ["hecto (h)", "10²"], ["deci (d)", "10⁻¹"], ["centi (c)", "10⁻²"], ["milli (m)", "10⁻³"], ["micro (µ)", "10⁻⁶"], ["nano (n)", "10⁻⁹"], ["pico (p)", "10⁻¹²"], ["tera (T)", "10¹²"], ["peta (P)", "10¹⁵"]];
  b.both(PREFIX, x => "What factor does the SI prefix " + x + " stand for?", y => "Which SI prefix stands for " + y + "?");
  const COLOURS = ["Black", "Brown", "Red", "Orange", "Yellow", "Green", "Blue", "Violet", "Grey", "White"];
  b.both(COLOURS.map((c, i) => [c, String(i)]), x => "In the resistor colour code, what digit does " + x.toLowerCase() + " stand for?", y => "In the resistor colour code, which colour stands for the digit " + y + "?");
  const G = [{
    "ferrous metals": ["Mild steel", "Cast iron", "Stainless steel", "Wrought iron", "Tool steel"],
    "non-ferrous metals": ["Aluminium", "Copper", "Brass", "Titanium", "Zinc", "Lead"],
    "thermoplastics": ["PVC", "Polyethylene", "Nylon", "Acrylic", "Polypropylene"],
    "thermosetting plastics": ["Epoxy resin", "Bakelite", "Melamine", "Polyester resin"],
    "ceramics": ["Porcelain", "Silicon carbide", "Alumina", "Brick"]
  }, {
    "renewable energy sources": ["Solar", "Wind", "Hydroelectric", "Geothermal", "Tidal", "Biomass"],
    "non-renewable energy sources": ["Coal", "Natural gas", "Crude oil", "Uranium"]
  }, {
    "types of bridge": ["Suspension", "Cable-stayed", "Arch", "Truss", "Beam", "Cantilever"],
    "types of foundation": ["Pile", "Raft (mat)", "Strip footing", "Pad footing", "Caisson"],
    "types of dam": ["Gravity dam", "Arch dam", "Embankment dam", "Buttress dam"]
  }, {
    "simple machines": ["Lever", "Pulley", "Wheel and axle", "Inclined plane", "Wedge", "Screw"],
    "types of gear": ["Spur gear", "Helical gear", "Bevel gear", "Worm gear", "Rack and pinion"],
    "types of engine": ["Diesel engine", "Petrol engine", "Gas turbine", "Steam turbine", "Wankel rotary engine"]
  }, {
    "passive electronic components": ["Resistor", "Capacitor", "Inductor", "Transformer"],
    "active electronic components": ["Transistor", "Op-amp", "Microcontroller", "Integrated circuit"],
    "logic gates": ["AND", "OR", "NOT", "NAND", "NOR", "XOR"]
  }, {
    "destructive material tests": ["Tensile test", "Charpy impact test", "Fatigue test", "Creep test"],
    "non-destructive tests": ["Ultrasonic testing", "Radiography (X-ray)", "Dye penetrant testing", "Magnetic particle testing", "Eddy current testing"]
  }];
  const gens = familyGroups(b, G);
  const fmtR = v => v >= 1000 ? (v / 1000) + " kΩ" : v + " Ω";
  gens.push(
    () => { const i = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10][b.ri(11)], r = [2, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30, 40, 50, 100][b.ri(14)], v = i * r; return b.add("A current of " + i + " A flows through a " + r + " Ω resistor. What is the voltage across it?", [v + " V"], b.wrongNums(v, [r / i, i + r].filter(x => x !== v && Number.isInteger(x)), [1, 2, 5, 10]).map(x => x + " V")); },
    () => { const r = [2, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30, 40, 48, 60][b.ri(14)], i = 1 + b.ri(10), v = i * r; return b.add("A " + v + " V supply drives current through a " + r + " Ω resistor. What current flows?", [i + " A"], b.wrongNums(i, [v * r, v - r].filter(x => x > 0 && x !== i), [1, 2, 3]).map(x => x + " A")); },
    () => { const v = [5, 9, 12, 24, 48, 110, 230][b.ri(7)], i = [0.5, 1, 2, 3, 4, 5, 10][b.ri(7)], p = v * i; if (!Number.isInteger(p)) return false; return b.add("A device draws " + i + " A from a " + v + " V supply. What power does it use?", [fmtNum(p) + " W"], b.wrongNums(p, [v / i, v + i].filter(x => Number.isInteger(x) && x !== p), [2, 5, 10, 20]).map(x => fmtNum(x) + " W")); },
    () => { const n = 2 + b.ri(3), rs = Array.from({ length: n }, () => [10, 20, 47, 100, 150, 220, 330, 470][b.ri(8)]), t = rs.reduce((s, x) => s + x, 0); return b.add("Resistors of " + rs.join(" Ω, ") + " Ω are connected in series. What is the total resistance?", [fmtR(t)], b.wrongNums(t, [Math.max.apply(null, rs), t * 2], [10, 20, 30, 50]).map(fmtR)); },
    () => { const r = [10, 20, 30, 40, 60, 100, 120, 200][b.ri(8)], n = 2 + b.ri(3), t = r / n; if (!Number.isInteger(t)) return false; return b.add(n + " identical " + r + " Ω resistors are connected in parallel. What is the total resistance?", [t + " Ω"], b.wrongNums(t, [r * n, r, r / (n + 1)].filter(x => Number.isInteger(x) && x !== t), [1, 2, 5]).map(x => x + " Ω")); },
    () => { const p = [100, 200, 500, 1000, 1500, 2000, 2500, 3000][b.ri(8)], h = 1 + b.ri(10), e = p * h / 1000; return b.add("A " + fmtNum(p) + " W heater runs for " + h + " hours. How much energy does it use?", [e + " kWh"], b.wrongNums(e, [p * h, p / h].filter(x => Number.isInteger(x) && x !== e && x < 100000), [0.5, 1, 2, 3]).map(x => +x.toFixed(2) + " kWh")); },
    () => { const m = [2, 5, 10, 20, 50, 100, 250, 500, 1000][b.ri(9)], a = 1 + b.ri(10), f = m * a; return b.add("What force is needed to accelerate " + fmtNum(m) + " kg at " + a + " m/s²?", [fmtNum(f) + " N"], b.wrongNums(f, [m / a, m + a].filter(x => Number.isInteger(x) && x !== f), [m, 2 * a, 10]).map(x => fmtNum(x) + " N")); },
    () => { const f = [100, 200, 500, 1000, 2000, 5000, 10000][b.ri(7)], a = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2][b.ri(8)], p = Math.round(f / a); if (Math.abs(p - f / a) > 1e-9) return false; return b.add("A force of " + fmtNum(f) + " N acts on an area of " + a + " m². What is the pressure?", [fmtNum(p) + " Pa"], b.wrongNums(p, [Math.round(f * a), Math.round(p / 10), p * 10].filter(x => x > 0 && x !== p)).map(x => fmtNum(x) + " Pa")); },
    () => { const F = 10 * (1 + b.ri(50)), d = 1 + b.ri(20), w = F * d; return b.add("A force of " + F + " N moves a load " + d + " m in the direction of the force. How much work is done?", [fmtNum(w) + " J"], b.wrongNums(w, [F + d, F / d].filter(x => Number.isInteger(x) && x !== w), [F, 10, 20]).map(x => fmtNum(x) + " J")); },
    () => { const t1 = 10 + b.ri(50), t2 = [2, 3, 4, 5][b.ri(4)] * t1, ratio = t2 / t1; return b.add("A driver gear with " + t1 + " teeth turns a driven gear with " + t2 + " teeth. What is the gear ratio?", [ratio + ":1"], uniq([(ratio + 1) + ":1", "1:" + ratio, (ratio * 2) + ":1", (ratio - 1 || 5) + ":1"]).filter(x => x !== ratio + ":1").slice(0, 3)); },
    () => { const rpm = [600, 900, 1200, 1500, 1800, 2400, 3000, 3600][b.ri(8)], k = [2, 3, 4, 5, 6][b.ri(5)], out = rpm / k; if (!Number.isInteger(out)) return false; return b.add("A motor spins a gearbox at " + fmtNum(rpm) + " rpm. With a " + k + ":1 reduction, what is the output speed?", [fmtNum(out) + " rpm"], b.wrongNums(out, [rpm * k, rpm - k].filter(x => x !== out), [50, 100, 150]).map(x => fmtNum(x) + " rpm")); },
    () => { const L = [100, 200, 250, 500, 1000, 2000][b.ri(6)], dl = [0.1, 0.2, 0.25, 0.5, 1, 2][b.ri(6)], s = dl / L, f = v => String(+v.toPrecision(3)); const e = f(s); const w = uniq([f(s * 10), f(s / 10), f(s * 2), f(s / 2)]).filter(x => x !== e); return w.length >= 3 && b.add("A " + L + " mm bar stretches by " + dl + " mm. What is the strain?", [e], w.slice(0, 3)); },
    () => { const m = 1 + b.ri(20), h = 2 + b.ri(30), e = Math.round(m * 9.81 * h); return b.add("Roughly how much potential energy does a " + m + " kg mass gain when lifted " + h + " m? (g = 9.81 m/s²)", [fmtNum(e) + " J"], b.wrongNums(e, [m * h, Math.round(m * 9.81), Math.round(e / 2)].filter(x => x !== e), [10, 50, 100]).map(x => fmtNum(x) + " J")); },
    () => { const inp = [200, 400, 500, 800, 1000, 2000][b.ri(6)], eff = [50, 60, 75, 80, 90, 95][b.ri(6)], out = inp * eff / 100; return b.add("A machine takes in " + fmtNum(inp) + " J and delivers " + fmtNum(out) + " J of useful work. What is its efficiency?", [eff + "%"], b.wrongNums(eff, [100 - eff], [5, 10, 15]).map(x => x + "%")); },
    () => { const a = 1 + b.ri(9), bb = b.ri(10), m = 1 + b.ri(6); const R = (a * 10 + bb) * 10 ** m; const name = d => COLOURS[d].toLowerCase(); const fmtO = v => v >= 1e6 ? (v / 1e6) + " MΩ" : v >= 1e3 ? (v / 1e3) + " kΩ" : v + " Ω"; const w = uniq([R * 10, R / 10, (bb * 10 + a) * 10 ** m].filter(x => x !== R && x >= 1)).map(fmtO); return w.length >= 3 && b.add("A resistor’s bands read " + name(a) + ", " + name(bb) + ", " + name(m) + ". What is its value?", [fmtO(R)], w.slice(0, 3)); }
  );
  b.fill(gens);
  return b.items;
}

/* =====================================================================
   UAE CULTURE
   ===================================================================== */
function uaeCulture() {
  const b = builder("uae-culture", TARGET_NEW);
  b.hw([
    ["On which date was the United Arab Emirates formed?", "*2 December 1971", "2 December 1972", "18 July 1971", "10 February 1972"],
    ["Which emirate joined the UAE last, in February 1972?", "*Ras Al Khaimah", "Fujairah", "Umm Al Quwain", "Ajman"],
    ["Who is known as the founding father of the UAE?", "*Sheikh Zayed bin Sultan Al Nahyan", "Sheikh Rashid bin Saeed Al Maktoum", "Sheikh Khalifa bin Zayed Al Nahyan", "Sheikh Saqr bin Mohammed Al Qasimi"],
    ["Who was the UAE’s first Vice President?", "*Sheikh Rashid bin Saeed Al Maktoum", "Sheikh Zayed bin Sultan Al Nahyan", "Sheikh Maktoum bin Rashid Al Maktoum", "Sheikh Khalid bin Mohammed Al Qasimi"],
    ["Who became President of the UAE in May 2022?", "*Sheikh Mohamed bin Zayed Al Nahyan", "Sheikh Mohammed bin Rashid Al Maktoum", "Sheikh Hamdan bin Mohammed Al Maktoum", "Sheikh Khalifa bin Zayed Al Nahyan"],
    ["Who is the UAE’s Vice President and Prime Minister, and Ruler of Dubai?", "*Sheikh Mohammed bin Rashid Al Maktoum", "Sheikh Mohamed bin Zayed Al Nahyan", "Sheikh Mansour bin Zayed Al Nahyan", "Sheikh Saud bin Saqr Al Qasimi"],
    ["Which city is the capital of the UAE?", "*Abu Dhabi", "Dubai", "Sharjah", "Al Ain"],
    ["How many emirates make up the UAE?", "*Seven", "Six", "Nine", "Five"],
    ["Which emirate is the largest by area?", "*Abu Dhabi", "Dubai", "Sharjah", "Ras Al Khaimah"],
    ["Which emirate is the smallest by area?", "*Ajman", "Umm Al Quwain", "Fujairah", "Dubai"],
    ["Which emirate lies almost entirely on the Gulf of Oman coast?", "*Fujairah", "Ajman", "Umm Al Quwain", "Abu Dhabi"],
    ["What are the four colours of the UAE flag?", "*Red, green, white and black", "Red, white, blue and green", "Green, white, gold and black", "Red, white, black and gold"],
    ["What is the UAE national anthem called?", "*Ishy Bilady (“Long live my country”)", "Mawtini", "Biladi, Biladi", "Al Salam Al Watani"],
    ["What is the UAE’s national bird?", "*The falcon", "The flamingo", "The houbara bustard", "The eagle owl"],
    ["What is the UAE’s national animal?", "*The Arabian oryx", "The dromedary camel", "The Arabian horse", "The Arabian leopard"],
    ["What is the UAE’s national tree?", "*The ghaf tree", "The date palm", "The acacia", "The mangrove"],
    ["What is the UAE’s currency?", "*The dirham (AED)", "The riyal", "The dinar", "The pound"],
    ["How many fils make one dirham?", "*100", "1,000", "10", "50"],
    ["What is the UAE’s international dialling code?", "*+971", "+966", "+974", "+973"],
    ["What is the official language of the UAE?", "*Arabic", "English", "Arabic and English equally", "Persian"],
    ["Since 2022, the official working week for the UAE federal government ends with which weekend?", "*Saturday and Sunday", "Friday and Saturday", "Thursday and Friday", "Sunday only"],
    ["UAE National Day is celebrated on…", "*2 December", "30 November", "3 November", "28 August"],
    ["UAE Flag Day is marked on…", "*3 November", "2 December", "30 November", "6 May"],
    ["Commemoration Day, honouring the UAE’s martyrs, falls on…", "*30 November", "2 December", "3 November", "1 January"],
    ["Emirati Women’s Day is celebrated on…", "*28 August", "8 March", "2 December", "15 March"],
    ["Who is known as the “Mother of the Nation” in the UAE?", "*Sheikha Fatima bint Mubarak", "Sheikha Lubna Al Qasimi", "Ousha bint Khalifa Al Suwaidi", "Sheikha Hind bint Maktoum"],
    ["Who was the first Emirati astronaut to go to space, in 2019?", "*Hazza Al Mansoori", "Sultan Al Neyadi", "Nora Al Matrooshi", "Mohammed Al Mulla"],
    ["Who became the first Arab astronaut to perform a spacewalk, in 2023?", "*Sultan Al Neyadi", "Hazza Al Mansoori", "Prince Sultan bin Salman", "Mohammed Faris"],
    ["The UAE’s Hope probe was sent to study which planet?", "*Mars", "Venus", "Jupiter", "The Moon"],
    ["What is the traditional way to signal you’ve had enough Arabic coffee?", "*Gently shake the cup side to side", "Turn the cup upside down on the floor", "Leave the cup full", "Say nothing and walk away"],
    ["Arabic coffee (gahwa) is usually flavoured with…", "*Cardamom, and often saffron", "Milk and sugar", "Chocolate", "Vanilla and cinnamon only"],
    ["Arabic coffee is traditionally served with…", "*Dates", "Biscuits", "Cheese", "Bread rolls"],
    ["Which hand is traditionally used to eat, give and receive in Emirati etiquette?", "*The right hand", "The left hand", "Either hand equally", "Both hands always"],
    ["When visiting a mosque in the UAE, visitors should…", "*Dress modestly and remove their shoes", "Wear shorts if it is hot", "Keep shoes on inside", "Bring food inside"],
    ["What is the polite reply to “As-salamu alaykum”?", "*Wa alaykum as-salam", "Marhaba bik", "Shukran jazeelan", "Ma’a salama"],
    ["What is a common greeting during the holy month of Ramadan?", "*Ramadan Kareem", "Eid Mubarak", "Sabah al-khair only", "Mabrook"],
    ["Eid al-Fitr marks the end of…", "*Ramadan", "Hajj", "The Islamic year", "Summer"],
    ["Eid al-Adha is linked to which pilgrimage?", "*Hajj", "Umrah only", "Ramadan", "Mawlid"],
    ["Hag Al Laila, when children go door to door collecting sweets, takes place in…", "*The middle of Sha’ban, before Ramadan", "The last day of Ramadan", "Eid al-Adha", "National Day"],
    ["Which UAE site became the country’s first UNESCO World Heritage Site, in 2011?", "*The Cultural Sites of Al Ain", "The Sheikh Zayed Grand Mosque", "Al Fahidi Historical Neighbourhood", "Qasr Al Hosn"],
    ["What was the main traditional industry of the UAE coast before oil?", "*Pearl diving", "Coal mining", "Wine making", "Timber logging"],
    ["What is a “barjeel”?", "*A wind tower that cools a house", "A traditional boat", "A coffee pot", "A type of falcon"],
    ["What is a “falaj”?", "*An ancient irrigation channel system", "A traditional dance", "A wedding dish", "A men’s headdress"],
    ["Camel racing in the UAE today uses which kind of jockeys?", "*Remote-controlled robot jockeys", "Children", "Professional adult jockeys only", "No jockeys at all"],
    ["Which festival is famous for its camel beauty contests, in Abu Dhabi’s Al Dhafra region?", "*Al Dhafra Festival", "Dubai Shopping Festival", "Sharjah Light Festival", "Liwa Date Festival"],
    ["What is the highest peak in the UAE?", "*Jebel Jais", "Jebel Hafeet", "Jebel Ali", "Jebel Yibir"],
    ["How tall is the Burj Khalifa?", "*828 m", "632 m", "1,000 m", "541 m"],
    ["Which famous Arab navigator was born in Julfar, today’s Ras Al Khaimah?", "*Ahmad ibn Majid", "Ibn Battuta", "Sinbad", "Al-Idrisi"],
    ["Which Emirati Nabati poet is known as “Fatat Al Arab” (the Girl of the Arabs)?", "*Ousha bint Khalifa Al Suwaidi", "Sheikha Lubna Al Qasimi", "Maysoon Saqr", "Fatima Al Hashimi"],
    ["Who became the UAE’s first female minister, in 2004?", "*Sheikha Lubna Al Qasimi", "Reem Al Hashimy", "Noura Al Kaabi", "Amal Al Qubaisi"],
    ["Who is the UAE national football team’s all-time top scorer?", "*Ali Mabkhout", "Omar Abdulrahman", "Ahmed Khalil", "Adnan Al Talyani"],
    ["What does the word “Emirati” describe?", "*A citizen of the UAE", "Any Arabic speaker", "A resident of Dubai only", "A desert nomad"],
    ["The oud is both a musical instrument and…", "*A prized fragrance from agarwood", "A type of date", "A coffee cup", "A sweet pastry"],
    ["At a traditional Emirati gathering, coffee is served first to…", "*The most senior or honoured guest", "The youngest person", "The host himself", "Whoever arrives last"]
  ]);
  const EMIRATES = ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];
  const FAMILY = [["Abu Dhabi", "Al Nahyan"], ["Dubai", "Al Maktoum"], ["Sharjah", "Al Qasimi"], ["Ras Al Khaimah", "Al Qasimi"], ["Ajman", "Al Nuaimi"], ["Umm Al Quwain", "Al Mualla"], ["Fujairah", "Al Sharqi"]];
  b.pairs(FAMILY, x => "Which family rules the emirate of " + x + "?");
  b.pairs(FAMILY.map(([e, f]) => [f, e]), x => "The " + x + " family rules which emirate?");
  const PLACES = [["Burj Khalifa", "Dubai"], ["the Sheikh Zayed Grand Mosque", "Abu Dhabi"], ["the Louvre Abu Dhabi", "Abu Dhabi"], ["the Museum of the Future", "Dubai"], ["Jebel Jais", "Ras Al Khaimah"], ["Jebel Hafeet", "Abu Dhabi"], ["Al Bidya Mosque, the oldest mosque in the UAE", "Fujairah"], ["Fujairah Fort", "Fujairah"], ["Khor Fakkan", "Sharjah"], ["the Sharjah Museum of Islamic Civilization", "Sharjah"], ["Al Noor Mosque", "Sharjah"], ["the Mleiha Archaeological Centre", "Sharjah"], ["the Ajman Museum, in an 18th-century fort", "Ajman"], ["Masfout", "Ajman"], ["Dreamland Aqua Park", "Umm Al Quwain"], ["the Ed-Dur archaeological site", "Umm Al Quwain"], ["Al Sinniyah Island", "Umm Al Quwain"], ["Dhayah Fort", "Ras Al Khaimah"], ["the abandoned village of Jazirat Al Hamra", "Ras Al Khaimah"], ["Qasr Al Hosn", "Abu Dhabi"], ["Qasr Al Watan", "Abu Dhabi"], ["Ferrari World", "Abu Dhabi"], ["Burj Al Arab", "Dubai"], ["Palm Jumeirah", "Dubai"], ["Hatta Dam", "Dubai"], ["Al Fahidi Historical Neighbourhood", "Dubai"], ["Liwa Oasis", "Abu Dhabi"], ["Wadi Wurayah National Park", "Fujairah"], ["Snoopy Island", "Fujairah"], ["Kalba", "Sharjah"], ["Al Ain Oasis", "Abu Dhabi"], ["Yas Marina Circuit", "Abu Dhabi"], ["the Dubai Frame", "Dubai"], ["the Sharjah Arts Museum", "Sharjah"], ["Al Marjan Island", "Ras Al Khaimah"], ["Dibba Al Fujairah", "Fujairah"]];
  b.pairs(PLACES, x => "In which emirate is " + x + "?");
  b.match(PLACES.map(([p, e]) => [p.replace(/^the /, ""), e]));
  const TERMS = [["Kandura", "the long white robe worn by Emirati men"], ["Ghutra", "the men’s headscarf"], ["Agal", "the black cord that holds the men’s headscarf in place"], ["Bisht", "a cloak worn over the kandura on formal occasions"], ["Abaya", "the long black over-garment worn by women"], ["Shayla", "the light scarf women wear over the head"], ["Burqa", "the traditional metallic-looking face mask worn by older women"], ["Dallah", "the traditional Arabic coffee pot"], ["Finjan", "the small handle-less coffee cup"], ["Mabkhara", "an incense burner"], ["Bukhoor", "scented wood chips burnt for fragrance"], ["Majlis", "a sitting room for receiving guests and discussing community matters"], ["Barjeel", "a wind tower used to cool houses"], ["Falaj", "an ancient irrigation channel"], ["Arish", "a house built from palm fronds"], ["Dhow", "a traditional wooden sailing boat"], ["Khanjar", "a curved ceremonial dagger"], ["Mandoos", "a wooden chest for storing valuables"], ["Sadu", "traditional Bedouin weaving"], ["Talli", "traditional braided embroidery made with silver or gold thread"], ["Nakhuda", "the captain of a pearling boat"], ["Tawash", "a pearl merchant"], ["Henna", "a plant dye used for decorative body art"], ["Dibs", "date syrup"], ["Gahwa", "Arabic coffee"], ["Souq", "a traditional market"], ["Taghrooda", "chanted Bedouin poetry, traditionally sung while riding camels"], ["Ayyala", "a performance with drums, chanting and lines of men holding thin bamboo sticks"], ["Nabati poetry", "poetry composed in the local spoken dialect"], ["Hag Al Laila", "a children’s celebration in the middle of Sha’ban"]];
  b.both(TERMS, x => "In Emirati culture, what is a “" + x + "”?", y => "What is the Emirati name for " + y + "?");
  const FOOD = [["Luqaimat", "crispy sweet dumplings drizzled with date syrup"], ["Harees", "slow-cooked wheat and meat, beaten until smooth"], ["Machboos", "spiced rice cooked with meat or fish"], ["Balaleet", "sweet saffron vermicelli topped with an omelette"], ["Thareed", "thin bread soaked in a meat and vegetable stew"], ["Chebab", "Emirati pancakes, often with date syrup and cheese"], ["Khameer", "a soft, slightly sweet leavened bread"], ["Regag", "very thin, crispy bread cooked on a hot plate"], ["Madrooba", "a porridge of salted fish and flour"], ["Saloona", "a spiced stew of meat or fish and vegetables"], ["Aseeda", "a thick sweet flour pudding"], ["Jasheed", "shredded shark meat cooked with spices"]];
  b.both(FOOD, x => "What is the Emirati dish “" + x + "”?", y => "Which Emirati dish is " + y + "?");
  const PHRASES = [["Shukran", "Thank you"], ["Marhaba", "Hello"], ["Ahlan wa sahlan", "Welcome"], ["Ma’a salama", "Goodbye"], ["Na’am", "Yes"], ["La", "No"], ["Inshallah", "God willing"], ["Mashallah", "What God has willed (said in praise)"], ["Mabrook", "Congratulations"], ["Yalla", "Let’s go / hurry up"], ["Khalas", "Finished / enough"], ["Shway shway", "Slowly, slowly"], ["Sabah al-khair", "Good morning"], ["Masa’ al-khair", "Good evening"], ["Afwan", "You’re welcome"], ["Alhamdulillah", "Praise be to God"], ["Min fadlak", "Please"], ["Kaif halak?", "How are you?"], ["Habibi", "My dear"], ["Bismillah", "In the name of God"]];
  b.both(PHRASES, x => "What does the Arabic word or phrase “" + x + "” mean?", y => "Which Arabic word or phrase means “" + y + "”?");
  const YEARS_OF = [["2015", "the Year of Innovation"], ["2016", "the Year of Reading"], ["2017", "the Year of Giving"], ["2018", "the Year of Zayed"], ["2019", "the Year of Tolerance"], ["2023", "the Year of Sustainability"], ["2025", "the Year of Community"]];
  b.both(YEARS_OF, x => "What theme did the UAE give the year " + x + "?", y => "Which year did the UAE name " + y + "?");
  const PEOPLE = [["Sheikh Zayed bin Sultan Al Nahyan", "the UAE’s first President and founding father"], ["Sheikh Rashid bin Saeed Al Maktoum", "the first Vice President, who built modern Dubai"], ["Sheikha Fatima bint Mubarak", "the “Mother of the Nation”"], ["Hazza Al Mansoori", "the first Emirati in space"], ["Sultan Al Neyadi", "the first Arab astronaut to perform a spacewalk"], ["Ahmad ibn Majid", "a famous 15th-century navigator from Julfar"], ["Ousha bint Khalifa Al Suwaidi", "a celebrated Nabati poet, “the Girl of the Arabs”"], ["Sheikha Lubna Al Qasimi", "the first woman to become a UAE minister"], ["Mariam Al Mansouri", "the UAE’s first female fighter pilot"], ["Ali Mabkhout", "the national football team’s all-time top scorer"], ["Sheikh Khalifa bin Zayed Al Nahyan", "the UAE’s second President, from 2004 to 2022"], ["Sheikh Mohamed bin Zayed Al Nahyan", "the UAE’s third President, since 2022"]];
  b.both(PEOPLE, x => "Who is " + x + "?", y => "Who is " + y + "?");
  const EVENTS = [["The UAE was formed", 1971], ["Ras Al Khaimah joined the UAE", 1972], ["Abu Dhabi exported its first oil", 1962], ["Oil was discovered off Dubai", 1966], ["Emirates airline was founded", 1985], ["The first Dubai Shopping Festival was held", 1996], ["The first Dubai World Cup horse race was run", 1996], ["Burj Al Arab opened", 1999], ["Etihad Airways was founded", 2003], ["Sheikh Zayed passed away", 2004], ["The Sheikh Zayed Grand Mosque opened", 2007], ["The Dubai Mall opened", 2008], ["The Dubai Metro opened", 2009], ["The Burj Khalifa opened", 2010], ["Dubai’s tram began running", 2014], ["The Louvre Abu Dhabi opened", 2017], ["The Dubai Frame opened", 2018], ["Hazza Al Mansoori flew to space", 2019], ["The Hope probe reached Mars orbit", 2021], ["Expo 2020 Dubai opened its doors", 2021], ["The Museum of the Future opened", 2022], ["Sultan Al Neyadi did his spacewalk", 2023]];
  b.years(EVENTS, e => "In which year did this happen? " + e + ".");
  const G = [{
    "seven emirates of the UAE": EMIRATES,
    "other Gulf Cooperation Council members": ["Saudi Arabia", "Kuwait", "Qatar", "Bahrain", "Oman"]
  }, {
    "traditional men’s garments in the UAE": ["Kandura", "Ghutra", "Agal", "Bisht"],
    "traditional women’s garments in the UAE": ["Abaya", "Shayla", "Burqa (face mask)", "Mukhawar"]
  }, {
    "UAE traditions on UNESCO’s intangible heritage lists": ["Falconry", "Al Sadu weaving", "Al Taghrooda poetry", "Al Ayyala", "Arabic coffee", "The majlis", "Al Razfa", "Al Aflaj irrigation", "Camel racing", "Al Talli embroidery"],
    "modern annual events in the UAE": ["Dubai Shopping Festival", "Abu Dhabi Grand Prix", "Sharjah International Book Fair", "Art Dubai", "Dubai World Cup", "Gitex Global"]
  }, {
    "Islamic occasions observed in the UAE": ["Eid al-Fitr", "Eid al-Adha", "Arafat Day", "Islamic New Year", "The Prophet’s Birthday", "Isra and Mi’raj"],
    "national days in the UAE": ["National Day", "Flag Day", "Commemoration Day", "Emirati Women’s Day"]
  }];
  b.fill([b.order(["Ajman", "Umm Al Quwain", "Fujairah", "Ras Al Khaimah", "Sharjah", "Dubai", "Abu Dhabi"], "Which of these emirates is the smallest by area?", "Which of these emirates is the largest by area?"),
    b.most(EVENTS, "Which of these happened most recently?", "Which of these happened first?")]
    .concat(familyGroups(b, G))
    .concat(decoyGroups(b, { "traditional Emirati dishes": ["Luqaimat", "Harees", "Machboos", "Balaleet", "Thareed", "Chebab", "Khameer", "Regag", "Madrooba", "Saloona"] }, ["Paella", "Lasagne", "Sushi", "Pad Thai", "Tacos", "Borscht", "Ratatouille", "Pierogi"]))
    .concat(decoyGroups(b, { "animals found in the wild in the UAE": ["Arabian oryx", "Arabian gazelle", "Houbara bustard", "Dugong", "Hawksbill turtle", "Arabian leopard", "Sooty falcon"] }, ["Kangaroo", "Giant panda", "Polar bear", "Koala", "American bison", "Platypus"])));
  return b.items;
}

/* =====================================================================
   UAE IMMIGRATION LAW
   ===================================================================== */
function uaeImmigration() {
  const b = builder("uae-immigration", TARGET_NEW);
  b.hw([
    ["Which federal law currently governs the entry and residence of foreigners in the UAE?", "*Federal Decree-Law No. 29 of 2021", "Federal Law No. 6 of 1973 (unchanged)", "Federal Decree-Law No. 33 of 2021", "Federal Law No. 21 of 1995"],
    ["Which federal authority handles identity, residency, nationality and ports across the UAE?", "*ICP — the Federal Authority for Identity, Citizenship, Customs and Port Security", "MOHRE — the Ministry of Human Resources and Emiratisation", "RTA — the Roads and Transport Authority", "DHA — the Dubai Health Authority"],
    ["Which body handles residency and visas specifically in Dubai?", "*GDRFA Dubai", "ICP Abu Dhabi", "Dubai Municipality", "Dubai Police"],
    ["What are Amer centres in Dubai?", "*Customer centres for residency and visa services", "Driving schools", "Medical fitness clinics only", "Labour courts"],
    ["What are Tadbeer centres?", "*MOHRE-licensed centres for recruiting domestic workers", "Visa centres for tourists", "Emirates ID printing offices", "Private schools"],
    ["What are Tasheel centres?", "*MOHRE service centres for work permits and labour transactions", "Hospital registration desks", "Police stations", "Car registration offices"],
    ["How long is a UAE Golden Visa valid for?", "*10 years, renewable", "5 years, non-renewable", "2 years", "For life"],
    ["How long is a UAE Green Visa valid for?", "*5 years", "10 years", "2 years", "1 year"],
    ["What is special about the Green Visa?", "*It is self-sponsored — no employer or UAE national sponsor is needed", "It is only for tourists", "It is only for Emirati citizens", "It cannot be renewed"],
    ["What minimum property value qualifies an investor for a 10-year Golden Visa?", "*AED 2 million", "AED 500,000", "AED 750,000", "AED 10 million"],
    ["Which monthly salary threshold applies to skilled professionals seeking a Golden Visa?", "*AED 30,000", "AED 10,000", "AED 15,000", "AED 50,000"],
    ["Under the Green Visa for skilled employees, the minimum monthly salary is…", "*AED 15,000", "AED 5,000", "AED 30,000", "AED 50,000"],
    ["A Green Visa for freelancers requires annual self-employment income of at least…", "*AED 360,000 over the previous two years", "AED 60,000 in the last month", "AED 1 million", "No income requirement"],
    ["Golden Visa holders can stay outside the UAE for…", "*Any length of time without the visa being cancelled", "No more than 30 days", "No more than 90 days", "No more than 6 months"],
    ["An ordinary UAE residence visa is normally cancelled if the holder stays outside the UAE for more than…", "*6 months (180 days) in a row", "30 days", "90 days", "2 years"],
    ["Since the 2022 reforms, up to what age can residents sponsor their sons?", "*25", "18", "21", "30"],
    ["Under the 2022 reforms, residents can sponsor unmarried daughters…", "*With no age limit", "Only until 18", "Only until 21", "Only until 25"],
    ["What is the standard minimum monthly salary for a resident to sponsor a spouse and children?", "*AED 4,000, or AED 3,000 plus accommodation", "AED 1,000", "AED 10,000 with no alternative", "AED 25,000"],
    ["Since 2022, what is the overstay fine for each extra day in the UAE?", "*AED 50 per day", "AED 100 per day", "AED 25 per day", "AED 500 per day"],
    ["Golden and Green Visa holders get a grace period after their residence ends of up to…", "*6 months", "7 days", "30 days", "2 years"],
    ["Since 2022, what has replaced the residence visa sticker in passports?", "*The Emirates ID card", "A paper letter from the employer", "A stamp from the airport", "A bank certificate"],
    ["The 15-digit Emirates ID number begins with which code for the UAE?", "*784", "971", "001", "800"],
    ["Which test must applicants pass before a UAE residence visa is issued?", "*A medical fitness test", "A driving test", "An Arabic language exam", "A swimming test"],
    ["What is UAE PASS?", "*The national digital identity app for government services", "A metro card", "A free-zone trade licence", "A tourist visa"],
    ["How long is the UAE’s multiple-entry tourist visa valid for?", "*5 years", "1 month", "10 years", "6 months"],
    ["On the 5-year multiple-entry tourist visa, each stay can last up to…", "*90 days, extendable once by another 90", "14 days", "1 year", "365 days without breaks"],
    ["The job-seeker visa lets people enter the UAE to look for work for up to…", "*60, 90 or 120 days", "1 year", "5 years", "7 days"],
    ["Who can apply for the UAE retirement visa?", "*Residents and expats aged 55 or older who meet financial criteria", "Anyone over 18", "Only Emirati citizens", "Only people under 40"],
    ["What does the UAE remote work visa allow?", "*Living in the UAE while working for an employer abroad", "Working for any UAE company without a permit", "Owning land anywhere in the UAE", "Applying for citizenship"],
    ["How long is the UAE remote work visa valid?", "*1 year, renewable", "10 years", "30 days", "5 years"],
    ["Which visa is aimed at people who contribute to protecting the environment?", "*The Blue Residency", "The Green Visa", "The Golden Visa", "The transit visa"],
    ["Within how many days of birth should parents apply for a newborn’s UAE residence visa?", "*120 days", "7 days", "1 year", "30 days"],
    ["Which law covers UAE nationality and passports?", "*Federal Law No. 17 of 1972", "Federal Decree-Law No. 29 of 2021", "Federal Law No. 8 of 1980", "Federal Law No. 21 of 1995"],
    ["Since 2021, which group may be nominated for UAE citizenship under amended rules?", "*Investors, talented professionals and their families", "Any tourist after 30 days", "Anyone who buys a car", "Anyone who learns Arabic"],
    ["Who issues work permits to private-sector employees in mainland UAE?", "*MOHRE", "ICP", "RTA", "The Central Bank"],
    ["Who usually pays for an employee’s residence visa in the UAE?", "*The employer", "The employee", "The embassy", "The free zone’s tenants jointly"],
    ["GCC citizens visiting the UAE generally…", "*Do not need a visa", "Need a 30-day visit visa", "Need a work permit", "Need a Golden Visa"],
    ["A “work abandonment” (formerly absconding) report is filed when…", "*An employee stops coming to work without notice", "A tourist overstays", "A car is abandoned", "A company closes"],
    ["Which document proves a foreign resident’s identity day to day inside the UAE?", "*The Emirates ID", "A boarding pass", "A hotel booking", "A driving school file"],
    ["The usual validity of a private-sector employment residence visa is…", "*2 years", "10 years", "6 months", "5 years"],
    ["Residents can sponsor parents if they meet higher requirements, mainly…", "*Salary and suitable housing thresholds", "Owning two cars", "Speaking fluent Arabic", "Having lived abroad 10 years"],
    ["What happens to a Golden Visa holder’s family members if the holder dies?", "*They can stay until their own permits expire", "They must leave within 7 days", "Their visas are cancelled immediately", "They become citizens"],
    ["A Golden Visa holder can sponsor domestic helpers…", "*Without a numerical limit", "Only one", "Only two", "None at all"],
    ["Which ID do UAE smart gates at airports scan for residents?", "*The Emirates ID or passport with registered biometrics", "A library card", "A trade licence", "A tenancy contract"],
    ["Free-zone employees normally get residence visas through…", "*Their free-zone authority", "The RTA", "Their landlord", "A bank"]
  ]);
  const VISAS = [["Golden Visa", "10 years"], ["Blue Residency", "10 years"], ["Green Visa", "5 years"], ["Retirement visa", "5 years"], ["Multiple-entry tourist visa", "5 years"], ["Remote work visa", "1 year"], ["Standard private-sector employment residence", "2 years"], ["Job-seeker visa", "up to 120 days"]];
  b.pairs(VISAS, x => "How long is this UAE visa or residence valid for: " + x + "?");
  const BODIES = [["ICP", "federal identity, residency, nationality, customs and ports"], ["GDRFA Dubai", "residency and visas in Dubai"], ["MOHRE", "work permits and private-sector labour relations"], ["Amer centres", "customer service for Dubai residency transactions"], ["Tasheel centres", "MOHRE labour transactions for companies"], ["Tadbeer centres", "domestic worker recruitment and contracts"], ["UAE PASS", "secure digital login to government services"], ["Ministry of Foreign Affairs", "attesting documents issued abroad"], ["Ministry of Interior", "police and federal security matters"], ["Free-zone authorities", "visas for companies registered in free zones"]];
  b.both(BODIES, x => "What is " + x + " mainly responsible for?", y => "Which body or service handles " + y + "?");
  const CRITERIA = [["Golden Visa (real estate investor)", "property worth at least AED 2 million"], ["Golden Visa (skilled professional)", "a monthly salary of at least AED 30,000 and a bachelor’s degree"], ["Green Visa (skilled employee)", "a monthly salary of at least AED 15,000 and a bachelor’s degree"], ["Green Visa (freelancer)", "self-employment income of at least AED 360,000 a year for two years"], ["Retirement visa", "being 55 or older and meeting savings, property or income criteria"], ["Remote work visa", "a job with an employer outside the UAE"], ["Job-seeker visa", "a high skill level or a degree from a top-ranked university"], ["Family sponsorship of a spouse", "a salary of AED 4,000, or AED 3,000 plus housing"], ["Blue Residency", "outstanding contributions to protecting the environment"]];
  b.both(CRITERIA, x => "Which requirement belongs to the " + x + "?", y => "Which UAE visa route depends on " + y + "?");
  const TERMS = [["Sponsor", "the person or company legally responsible for a resident’s visa"], ["Entry permit", "approval to enter the UAE before a residence visa is issued"], ["Change of status", "switching visa type without leaving the UAE"], ["Grace period", "time allowed to stay legally after a visa ends or is cancelled"], ["Overstay", "staying after a visa or grace period has expired"], ["Medical fitness test", "a health screening required for residence"], ["Biometrics", "fingerprints and photo taken for the Emirates ID"], ["Visa cancellation", "formally ending a residence visa"], ["Attestation", "official verification of a document such as a degree certificate"], ["Deportation", "removing a foreigner from the UAE by order"], ["Entry ban", "a bar on returning to the UAE"], ["Dependant", "a family member sponsored by a resident"], ["Self-sponsorship", "a resident acting as their own sponsor"], ["Work permit", "MOHRE approval allowing a foreigner to work for a mainland employer"]];
  b.both(TERMS, x => "In UAE immigration, what does “" + x.toLowerCase() + "” mean?", y => "Which immigration term means " + y + "?");
  const G = [{
    "long-term UAE residence options": ["Golden Visa", "Green Visa", "Blue Residency", "Retirement visa", "Employment residence visa", "Family residence visa"],
    "short-term UAE entry permits": ["Single-entry tourist visa", "Transit visa", "Job-seeker visa", "Visit visa for relatives", "Medical treatment visa"]
  }, {
    "groups eligible for a Golden Visa": ["Real estate investors", "Entrepreneurs", "Scientists and researchers", "Outstanding students and graduates", "Exceptional talents", "Humanitarian pioneers", "Frontline heroes"],
    "documents needed for most residence applications": ["Passport copy", "Passport photo", "Medical fitness result", "Health insurance", "Entry permit"]
  }, {
    "Golden Visa benefits": ["No sponsor needed", "Valid for 10 years", "Unlimited time outside the UAE", "Sponsoring domestic helpers without a limit", "Family can stay after the holder’s death"],
    "consequences of overstaying": ["Daily fines", "Possible entry ban", "Possible deportation", "Problems renewing future visas"]
  }];
  const gens = familyGroups(b, G).concat(decoyGroups(b, { "family members a resident can usually sponsor": ["Spouse", "Sons under 25", "Unmarried daughters", "Parents (with extra conditions)", "Children with disabilities of any age"] }, ["A neighbour", "A work colleague", "A friend’s child", "A business client", "A flatmate"]));
  gens.push(
    () => { const d = 1 + b.ri(120), f = d * 50; return b.add("At the UAE overstay fine of AED 50 a day, what is the fine for " + d + " day" + (d > 1 ? "s" : "") + " of overstay?", ["AED " + fmtNum(f)], b.wrongNums(f, [d * 100, d * 25, (d + 1) * 50], [50, 100, 150]).map(x => "AED " + fmtNum(x))); },
    () => { const age = 2 + b.ri(30), ok = age < 25; return age !== 25 && b.add("A resident’s son is " + age + " and single. Under the 2022 rules, can the resident still sponsor him as a dependant?", [ok ? "Yes — sons can be sponsored up to age 25" : "Not under the standard rule — sons are sponsored up to age 25"], ok ? ["No — sons can only be sponsored until 18", "No — sons can only be sponsored until 21", "Only if he is studying abroad"] : ["Yes — sons can be sponsored at any age", "Yes — as long as he is unmarried", "Yes — until age 30"]); },
    () => { const days = 30 * (1 + b.ri(11)) + b.ri(25), out = days > 180; return Math.abs(days - 180) > 7 && b.add("A resident with a standard (non-Golden) residence visa has been outside the UAE for " + days + " days in a row. What is the usual rule?", [out ? "The visa is normally cancelled — the limit is 180 days" : "The visa stays valid — the usual limit is 180 days"], out ? ["Nothing happens — there is no limit", "The visa is valid for up to 365 days abroad", "The visa only lapses after 2 years"] : ["The visa is already cancelled after 30 days", "The visa is cancelled after 90 days", "The visa is cancelled after 60 days"]); }
  );
  b.fill(gens);
  return b.items;
}

/* =====================================================================
   UAE HR POLICIES (mainly Federal Decree-Law No. 33 of 2021 on labour relations)
   ===================================================================== */
function uaeHR() {
  const b = builder("uae-hr", TARGET_NEW);
  b.hw([
    ["Which law regulates private-sector employment in mainland UAE?", "*Federal Decree-Law No. 33 of 2021", "Federal Law No. 8 of 1980 (still in force)", "Federal Decree-Law No. 29 of 2021", "Federal Law No. 21 of 1995"],
    ["When did the UAE’s current labour law come into force?", "*2 February 2022", "1 January 2020", "2 December 1971", "1 March 2025"],
    ["Which ministry oversees private-sector labour relations in the UAE?", "*The Ministry of Human Resources and Emiratisation (MOHRE)", "The Ministry of Interior", "The Ministry of Economy", "The Ministry of Health and Prevention"],
    ["What is the maximum probation period under UAE labour law?", "*6 months", "3 months", "12 months", "1 month"],
    ["How much written notice must an employer give to end employment during probation?", "*14 days", "30 days", "90 days", "None"],
    ["An employee on probation who wants to move to another UAE employer must give at least…", "*1 month’s notice", "7 days’ notice", "3 months’ notice", "No notice"],
    ["An employee on probation who wants to leave the UAE must give at least…", "*14 days’ notice", "1 day’s notice", "60 days’ notice", "6 months’ notice"],
    ["What is the allowed range for notice periods after probation?", "*30 to 90 days", "7 to 14 days", "90 to 180 days", "Exactly 60 days"],
    ["How much paid annual leave does a full-time employee earn after one year of service?", "*30 calendar days", "14 days", "21 days", "45 days"],
    ["With more than 6 months’ but under 1 year’s service, annual leave accrues at…", "*2 days per month", "1 day per month", "3 days per month", "Nothing until one year"],
    ["What is the normal maximum for working hours in the private sector?", "*8 hours a day, 48 hours a week", "10 hours a day, 60 a week", "6 hours a day, 36 a week", "12 hours a day, 72 a week"],
    ["Overtime is normally paid at the basic hourly wage plus at least…", "*25%", "10%", "50%", "100%"],
    ["Overtime worked between 10 pm and 4 am is paid at the basic hourly wage plus at least…", "*50%", "25%", "75%", "100%"],
    ["Overtime should not exceed how many hours a day, under the general rule?", "*2 hours", "4 hours", "6 hours", "There is no limit"],
    ["How many days of sick leave can an employee take in a year (after probation)?", "*Up to 90 days", "Up to 30 days", "Up to 15 days", "Unlimited"],
    ["How is sick leave paid under UAE labour law?", "*15 days full pay, 30 days half pay, then 45 days unpaid", "90 days full pay", "30 days full pay, then unpaid", "All sick leave is unpaid"],
    ["How long is maternity leave in the private sector?", "*60 days: 45 on full pay and 15 on half pay", "30 days unpaid", "90 days on full pay", "14 days on full pay"],
    ["After returning from maternity leave, a mother is entitled to nursing breaks of…", "*Up to 1 hour a day for 6 months", "15 minutes a week", "2 hours a day for 2 years", "Nothing extra"],
    ["How much parental leave do private-sector parents get after a child’s birth?", "*5 working days, within 6 months of the birth", "1 day", "30 days", "None"],
    ["How much bereavement leave is given for the death of a spouse?", "*5 days", "1 day", "3 days", "10 days"],
    ["How much bereavement leave is given for the death of a parent, child, sibling, grandparent or grandchild?", "*3 days", "1 day", "5 days", "7 days"],
    ["Study leave for exams, for employees with at least 2 years’ service, is…", "*10 working days a year", "30 days a year", "2 days a year", "Not allowed"],
    ["End-of-service gratuity for the first 5 years is based on…", "*21 days’ basic wage per year", "30 days’ total wage per year", "7 days’ basic wage per year", "One month’s total salary per year"],
    ["After 5 years, each further year of service earns gratuity of…", "*30 days’ basic wage", "21 days’ basic wage", "45 days’ basic wage", "15 days’ basic wage"],
    ["The total end-of-service gratuity cannot exceed…", "*2 years’ wages", "6 months’ wages", "5 years’ wages", "There is no cap"],
    ["How long must an employee work before qualifying for end-of-service gratuity?", "*At least 1 year of continuous service", "3 months", "5 years", "10 years"],
    ["Within how many days of the contract ending must final dues be paid?", "*14 days", "60 days", "6 months", "1 year"],
    ["What is the minimum age for employment in the UAE?", "*15 years", "12 years", "18 years", "21 years"],
    ["Employees aged 15–18 (juveniles) may NOT…", "*Work at night or do overtime", "Take annual leave", "Receive a salary", "Join a training course"],
    ["During the summer midday break, outdoor work under direct sun stops between…", "*12:30 pm and 3:00 pm", "9:00 am and 11:00 am", "3:00 pm and 6:00 pm", "11:00 am and 1:00 pm"],
    ["The midday break for outdoor workers applies from…", "*15 June to 15 September", "1 January to 31 March", "1 May to 31 December", "Ramadan only"],
    ["A non-compete clause in a UAE employment contract can last at most…", "*2 years after the contract ends", "6 months", "5 years", "For life"],
    ["Under the 2021 labour law, women must receive…", "*The same pay as men for the same work or work of equal value", "80% of men’s pay", "Pay set only by negotiation", "Higher pay than men"],
    ["Can a UAE employer keep an employee’s passport?", "*No — confiscating official documents is prohibited", "Yes, always", "Yes, during probation", "Only for managers"],
    ["Who pays recruitment fees for hiring an employee in the UAE?", "*The employer — they cannot be charged to the worker", "The worker", "The embassy", "Split 50/50"],
    ["What does WPS stand for in UAE payroll?", "*Wage Protection System", "Work Permit Service", "Worker Pension Scheme", "Weekly Pay Schedule"],
    ["An employee can be dismissed without notice for unjustified absence of more than…", "*20 non-consecutive days or 7 consecutive days in a year", "3 days in a year", "1 day without a note", "60 days in a year"],
    ["Up to what claim value can MOHRE itself decide a labour dispute (since 2024)?", "*AED 50,000", "AED 5,000", "AED 500,000", "Any amount"],
    ["Since 1 January 2023, which insurance has been compulsory for most private-sector and federal employees?", "*Involuntary loss of employment (unemployment) insurance", "Life insurance", "Car insurance", "Travel insurance"],
    ["Unemployment insurance pays out up to what share of the basic salary?", "*60%", "100%", "25%", "80%"],
    ["For how long can unemployment insurance benefits be paid per claim?", "*Up to 3 months", "Up to 12 months", "Up to 2 weeks", "Indefinitely"],
    ["Employees with basic salary of AED 16,000 or less pay how much per month for unemployment insurance?", "*AED 5", "AED 50", "AED 100", "AED 10"],
    ["Under Emiratisation rules, private companies with 50+ employees must raise their share of skilled Emirati staff by…", "*2% a year", "10% a year", "0.5% a year", "25% at once"],
    ["What is Nafis?", "*A federal programme supporting Emiratis in private-sector jobs", "A visa type", "A health insurance company", "A Dubai labour court"],
    ["Which financial free zones have their own employment laws?", "*DIFC and ADGM", "Dubai Mall and Yas Mall", "JAFZA and the RTA", "None"],
    ["In the DIFC, what replaced end-of-service gratuity in 2020?", "*DEWS, a workplace savings scheme", "Nothing — gratuity was abolished", "A one-off bonus", "Unemployment insurance"],
    ["Which authority manages pensions for Emiratis in the federal and private sectors?", "*GPSSA", "MOHRE", "ICP", "The RTA"],
    ["Under the 2021 law, at least how many paid days of weekly rest must employees get?", "*1 day a week", "None", "3 days a week", "1 day a month"],
    ["Which of these work models are recognised by the 2021 labour law?", "*Part-time work", "*Job sharing", "Unpaid internships with no contract", "Working with no rest days"],
    ["Which of these are banned in UAE workplaces under the 2021 law?", "*Sexual harassment", "*Bullying", "Performance reviews", "Training requirements"],
    ["If an employee resigns after 3 years under the 2021 law, their gratuity is…", "*Calculated the same way as for dismissal", "Reduced by two-thirds", "Cancelled completely", "Doubled"],
    ["During Ramadan, private-sector working hours are usually reduced by…", "*2 hours a day", "4 hours a day", "30 minutes a day", "They don’t change"]
  ]);
  const HR = [["Onboarding", "integrating a new employee into the organisation"], ["Offboarding", "managing an employee’s exit from the organisation"], ["KPI", "a measurable target used to track performance"], ["Performance appraisal", "a formal review of an employee’s work"], ["Job description", "a document listing a role’s duties and requirements"], ["Organisation chart", "a diagram of reporting lines"], ["Succession planning", "preparing people to fill key roles in future"], ["Exit interview", "a conversation with a departing employee about their experience"], ["Attrition", "the rate at which employees leave"], ["Headcount", "the total number of employees"], ["Employee handbook", "a guide to company policies and rules"], ["Code of conduct", "rules for expected ethical behaviour"], ["Grievance procedure", "the formal process for raising a complaint"], ["Disciplinary procedure", "the formal steps taken when rules are broken"], ["360-degree feedback", "feedback from managers, peers and direct reports"], ["Performance improvement plan", "a structured plan to fix underperformance"], ["SMART goals", "objectives that are specific, measurable, achievable, relevant and time-bound"], ["Talent acquisition", "finding and hiring new staff"], ["Learning and development", "training to build employees’ skills"], ["Employee engagement", "how committed and motivated staff feel"], ["Whistleblowing policy", "a safe way to report wrongdoing"], ["Conflict of interest policy", "rules for when personal interests clash with the job"], ["Compensation and benefits", "salary, allowances and perks"], ["Payroll", "calculating and paying employees’ wages"], ["Basic salary", "the fixed pay used to calculate gratuity and overtime"], ["Allowances", "extra payments such as housing or transport"], ["Job evaluation", "ranking roles to set fair pay grades"], ["Workforce planning", "forecasting future staffing needs"]];
  b.both(HR, x => "In HR, what does “" + x + "” refer to?", y => "Which HR term describes " + y + "?");
  const ART = [["Forging identity documents", "dismissal without notice"], ["Disclosing the employer’s trade secrets", "dismissal without notice"], ["Being drunk or under the influence of drugs at work", "dismissal without notice"], ["Assaulting a colleague or manager at work", "dismissal without notice"], ["Unjustified absence of 7 consecutive days", "dismissal without notice"], ["The employer failing to pay wages", "the employee may leave without notice"], ["The employer assaulting or harassing the employee", "the employee may leave without notice"], ["A serious danger at work that the employer knows of and fails to fix", "the employee may leave without notice"]];
  b.add("Which of these can allow an employer to dismiss an employee without notice?", [ART[0][0]], ["Asking for annual leave", "Getting married", "Taking approved sick leave"]);
  b.add("Which of these can allow an employee to leave without giving notice?", [ART[5][0]], ["Being asked to attend training", "A change in the office layout", "Receiving a performance review"]);
  const G = [{
    "grounds for dismissal without notice": ART.filter(r => r[1] === "dismissal without notice").map(r => r[0]),
    "situations letting an employee leave without notice": ART.filter(r => r[1] !== "dismissal without notice").map(r => r[0])
  }, {
    "work models in the 2021 labour law": ["Full-time", "Part-time", "Temporary work", "Flexible work", "Remote work", "Job sharing"],
    "practices the law prohibits": ["Holding an employee’s passport", "Charging workers recruitment fees", "Workplace harassment", "Discrimination based on religion or gender", "Forced labour"]
  }, {
    "types of leave in UAE labour law": ["Annual leave", "Sick leave", "Maternity leave", "Parental leave", "Bereavement leave", "Study leave"],
    "parts of an end-of-service settlement": ["Gratuity", "Unpaid salary", "Unused annual leave pay", "Repatriation ticket (if agreed)"]
  }];
  const gens = familyGroups(b, G).concat(decoyGroups(b, { "official paid public holidays in the UAE": ["New Year’s Day", "Eid al-Fitr", "Arafat Day", "Eid al-Adha", "Islamic New Year", "The Prophet’s Birthday", "National Day"] }, ["Valentine’s Day", "Halloween", "Labour Day (1 May)", "Thanksgiving", "Easter Monday"]));
  gens.push(
    () => { const basic = 30 * (100 + b.ri(700)), y = 1 + b.ri(20), days = y <= 5 ? 21 * y : 105 + 30 * (y - 5), g = basic / 30 * days; const wrong = [basic / 30 * 21 * y, basic / 30 * 30 * y, basic * y].filter(v => v !== g); return b.add("Basic salary AED " + fmtNum(basic) + " a month, " + y + " full year" + (y > 1 ? "s" : "") + " of service. Using a daily wage of basic ÷ 30, what is the gratuity?", ["AED " + fmtNum(g)], uniq(wrong.concat(b.nearNums(g, 3, [basic / 30, basic / 10, basic]))).filter(v => v !== g).slice(0, 3).map(v => "AED " + fmtNum(v))); },
    () => { const y = 1 + b.ri(20), days = y <= 5 ? 21 * y : 105 + 30 * (y - 5); return b.add("How many days’ basic wage of gratuity are earned after " + y + " full year" + (y > 1 ? "s" : "") + " of service?", [days + " days"], b.wrongNums(days, [21 * y, 30 * y, 30 * (y - 1)].filter(v => v > 0), [7, 9, 21, 30]).map(v => v + " days")); },
    () => { const h = 20 + 5 * b.ri(30), n = 1 + b.ri(20), night = b.r() < .4, rate = night ? 1.5 : 1.25, pay = h * n * rate; if (!Number.isInteger(pay)) return false; return b.add("Basic hourly wage AED " + h + ". An employee works " + n + " overtime hour" + (n > 1 ? "s" : "") + (night ? " between 10 pm and 4 am" : " during the day") + ". What is the minimum overtime pay?", ["AED " + fmtNum(pay)], uniq([h * n, h * n * (night ? 1.25 : 1.5), h * n * 2].filter(Number.isInteger)).filter(v => v !== pay).slice(0, 3).map(v => "AED " + fmtNum(v))); },
    () => { const d = 1 + b.ri(90), a = d <= 15 ? "Full pay" : d <= 45 ? "Half pay" : "Unpaid"; return b.add("After probation, how is day " + d + " of sick leave in the same year paid?", [a], ["Full pay", "Half pay", "Unpaid", "Double pay"].filter(x => x !== a)); },
    () => { const d = 1 + b.ri(60), a = d <= 45 ? "Full pay" : "Half pay"; return b.add("How is day " + d + " of a private-sector employee’s maternity leave paid?", [a], ["Full pay", "Half pay", "Unpaid", "Double pay"].filter(x => x !== a).slice(0, 3)); },
    () => { const m = 7 + b.ri(5); return b.add("An employee has worked " + m + " full months and has not yet completed a year. How much annual leave have they earned?", [(2 * m) + " days"], b.wrongNums(2 * m, [m, 30, Math.round(2.5 * m)], [1, 2, 4]).map(v => v + " days")); }
  );
  b.fill(gens);
  return b.items;
}

/* =====================================================================
   UAE LABOUR LAW
   Federal Decree-Law No. 33 of 2021 (in force 2 February 2022), its executive regulations (Cabinet Resolution No. 1 of 2022),
   the 2023 and 2024 amendments, and the domestic workers law (Federal Decree-Law No. 9 of 2022).
   ===================================================================== */
function uaeLabour() {
  const b = builder("uae-labour", TARGET_NEW);
  b.hw([
    // the law and who it covers
    ["What are the executive regulations of the UAE labour law?", "*Cabinet Resolution No. 1 of 2022", "Federal Law No. 8 of 1980", "Ministerial Resolution No. 178 of 2017", "Cabinet Resolution No. 174 of 2026"],
    ["Which old law did Federal Decree-Law No. 33 of 2021 replace?", "*Federal Law No. 8 of 1980", "Federal Law No. 21 of 1995", "Federal Decree-Law No. 9 of 2022", "Federal Law No. 6 of 1973"],
    ["Who is NOT covered by the UAE private-sector labour law?", "*Federal and local government employees", "Shop assistants", "Engineers at private firms", "Part-time private-sector staff"],
    ["Which group of workers has its own separate law instead of the main labour law?", "*Domestic workers", "Accountants", "Sales staff", "Software developers"],
    ["Which law governs domestic workers in the UAE?", "*Federal Decree-Law No. 9 of 2022", "Federal Decree-Law No. 33 of 2021", "Federal Law No. 21 of 1995", "Federal Decree-Law No. 14 of 2024"],
    ["In which language must a UAE employment contract be written (another language may be added)?", "*Arabic", "English only", "Any language the employer chooses", "French"],
    // contracts
    ["Under the 2021 labour law, what kind of employment contract is used in the private sector?", "*Fixed-term contracts", "Unlimited (open-ended) contracts only", "Verbal agreements only", "Lifetime contracts"],
    ["What had to happen to unlimited-term contracts under the 2021 labour law?", "*They had to be converted to fixed-term contracts", "They became lifetime contracts", "They were cancelled with no replacement", "Nothing changed"],
    ["What did Federal Decree-Law No. 20 of 2023 change about fixed-term employment contracts?", "*It removed the 3-year maximum term", "It made all contracts 1 year long", "It banned contract renewals", "It made contracts verbal"],
    ["When a fixed-term contract is renewed, the period of service is…", "*Counted as continuous service", "Reset to zero", "Halved for gratuity", "Ignored for leave"],
    ["How many probation periods can an employer set for the same employee?", "*Only one", "One per year", "Unlimited", "Two"],
    ["During probation, can the employee be required to work for the employer without a contract?", "*No — probation is part of the written contract", "Yes, always", "Yes, for up to 6 months", "Only in free zones"],
    // pay and hours
    ["Total working hours, including overtime, must not exceed how many hours in any 3 weeks?", "*144 hours", "100 hours", "168 hours", "200 hours"],
    ["How long can an employee work at a stretch before a break must be given?", "*At most 5 consecutive hours", "8 hours", "2 hours", "There is no rule"],
    ["Breaks during the working day must total at least…", "*1 hour", "10 minutes", "3 hours", "Nothing"],
    ["In which currency should wages in mainland UAE normally be paid?", "*UAE dirhams (AED)", "US dollars only", "Any currency the employer chooses", "Gold"],
    ["Through which system must most private-sector employers pay salaries?", "*The Wage Protection System (WPS)", "Cash in envelopes", "Cheques posted abroad", "Gift cards"],
    ["Compensation for annual leave not taken at the end of service is calculated on…", "*The basic wage", "The total package including bonuses", "The minimum wage", "Nothing is paid"],
    ["How soon must an employee tell the employer about a sickness?", "*Within 3 days, with a medical report", "Within 30 days", "Only after returning", "Within 1 hour"],
    ["Is sick leave paid if the illness was caused by the employee’s own misconduct (for example drink or drugs)?", "*No", "Yes, in full", "Yes, double pay", "Only the first week"],
    ["Can a woman be dismissed because she is pregnant or on maternity leave?", "*No — that is prohibited", "Yes, with 14 days’ notice", "Yes, after 6 months", "Only in small companies"],
    // ending employment
    ["What is the maximum compensation a court can award for arbitrary (unfair) dismissal?", "*3 months’ total wage", "12 months’ total wage", "1 week’s wage", "There is no limit"],
    ["Dismissing an employee because they filed a serious complaint to MOHRE counts as…", "*Unlawful (arbitrary) dismissal", "Dismissal for misconduct", "A normal resignation", "A transfer"],
    ["Before dismissing someone without notice for misconduct, what must the employer do?", "*Carry out a written investigation and hear the employee", "Nothing", "Pay 2 years’ salary", "Ask the employee’s family"],
    ["If either party ends a contract without the required notice, they must pay…", "*Compensation equal to the wage for the notice period (or the part not served)", "Nothing", "A fixed AED 100", "One year’s salary"],
    ["Who normally pays for a foreign employee’s ticket home when the contract ends?", "*The employer (unless the employee joins a new employer)", "The employee’s embassy", "MOHRE", "The next employer always"],
    ["If an employee dies during employment, their end-of-service dues go to…", "*Their family (heirs)", "The employer", "MOHRE", "No one"],
    ["Does a part-time employee earn end-of-service gratuity?", "*Yes, in proportion to the hours worked", "No, never", "Only after 10 years", "Only if they are Emirati"],
    // disputes and penalties (2024 amendment: Federal Decree-Law No. 9 of 2024)
    ["Where does an employee first file a labour complaint in mainland UAE?", "*With MOHRE", "Directly at the Federal Supreme Court", "At the police station", "With the employer’s bank"],
    ["If MOHRE cannot settle a labour dispute, the case is…", "*Referred to the labour court", "Closed for good", "Sent to the embassy", "Decided by a coin toss"],
    ["Since the 2024 amendment, how long does a worker have to file a labour claim after the employment ends?", "*2 years", "3 months", "10 years", "There is no time limit"],
    ["Workers are exempt from court fees for labour claims up to what value?", "*AED 100,000", "AED 1,000", "AED 1,000,000", "There is no exemption"],
    ["Which law amended the UAE labour law in 2024 to raise fines and add a 2-year claim limit?", "*Federal Decree-Law No. 9 of 2024", "Federal Decree-Law No. 14 of 2024", "Federal Law No. 8 of 1980", "Cabinet Resolution No. 1 of 2022"],
    ["After the 2024 amendment, employing someone without a work permit can be fined…", "*AED 100,000 to AED 1,000,000", "AED 500 to AED 1,000", "AED 5,000 to AED 10,000", "AED 50 per day"],
    ["Before the 2024 amendment, the fine range for serious labour-law breaches (such as employing someone without a permit) was…", "*AED 50,000 to AED 200,000", "AED 100,000 to AED 1,000,000", "AED 1,000 to AED 5,000", "There was no fine"],
    ["Which of these is punished with a fine of AED 100,000 to AED 1,000,000 since 2024?", "*Fake Emiratisation (registering Emiratis in jobs that don’t exist)", "Giving staff a birthday cake", "Paying salaries early", "Offering training courses"],
    ["When did the 2024 labour law amendments (Federal Decree-Law No. 9 of 2024) take effect?", "*31 August 2024", "2 February 2022", "1 January 2027", "29 March 2025"],
    // juveniles
    ["A juvenile worker (aged 15 to 18) may work at most…", "*6 hours a day", "8 hours a day", "10 hours a day", "12 hours a day"],
    ["Juvenile workers may NOT work between…", "*8 pm and 6 am", "6 am and 2 pm", "Noon and 1 pm", "There is no restriction"],
    ["To employ a juvenile, the employer needs…", "*The guardian’s written consent and a medical fitness certificate", "Nothing extra", "A university degree", "A golden visa"],
    // work permits
    ["Which authority issues work permits for mainland private-sector companies?", "*MOHRE", "The RTA", "Dubai Customs", "The Central Bank"],
    ["Which work permit lets someone work for more than one employer, part-time?", "*A part-time work permit", "A tourist visa", "A transit visa", "A student visa only"],
    ["Which permit lets self-employed people work for themselves without an employer sponsor?", "*A freelance permit", "A juvenile permit", "A transfer permit", "A one-mission permit"],
    ["A “one-mission” work permit is for…", "*Bringing a worker from abroad for a temporary job or project", "Permanent government jobs", "Tourists on holiday", "Students at school"],
    // domestic workers law
    ["When did the UAE’s domestic workers law (Federal Decree-Law No. 9 of 2022) come into force?", "*15 December 2022", "2 February 2022", "1 January 2020", "29 March 2025"],
    ["What is the minimum age for employing a domestic worker in the UAE?", "*18", "15", "16", "21"],
    ["How much daily rest must a domestic worker get under the 2022 law?", "*At least 12 hours, including 8 consecutive hours", "4 hours", "6 hours", "No set rest"],
    ["How many days of paid annual leave does a domestic worker get?", "*At least 30 days", "7 days", "14 days", "None"],
    ["How often must the employer pay for a domestic worker’s ticket home on annual leave?", "*Once every 2 years", "Every month", "Every 10 years", "Never"],
    ["Who may keep a domestic worker’s passport and ID under the 2022 law?", "*The worker", "The employer", "The recruitment office", "The neighbours"],
    ["Domestic workers get how many paid days off a week?", "*At least 1", "None", "3", "1 a month"],
    // Emiratisation and other schemes
    ["Under Emiratisation rules, companies with 20–49 employees in certain sectors must hire…", "*At least one Emirati in 2024 and another in 2025", "No Emiratis", "Only Emiratis", "Ten Emiratis a year"],
    ["What is the voluntary alternative end-of-service savings scheme approved in 2023?", "*An optional scheme where employers invest gratuity contributions in funds for employees", "A tax on salaries", "A new type of visa", "A ban on gratuity"],
    ["Which of these is an official UAE public holiday that private-sector employees get paid?", "*Commemoration Day (Martyrs’ Day)", "Black Friday", "Valentine’s Day", "Halloween"]
  ]);
  const TERMS = [["MOHRE", "the federal ministry for private-sector labour"], ["WPS", "the electronic system for paying private-sector salaries"], ["ILOE", "the compulsory unemployment insurance scheme"], ["Gratuity", "the end-of-service payment based on years worked"], ["Probation", "the trial period at the start of a job"], ["Notice period", "the time between announcing the end of a contract and the last day"], ["Basic wage", "the wage without allowances, used for gratuity"], ["Total wage", "the basic wage plus all allowances"], ["Arbitrary dismissal", "ending a job for a reason unrelated to work, such as a complaint to MOHRE"], ["Non-compete clause", "a promise not to work for a competitor after leaving"], ["Work permit", "MOHRE’s permission for a person to work for an employer"], ["Labour card", "the card showing a worker’s MOHRE work permit details"], ["Emiratisation", "policies to raise the number of Emiratis in private-sector jobs"], ["Nafis", "the federal programme supporting Emiratis in private-sector jobs"], ["Juvenile", "a worker aged 15 to 18"], ["Repatriation ticket", "the employer-paid ticket home at the end of a contract"], ["Midday break", "the summer rule stopping outdoor work at noon"], ["Labour court", "the court that hears unresolved employment disputes"]];
  b.both(TERMS, x => "In UAE employment, what is meant by “" + x + "”?", y => "Which UAE employment term means " + y + "?");
  const LAWS = [["Federal Decree-Law No. 33 of 2021", "the main private-sector labour law"], ["Cabinet Resolution No. 1 of 2022", "the labour law’s executive regulations"], ["Federal Decree-Law No. 9 of 2022", "the domestic workers law"], ["Federal Decree-Law No. 20 of 2023", "the amendment removing the 3-year contract limit"], ["Federal Decree-Law No. 9 of 2024", "the amendment raising fines and setting a 2-year claim limit"], ["Federal Decree-Law No. 13 of 2022", "the unemployment insurance law"], ["Federal Law No. 8 of 1980", "the old labour law replaced in 2022"]];
  b.both(LAWS, x => "What is " + x + " about?", y => "Which law is " + y + "?");
  const G = [{
    "employer duties under the labour law": ["Paying wages on time through WPS", "Giving a written contract", "Paying for the worker’s recruitment", "Providing safety equipment", "Paying the ticket home at the end of the contract", "Giving an experience certificate on request"],
    "things an employer may NOT do": ["Keep the worker’s passport", "Charge the worker recruitment fees", "Dismiss a woman for being pregnant", "Make a juvenile work at night", "Force someone to work", "Discriminate by religion or gender"]
  }, {
    "rights of domestic workers under the 2022 law": ["A paid weekly day off", "At least 12 hours’ daily rest", "30 days’ paid annual leave", "Keeping their own passport", "A ticket home every 2 years", "Free medical care paid by the employer"],
    "things the domestic workers law forbids": ["Employing anyone under 18", "Recruitment fees charged to the worker", "Holding the worker’s documents", "Discrimination by race, colour or religion"]
  }, {
    "types of MOHRE work permit": ["Work permit for hiring from abroad", "Transfer work permit", "Part-time work permit", "Temporary work permit", "One-mission work permit", "Juvenile work permit", "Freelance permit", "Golden visa holder work permit", "UAE and GCC national work permit", "Student training and employment permit"],
    "ways a UAE employment contract can end": ["Mutual agreement", "Expiry of a fixed term that isn’t renewed", "Resignation with notice", "Dismissal with notice", "Death of the employee", "Closure of the business"]
  }];
  const gens = familyGroups(b, G).concat(decoyGroups(b, { "MOHRE work permit types": ["Part-time work permit", "Freelance permit", "Juvenile work permit", "Temporary work permit", "One-mission work permit"] }, ["Tourist work permit", "Weekend-only permit", "Lifetime work permit", "Holiday work permit", "Unlimited permit"]));
  const aed = v => "AED " + fmtNum(Math.round(v * 100) / 100);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const date = (d, m, y) => d + " " + MONTHS[m] + " " + y;
  gens.push(
    // pay for unused annual leave at the end of service
    () => { const basic = 30 * (100 + b.ri(900)), d = 1 + b.ri(30), pay = basic / 30 * d, total = Math.round(basic * 1.6 / 30) * 30; return b.add("Basic wage AED " + fmtNum(basic) + " a month, total wage AED " + fmtNum(total) + ". The employee leaves with " + d + " unused annual-leave day" + (d > 1 ? "s" : "") + ". What is the leave pay?", [aed(pay)], uniq([total / 30 * d, basic / 30 * (d + 1), basic / 22 * d, basic / 30 * Math.max(1, d - 1)].filter(v => Math.abs(v - pay) > 0.01)).slice(0, 3).map(aed)); },
    // notice compensation
    () => { const w = 30 * (100 + b.ri(900)), n = [30, 45, 60, 90][b.ri(4)], served = b.r() < .5 ? 0 : 5 * b.ri(n / 5), owe = w / 30 * (n - served); if (owe <= 0) return false; return b.add("Total wage AED " + fmtNum(w) + " a month. The contract needs " + n + " days’ notice, but the employee leaves after serving " + served + " day" + (served === 1 ? "" : "s") + " of it. What compensation is owed?", [aed(owe)], uniq([w / 30 * n, w / 30 * served, w, w / 30 * (n - served) / 2].filter(v => v > 0 && Math.abs(v - owe) > 0.01)).slice(0, 3).map(aed)); },
    // maximum arbitrary-dismissal award
    () => { const w = 500 * (2 + b.ri(80)), m = w * 3; return b.add("Total wage AED " + fmtNum(w) + " a month. What is the most a court can award for arbitrary dismissal?", [aed(m)], [w, w * 12, w * 6].map(aed)); },
    // 144-hour three-week cap
    () => { const h = 120 + b.ri(24), left = 144 - h; return b.add("An employee has already worked " + h + " hours (including overtime) in a 3-week period. How many more hours at most can they work in that period?", [left + " hours"], b.wrongNums(left, [168 - h, 48, 2 * left], [1, 2, 4, 6]).map(v => v + " hours")); },
    // two-year claim limit
    () => { const d = 1 + b.ri(28), m = b.ri(12), y = 2024 + b.ri(4); return b.add("A job ended on " + date(d, m, y) + ". Under the 2024 amendment, until when can the worker file a labour claim?", [date(d, m, y + 2)], [date(d, m, y + 1), date(d, (m + 3) % 12, y + (m + 3 > 11 ? 1 : 0)), date(d, m, y + 5)]); },
    // probation limit
    () => { const d = 1 + b.ri(28), m = b.ri(12), y = 2024 + b.ri(4), m6 = (m + 6) % 12, y6 = y + (m + 6 > 11 ? 1 : 0), m3 = (m + 3) % 12, y3 = y + (m + 3 > 11 ? 1 : 0), m12 = m, y12 = y + 1; return b.add("A job started on " + date(d, m, y) + ". By when at the latest must the probation period end?", [date(d, m6, y6)], [date(d, m3, y3), date(d, m12, y12), date(d, (m + 9) % 12, y + (m + 9 > 11 ? 1 : 0))]); },
    // who can work
    () => { const age = 12 + b.ri(9), a = age < 15 ? "No — the minimum working age is 15" : age < 18 ? "Yes, as a juvenile: at most 6 hours a day, no night work" : "Yes, under the normal rules for adults"; return b.add("Can a " + age + "-year-old be employed in the UAE private sector?", [a], ["No — the minimum working age is 15", "Yes, as a juvenile: at most 6 hours a day, no night work", "Yes, under the normal rules for adults", "No — the minimum working age is 21"].filter(x => x !== a)); },
    // domestic worker ages
    () => { const age = 15 + b.ri(10), ok = age >= 18, a = ok ? "Yes" : "No — the minimum age is 18"; return b.add("Can a " + age + "-year-old be employed as a domestic worker in the UAE?", [a], ok ? ["No — the minimum age is 18", "No — the minimum age is 25", "Only with a tourist visa"] : ["Yes", "Yes, with parental consent", "Yes, for up to 6 hours a day"]); }
  );
  b.fill(gens);
  return b.items;
}

/* =====================================================================
   UAE ROAD LAWS
   ===================================================================== */
function uaeRoad() {
  const b = builder("uae-road", TARGET_NEW);
  b.hw([
    ["Which federal law replaced the UAE’s 1995 traffic law, taking effect in March 2025?", "*Federal Decree-Law No. 14 of 2024", "Federal Law No. 21 of 1995 (still unchanged)", "Federal Decree-Law No. 33 of 2021", "Federal Decree-Law No. 29 of 2021"],
    ["Under the traffic law in force since March 2025, what is the minimum age for a car driving licence?", "*17", "16", "18", "21"],
    ["On which side of the road do vehicles drive in the UAE?", "*The right", "The left", "Either side", "The centre"],
    ["On which side should you normally overtake in the UAE?", "*On the left", "On the right", "On the hard shoulder", "On whichever side is empty"],
    ["Who must wear a seatbelt in a moving car in the UAE?", "*Everyone in the car, front and back", "Only the driver", "Only front-seat passengers", "Only children"],
    ["Children under what age must ride in a child safety seat?", "*4 years", "1 year", "8 years", "12 years"],
    ["Children under 10, or shorter than 145 cm, may not sit…", "*In the front seat", "In the back seat", "Behind the driver", "In a child seat"],
    ["What is the legal alcohol limit for drivers in the UAE?", "*Zero — any amount is an offence", "0.05% blood alcohol", "0.08% blood alcohol", "Two drinks"],
    ["How many black points within 12 months lead to a licence suspension?", "*24", "12", "18", "30"],
    ["Reaching 24 black points for the first time suspends a licence for…", "*3 months", "1 month", "1 year", "Permanently"],
    ["Reaching 24 black points for the second time suspends a licence for…", "*6 months", "3 months", "2 years", "1 week"],
    ["Reaching 24 black points for the third time suspends a licence for…", "*1 year", "6 months", "3 months", "1 month"],
    ["What is the UAE’s emergency number for the police?", "*999", "998", "997", "911"],
    ["What is the UAE’s emergency number for an ambulance?", "*998", "999", "997", "112"],
    ["What is the UAE’s emergency number for the fire service (Civil Defence)?", "*997", "998", "999", "995"],
    ["What is Dubai Police’s non-emergency number?", "*901", "999", "800-123", "111"],
    ["The hard shoulder may be used only…", "*In an emergency or breakdown", "To overtake slow traffic", "When you are late", "For U-turns"],
    ["What must drivers do when a school bus stops and extends its “STOP” sign?", "*Stop and wait until the sign is folded away", "Slow down and pass carefully", "Sound the horn and pass", "Overtake from the right"],
    ["Failing to stop for a school bus’s extended STOP sign carries a fine of…", "*AED 1,000 and 10 black points", "AED 100 and no points", "AED 300 and 2 black points", "A warning only"],
    ["What is “Salik”?", "*Dubai’s electronic road-toll system", "Abu Dhabi’s metro", "A parking app in Sharjah", "A type of number plate"],
    ["What is “Darb”?", "*Abu Dhabi’s road-toll system", "Dubai’s tram", "A driving school", "The RTA’s fines app"],
    ["What is a “Mulkiya”?", "*A vehicle registration card", "A driving licence", "A traffic fine", "A parking permit"],
    ["How often must a private car’s registration be renewed in the UAE?", "*Every year", "Every 5 years", "Every 10 years", "Never"],
    ["To renew a vehicle’s registration, you normally need…", "*Valid insurance and, for older cars, a passed technical inspection", "A new driving licence", "A passport stamp", "Nothing at all"],
    ["When an emergency vehicle approaches with sirens and lights, you should…", "*Move aside safely and let it pass", "Speed up to stay ahead", "Stop in the middle of the lane", "Follow it closely"],
    ["Using a hand-held mobile phone while driving is…", "*An offence with a fine and black points", "Allowed at low speed", "Allowed at traffic lights", "Allowed on highways only"],
    ["Pedestrians in the UAE should cross roads…", "*Only at designated crossings, bridges or underpasses", "Anywhere traffic is slow", "Between parked cars", "On highways if quick"],
    ["After a minor accident with no injuries in Dubai, drivers should…", "*Move the cars out of traffic and report it, for example through the Dubai Police app", "Leave the cars where they are for hours", "Drive away without reporting", "Argue in the middle of the road"],
    ["Who decides the penalty for driving under the influence of alcohol or drugs?", "*The court", "The car dealer", "The insurance company", "The RTA call centre"],
    ["Black points on a UAE licence are counted over…", "*12 months", "1 month", "5 years", "The whole life of the licence"],
    // Federal Decree-Law No. 14 of 2024 on Traffic Regulation (in force 29 March 2025) and its executive regulations
    ["On what date did the UAE’s current traffic law (Federal Decree-Law No. 14 of 2024) come into force?", "*29 March 2025", "1 January 2024", "2 December 2021", "1 July 2023"],
    ["Which older law did Federal Decree-Law No. 14 of 2024 replace?", "*Federal Law No. 21 of 1995 on traffic", "Federal Decree-Law No. 33 of 2021", "Federal Law No. 8 of 1980", "Federal Law No. 6 of 1973"],
    ["Before the 2024 traffic law, the minimum age for a car driving licence was…", "*18", "16", "17", "21"],
    ["Under the 2024 traffic law, driving with alcohol in the blood can be punished with jail and/or a fine of…", "*AED 20,000 to AED 100,000", "AED 200 to AED 500", "AED 1,000 to AED 3,000", "AED 500,000 or more"],
    ["Under the 2024 traffic law, driving under the influence of narcotic or psychotropic drugs can be punished with jail and/or a fine of…", "*AED 30,000 to AED 200,000", "AED 300 to AED 3,000", "AED 1,000 only", "A warning on first offence"],
    ["Under the 2024 traffic law, a driver who causes a death while intoxicated faces a fine of at least…", "*AED 100,000", "AED 1,000", "AED 10,000", "AED 5,000"],
    ["Under the 2024 traffic law, a first conviction for drink-driving also brings…", "*A licence suspension of at least 3 months", "A free road-safety course only", "No effect on the licence", "A lifetime ban on owning a car"],
    ["Under the 2024 traffic law, a third conviction for drink-driving leads to…", "*Cancellation of the driving licence", "A 1-day suspension", "A warning letter", "No extra penalty"],
    ["Under the 2024 traffic law, crossing a road outside a designated crossing where the speed limit is 80 km/h or more can bring…", "*At least 3 months in jail and/or a fine of at least AED 10,000", "A fine of AED 50", "A verbal warning only", "Black points on the pedestrian’s passport"],
    ["Under the 2024 traffic law, jaywalking that causes a traffic accident can bring jail and/or a fine of…", "*AED 5,000 to AED 10,000", "AED 100 to AED 200", "AED 400 only", "AED 50,000 to AED 100,000"],
    ["What was the usual fine for jaywalking before the 2024 traffic law?", "*AED 400", "AED 10,000", "AED 50", "AED 3,000"],
    ["Under the 2024 traffic law, leaving the scene of an accident that caused injuries can be punished with…", "*Jail and a fine of up to AED 100,000", "A fine of AED 200 only", "Extra black points only", "A warning letter"],
    ["Under the 2024 traffic law, which drivers can police arrest on the spot?", "*Drivers who cause a death or injuries, or drive recklessly or under the influence", "Any driver with a dirty car", "Drivers who park badly", "Drivers who forget their sunglasses"],
    ["Under the 2024 traffic law, driving without a valid licence can be punished with…", "*Jail and/or a fine, with heavier penalties for repeat offences", "Nothing if the driver is careful", "Only a reminder SMS", "A fine of AED 50"],
    ["What do the executive regulations of a federal law (such as the traffic law) do?", "*Set out the detailed rules for applying the law", "Replace the law completely", "Apply only in one emirate", "Set the price of fuel"],
    ["Which Cabinet resolution contains the executive regulations of the 2024 traffic law?", "*Cabinet Resolution No. 174 of 2026", "Cabinet Resolution No. 1 of 2022", "Ministerial Resolution No. 178 of 2017", "Federal Law No. 21 of 1995"],
    ["When do the executive regulations of the 2024 traffic law (Cabinet Resolution No. 174 of 2026) come into force?", "*1 January 2027", "29 March 2025", "1 January 2026", "2 December 2026"],
    ["From 2027, the executive regulations limit lorry and bus drivers to driving at most…", "*9 hours a day", "4 hours a day", "14 hours a day", "There is no limit"],
    ["Under the executive regulations from 2027, if cargo falls or spills from a heavy vehicle, the driver faces…", "*An AED 3,000 fine and 12 traffic points", "A warning only", "An AED 100 fine", "No penalty if no one was hurt"],
    ["Under the federal fines schedule, what is the penalty for reckless or dangerous driving?", "*AED 2,000, 23 black points and 60 days’ impoundment", "AED 200 and no points", "AED 400 and 4 black points", "A warning only"],
    ["Which UAE fine schedule has set most everyday traffic fines and black points since 2017?", "*Ministerial Resolution No. 178 of 2017", "Federal Decree-Law No. 33 of 2021", "Cabinet Resolution No. 1 of 2022", "The Dubai Municipality Code"]
  ]);
  // federal traffic fines schedule (Ministerial Resolution No. 178 of 2017, still the basis of everyday fines)
  const FINES = [["Jumping a red light", "AED 1,000"], ["Using a mobile phone while driving", "AED 800"], ["Driver not wearing a seatbelt", "AED 400"], ["Tailgating (not keeping a safe distance)", "AED 400"], ["Not giving way to emergency vehicles", "AED 3,000"], ["Not giving way to pedestrians at a crossing", "AED 500"], ["Overtaking from the hard shoulder", "AED 1,000"], ["Driving without number plates", "AED 3,000"], ["Throwing litter from a vehicle", "AED 1,000"], ["Driving at night without lights", "AED 500"], ["Child under 4 not in a child seat", "AED 400"], ["Speeding by more than 80 km/h", "AED 3,000"], ["Speeding by 61–80 km/h", "AED 2,000"], ["Speeding by up to 20 km/h", "AED 300"], ["Speeding by 21–30 km/h", "AED 600"], ["Speeding by 31–40 km/h", "AED 700"], ["Speeding by 41–50 km/h", "AED 1,000"], ["Speeding by 51–60 km/h", "AED 1,500"], ["Not stopping for a school bus’s STOP sign", "AED 1,000"], ["Reckless or dangerous driving", "AED 2,000"]];
  b.pairs(FINES, x => "Under the federal traffic fines schedule, what is the fine for: " + x.toLowerCase() + "?");
  const POINTS = [["Jumping a red light", "12 black points"], ["Using a mobile phone while driving", "4 black points"], ["Driver not wearing a seatbelt", "4 black points"], ["Tailgating", "4 black points"], ["Not giving way to emergency vehicles", "6 black points"], ["Not giving way to pedestrians at a crossing", "6 black points"], ["Overtaking from the hard shoulder", "6 black points"], ["Driving without number plates", "23 black points"], ["Throwing litter from a vehicle", "6 black points"], ["Driving at night without lights", "4 black points"], ["Speeding by more than 80 km/h", "23 black points"], ["Speeding by 61–80 km/h", "12 black points"], ["Driving under the influence of alcohol or drugs", "23 black points"], ["Not stopping for a school bus’s STOP sign", "10 black points"], ["Speeding by 51–60 km/h", "6 black points"], ["Reckless or dangerous driving", "23 black points"]];
  b.pairs(POINTS, x => "Under the federal traffic fines schedule, how many black points for: " + x.toLowerCase() + "?");
  const IMPOUND = [["Jumping a red light", "30 days"], ["Not giving way to emergency vehicles", "30 days"], ["Overtaking from the hard shoulder", "30 days"], ["Driving without number plates", "90 days"], ["Speeding by more than 80 km/h", "60 days"], ["Speeding by 61–80 km/h", "30 days"], ["Driving under the influence of alcohol or drugs", "60 days"], ["Speeding by 51–60 km/h", "15 days"], ["Reckless or dangerous driving", "60 days"]];
  b.pairs(IMPOUND, x => "Under the federal fines schedule, for how long can the vehicle be impounded for: " + x.toLowerCase() + "?");
  const LAW24 = [["Driving under the influence of alcohol", "AED 20,000 to AED 100,000"], ["Driving under the influence of narcotic drugs", "AED 30,000 to AED 200,000"], ["Jaywalking that causes an accident", "AED 5,000 to AED 10,000"], ["Jaywalking where the limit is 80 km/h or more", "at least AED 10,000"], ["Causing a death while intoxicated", "at least AED 100,000"]];
  b.pairs(LAW24, x => "Under the 2024 traffic law, what fine range applies to: " + x.toLowerCase() + "?");
  b.match(LAW24.concat([["Using a mobile phone while driving (fines schedule)", "AED 800"], ["Jumping a red light (fines schedule)", "AED 1,000"]]));
  const NUMS = [["999", "Police"], ["998", "Ambulance"], ["997", "Fire service (Civil Defence)"], ["901", "Dubai Police non-emergency line"]];
  b.add("Which pair of UAE phone numbers is correctly matched?", ["999 → Police"], ["998 → Fire service", "997 → Ambulance", "901 → Ambulance"]);
  b.add("Which UAE phone number is NOT correctly matched?", ["999 → Ambulance"], NUMS.slice(1).map(([n, s]) => n + " → " + s));
  const G = [{
    "offences that can get a vehicle impounded (federal schedule)": ["Jumping a red light", "Driving without number plates", "Overtaking from the hard shoulder", "Not giving way to emergency vehicles", "Speeding by more than 80 km/h", "Driving under the influence"],
    "offences punished with a fine and points but no impoundment (federal schedule)": ["Using a mobile phone while driving", "Not wearing a seatbelt", "Tailgating", "Not giving way to pedestrians at a crossing", "Throwing litter from a vehicle"]
  }, {
    "things the law requires": ["Seatbelts for all occupants", "Child seats for children under 4", "Annual vehicle registration renewal", "Valid motor insurance", "Stopping for a school bus’s STOP sign"],
    "things the law forbids": ["Driving with any alcohol in the blood", "Using the hard shoulder to overtake", "Hand-held phone use while driving", "Children under 10 in the front seat", "Driving without number plates"]
  }];
  const gens = familyGroups(b, G).concat(decoyGroups(b, { "UAE emergency numbers": ["999", "998", "997"] }, ["911", "000", "100", "15"]));
  const num = v => +String(v).replace(/[^0-9]/g, "");
  gens.push(b.most(FINES.map(([v, f]) => [v, num(f)]), "Under the federal fines schedule, which of these offences carries the highest fine?", "Under the federal fines schedule, which of these offences carries the lowest fine?"));
  gens.push(b.most(POINTS.map(([v, p]) => [v, num(p)]), "Under the federal fines schedule, which of these offences carries the most black points?", "Under the federal fines schedule, which of these offences carries the fewest black points?"));
  const band = x => x <= 20 ? "AED 300" : x <= 30 ? "AED 600" : x <= 40 ? "AED 700" : x <= 50 ? "AED 1,000" : x <= 60 ? "AED 1,500" : x <= 80 ? "AED 2,000" : "AED 3,000";
  const BANDS = ["AED 300", "AED 600", "AED 700", "AED 1,000", "AED 1,500", "AED 2,000", "AED 3,000"];
  gens.push(
    () => { const lim = [40, 60, 80, 100, 120, 140][b.ri(6)], x = 5 + b.ri(95), sp = lim + x, a = band(x), i = BANDS.indexOf(a); const near = BANDS.filter(v => v !== a).sort((p, q) => Math.abs(BANDS.indexOf(p) - i) - Math.abs(BANDS.indexOf(q) - i)).slice(0, 3); return b.add("A radar catches a car at " + sp + " km/h where the limit is " + lim + " km/h. Under the federal fines schedule, what is the fine?", [a], near); },
    () => { const pts = [4, 6, 10, 12, 23], n = 2 + b.ri(3), picks = Array.from({ length: n }, () => b.pick(pts)), tot = picks.reduce((s, v) => s + v, 0), ans = tot >= 24 ? "Yes — 24 or more points means suspension" : "No — suspension starts at 24 points"; return b.add("Within 12 months, a driver collects " + picks.join(" + ") + " black points (" + tot + " in total). Is the licence suspended?", [ans], tot >= 24 ? ["No — suspension starts at 30 points", "No — points never cause suspension", "Only if the driver is under 21"] : ["Yes — suspension starts at 12 points", "Yes — suspension starts at 18 points", "Yes — any points cause suspension"]); }
  );
  b.fill(gens);
  return b.items;
}

/* =====================================================================
   RTA DRIVING LICENSE (theory-test style)
   ===================================================================== */
function rtaLicense() {
  const b = builder("rta-license", TARGET_NEW);
  b.hw([
    ["What does RTA stand for in Dubai?", "*Roads and Transport Authority", "Road Traffic Administration", "Regional Transit Agency", "Royal Traffic Authority"],
    ["In which year was Dubai’s RTA established?", "*2005", "1995", "2010", "1971"],
    ["Where do you open a learning file for a Dubai driving licence?", "*At an RTA-approved driving institute", "At any car dealership", "At the airport", "At a bank"],
    ["Before learning to drive in Dubai, applicants must pass…", "*An eye test at an RTA-approved optician", "A swimming test", "A maths exam", "A car mechanics course"],
    ["Which of these is part of the RTA licensing journey?", "*A theory test", "A cooking test", "A typing test", "A fitness run"],
    ["Which test checks that you can park in different ways, such as parallel and garage parking?", "*The parking test", "The theory test", "The eye test", "The road test"],
    ["Which is the final test before a Dubai licence is issued?", "*The road test with an RTA examiner", "The eye test", "The theory test", "The parking test"],
    ["A learner driver in Dubai may drive on public roads…", "*Only with an approved instructor in a training vehicle", "Alone at night", "With any friend who has a licence", "Anywhere after the theory test"],
    ["“Golden Chance” lets holders of licences from some countries…", "*Take the road test directly without full training", "Skip all tests forever", "Drive without insurance", "Get a free car"],
    ["Holders of licences from certain countries, such as the UK, Germany or Canada, can usually…", "*Exchange them for a UAE licence without tests", "Never drive in the UAE", "Drive only taxis", "Drive only with a learner plate"],
    ["What shape is a STOP sign?", "*An octagon (8 sides)", "A triangle", "A circle", "A square"],
    ["What shape is a GIVE WAY sign?", "*A triangle pointing down", "An octagon", "A blue circle", "A rectangle"],
    ["What do red triangular signs usually do?", "*Warn of a hazard ahead", "Give orders you must obey", "Show directions", "Mark tourist sites"],
    ["What do red circular signs usually do?", "*Prohibit something", "Give directions", "Warn of hazards", "Show services"],
    ["What do blue circular signs usually do?", "*Tell you what you must do", "Forbid something", "Warn of danger", "Show distances"],
    ["What colour are signs pointing to tourist attractions in the UAE?", "*Brown", "Red", "Yellow", "Black"],
    ["What does a flashing amber traffic light mean?", "*Proceed with caution", "Stop and wait", "Speed up", "The road is closed"],
    ["What does a steady amber light mean when you’re approaching it?", "*Stop, unless you are too close to stop safely", "Speed up to beat the red", "Go — it’s the same as green", "Turn off your engine"],
    ["What does a green arrow signal mean?", "*You may go in the direction of the arrow if the way is clear", "Stop", "U-turn is banned", "Pedestrians cross"],
    ["When approaching a roundabout, who has priority?", "*Traffic already on the roundabout, coming from the left", "Traffic entering from the right", "The biggest vehicle", "Whoever is fastest"],
    ["What should you do before changing lanes?", "*Check mirrors and the blind spot, then signal", "Signal and move at once", "Sound the horn", "Brake hard"],
    ["What is the blind spot?", "*An area around the car you can’t see in the mirrors", "A dark tunnel", "The area under the bonnet", "A broken headlight"],
    ["What is the recommended routine before any manoeuvre?", "*Mirror – signal – manoeuvre", "Signal – brake – mirror", "Horn – signal – go", "Manoeuvre – mirror – signal"],
    ["In good conditions, what minimum gap should you keep from the car in front?", "*At least 2 seconds", "Half a second", "One car length at any speed", "No gap is needed"],
    ["In rain, fog or sandstorms, your following distance should be…", "*Increased", "Reduced", "Unchanged", "Zero"],
    ["If a tyre bursts while driving, you should…", "*Hold the wheel firmly, ease off the accelerator and slow gradually", "Brake as hard as you can", "Swerve to the hard shoulder at once", "Accelerate"],
    ["If your car aquaplanes on a wet road, you should…", "*Ease off the accelerator and keep the steering straight", "Brake hard", "Turn the wheel sharply", "Accelerate to get through"],
    ["In a rear-wheel skid, you should steer…", "*In the same direction as the skid", "In the opposite direction to the skid", "Not at all — let go of the wheel", "Hard to the left always"],
    ["How should you brake in an emergency in a car with ABS?", "*Press the brake firmly and keep pressing", "Pump the brake quickly", "Pull the handbrake", "Brake gently and let go"],
    ["If your brakes fail, which is the best first step?", "*Pump the brake, change to a lower gear and use the handbrake gradually", "Switch off the engine at once", "Open the door", "Accelerate"],
    ["If your engine overheats, you should…", "*Stop safely, switch off and wait before opening the radiator", "Open the hot radiator cap immediately", "Keep driving fast to cool it", "Pour cold water on the hot engine"],
    ["When should tyre pressure be checked?", "*When the tyres are cold", "Right after a long, fast drive", "Only once a year", "Only when a tyre is flat"],
    ["In fog or a sandstorm, which lights should you use?", "*Dipped (low-beam) headlights", "Full beam only", "No lights", "Hazard lights while driving fast"],
    ["When should you dip your headlights at night?", "*When there is oncoming traffic or a vehicle ahead", "Never", "Only in the city", "Only in rain"],
    ["If dazzled by oncoming headlights, you should…", "*Slow down and look towards the right edge of the road", "Flash your full beam back", "Close your eyes briefly", "Speed up"],
    ["Your car breaks down on a highway. What should you do?", "*Move onto the hard shoulder, turn on hazard lights and place a warning triangle behind the car", "Stop in your lane", "Leave the car and walk across the road", "Push it along the fast lane"],
    ["When parking downhill next to a kerb, turn your front wheels…", "*Towards the kerb", "Away from the kerb", "Straight ahead", "It doesn’t matter"],
    ["When parking uphill next to a kerb, turn your front wheels…", "*Away from the kerb", "Towards the kerb", "Straight ahead", "Fully left always"],
    ["What does a yellow box junction mean?", "*Don’t enter unless your exit is clear", "Park here", "Buses only", "Stop here for at least 1 minute"],
    ["What does a continuous white line in the middle of the road mean?", "*Do not cross it", "You may cross it to overtake", "It marks a bus lane", "It marks a parking area"],
    ["What does a broken white line between lanes mean?", "*You may cross it when it’s safe", "You must never cross it", "Stop here", "End of the road"],
    ["Diagonal hatched (striped) areas on the road mean…", "*Do not drive or stop in them", "Overtaking lanes", "Parking bays", "Emergency vehicles only, at any speed"],
    ["Where should you stop at a red light?", "*Behind the white stop line", "In the middle of the junction", "On the pedestrian crossing", "Wherever there is space"],
    ["At a zebra crossing with a pedestrian waiting, you should…", "*Stop and let them cross", "Sound the horn and continue", "Speed up", "Flash your lights to hurry them"],
    ["Where is the hand position commonly taught for steering?", "*About 9 and 3 o’clock", "12 o’clock with one hand", "6 o’clock", "Both hands at 12 o’clock"],
    ["How should the head restraint be adjusted?", "*With its top roughly level with the top of your head", "As low as possible", "Removed for comfort", "Touching the roof"],
    ["When being overtaken, you should…", "*Keep your speed and position, and not speed up", "Speed up", "Move into the overtaking car’s path", "Brake hard"],
    ["When is it allowed to use the horn?", "*Only to warn others of danger", "To greet friends", "When stuck in traffic", "At any time"],
    ["What do hazard warning lights indicate?", "*That your vehicle is a temporary hazard, e.g. broken down", "That you are parking anywhere", "That you are turning", "That you are going fast"],
    ["Which lane should slow vehicles normally use on a multi-lane UAE road?", "*The right-hand lanes", "The far-left lane", "The hard shoulder", "Any lane"]
  ]);
  const SIGNS = [["A red octagon", "Stop"], ["A downward-pointing triangle with a red border", "Give way"], ["A red circle with a white horizontal bar", "No entry"], ["A blue circle with a red border and one red diagonal line", "No parking"], ["A blue circle with a red border and a red X", "No stopping"], ["A red-bordered circle with a number inside", "Maximum speed limit"], ["A blue circle with a white number inside", "Minimum speed limit"], ["A white circle with a black diagonal band", "End of restrictions"], ["A red-bordered circle showing two cars side by side", "No overtaking"], ["A red-bordered circle with a crossed-out horn", "No use of horn"], ["A red-bordered circle with a crossed-out U-turn arrow", "No U-turn"], ["A blue circle with white arrows going round", "Roundabout (mandatory direction)"], ["A blue circle with a white arrow pointing down to the right", "Keep right"], ["A red warning triangle showing a camel", "Camels may cross the road"], ["A red warning triangle showing two children", "School or children crossing ahead"], ["A red warning triangle showing a walking person", "Pedestrian crossing ahead"], ["A red warning triangle showing a car with wavy tyre marks", "Slippery road"], ["A red warning triangle showing falling stones", "Falling rocks"], ["A red warning triangle showing a person digging", "Road works ahead"], ["A red warning triangle showing a traffic light", "Traffic signals ahead"], ["A red warning triangle showing arrows in a circle", "Roundabout ahead"], ["A red warning triangle showing an up arrow and a down arrow", "Two-way traffic ahead"], ["A red warning triangle with an exclamation mark", "Other danger ahead"], ["A red warning triangle showing a road getting narrower", "Road narrows ahead"], ["A red warning triangle showing a bump", "Speed hump or uneven road"]];
  b.both(SIGNS, x => "What does this sign mean? " + x + ".", y => "Which sign means “" + y + "”?");
  const ACTIONS = [["Your tyre bursts at speed", "Grip the wheel firmly and slow down gradually"], ["Your car aquaplanes", "Ease off the accelerator and keep the wheel straight"], ["Fog or sand cuts visibility", "Slow down, use dipped headlights and increase the gap"], ["The engine overheats", "Stop safely and let it cool before opening anything"], ["An ambulance with sirens is behind you", "Move aside safely and let it pass"], ["A school bus stops with its STOP sign out", "Stop and wait until the sign is folded"], ["A pedestrian is on a zebra crossing", "Stop and let them cross"], ["The traffic light turns amber as you approach", "Stop if you can do so safely"], ["You break down on a highway", "Use the hard shoulder, hazard lights and a warning triangle"], ["You are dazzled by oncoming headlights", "Slow down and look to the right edge of the road"], ["You want to change lanes", "Check mirrors and blind spot, then signal"], ["You are entering a roundabout", "Give way to traffic already on it"], ["You are parking downhill by a kerb", "Turn the front wheels towards the kerb"], ["You are being overtaken", "Hold your speed and keep to your lane"], ["You feel sleepy on a long drive", "Stop somewhere safe and rest"], ["Your brakes fail", "Pump the brake, shift down and use the handbrake gradually"]];
  b.both(ACTIONS, x => "What should you do? " + x + ".", y => "When is this the right action? “" + y + "”.");
  const LIGHTS = [["Steady red", "Stop behind the line"], ["Steady amber", "Stop unless it’s unsafe to do so"], ["Steady green", "Go if the junction is clear"], ["Flashing amber", "Proceed with caution"], ["Green arrow", "Go only in the arrow’s direction"]];
  b.both(LIGHTS, x => "What does a " + x.toLowerCase() + " traffic light mean?", y => "Which traffic light means “" + y + "”?");
  const MARKS = [["Broken white line", "May be crossed when safe"], ["Continuous white line", "Must not be crossed"], ["Double continuous white lines", "No crossing and no overtaking"], ["Yellow box junction", "Don’t enter unless your exit is clear"], ["Zebra stripes across the road", "Pedestrian crossing"], ["Diagonal hatched area", "Do not drive or stop in it"], ["White stop line at lights", "Where to stop when the light is red"], ["Yellow line at the road edge", "Marks the edge of the carriageway"]];
  b.both(MARKS, x => "What does this road marking mean? " + x + ".", y => "Which road marking means “" + y + "”?");
  const G = [{
    "warning signs (red triangles)": ["Camels crossing", "Children crossing", "Slippery road", "Falling rocks", "Road works", "Roundabout ahead", "Traffic signals ahead", "Road narrows"],
    "prohibition signs (red circles)": ["No entry", "No U-turn", "No overtaking", "No use of horn", "Maximum speed limit", "No left turn", "No parking", "No stopping"],
    "mandatory signs (blue circles)": ["Keep right", "Keep left", "Turn left ahead", "Mandatory roundabout", "Minimum speed limit", "Straight ahead only"]
  }, {
    "checks to do before driving off": ["Adjust the seat", "Adjust the mirrors", "Fasten the seatbelt", "Check the fuel level", "Adjust the head restraint"],
    "things to avoid while driving": ["Using a hand-held phone", "Tailgating", "Sudden swerving", "Driving when very tired", "Using the hard shoulder to overtake"]
  }];
  const STEPS = ["Pass the eye test", "Attend the theory lessons", "Pass the theory test", "Pass the parking test", "Pass the final road test", "Receive the licence"];
  const gens = familyGroups(b, G);
  gens.push(b.order(STEPS, "Which of these steps comes first when getting a Dubai licence?", "Which of these steps comes last when getting a Dubai licence?"));
  gens.push(() => { const v = 40 + 10 * b.ri(9), t = [2, 3, 4][b.ri(3)], d = Math.round(v / 3.6 * t); return b.add("At " + v + " km/h, roughly how far does a car travel during a " + t + "-second gap?", [d + " m"], b.wrongNums(d, [v * t, Math.round(v / t), Math.round(d / 2)].filter(x => x !== d), [5, 10, 15]).map(x => x + " m")); });
  b.fill(gens);
  return b.items;
}

/* =====================================================================
   DHA LICENSE (Dubai Health Authority licensing-exam style: clinical knowledge, safety and regulation)
   ===================================================================== */
function dhaLicense() {
  const b = builder("dha-license", TARGET_NEW);
  b.hw([
    ["What does DHA stand for?", "*Dubai Health Authority", "Department of Health Affairs", "Dubai Hospital Association", "Drug and Health Administration"],
    ["What is “Sheryan”?", "*DHA’s online system for licensing healthcare professionals", "A Dubai hospital", "A medical insurance plan", "An Abu Dhabi health record system"],
    ["Which company carries out primary source verification of credentials for DHA applications?", "*The DataFlow Group", "Prometric", "The RTA", "Emirates NBD"],
    ["DHA’s computer-based licensing exams are commonly delivered through…", "*Prometric test centres", "Dubai Police stations", "Hospital pharmacies", "Paper exams in schools"],
    ["Which authority licenses healthcare professionals in the emirate of Abu Dhabi?", "*The Department of Health (DOH) Abu Dhabi", "DHA", "MOHAP", "The RTA"],
    ["Which authority licenses healthcare professionals in the northern emirates such as Sharjah and Ajman?", "*MOHAP, the Ministry of Health and Prevention", "DHA", "DOH Abu Dhabi", "GDRFA"],
    ["What is the PQR in UAE healthcare licensing?", "*The Unified Healthcare Professional Qualification Requirements", "A patient queue register", "A pharmacy quality report", "A prescription quota rule"],
    ["Which document from previous regulators is normally needed for a DHA licence?", "*A Certificate of Good Standing", "A driving licence", "A bank statement", "A tenancy contract"],
    ["What is NABIDH?", "*Dubai’s health information exchange", "A DHA hospital", "A drug brand", "An exam centre"],
    ["What is Malaffi?", "*Abu Dhabi’s health information exchange", "A Dubai insurance law", "A nursing exam", "A vaccine"],
    ["Which Dubai hospital is home to the emirate’s main trauma centre?", "*Rashid Hospital", "Latifa Hospital", "Hatta Hospital", "Dubai Hospital"],
    ["Which DHA hospital focuses on women and children, and was formerly called Al Wasl Hospital?", "*Latifa Hospital", "Rashid Hospital", "Dubai Hospital", "Hatta Hospital"],
    ["What must a healthcare professional usually have, besides a licence, to practise in Dubai?", "*Medical malpractice insurance", "A Golden Visa", "A car", "A private clinic"],
    ["Health insurance for residents of Dubai is…", "*Mandatory", "Optional", "Only for Emiratis", "Only for children"],
    ["Which federal law deals with medical liability in the UAE?", "*Federal Decree-Law No. 4 of 2016", "Federal Law No. 21 of 1995", "Federal Decree-Law No. 33 of 2021", "Federal Decree-Law No. 29 of 2021"],
    ["What is the compression rate for adult CPR?", "*100–120 per minute", "60–80 per minute", "140–160 per minute", "30 per minute"],
    ["How deep should chest compressions be for an adult?", "*At least 5 cm but not more than 6 cm", "1–2 cm", "8–10 cm", "As deep as possible"],
    ["What is the compression-to-breath ratio for single-rescuer adult CPR?", "*30:2", "15:2", "5:1", "30:5"],
    ["What ratio do two rescuers use for child or infant CPR?", "*15:2", "30:2", "5:1", "3:1"],
    ["How deep should chest compressions be for an infant?", "*About 4 cm (1.5 inches)", "About 1 cm", "About 6 cm", "About 8 cm"],
    ["How long should you take to check for a pulse during CPR?", "*No more than 10 seconds", "About 30 seconds", "A full minute", "Until you’re sure, however long"],
    ["Which cardiac arrest rhythms are shockable?", "*Ventricular fibrillation", "*Pulseless ventricular tachycardia", "Asystole", "Pulseless electrical activity"],
    ["What dose of adrenaline (epinephrine) is given IV in adult cardiac arrest?", "*1 mg every 3–5 minutes", "10 mg once", "0.1 mg every hour", "5 mg every minute"],
    ["What is the first-line treatment for anaphylaxis?", "*Intramuscular adrenaline (epinephrine)", "Oral antihistamine only", "IV paracetamol", "Inhaled salbutamol only"],
    ["Where is IM adrenaline best given in anaphylaxis?", "*The anterolateral thigh", "The buttock", "The forearm", "Under the tongue"],
    ["What is the usual adult IM adrenaline dose for anaphylaxis (1 mg/mL)?", "*0.5 mg (0.5 mL)", "5 mg (5 mL)", "0.05 mg", "1 g"],
    ["The total Glasgow Coma Scale score ranges from…", "*3 to 15", "0 to 10", "1 to 20", "0 to 15"],
    ["A GCS of 8 or less usually means…", "*The airway may need protecting (consider intubation)", "The patient is fully alert", "The patient can be discharged", "Mild confusion only"],
    ["The APGAR score is checked at…", "*1 and 5 minutes after birth", "1 hour and 1 day", "Only at discharge", "Before birth"],
    ["How long should an alcohol hand rub take?", "*About 20–30 seconds", "3 seconds", "5 minutes", "2 minutes"],
    ["How long should handwashing with soap and water take?", "*About 40–60 seconds", "5 seconds", "10 minutes", "It doesn’t matter"],
    ["For C. difficile, hands should be cleaned with…", "*Soap and water, because alcohol doesn’t kill its spores", "Alcohol rub only", "Nothing special", "Antibiotic cream"],
    ["After using a needle on a patient, you should…", "*Dispose of it straight into a sharps container without recapping", "Recap it with both hands", "Bend it before disposal", "Put it in the general bin"],
    ["After a needlestick injury, the first step is to…", "*Encourage bleeding and wash the area with soap and water", "Suck the wound", "Scrub with bleach", "Ignore it if small"],
    ["How many patient identifiers should be checked before giving medication?", "*At least two, such as name and date of birth", "One — the room number", "None if you know the patient", "Only the bed number"],
    ["Which of these is NOT an acceptable patient identifier?", "*The room or bed number", "Full name", "Date of birth", "Medical record number"],
    ["Which abbreviation is on the “do not use” list because it can be misread as 0 or 4?", "*“U” for units", "“mg”", "“mL”", "“kg”"],
    ["Why should you never write “5.0 mg”?", "*The trailing zero can be misread as 50 mg", "It is too precise", "It is not metric", "It wastes ink"],
    ["Why should you write “0.5 mg”, not “.5 mg”?", "*Without the leading zero it can be misread as 5 mg", "It looks neater", "It’s the same either way", "Pharmacists prefer it"],
    ["What is the normal adult resting respiratory rate?", "*12–20 breaths per minute", "4–8 breaths per minute", "30–40 breaths per minute", "50 breaths per minute"],
    ["Hypoglycaemia in adults is generally defined as blood glucose below…", "*4.0 mmol/L (about 70 mg/dL)", "7.0 mmol/L", "10 mmol/L", "1.0 mmol/L only"],
    ["A conscious adult with hypoglycaemia should first be given…", "*15–20 g of fast-acting glucose", "Insulin", "A large fatty meal", "Nothing by mouth"],
    ["Which electrolyte imbalance is most associated with peaked T waves on an ECG?", "*Hyperkalaemia", "Hypokalaemia", "Hyponatraemia", "Hypercalcaemia"],
    ["A U wave on the ECG is classically associated with…", "*Hypokalaemia", "Hyperkalaemia", "Hypernatraemia", "Hypermagnesaemia"],
    ["Which vaccine is given at birth in the UAE schedule along with hepatitis B?", "*BCG", "MMR", "Varicella", "HPV"],
    ["What is the standard position for a patient in shock (hypotension) without contraindications?", "*Lying flat with legs raised", "Sitting upright", "Prone", "Standing"],
    ["What is the recovery position used for?", "*An unconscious patient who is breathing", "A patient in cardiac arrest", "A fractured spine", "A conscious patient with chest pain"],
    ["Informed consent must include…", "*The procedure, its risks, benefits and alternatives", "Only the cost", "Only the surgeon’s name", "Nothing if the patient trusts the doctor"],
    ["Which law makes health insurance mandatory in Dubai?", "*Dubai Health Insurance Law No. 11 of 2013", "Federal Law No. 21 of 1995", "Dubai Law No. 1 of 2020", "Federal Decree-Law No. 14 of 2024"],
    ["A medication error that reaches the patient should be…", "*Reported through the incident reporting system", "Hidden to avoid blame", "Reported only if harm happens", "Discussed only with family"],
    ["SBAR is a tool for…", "*Structured communication: Situation, Background, Assessment, Recommendation", "Measuring blood pressure", "Sterilising instruments", "Billing patients"],
    ["What does “NPO” mean on a patient’s chart?", "*Nothing by mouth", "No pain observed", "Next patient order", "Normal pulse only"],
    ["What does “PRN” mean on a prescription?", "*As needed", "Twice daily", "Before meals", "At bedtime"],
    ["What does “STAT” mean in an order?", "*Immediately", "Daily", "Weekly", "As tolerated"]
  ]);
  const ANTIDOTES = [["Paracetamol (acetaminophen) overdose", "N-acetylcysteine"], ["Opioid overdose", "Naloxone"], ["Benzodiazepine overdose", "Flumazenil"], ["Warfarin over-anticoagulation", "Vitamin K"], ["Heparin overdose", "Protamine sulfate"], ["Organophosphate poisoning", "Atropine (with pralidoxime)"], ["Digoxin toxicity", "Digoxin-specific antibody fragments"], ["Methanol or ethylene glycol poisoning", "Fomepizole"], ["Cyanide poisoning", "Hydroxocobalamin"], ["Iron overdose", "Deferoxamine"], ["Beta-blocker overdose", "Glucagon"], ["Isoniazid overdose", "Pyridoxine (vitamin B6)"], ["Magnesium sulfate toxicity", "Calcium gluconate"], ["Dabigatran reversal", "Idarucizumab"], ["Anticholinergic poisoning", "Physostigmine"], ["Methotrexate toxicity", "Folinic acid (leucovorin)"], ["Carbon monoxide poisoning", "High-flow (100%) oxygen"], ["Lead poisoning", "Chelation, e.g. succimer or EDTA"], ["Tricyclic antidepressant overdose", "Sodium bicarbonate"], ["Neuromuscular block by rocuronium", "Sugammadex"]];
  b.both(ANTIDOTES, x => "What is the antidote or main treatment for " + x.charAt(0).toLowerCase() + x.slice(1) + "?", y => y + " is the antidote or treatment for…");
  const DRUGS = [["Metformin", "Biguanide"], ["Gliclazide", "Sulfonylurea"], ["Sitagliptin", "DPP-4 inhibitor"], ["Empagliflozin", "SGLT2 inhibitor"], ["Liraglutide", "GLP-1 receptor agonist"], ["Atorvastatin", "Statin (HMG-CoA reductase inhibitor)"], ["Lisinopril", "ACE inhibitor"], ["Losartan", "Angiotensin II receptor blocker"], ["Amlodipine", "Calcium channel blocker"], ["Metoprolol", "Beta-blocker"], ["Furosemide", "Loop diuretic"], ["Hydrochlorothiazide", "Thiazide diuretic"], ["Spironolactone", "Aldosterone antagonist"], ["Omeprazole", "Proton pump inhibitor"], ["Famotidine", "H2 receptor antagonist"], ["Warfarin", "Vitamin K antagonist"], ["Apixaban", "Factor Xa inhibitor"], ["Clopidogrel", "P2Y12 inhibitor (antiplatelet)"], ["Enoxaparin", "Low-molecular-weight heparin"], ["Salbutamol", "Short-acting beta-2 agonist"], ["Tiotropium", "Long-acting muscarinic antagonist"], ["Montelukast", "Leukotriene receptor antagonist"], ["Sertraline", "SSRI antidepressant"], ["Amitriptyline", "Tricyclic antidepressant"], ["Haloperidol", "Typical antipsychotic"], ["Olanzapine", "Atypical antipsychotic"], ["Diazepam", "Benzodiazepine"], ["Morphine", "Opioid analgesic"], ["Ibuprofen", "NSAID"], ["Levothyroxine", "Thyroid hormone replacement"], ["Amoxicillin", "Penicillin antibiotic"], ["Ceftriaxone", "Third-generation cephalosporin"], ["Ciprofloxacin", "Fluoroquinolone"], ["Azithromycin", "Macrolide"], ["Doxycycline", "Tetracycline"], ["Gentamicin", "Aminoglycoside"], ["Vancomycin", "Glycopeptide antibiotic"], ["Metronidazole", "Nitroimidazole"], ["Fluconazole", "Azole antifungal"], ["Aciclovir", "Nucleoside analogue antiviral"], ["Ondansetron", "5-HT3 receptor antagonist"], ["Prednisolone", "Corticosteroid"], ["Allopurinol", "Xanthine oxidase inhibitor"], ["Digoxin", "Cardiac glycoside"], ["Amiodarone", "Class III antiarrhythmic"], ["Tamsulosin", "Alpha-1 blocker"], ["Finasteride", "5-alpha-reductase inhibitor"], ["Sildenafil", "PDE5 inhibitor"], ["Phenytoin", "Sodium-channel-blocking antiepileptic"], ["Lithium", "Mood stabiliser"]];
  b.both(DRUGS, x => "Which drug class does " + x.toLowerCase() + " belong to?", y => "Which of these drugs belongs to this class: " + y + "?");
  const SUFFIX = [["-olol", "Beta-blockers"], ["-pril", "ACE inhibitors"], ["-sartan", "Angiotensin receptor blockers"], ["-statin", "Cholesterol-lowering statins"], ["-prazole", "Proton pump inhibitors"], ["-tidine", "H2 receptor antagonists"], ["-dipine", "Dihydropyridine calcium channel blockers"], ["-cillin", "Penicillins"], ["-floxacin", "Fluoroquinolones"], ["-mycin", "Macrolides or aminoglycosides"], ["-cycline", "Tetracyclines"], ["-azole (e.g. fluconazole)", "Azole antifungals"], ["-vir", "Antivirals"], ["-gliflozin", "SGLT2 inhibitors"], ["-gliptin", "DPP-4 inhibitors"], ["-glutide", "GLP-1 receptor agonists"], ["-parin", "Heparins"], ["-xaban", "Factor Xa inhibitors"], ["-mab", "Monoclonal antibodies"], ["-tinib", "Tyrosine kinase inhibitors"], ["-terol", "Beta-2 agonists"], ["-tropium", "Inhaled anticholinergics"], ["-lukast", "Leukotriene receptor antagonists"], ["-setron", "5-HT3 antiemetics"], ["-triptan", "Migraine treatments (5-HT1 agonists)"], ["-azepam / -azolam", "Benzodiazepines"], ["-sone / -olone", "Corticosteroids"], ["-dronate", "Bisphosphonates"], ["-osin", "Alpha-1 blockers"]];
  b.both(SUFFIX, x => "Drugs ending in “" + x + "” are usually…", y => "Which drug-name ending usually marks this group: " + y + "?");
  const ADR = [["ACE inhibitors (e.g. lisinopril)", "Dry cough"], ["Amiodarone", "Thyroid problems and lung fibrosis"], ["Metformin", "Lactic acidosis (rare) and GI upset"], ["Statins", "Muscle pain (myopathy)"], ["Vancomycin given too fast", "Red man (flushing) syndrome"], ["Aminoglycosides", "Kidney damage and hearing loss"], ["Fluoroquinolones", "Tendon rupture"], ["Isoniazid", "Peripheral neuropathy"], ["Rifampicin", "Orange-red body fluids"], ["Ethambutol", "Optic neuritis (vision changes)"], ["Clozapine", "Agranulocytosis"], ["Phenytoin", "Gum overgrowth (gingival hyperplasia)"], ["Tetracyclines in children", "Tooth discolouration"], ["Digoxin toxicity", "Yellow-green vision and arrhythmias"], ["Nitrates", "Headache"], ["Amlodipine", "Ankle swelling"], ["Spironolactone", "High potassium and gynaecomastia"], ["Lithium", "Tremor and hypothyroidism"], ["Long-term corticosteroids", "High blood sugar and osteoporosis"], ["Warfarin", "Bleeding"], ["Opioids", "Constipation and breathing depression"], ["Loop diuretics", "Low potassium"], ["Chloramphenicol in newborns", "Grey baby syndrome"], ["Methotrexate", "Bone marrow suppression"]];
  b.both(ADR, x => "Which side effect is classically linked to: " + x + "?", y => "Which drug is classically linked to this side effect: " + y + "?");
  const NORMAL = [["Serum sodium", "135–145 mmol/L"], ["Serum potassium", "3.5–5.0 mmol/L"], ["Fasting plasma glucose", "3.9–5.5 mmol/L (70–99 mg/dL)"], ["Platelet count", "150–400 × 10⁹/L"], ["White cell count", "4–11 × 10⁹/L"], ["Arterial blood pH", "7.35–7.45"], ["Arterial PaCO₂", "35–45 mmHg"], ["Serum bicarbonate", "22–26 mmol/L"], ["Oxygen saturation (healthy adult)", "95–100%"], ["Resting adult heart rate", "60–100 beats per minute"], ["Adult respiratory rate", "12–20 breaths per minute"], ["Normal HbA1c", "Below 5.7% (39 mmol/mol)"], ["Haemoglobin (adult man)", "13–17 g/dL"], ["Haemoglobin (adult woman)", "12–15.5 g/dL"], ["Corrected serum calcium", "2.2–2.6 mmol/L"], ["The INR (not on anticoagulants)", "About 0.8–1.2"], ["Target INR on warfarin for atrial fibrillation", "2.0–3.0"], ["Body temperature", "36.5–37.5 °C"], ["Serum magnesium", "0.7–1.0 mmol/L"], ["Serum chloride", "98–106 mmol/L"]];
  b.both(NORMAL, x => "What is the normal adult range for " + x.charAt(0).toLowerCase() + x.slice(1) + "?", y => "Which value normally falls in the range " + y + "?");
  const ABBR = [["BID", "Twice a day"], ["TID", "Three times a day"], ["QID", "Four times a day"], ["PRN", "As needed"], ["STAT", "Immediately"], ["PO", "By mouth"], ["NPO", "Nothing by mouth"], ["IM", "Intramuscular"], ["IV", "Intravenous"], ["SC", "Subcutaneous"], ["SL", "Under the tongue"], ["PR", "Rectally"], ["AC", "Before meals"], ["PC", "After meals"], ["HS", "At bedtime"], ["DNR", "Do not resuscitate"], ["NKDA", "No known drug allergies"], ["BP", "Blood pressure"], ["GCS", "Glasgow Coma Scale"], ["ECG", "Electrocardiogram"]];
  b.both(ABBR, x => "What does “" + x + "” mean in medical orders?", y => "Which abbreviation means “" + y + "”?");
  const GCS = [["Eyes open spontaneously", "E4"], ["Eyes open to voice", "E3"], ["Eyes open to pain", "E2"], ["No eye opening", "E1"], ["Oriented speech", "V5"], ["Confused speech", "V4"], ["Inappropriate words", "V3"], ["Incomprehensible sounds", "V2"], ["No verbal response", "V1"], ["Obeys commands", "M6"], ["Localises to pain", "M5"], ["Withdraws from pain", "M4"], ["Abnormal flexion to pain", "M3"], ["Extension to pain", "M2"], ["No motor response", "M1"]];
  b.both(GCS, x => "On the Glasgow Coma Scale, how is this scored? " + x + ".", y => "On the Glasgow Coma Scale, which response scores " + y + "?");
  const G = [{
    "infections needing airborne precautions": ["Pulmonary tuberculosis", "Measles", "Laryngeal tuberculosis"],
    "infections needing droplet precautions": ["Influenza", "Pertussis (whooping cough)", "Meningococcal meningitis", "Mumps", "Rubella"],
    "infections needing contact precautions": ["MRSA", "C. difficile", "Scabies", "VRE", "Rotavirus"]
  }, {
    "antibiotics": ["Amoxicillin", "Ceftriaxone", "Ciprofloxacin", "Azithromycin", "Doxycycline", "Gentamicin", "Vancomycin"],
    "antivirals": ["Aciclovir", "Oseltamivir", "Tenofovir", "Remdesivir"],
    "antifungals": ["Fluconazole", "Nystatin", "Amphotericin B", "Terbinafine"]
  }, {
    "drugs that lower blood pressure": ["Lisinopril", "Losartan", "Amlodipine", "Bisoprolol", "Hydrochlorothiazide"],
    "drugs that lower blood glucose": ["Metformin", "Gliclazide", "Insulin glargine", "Empagliflozin", "Sitagliptin"],
    "drugs that prevent blood clots": ["Warfarin", "Apixaban", "Rivaroxaban", "Enoxaparin", "Clopidogrel"]
  }, {
    "parts of the APGAR score": ["Appearance (skin colour)", "Pulse", "Grimace (reflex irritability)", "Activity (muscle tone)", "Respiration"],
    "parts of the Glasgow Coma Scale": ["Eye opening", "Verbal response", "Motor response"]
  }, {
    "“rights” of medication administration": ["Right patient", "Right drug", "Right dose", "Right route", "Right time", "Right documentation"],
    "“do not use” abbreviations": ["U (for units)", "IU", "QD", "QOD", "Trailing zero (1.0 mg)", "Missing leading zero (.5 mg)"]
  }];
  const gens = familyGroups(b, G).concat(decoyGroups(b, { "WHO “5 moments” for hand hygiene": ["Before touching a patient", "Before a clean or aseptic procedure", "After body-fluid exposure risk", "After touching a patient", "After touching a patient’s surroundings"] }, ["Before answering the phone", "After reading a chart at the nurses’ station", "Before a coffee break", "After a staff meeting"]));
  gens.push(
    () => { const kg = 5 + b.ri(76), mgkg = [1, 2, 5, 10, 15, 20][b.ri(6)], d = kg * mgkg; return b.add("A patient weighs " + kg + " kg. The order is " + mgkg + " mg/kg. What dose should be given?", [fmtNum(d) + " mg"], b.wrongNums(d, [kg + mgkg, kg * mgkg * 2, Math.round(kg / mgkg)].filter(x => x > 0 && x !== d), [mgkg, 10, 2 * mgkg]).map(x => fmtNum(x) + " mg")); },
    () => { const strength = [5, 10, 20, 25, 50, 100, 250, 500][b.ri(8)], n = [0.5, 1, 1.5, 2, 3, 4][b.ri(6)], dose = strength * n; if (!Number.isInteger(dose)) return false; return b.add("Ordered: " + dose + " mg. Available: " + strength + " mg tablets. How many tablets should be given?", [n + (n === 1 ? " tablet" : " tablets")], uniq([n * 2, n / 2, n + 1, n + 0.5, n - 0.5].filter(x => x > 0 && x !== n)).slice(0, 3).map(x => x + (x === 1 ? " tablet" : " tablets"))); },
    () => { const conc = [10, 20, 25, 40, 50, 100][b.ri(6)], ml = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5][b.ri(8)], dose = conc * ml; if (!Number.isInteger(dose)) return false; return b.add("Ordered: " + dose + " mg. Available: " + conc + " mg/mL. How many mL should be drawn up?", [ml + " mL"], uniq([ml * 2, ml / 2, ml + 1, ml + 0.5, conc / dose * 10].map(x => +x.toFixed(2)).filter(x => x > 0 && x !== ml)).slice(0, 3).map(x => x + " mL")); },
    () => { const vol = [250, 500, 1000, 1500, 2000][b.ri(5)], h = [2, 4, 5, 6, 8, 10, 12, 24][b.ri(8)], rate = vol / h; if (!Number.isInteger(rate)) return false; return b.add("Infuse " + fmtNum(vol) + " mL over " + h + " hours with a pump. What rate should be set?", [rate + " mL/h"], b.wrongNums(rate, [Math.round(vol / (h * 60)), vol * h, Math.round(rate * 1.5)].filter(x => x > 0 && x !== rate), [5, 10, 25]).map(x => x + " mL/h")); },
    () => { const vol = [100, 250, 500, 1000][b.ri(4)], mins = [30, 60, 120, 240, 480][b.ri(5)], df = [10, 15, 20, 60][b.ri(4)], gtt = vol * df / mins; if (!Number.isInteger(gtt)) return false; return b.add("Give " + vol + " mL over " + mins + " minutes with a giving set of " + df + " drops/mL. How many drops per minute?", [gtt + " drops/min"], b.wrongNums(gtt, [Math.round(vol / mins), Math.round(vol * df / 60)].filter(x => x > 0 && x !== gtt), [2, 5, 10]).map(x => x + " drops/min")); },
    () => { const s = 90 + 2 * b.ri(46), d = 50 + b.ri(41), map = (s + 2 * d) / 3; if (!Number.isInteger(map)) return false; return b.add("Blood pressure is " + s + "/" + d + " mmHg. What is the mean arterial pressure (MAP ≈ (SBP + 2 × DBP) ÷ 3)?", [map + " mmHg"], b.wrongNums(map, [Math.round((s + d) / 2), s - d, Math.round((2 * s + d) / 3)].filter(x => x !== map), [3, 5, 8]).map(x => x + " mmHg")); },
    () => { const hcm = [150, 160, 170, 180, 190, 200][b.ri(6)], hm = hcm / 100, bmi = 18 + b.ri(20), kg = Math.round(bmi * hm * hm); const v = kg / (hm * hm), ans = v.toFixed(1); const w = uniq([(v + 2).toFixed(1), (v - 2).toFixed(1), (kg / hm).toFixed(1), (v + 4).toFixed(1)]).filter(x => x !== ans); return b.add("A patient weighs " + kg + " kg and is " + hm.toFixed(2) + " m tall. What is their BMI (kg/m²)?", [ans], w.slice(0, 3)); },
    () => { const mg = [0.05, 0.1, 0.125, 0.25, 0.5, 1, 1.5, 2.5][b.ri(8)], mcg = mg * 1000; return b.add("How many micrograms are in " + mg + " mg?", [fmtNum(mcg) + " mcg"], uniq([mcg * 10, mcg / 10, mg * 100, mcg * 100].map(x => +x.toFixed(3)).filter(x => x !== mcg)).slice(0, 3).map(x => fmtNum(x) + " mcg")); },
    () => { const e = 1 + b.ri(4), v = 1 + b.ri(5), m = 1 + b.ri(6), t = e + v + m, w = [t - 2, t - 1, t + 1, t + 2, t + 3, t - 3].filter(x => x >= 3 && x <= 15); return w.length >= 3 && b.add("A patient scores E" + e + " V" + v + " M" + m + ". What is the total Glasgow Coma Scale score?", [String(t)], b.sample(w, 3).map(String)); }
  );
  b.fill(gens);
  return b.items;
}

/* ---------- English: data (word|meaning, one per line) ---------- */
const EN_VOCAB = `aberration|a departure from what is normal or expected
abhor|to hate deeply
abstain|to choose not to do something, especially to drink or vote
abundant|existing in large quantities
accolade|an award or expression of praise
acquiesce|to accept something reluctantly without protest
acrimonious|bitter and angry in tone
adamant|refusing to change one’s mind
adept|very skilled at something
admonish|to warn or scold firmly
adversity|hardship or misfortune
aesthetic|concerned with beauty
affluent|having a great deal of money
alleviate|to make pain or a problem less severe
aloof|cool and distant in manner
ambiguous|open to more than one interpretation
ambivalent|having mixed feelings about something
amiable|friendly and pleasant
anachronism|something placed in the wrong historical period
anecdote|a short amusing story about a real event
antagonize|to make someone hostile
appease|to calm someone by giving in to their demands
arbitrary|based on random choice rather than reason
arbitrate|to settle a dispute as an independent judge
arduous|requiring great effort
ascertain|to find out for certain
audacious|showing a bold willingness to take risks
augment|to make something greater by adding to it
austere|severe or plain, without comfort
authentic|genuine, not a copy
avarice|extreme greed for wealth
banal|so ordinary that it is boring
belligerent|aggressive and ready to fight
benevolent|well-meaning and kind
benign|gentle and harmless
bequeath|to leave property to someone in a will
blatant|done openly and shamelessly
bolster|to strengthen or reinforce
bombastic|high-sounding but with little meaning
brusque|abrupt or offhand in speech
cacophony|a harsh mixture of sounds
cajole|to persuade someone by flattery
callous|showing cruel disregard for others
candid|truthful and straightforward
capricious|given to sudden changes of mood
catalyst|something that causes or speeds up change
caustic|able to burn or corrode by chemical action
chronic|lasting a long time or constantly recurring
circumspect|cautious and unwilling to take risks
clandestine|kept secret, often because it is illicit
commensurate|corresponding in size or degree
complacent|smugly satisfied and unaware of danger
concise|brief but complete
condone|to accept behaviour that is morally wrong
conducive|making a situation likely or possible
conjecture|an opinion formed without proof
consensus|general agreement
conspicuous|clearly visible and attracting attention
contemplate|to think deeply about something
contentious|likely to cause disagreement
corroborate|to confirm with evidence
culpable|deserving blame
cursory|hasty and not thorough
dearth|a scarcity or lack of something
decorum|behaviour in keeping with good taste
deference|humble respect for another’s wishes
deleterious|causing harm or damage
delineate|to describe or outline precisely
demeanour|outward behaviour or bearing
denounce|to declare publicly to be wrong or evil
deplete|to use up the supply of
deride|to mock with contempt
desolate|bleak and empty of people
destitute|extremely poor, lacking basic necessities
deter|to discourage someone from acting
diatribe|a forceful and bitter verbal attack
diffident|modest or shy from a lack of confidence
discern|to recognise or perceive clearly
disparity|a great difference between things
dissent|holding opinions different from the official view
dogmatic|stating opinions as if they were undeniably true
dormant|temporarily inactive, as if asleep
duplicity|deceitfulness
ebullient|cheerful and full of energy
eclectic|drawing from a wide range of sources
efficacy|the ability to produce the intended result
egregious|outstandingly bad
eloquent|fluent and persuasive in speaking or writing
elusive|difficult to find, catch or achieve
embellish|to make more attractive by adding details
empathy|the ability to share another person’s feelings
emulate|to imitate in order to match or surpass
enigma|a mysterious person or thing
ephemeral|lasting a very short time
eradicate|to destroy completely
erudite|having great knowledge from study
esoteric|understood by only a small group
euphemism|a mild word used in place of a harsh one
exacerbate|to make a problem worse
exemplary|serving as a perfect example
exonerate|to declare free from blame
expedite|to make something happen sooner
extol|to praise enthusiastically
extraneous|irrelevant to the matter at hand
facetious|treating serious issues with inappropriate humour
fallacy|a mistaken belief
feasible|possible to do
fervent|having intense passion
foster|to encourage the development of
frugal|economical with money or food
futile|incapable of producing any useful result
garrulous|excessively talkative
gregarious|fond of company; sociable
hedonism|the pursuit of pleasure as life’s main goal
heresy|a belief contrary to accepted doctrine
hierarchy|a system of ranking people or things
hypocrisy|claiming standards one does not follow
hypothesis|a proposed explanation to be tested
idiosyncrasy|a peculiar habit of an individual
impartial|treating all sides equally
impeccable|without any faults
impetuous|acting quickly without thought
implicit|suggested but not directly expressed
inadvertent|not intentional
incessant|continuing without pause
incisive|intelligently analytical and sharp
indifferent|having no interest or concern
indigenous|originating naturally in a place
indomitable|impossible to defeat
ineffable|too great to be described in words
inevitable|certain to happen
infamous|well known for something bad
ingenious|clever, original and inventive
inherent|existing as a natural, permanent part of something
insatiable|impossible to satisfy
insipid|lacking flavour or interest
integrity|the quality of being honest and moral
intricate|very complicated and detailed
inundate|to overwhelm with things to deal with
irascible|easily made angry
jeopardize|to put into danger
judicious|showing good judgement
juxtapose|to place side by side for contrast
kinetic|relating to motion
lament|to express sorrow
lethargic|sluggish and lacking energy
lucid|clearly expressed and easy to understand
lucrative|producing a great deal of profit
magnanimous|generous or forgiving towards a rival
malevolent|wishing harm to others
malleable|easily shaped or influenced
mandatory|required by rules
meander|to follow a winding course
mediocre|of only average quality
melancholy|a deep, long-lasting sadness
meticulous|showing great attention to detail
myriad|a countless number
naive|lacking experience and judgement
nefarious|wicked or criminal
negligent|failing to take proper care
nostalgia|sentimental longing for the past
novice|a beginner
obfuscate|to make deliberately unclear
oblivious|not aware of what is happening
obsequious|excessively eager to please
obsolete|no longer produced or used; out of date
ominous|giving the impression that something bad will happen
opaque|not able to be seen through
ostentatious|showy in a way meant to impress
ostracize|to exclude from a group
palpable|so intense it can almost be touched
paradox|a statement that seems to contradict itself
partisan|strongly supporting a party or cause
pedantic|overly concerned with minor rules and details
peripheral|of secondary importance; at the edge
perseverance|continued effort despite difficulty
pertinent|relevant to a particular matter
philanthropy|donating money to good causes
pious|devoutly religious
plausible|seeming reasonable or probable
pragmatic|dealing with things sensibly and realistically
precarious|dangerously unstable
precocious|showing advanced abilities at an early age
prejudice|a preconceived opinion not based on reason
pristine|in its original, perfect condition
procrastinate|to keep delaying something that should be done
profound|very great or intense; deep
prolific|producing many works or results
propensity|a natural tendency to behave a certain way
proximity|nearness in space or time
punctual|happening or arriving at the agreed time
quell|to put an end to, usually by force
querulous|complaining in a whining way
ratify|to give formal consent to an agreement
recalcitrant|uncooperative towards authority
reclusive|avoiding the company of others
redundant|more than is needed; superfluous
refute|to prove a statement wrong
relinquish|to give up willingly
remorse|deep regret for a wrong committed
renovate|to restore to good condition
resilient|able to recover quickly from difficulties
reticent|not revealing one’s thoughts readily
robust|strong and healthy
sanguine|optimistic in a bad situation
scrutinize|to examine closely
serendipity|finding good things by chance
skeptical|not easily convinced
solace|comfort in sorrow
spurious|false, though seeming genuine
squander|to waste in a reckless way
stagnant|not flowing or developing
stoic|enduring hardship without complaint
subtle|delicate and hard to notice
tangible|perceptible by touch; real
tedious|too long, slow or dull
temperate|mild or moderate
tenuous|very weak or slight
trepidation|fear about something that may happen
trivial|of little importance
ubiquitous|present everywhere
unprecedented|never done or known before
utilitarian|designed to be useful rather than attractive
valiant|showing courage
veracity|truthfulness
vex|to annoy or worry
vicarious|experienced through another person
vigilant|keeping careful watch for danger
vindictive|wanting revenge
virtuoso|a person highly skilled in music or art
whimsical|playful and fanciful
zenith|the highest point
accumulate|to gather together over time
adjacent|next to or adjoining
advocate|to publicly support
allocate|to distribute for a particular purpose
anticipate|to expect or predict
benchmark|a standard used for comparison
collaborate|to work jointly with others
compel|to force someone to do something
comprehensive|including all or nearly all elements
concede|to admit something is true after first denying it
convene|to come together for a meeting
curtail|to reduce or restrict
deduce|to reach a conclusion by reasoning
deviate|to depart from an established course
disclose|to make known
eminent|famous and respected in a field
entail|to involve as a necessary part
evoke|to bring a feeling or memory to mind
explicit|stated clearly and in detail
fluctuate|to rise and fall irregularly
fragile|easily broken
hinder|to create difficulties that slow progress
imminent|about to happen
implement|to put a plan into effect
incentive|something that motivates
integrate|to combine one thing with another into a whole
intermittent|stopping and starting at intervals
lenient|merciful or tolerant in punishment
liaison|communication between groups
nuance|a subtle difference in meaning
optimal|best or most favourable
paramount|more important than anything else
plagiarism|passing off another’s work as one’s own
precede|to come before
preliminary|coming before the main part
procure|to obtain with care or effort
prohibit|to formally forbid
reciprocate|to respond with a similar action
rectify|to put right; correct
reluctant|unwilling and hesitant
retaliate|to make an attack in return
retrospect|a review of past events
simulate|to create a model of a real situation
stipulate|to demand as part of an agreement
supersede|to take the place of
susceptible|likely to be affected by something
sustain|to keep going over time
tentative|not certain or fixed
transparent|easy to see through; open
undermine|to weaken gradually or secretly
uphold|to confirm or support a decision
versatile|able to adapt to many functions
yield|to produce or provide a crop or result
bureaucracy|a system run by officials and rules
camaraderie|trust and friendship among a group
charisma|compelling charm that inspires others
debacle|a sudden and humiliating failure
dilemma|a choice between two difficult options
dexterity|skill in performing tasks with the hands
entrepreneur|a person who sets up businesses
gratitude|the quality of being thankful
hubris|excessive pride or self-confidence
irony|saying the opposite of what one means for effect
jargon|special words used by a profession
labyrinth|a complicated maze
mentor|an experienced and trusted adviser
metaphor|describing something as if it were something else
nemesis|a long-standing rival or enemy
oasis|a fertile spot in a desert
panacea|a solution for all problems
protagonist|the main character in a story
quarantine|isolation to prevent the spread of disease
sabotage|to deliberately destroy or obstruct
satire|the use of humour to criticise
scapegoat|a person blamed for the wrongs of others
stamina|the ability to sustain long effort
stereotype|an oversimplified fixed idea about a group
synergy|a combined effect greater than the separate parts
utopia|an imagined perfect place
verdict|a decision on an issue in court
vocation|a strong feeling of suitability for a career
wanderlust|a strong desire to travel
agile|able to move quickly and easily
bewildered|completely confused
cumbersome|large and difficult to carry
docile|ready to accept control; easily managed
eccentric|unconventional and slightly strange
frivolous|not having any serious purpose
hilarious|extremely amusing
humble|having a modest view of one’s importance
lofty|of imposing height
mellow|soft, rich and smooth
obnoxious|extremely unpleasant
quaint|attractively unusual or old-fashioned
rustic|relating to the countryside
serene|calm and peaceful
sombre|dark and serious in mood
steadfast|resolutely firm and loyal
stern|serious and strict
turbulent|full of conflict or disorder
unscathed|without suffering any injury
vivid|producing powerful, clear images
wholesome|good for health and well-being`;

const EN_IDIOMS = `a blessing in disguise|something good that seemed bad at first
a dime a dozen|very common and of little value
a piece of cake|very easy to do
cost an arm and a leg|to be very expensive
add fuel to the fire|to make a bad situation worse
at the drop of a hat|immediately, without hesitation
back to square one|starting again from the beginning
barking up the wrong tree|looking in the wrong place or blaming the wrong person
beat around the bush|to avoid saying something directly
bite off more than you can chew|to take on more than you can manage
bite the bullet|to face a painful situation bravely
break the ice|to relieve tension and start a conversation
burn the midnight oil|to work late into the night
by the skin of your teeth|only just; narrowly
call it a day|to stop working on something for now
cry over spilt milk|to be upset about something that cannot be changed
cut corners|to do something cheaply or badly to save time
play devil’s advocate|to argue the opposite side for the sake of argument
down to earth|practical and realistic
every cloud has a silver lining|there is something good in every bad situation
get cold feet|to lose courage and want to back out
get out of hand|to become out of control
give someone the cold shoulder|to deliberately ignore someone
go the extra mile|to make more effort than expected
hit the nail on the head|to describe exactly what is causing a problem
hit the sack|to go to bed
in hot water|in trouble
raining cats and dogs|raining very heavily
jump on the bandwagon|to join a popular trend
keep your chin up|to stay cheerful in difficulty
kill two birds with one stone|to achieve two things with one action
let the cat out of the bag|to reveal a secret by mistake
miss the boat|to lose an opportunity by being too slow
not my cup of tea|not something I like
on cloud nine|extremely happy
once in a blue moon|very rarely
out of the blue|unexpectedly
pull someone’s leg|to joke by telling someone something untrue
see eye to eye|to agree completely
sit on the fence|to avoid choosing a side
take it with a pinch of salt|to not fully believe something
the ball is in your court|it is your decision or turn to act
the best of both worlds|the advantages of two different things at once
the last straw|the final problem that makes a situation unbearable
throw in the towel|to give up
time flies|time passes quickly
under the weather|feeling ill
when pigs fly|something that will never happen
don’t judge a book by its cover|don’t judge by appearance alone
actions speak louder than words|what you do matters more than what you say
break a leg|good luck, especially before a performance
cut to the chase|to get to the point
hang in there|don’t give up
let sleeping dogs lie|avoid stirring up old problems
on thin ice|in a risky situation
a penny for your thoughts|asking what someone is thinking
the elephant in the room|an obvious problem that no one mentions
caught red-handed|caught in the act of doing something wrong
cool as a cucumber|very calm under pressure
face the music|to accept the consequences of your actions
get the ball rolling|to start something
have a chip on your shoulder|to hold a grudge or feel resentful
in the same boat|in the same difficult situation as others
keep an eye on|to watch carefully
leave no stone unturned|to try every possible way
make ends meet|to have just enough money to live
no pain, no gain|you must suffer or work hard to achieve something
put all your eggs in one basket|to risk everything on a single plan
rule of thumb|a practical rough guide
steal someone’s thunder|to take attention or credit from someone
the tip of the iceberg|a small visible part of a much bigger problem
through thick and thin|in good times and bad
be all ears|to listen eagerly
cost peanuts|to be very cheap
have a sweet tooth|to love sugary food
play it by ear|to decide as you go rather than plan
ring a bell|to sound familiar
turn a blind eye|to pretend not to notice
up in the air|uncertain or undecided
water under the bridge|past problems that are now forgotten
a hot potato|a controversial issue that is hard to handle
a storm in a teacup|a lot of fuss about something small
the apple of my eye|someone very precious to me
beat a dead horse|to waste effort on something already settled
bend over backwards|to try very hard to help
bite your tongue|to stop yourself from speaking
bury the hatchet|to make peace after a quarrel
by the book|following the rules exactly
call the shots|to be in charge
cat got your tongue|why aren’t you speaking?
a change of heart|a change in opinion or feeling
a chip off the old block|a child who is like their parent
come rain or shine|whatever happens
cut someone some slack|to be less critical of someone
draw the line|to set a limit
drop someone a line|to write to someone
easy come, easy go|money gained easily is lost easily
a fish out of water|someone uncomfortable in an unfamiliar situation
get your act together|to start behaving in a more organised way
give someone the benefit of the doubt|to believe someone without proof
go down in flames|to fail spectacularly
hit the road|to set off on a journey
hold your horses|wait a moment; be patient
in a nutshell|in summary
it takes two to tango|both people involved are responsible
know the ropes|to understand how something is done
let off steam|to release strong emotion or energy
lose your touch|to lose an ability you once had
method in the madness|a purpose behind seemingly strange behaviour
nip it in the bud|to stop a problem early
off the hook|no longer in trouble or obliged
on the ball|alert and quick to understand
out of the woods|out of danger
pull yourself together|to calm down and regain control
read between the lines|to find a hidden meaning
rock the boat|to cause trouble by challenging the situation
save for a rainy day|to keep money for an emergency
see the light|to finally understand
sleep on it|to delay a decision until the next day
speak of the devil|said when someone appears just as you mention them
take the bull by the horns|to deal with a problem directly
the whole nine yards|everything, all the way
throw caution to the wind|to take a big risk
tie the knot|to get married
twist someone’s arm|to persuade someone to do something
under the table|done secretly, often illegally
a wild goose chase|a pointless search
wrap your head around|to understand something complicated
your guess is as good as mine|I don’t know either
a drop in the ocean|a very small amount compared with what is needed
against the clock|rushing to meet a deadline
an early bird|someone who gets up or arrives early
at the eleventh hour|at the last possible moment
behind someone’s back|secretly, without their knowledge
below the belt|unfair
born with a silver spoon in your mouth|born into a rich family
butterflies in your stomach|a nervous, fluttery feeling
clear the air|to resolve misunderstandings
cross that bridge when you come to it|to deal with a problem only when it happens
a taste of your own medicine|being treated the way you treat others
give someone a hand|to help someone
go cold turkey|to stop a habit suddenly
green with envy|very jealous
have your hands full|to be very busy
head over heels|deeply in love
jump the gun|to act too soon
keep your fingers crossed|to hope for good luck
let your hair down|to relax and enjoy yourself
a long shot|something unlikely to succeed
out of the loop|not informed
over my dead body|I will never allow it
pass the buck|to shift responsibility to someone else
pie in the sky|an unrealistic hope
put your foot in your mouth|to say something embarrassing
raise the bar|to set a higher standard
sell like hot cakes|to sell quickly in large amounts
the short end of the stick|the worse part of a deal
a skeleton in the closet|a hidden shameful secret
smell a rat|to suspect something is wrong
take a rain check|to postpone an invitation
the icing on the cake|something extra that makes a good thing better
bring home the bacon|to earn money for the family
burn your bridges|to destroy relationships permanently
get the sack|to be fired from a job
have second thoughts|to doubt a decision
keep a low profile|to avoid attention
put your feet up|to rest
see red|to become very angry
talk shop|to talk about work in a social setting
think outside the box|to think creatively
up to scratch|good enough
weather the storm|to survive a difficult period
a fly on the wall|an unseen observer
a slap on the wrist|a mild punishment
all bark and no bite|threatening but not really dangerous
a ballpark figure|a rough estimate
feel blue|to feel sad
go Dutch|to share the cost equally
in the red|in debt
in the black|making a profit
a jack of all trades|someone with many skills but no mastery
red tape|excessive bureaucratic rules
the spitting image|an exact likeness
a stab in the back|a betrayal
the black sheep|a family member seen as a disgrace
a white lie|a harmless lie told to avoid hurting someone
a golden handshake|a large payment on leaving a job
a red-letter day|a memorable, important day
a white elephant|a costly possession that is useless`;

const EN_SYN = `begin|commence
buy|purchase
help|assist
show|demonstrate
try|attempt
need|require
get|obtain
enough|sufficient
ask|inquire
answer|respond
often|frequently
maybe|perhaps
big|enormous
small|tiny
fast|rapid
hard|difficult
easy|simple
happy|cheerful
sad|sorrowful
angry|furious
smart|intelligent
brave|courageous
rich|wealthy
poor|impoverished
old|ancient
funny|humorous
quiet|silent
loud|noisy
dirty|filthy
strong|powerful
weak|feeble
rude|impolite
honest|truthful
lazy|idle
tired|exhausted
scared|frightened
beautiful|gorgeous
ugly|hideous
important|significant
strange|peculiar
correct|accurate
safe|secure
dangerous|hazardous
sure|certain
calm|tranquil
famous|renowned
thin|slender
house|residence
job|occupation
car|automobile
child|youngster
friend|companion
mistake|error
idea|notion
gift|present
trip|journey
fight|battle
choose|select
keep|retain
speak|talk
see|observe
think|consider
hide|conceal
leave|depart
destroy|demolish
build|construct
fix|repair
change|alter
decrease|reduce
allow|permit
stop|halt
love|adore
hate|detest
want|desire
shout|yell
walk|stroll
run|sprint
jump|leap
cry|weep
eat|consume
fair|just
whole|entire
part|portion
usual|typical
rare|uncommon
near|close
far|distant`;

const EN_ANT = `accept|reject
add|subtract
advance|retreat
alive|dead
ancient|modern
arrive|depart
asleep|awake
attack|defend
borrow|lend
bottom|top
brave|cowardly
broad|narrow
cheap|expensive
clever|foolish
hot|cold
complex|simple
conceal|reveal
create|destroy
deep|shallow
dry|wet
early|late
empty|full
enemy|friend
entrance|exit
even|odd
fail|succeed
float|sink
forget|remember
generous|stingy
guilty|innocent
happy|sad
hard|soft
heavy|light
horizontal|vertical
humble|arrogant
include|exclude
increase|decrease
inferior|superior
interior|exterior
junior|senior
lazy|hard-working
loose|tight
loud|quiet
major|minor
maximum|minimum
mature|childish
natural|artificial
obey|disobey
optimist|pessimist
ordinary|extraordinary
permanent|temporary
polite|rude
positive|negative
private|public
profit|loss
question|answer
rare|common
rough|smooth
rural|urban
sharp|blunt
spend|save
strong|weak
tame|wild
thick|thin
transparent|opaque
true|false
visible|invisible
voluntary|compulsory
ascend|descend
minority|majority
praise|criticise
import|export
inhale|exhale
plural|singular
encourage|discourage
absent|present
capture|release
combine|separate
dawn|dusk
hero|villain
knowledge|ignorance
liquid|solid
mercy|cruelty
multiply|divide
peace|war
stale|fresh
tragedy|comedy`;

const EN_PHRASAL = `break down|to stop working because of a fault
bring up|to mention a topic
call off|to cancel
carry on|to continue
count on|to rely on
cut down on|to reduce the amount of
figure out|to solve or understand a problem
fill in|to complete a form
get along with|to have a good relationship with
get over|to recover from
give up|to stop trying
hand in|to submit work
hold on|to wait a moment
keep up with|to stay at the same level as
look after|to take care of
look forward to|to be excited about something in the future
look into|to investigate
look up|to find a word or fact in a dictionary or reference
make up|to invent a story or excuse
pass away|to die
pick up|to collect someone or something
point out|to draw attention to
put off|to postpone
put up with|to tolerate
run into|to meet someone unexpectedly
run out of|to have no more of
set up|to establish or arrange
show off|to boast or display proudly
take after|to resemble an older relative
take off|(of a plane) to leave the ground
turn down|to refuse an offer
turn up|to arrive or appear
wake up|to stop sleeping
work out|to exercise to get fit
back up|to make a copy of data
blow up|to explode
break up|to end a relationship
calm down|to become less agitated
catch up|to reach someone who is ahead
check in|to register at a hotel or airport
cheer up|to become happier
deal with|to handle a problem
drop out|to leave school or a course before finishing
fall apart|to break into pieces
find out|to learn a fact
get away with|to escape punishment
get rid of|to throw away or remove
give in|to finally agree after resisting
go through|to experience something difficult
grow up|to become an adult
hang up|to end a phone call
look down on|to think you are better than someone
look up to|to admire and respect
make out|to see or hear with difficulty
mix up|to confuse one thing with another
put out|to extinguish a fire
set off|to start a journey
stand for|to represent (of letters or a symbol)
stand out|to be easily noticed
take over|to gain control of
take up|to start a new hobby
tell off|to scold
think over|to consider carefully
try on|to put on clothes to test the fit
turn off|to switch off a light or device
wear out|to become damaged through use
break into|to enter by force
bring about|to cause to happen
call back|to return a phone call
come up with|to think of an idea
cross out|to draw a line through words
do without|to manage without something
fall behind|to fail to keep up
get by|to manage with difficulty
go over|to review carefully
hold up|to delay
let down|to disappoint
look out|to be careful
pay back|to return money owed
run away|to escape by running
take back|to withdraw something you said
turn into|to become or change into
wipe out|to destroy completely
come down with|to become ill with
dress up|to wear smart or special clothes
end up|to finally be in a place or situation
put away|to put something where it belongs
fill up|to make completely full`;

// correct|wrong|wrong|wrong
const EN_SPELL = `accommodate|acommodate|accomodate|acomodate
achieve|acheive|achive|acheeve
across|accross|acros|accros
address|adress|addres|adresss
argument|arguement|argumant|arguemant
beginning|begining|beggining|beginnig
believe|beleive|belive|beleeve
business|buisness|bussiness|busness
calendar|calender|calandar|callendar
cemetery|cemetary|cematery|semetery
committee|comittee|commitee|committe
conscience|concience|conscence|consience
conscious|concious|consious|conscous
definitely|definately|definitly|defenitely
disappear|dissapear|disapear|dissappear
embarrass|embarass|embarras|embbarass
environment|enviroment|envirnment|enviornment
existence|existance|exsistence|existense
familiar|familar|fimiliar|familliar
February|Febuary|Febrary|Feburary
foreign|foriegn|forein|foreighn
government|goverment|govermant|govenment
grammar|grammer|gramar|grammmar
guarantee|guarentee|garantee|guarante
harass|harrass|harras|harrasss
immediately|immediatly|imediately|immedietly
independent|independant|indepedent|independint
knowledge|knowlege|knowledg|nowledge
library|libary|liberry|librery
maintenance|maintainance|maintenence|maintanance
millennium|millenium|milennium|millenniun
mischievous|mischievious|mischevous|mischivous
necessary|neccessary|necessery|neccesary
noticeable|noticable|noticible|notecable
occasion|occassion|ocasion|ocassion
occurred|occured|ocurred|occurrd
parliament|parliment|parlament|parlaiment
possession|posession|possesion|posesion
privilege|priviledge|privelege|privilige
pronunciation|pronounciation|pronunciaton|prononciation
publicly|publically|publicaly|publicley
receive|recieve|receeve|receve
recommend|reccommend|recomend|reccomend
referred|refered|referrd|reffered
relevant|relevent|revelant|relavent
rhythm|rythm|rhythym|rythym
schedule|schedual|scedule|shedule
separate|seperate|separete|seperete
successful|succesful|successfull|sucessful
surprise|suprise|surprize|surprice
tomorrow|tommorow|tomorow|tommorrow
truly|truely|truley|trully
until|untill|untile|untl
weird|wierd|weerd|wiered
which|wich|whitch|whihc
writing|writting|wrighting|writeing
vacuum|vaccum|vacum|vaccuum
questionnaire|questionaire|questionnair|questionairre
restaurant|restaraunt|resturant|restaurent
colleague|collegue|colleage|coleague
especially|especialy|expecially|espesially
exaggerate|exagerate|exxagerate|exaggarate
height|heighth|hieght|hight
interrupt|interupt|inturrupt|interrup
medieval|medievel|mideval|medeival
occurrence|occurence|occurrance|ocurrence
persistent|persistant|persistint|presistent
playwright|playwrite|playright|plaiwright
recede|receed|reccede|resede
siege|seige|seege|siedge
threshold|threshhold|treshold|threshould
twelfth|twelth|twelvth|twelfeth
unnecessary|unneccessary|unecessary|unnecesary
Wednesday|Wensday|Wednsday|Wedensday`;

// base|past simple|past participle
const EN_VERBS = `become|became|become
begin|began|begun
bite|bit|bitten
blow|blew|blown
break|broke|broken
bring|brought|brought
build|built|built
buy|bought|bought
catch|caught|caught
choose|chose|chosen
come|came|come
do|did|done
draw|drew|drawn
drink|drank|drunk
drive|drove|driven
eat|ate|eaten
fall|fell|fallen
feel|felt|felt
fight|fought|fought
find|found|found
fly|flew|flown
forget|forgot|forgotten
forgive|forgave|forgiven
freeze|froze|frozen
give|gave|given
go|went|gone
grow|grew|grown
hide|hid|hidden
hold|held|held
keep|kept|kept
know|knew|known
lead|led|led
leave|left|left
lend|lent|lent
lose|lost|lost
mean|meant|meant
meet|met|met
pay|paid|paid
ride|rode|ridden
ring|rang|rung
rise|rose|risen
run|ran|run
say|said|said
see|saw|seen
seek|sought|sought
sell|sold|sold
send|sent|sent
shake|shook|shaken
sing|sang|sung
sink|sank|sunk
sit|sat|sat
sleep|slept|slept
speak|spoke|spoken
spend|spent|spent
stand|stood|stood
steal|stole|stolen
sting|stung|stung
swear|swore|sworn
swim|swam|swum
take|took|taken
teach|taught|taught
tear|tore|torn
tell|told|told
think|thought|thought
throw|threw|thrown
understand|understood|understood
wake|woke|woken
wear|wore|worn
weep|wept|wept
win|won|won
write|wrote|written
bend|bent|bent
bleed|bled|bled
dig|dug|dug
feed|fed|fed
flee|fled|fled
slide|slid|slid
sweep|swept|swept
swing|swung|swung
tread|trod|trodden`;

// singular|plural|wrong|wrong|wrong
const EN_PLURALS = `child|children|childs|childrens|childes
mouse|mice|mouses|mices|meese
goose|geese|gooses|geeses|goosen
foot|feet|foots|feets|footen
tooth|teeth|tooths|teeths|toothes
man|men|mans|mens|manes
woman|women|womans|womens|womenes
ox|oxen|oxes|oxs|oxens
nucleus|nuclei|nucleuss|nucleis|nucleii
crisis|crises|crisises|crisiss|crisies
analysis|analyses|analysises|analysiss|analysies
thesis|theses|thesises|thesiss|thesies
phenomenon|phenomena|phenomenons|phenomenas|phenomenae
criterion|criteria|criterions|criterias|criteriae
bacterium|bacteria|bacteriums|bacterias|bacteriae
axis|axes|axises|axiss|axii
sheep|sheep|sheeps|sheepes|sheepen
deer|deer|deers|deeres|deeren
series|series|serieses|serie|seriess
species|species|specieses|specii|speciess
aircraft|aircraft|aircrafts|aircraftes|aircrafti
knife|knives|knifes|knifves|knive
wife|wives|wifes|wifves|wive
wolf|wolves|wolfs|wolfes|wolvs
half|halves|halfs|halfes|halvs
loaf|loaves|loafs|loafes|loavs
shelf|shelves|shelfs|shelfes|shelvs
potato|potatoes|potatos|potatoe|potatoess
tomato|tomatoes|tomatos|tomatoe|tomatoess
echo|echoes|echos|echoe|echoess
photo|photos|photoes|photoe|photose
piano|pianos|pianoes|pianoe|pianose
city|cities|citys|cityes|citis
baby|babies|babys|babyes|babis
day|days|daies|dayes|daes
box|boxes|boxs|boxen|boxies
church|churches|churchs|churchies|churchen
quiz|quizzes|quizes|quizs|quizies
life|lives|lifes|lifves|livs
louse|lice|louses|lices|leese
alumnus|alumni|alumnuses|alumnis|alumnii
oasis|oases|oasises|oasiss|oasies
diagnosis|diagnoses|diagnosises|diagnosiss|diagnosies`;

const EN_GROUPS = `lions|a pride
crows|a murder
wolves|a pack
bees|a swarm
cattle|a herd
geese on the ground|a gaggle
owls|a parliament
whales|a pod
puppies born together|a litter
ships|a fleet
hyenas|a cackle
flamingos|a flamboyance
jellyfish|a smack
kangaroos|a mob
monkeys|a troop
rhinos|a crash
zebras|a dazzle
ravens|an unkindness
larks|an exaltation
camels travelling together|a caravan
foxes|a skulk
cats|a clowder
ferrets|a business
giraffes|a tower
porcupines|a prickle
sharks|a shiver
toads|a knot
apes|a shrewdness`;

const EN_ROOTS = `anti-|against
auto-|self
bi-|two
bio-|life
chrono-|time
circum-|around
geo-|earth
hydro-|water
inter-|between
intra-|within
micro-|small
mis-|wrongly
mono-|one
multi-|many
neo-|new
omni-|all
post-|after
pre-|before
pseudo-|false
re-|again
semi-|half
sub-|under
super-|above or beyond
tele-|far
thermo-|heat
trans-|across
tri-|three
-ology|the study of
-phobia|an irrational fear of
-cide|killing
phil-|love
photo-|light
phon-|sound
-graph|writing or recording
-less|without
-ful|full of
mal-|bad or badly
bene-|good or well`;

function english() {
  const b = builder("english", TARGET_BIG);
  const { r, pick, sample, add, match } = b;
  const rows = s => s.trim().split("\n").map(l => l.split("|").map(x => x.trim()));
  const vocab = rows(EN_VOCAB), idioms = rows(EN_IDIOMS), syn = rows(EN_SYN), ant = rows(EN_ANT),
    phrasal = rows(EN_PHRASAL), spell = rows(EN_SPELL), verbs = rows(EN_VERBS), plurals = rows(EN_PLURALS),
    grp = rows(EN_GROUPS), roots = rows(EN_ROOTS);
  const q = s => "“" + s + "”";
  // pairs that are close enough in meaning that they must never sit in the same question
  const CLASH = [["quiet", "tranquil"], ["calm", "silent"], ["small", "slender"], ["thin", "tiny"], ["attack", "retreat"],
    ["loud", "soft"], ["hard", "simple"], ["mature", "foolish"], ["clever", "childish"], ["rough", "soft"], ["thick", "narrow"], ["broad", "thin"]];
  const clash = (a, b2) => CLASH.some(([x, y]) => (x === a && y === b2) || (x === b2 && y === a));
  // a random row, 3 other answers from the same list; stems is one function or several
  function gen(list, stems, xi, yi, extraOk) {
    xi = xi || 0; yi = yi === undefined ? 1 : yi;
    return () => {
      const row = pick(list), x = row[xi], y = row[yi];
      const others = list.filter(o => o !== row && o[yi] !== y && o[xi] !== x && !clash(x, o[yi]) && (!extraOk || extraOk(row, o)));
      if (others.length < 3) return false;
      const stem = Array.isArray(stems) ? pick(stems) : stems;
      return add(stem(x, y), [y], sample(others, 3).map(o => o[yi]));
    };
  }
  const gens = [];
  const push = (n, g) => { for (let i = 0; i < n; i++) gens.push(g); };

  // vocabulary
  push(3, gen(vocab, [w => "What does " + q(w) + " mean?", w => q(cap(w)) + " most nearly means:", w => "Choose the best definition of " + q(w) + "."]));
  push(3, gen(vocab, [d => "Which word means " + q(d) + "?", d => "Which word matches this definition: " + d + "?"], 1, 0));
  match(vocab);

  // idioms
  push(2, gen(idioms, [i => "What does the idiom " + q(i) + " mean?", i => "In everyday English, what does " + q(i) + " mean?"]));
  push(2, gen(idioms, [m => "Which idiom means " + q(m) + "?", m => "Which expression would you use to say " + q(m) + "?"], 1, 0));

  // complete the idiom (last word blanked)
  const tails = uniq(idioms.map(i => i[0].split(" ").pop()).filter(w => w.length >= 4));
  push(2, () => {
    const i = pick(idioms), words = i[0].split(" "), last = words.pop();
    if (last.length < 4 || words.length < 2) return false;
    const wrong = sample(tails.filter(t => t !== last), 3);
    return add("Complete the idiom: " + q(words.join(" ") + " ___"), [last], wrong);
  });

  // synonyms and antonyms
  gens.push(gen(syn, [w => "Which word is closest in meaning to " + q(w) + "?", w => "Which word is a synonym of " + q(w) + "?"]));
  gens.push(gen(syn, [w => "Which word is closest in meaning to " + q(w) + "?", w => "Which word is a synonym of " + q(w) + "?"], 1, 0));
  gens.push(gen(ant, [w => "What is the opposite of " + q(w) + "?", w => "Which word is an antonym of " + q(w) + "?"]));
  gens.push(gen(ant, [w => "What is the opposite of " + q(w) + "?", w => "Which word is an antonym of " + q(w) + "?"], 1, 0));

  // phrasal verbs
  gens.push(gen(phrasal, [p => "What does the phrasal verb " + q(p) + " mean?", p => "Which meaning fits " + q(p) + "?"]));
  gens.push(gen(phrasal, m => "Which phrasal verb means " + q(m) + "?", 1, 0));


  // spelling
  gens.push(() => { const s = pick(spell); return add(pick(["Which spelling is correct?", "Choose the correctly spelled word.", "Which word is spelled correctly?"]), [s[0]], s.slice(1)); });
  gens.push(() => {
    const s = pick(spell), ok = sample(spell.filter(o => o !== s), 3).map(o => o[0]);
    return add(pick(["Which word is spelled incorrectly?", "Spot the spelling mistake: which word is wrong?"]), [pick(s.slice(1))], ok);
  });

  // irregular verbs
  const ed = w => w + (w.endsWith("e") ? "d" : "ed");
  const wrongForms = (v, correct) => uniq([v[0], ed(v[0]), v[1], v[2], ed(v[1]), v[0] + "en", v[1] + "en"]).filter(w => w !== correct);
  const verbQ = (idx, stems) => () => {
    const v = pick(verbs), c = v[idx], w = wrongForms(v, c);
    if (w.length < 3) return false;
    return add(pick(stems)(v[0]), [c], sample(w, 3));
  };
  const SUBJ = [["I", "have"], ["you", "have"], ["we", "have"], ["they", "have"], ["she", "has"], ["he", "has"], ["my brother", "has"], ["our team", "has"]];
  const TIME = ["Yesterday", "Last week", "Two days ago", "Last night", "In 2019"];
  push(2, verbQ(1, [v => "What is the past tense of " + q(v) + "?", v => "Simple past of " + q(v) + ":",
    v => { const s = pick(SUBJ)[0]; return "Complete with " + q(v) + ": “" + pick(TIME) + ", " + s + " ___ …”"; }]));
  push(2, verbQ(2, [v => "What is the past participle of " + q(v) + "?",
    v => { const s = pick(SUBJ); return "Complete with " + q(v) + ": “" + cap(s[0]) + " " + s[1] + " already ___ …”"; },
    v => { const s = pick(SUBJ)[0]; return "Complete with " + q(v) + ": “By then, " + s + " had ___ …”"; }]));

  // plurals
  gens.push(() => { const p = pick(plurals); return add(pick(["What is the plural of " + q(p[0]) + "?", "Choose the correct plural of " + q(p[0]) + "."]), [p[1]], p.slice(2)); });

  // collective nouns (generic words like “a herd” fit many animals, so they are never offered as wrong answers)
  const GENERIC = ["a herd", "a troop", "a pack", "a swarm", "a pod", "a mob", "a litter"];
  gens.push(gen(grp, [a => "What is a group of " + a + " called?", a => "Fill the gap: " + q("___ of " + a)], 0, 1, (row, o) => !GENERIC.includes(o[1])));
  gens.push(gen(grp.filter(g => !GENERIC.includes(g[1])), n => cap(n) + " is a group of which animals?", 1, 0));

  // prefixes and suffixes
  const kind = a => a.startsWith("-") ? "suffix" : "prefix";
  gens.push(gen(roots, a => "What does the " + kind(a) + " " + q(a) + " mean?"));
  gens.push(gen(roots, m => "Which prefix or suffix means " + q(m) + "?", 1, 0));
  match(roots);

  b.fill(gens);
  return b.items;
}

/* ---------- categories (order = order on the setup screen) ---------- */
const CATS = [
  { id: "science", name: "Science", color: "#34c759", build: science, icon: '<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4A1.5 1.5 0 0 0 19 19l-5-10V3"/><path d="M7.5 15h9"/>' },
  { id: "tech", name: "Tech", color: "#5856d6", build: tech, icon: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>' },
  { id: "ai", name: "AI", color: "#af52de", build: ai, icon: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>' },
  { id: "math", name: "Math", color: "#007aff", build: math, icon: '<path d="M4.5 7.5h6M7.5 4.5v6M13.5 7.5h6M4.5 16.5l5 0M14 14l5 5M19 14l-5 5"/>' },
  { id: "space", name: "Space", color: "#6e6ae8", build: space, icon: '<circle cx="12" cy="12" r="5"/><path d="M5.2 15.6C2.6 17.8 2 19.6 3.6 20.1c2.4.7 8.3-1.8 12.6-5.5s6.6-7.6 4.2-8.4c-.9-.3-2.3 0-4 .8"/>' },
  { id: "psychology", name: "Psychology", color: "#ff2d55", build: psychology, icon: '<path d="M12 4v16M6.5 6.5v3.5a5.5 5.5 0 0 0 11 0V6.5"/><path d="M9 20h6"/>' },
  { id: "medicine", name: "Medicine", color: "#ff3b30", build: medicine, icon: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z"/>' },
  { id: "neuroscience", name: "Neuroscience", color: "#ff9500", build: neuroscience, icon: '<circle cx="12" cy="11" r="3"/><path d="M12 8V3M14.6 12.5l4.9 2.8M9.4 12.5l-4.9 2.8M12 14v7M12 3l-2.5-1M12 3l2.5-1M19.5 15.3l.5 2.6M4.5 15.3l-.5 2.6"/>' },
  { id: "sports", name: "Sports", color: "#30b0c7", build: sports, icon: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 2.6 3 14.4 0 17M12 3.5c-3 2.6-3 14.4 0 17"/>' },
  { id: "history", name: "History", color: "#a2845e", build: history, icon: '<path d="M3.5 20.5h17M5 10h14M12 3.5l8 5H4zM7 10v8M12 10v8M17 10v8"/>' },
  { id: "arts", name: "Arts", color: "#ffcc00", build: arts, icon: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 2-2s-1-1.4-1-2.4 1-1.6 2-1.6h1.8a3.7 3.7 0 0 0 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5z"/><circle cx="7.8" cy="11" r="1.1"/><circle cx="10.5" cy="7.3" r="1.1"/><circle cx="15" cy="7.6" r="1.1"/>' },
  { id: "engineering", name: "Engineering", color: "#64d2ff", build: engineering, icon: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>' },
  { id: "uae-culture", name: "UAE Culture", color: "#d4a373", build: uaeCulture, icon: '<path d="M12 2.5v3M10 21.5V9.5l2-4 2 4v12M7 21.5v-7l3-1.5M17 21.5v-7l-3-1.5M5 21.5h14"/>' },
  { id: "uae-immigration", name: "UAE Immigration Law", color: "#66d4cf", build: uaeImmigration, icon: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10.5" r="3"/><path d="M9 16.5h6"/>' },
  { id: "uae-hr", name: "UAE HR Policies", color: "#bf5af2", build: uaeHR, icon: '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5v-2A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M3.5 12.5h17"/>' },
  { id: "uae-labour", name: "UAE Labour Law", color: "#3ddbd9", build: uaeLabour, icon: '<path d="M12 3.5v17M7.5 20.5h9M4.5 7h15M12 5l-7.5 2M12 5l7.5 2M4.5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19.5 7l-2.5 6a2.5 2.5 0 0 0 5 0z"/>' },
  { id: "uae-road", name: "UAE Road Laws", color: "#f5a623", build: uaeRoad, icon: '<rect x="8" y="2.5" width="8" height="15" rx="3"/><circle cx="12" cy="6.5" r="1.3"/><circle cx="12" cy="10" r="1.3"/><circle cx="12" cy="13.5" r="1.3"/><path d="M12 17.5v4"/>' },
  { id: "rta-license", name: "RTA Driving License", color: "#00a86b", build: rtaLicense, icon: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M3.8 10.5h6.3M13.9 10.5h6.3M12 14v6.5"/>' },
  { id: "dha-license", name: "DHA License", color: "#ff6482", build: dhaLicense, icon: '<path d="M6 3.5v5a4 4 0 0 0 8 0v-5"/><path d="M10 12.5v2a4.5 4.5 0 0 0 9 0v-2"/><circle cx="19" cy="10.5" r="2"/>' },
  { id: "english", name: "English", color: "#e8b4ff", build: english, icon: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5z"/><path d="M6.5 8h2.5M15 8h2.5M6.5 11h2.5M15 11h2.5"/>' }
];

let cache = null;
function buildAll() {
  if (cache) return cache;
  cache = [];
  CATS.forEach(c => { cache = cache.concat(c.build()); });
  return cache;
}

window.HereImBank = { cats: CATS, build: buildAll, target: TARGET };
})();
