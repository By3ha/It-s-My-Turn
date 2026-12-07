/* Here I am — question bank
   30,030 questions (2,730 per category × 11 categories), built when the page loads from:
   - hand-written questions (the witty and tricky ones)
   - fact tables asked in both directions (“Who painted X?” / “Which of these did Y paint?”)
   - “which pair is correctly matched?” questions built from the same fact tables
   - generators for maths, binary/hex, years, and “which of these…” sets
   A seeded random generator makes the bank identical on every device, so question ids stay stable. */
(function () {
"use strict";
const TARGET = 2730;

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

function builder(cat) {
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
    while (items.length < TARGET && fails.some(f => f < 400)) {
      const k = i++ % gens.length;
      if (fails[k] >= 400) continue;
      if (gens[k]()) fails[k] = 0; else fails[k]++;
    }
    if (items.length > TARGET) items.length = TARGET;
  }
  return { r, ri, pick, sample, add, hw, pairs, both, match, nearNums, wrongNums, years, centuries, most, order, groups, fill, items };
}

/* =====================================================================
   SCIENCE
   ===================================================================== */
const ELEMENTS = ("H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Fr Francium,Ra Radium,Ac Actinium,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium,Bk Berkelium,Cf Californium,Es Einsteinium,Fm Fermium,Md Mendelevium,No Nobelium,Lr Lawrencium,Rf Rutherfordium,Db Dubnium,Sg Seaborgium,Bh Bohrium,Hs Hassium,Mt Meitnerium,Ds Darmstadtium,Rg Roentgenium,Cn Copernicium,Nh Nihonium,Fl Flerovium,Mc Moscovium,Lv Livermorium,Ts Tennessine,Og Oganesson")
  .split(",").map((s, i) => { const p = s.split(" "); return { sym: p[0], name: p[1], z: i + 1 }; });

function science() {
  const b = builder("science");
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
  const b = builder("tech");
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
  const b = builder("ai");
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
  const b = builder("math");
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
  const b = builder("space");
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
  const b = builder("psychology");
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
  const b = builder("medicine");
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
  const b = builder("neuroscience");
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
  const b = builder("sports");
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
  const b = builder("history");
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
  const b = builder("arts");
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
  { id: "arts", name: "Arts", color: "#ffcc00", build: arts, icon: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 2-2s-1-1.4-1-2.4 1-1.6 2-1.6h1.8a3.7 3.7 0 0 0 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5z"/><circle cx="7.8" cy="11" r="1.1"/><circle cx="10.5" cy="7.3" r="1.1"/><circle cx="15" cy="7.6" r="1.1"/>' }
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
