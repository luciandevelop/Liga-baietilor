// ══════════════════════════════════════════════════════════════════
// ⚽ SCORURI LIVE AUTOMATE — sursa: fluxul public ESPN (gratuit, fără
// cont, fără cheie). LOGICĂ PURĂ: fără fetch, fără Firestore — testabilă
// izolat pe date de probă.
//
//   leagueSlugsFor(match)          → ce ligi ESPN să întrebăm pentru meci
//   normalizeEvent(espnEvent, lg)  → forma noastră (scor, minut, marcatori…)
//   findBestEvent(match, events)   → legarea meci ↔ eveniment ESPN
//   mapStatus(statusObj)           → codurile folosite deja de aplicație
//                                     (1H, HT, 2H, ET, BT, P, FT, AET, PEN…)
// ══════════════════════════════════════════════════════════════════

// ── Competiția din aplicație → liga ESPN. Unde nu știm sigur, căutăm în
// toate ligile de mai jos (FALLBACK), doar la legare, nu la fiecare tic. ──
export const LEAGUE_BY_COMPETITION = {
  "english-premier-league": ["eng.1"],
  "la-liga": ["esp.1"],
  "serie-a": ["ita.1"],
  "bundesliga": ["ger.1"],
  "ligue-1": ["fra.1"],
  "superliga": ["rou.1"],
  "uefa-champions-league": ["uefa.champions"],
  "uefa-europa-league": ["uefa.europa"],
  "uefa-conference-league": ["uefa.europa.conf"],
  "uefa-nations-league": ["uefa.nations"],
  "eredivisie": ["ned.1"],
  "primeira-liga": ["por.1"],
  "efl-cup": ["eng.league_cup"],
  "coppa-italia": ["ita.coppa_italia"],
  "supercoppa-italiana": ["ita.super_cup"],
  "scottish-premiership": ["sco.1"],
  "belgian-pro-league": ["bel.1"],
  "fifa-club-world-cup": ["fifa.cwc"],
  "super-league-1": ["gre.1"],
};

// După nume (pentru meciurile importate fără competitionId).
const LEAGUE_BY_NAME = [
  [/premier league/, ["eng.1"]],
  [/laliga|la liga/, ["esp.1"]],
  [/supercoppa|supercupa italiei/, ["ita.super_cup"]],
  [/coppa italia|cupa italiei/, ["ita.coppa_italia"]],
  [/serie a/, ["ita.1"]],
  [/dfb|cupa germaniei/, ["ger.dfb_pokal"]],
  [/bundesliga/, ["ger.1"]],
  [/ligue 1/, ["fra.1"]],
  [/superliga|liga 1/, ["rou.1"]],
  [/champions/, ["uefa.champions"]],
  [/conference/, ["uefa.europa.conf"]],
  [/europa/, ["uefa.europa"]],
  [/nations|liga natiunilor/, ["uefa.nations"]],
  [/eredivisie/, ["ned.1"]],
  [/portugal|primeira/, ["por.1"]],
  [/efl|carabao|league cup/, ["eng.league_cup"]],
  [/fa cup/, ["eng.fa"]],
  [/grec|greece|greek/, ["gre.1"]],
  [/copa del rey|cupa regelui/, ["esp.copa_del_rey"]],
  [/scot|spfl/, ["sco.1"]],
  [/jupiler|pro league|belg/, ["bel.1"]],
  [/preliminari|calificari|world cup qual|cm 20/, ["fifa.worldq.uefa"]],
  [/amical|friendly/, ["fifa.friendly"]],
];

export const FALLBACK_LEAGUES = [
  "eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "uefa.champions", "uefa.europa", "uefa.europa.conf",
  "uefa.nations", "rou.1", "ned.1", "por.1", "eng.league_cup", "eng.fa", "ita.coppa_italia",
  "ita.super_cup", "ger.dfb_pokal", "esp.copa_del_rey", "sco.1", "bel.1", "fifa.worldq.uefa", "fifa.friendly",
];

// Competiții pe care ESPN NU le are la zi (verificat pe date reale,
// dec. 2026): rămân pe varianta manuală, nu le mai căutăm deloc.
export const UNSUPPORTED_COMPETITIONS = ["superliga", "cupa-romaniei", "liga-2-romania", "taca-da-liga", "supercupa-turciei"];

export function leagueSlugsFor(match) {
  if (UNSUPPORTED_COMPETITIONS.includes(match?.competitionId)) return [];
  if (!match?.competitionId && /superliga|liga 1 romania|cupa romaniei/.test(plain(match?.competitionName || ""))) return [];
  if (match?.competitionId && LEAGUE_BY_COMPETITION[match.competitionId]) return LEAGUE_BY_COMPETITION[match.competitionId];
  const n = plain(match?.competitionName || "");
  for (const [re, slugs] of LEAGUE_BY_NAME) if (re.test(n)) return slugs;
  return FALLBACK_LEAGUES;
}

// ── Normalizare text: fără diacritice, fără litere speciale, minuscule ──
const SPECIAL = { ø: "o", å: "a", æ: "ae", œ: "oe", ł: "l", đ: "d", ð: "d", þ: "th", ß: "ss", ı: "i" };
export function plain(s) {
  return String(s || "").toLowerCase().replace(/[øåæœłđðþßı]/g, (c) => SPECIAL[c] || c)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

// Cuvinte care nu deosebesc o echipă de alta.
const STOP = new Set(["fc", "cf", "ac", "as", "sc", "afc", "cd", "ud", "sd", "rc", "rcd", "ss", "ssc", "club", "de", "the",
  "sk", "fk", "nk", "bk", "if", "sv", "vfb", "vfl", "tsg", "1", "calcio", "football", "futbol", "cfc", "csc", "acs", "csm", "fcv"]);
// Cuvinte prea comune ca să lege singure două echipe.
const WEAK = new Set(["real", "united", "city", "athletic", "atletico", "sporting", "inter", "dinamo", "dynamo", "union",
  "borussia", "olympique", "racing", "universitatea", "red", "star", "saint", "st", "rapid", "young", "boys"]);

// ── Echivalențe EXPLICITE: numele din aplicație (RO / scurt) → numele ESPN.
// Cheia și valorile sunt deja „plain”. Se adaugă aici orice caz nou. ──
const ALIASES = {
  // naționale
  anglia: ["england"], croatia: ["croatia"], "tara galilor": ["wales"], germania: ["germany"], franta: ["france"],
  spania: ["spain"], italia: ["italy"], olanda: ["netherlands", "holland"], "tarile de jos": ["netherlands", "holland"],
  belgia: ["belgium"], elvetia: ["switzerland"], polonia: ["poland"], suedia: ["sweden"], norvegia: ["norway"],
  danemarca: ["denmark"], grecia: ["greece"], turcia: ["turkey", "turkiye"], "bosnia si hertegovina": ["bosnia herzegovina", "bosnia and herzegovina"],
  bosnia: ["bosnia herzegovina", "bosnia and herzegovina"], romania: ["romania"], portugalia: ["portugal"], scotia: ["scotland"],
  irlanda: ["republic of ireland", "ireland"], "irlanda de nord": ["northern ireland"], ungaria: ["hungary"], cehia: ["czechia", "czech republic"],
  slovacia: ["slovakia"], slovenia: ["slovenia"], ucraina: ["ukraine"], "macedonia de nord": ["north macedonia"], muntenegru: ["montenegro"],
  azerbaidjan: ["azerbaijan"], cipru: ["cyprus"], islanda: ["iceland"], finlanda: ["finland"], letonia: ["latvia"],
  lituania: ["lithuania"], luxemburg: ["luxembourg"], "insulele feroe": ["faroe islands"], kazahstan: ["kazakhstan"],
  bulgaria: ["bulgaria"], serbia: ["serbia"], austria: ["austria"], albania: ["albania"], georgia: ["georgia"],
  armenia: ["armenia"], moldova: ["moldova"], israel: ["israel"], estonia: ["estonia"], brazilia: ["brazil"],
  argentina: ["argentina"], maroc: ["morocco"], japonia: ["japan"], "statele unite": ["united states", "usa"], mexic: ["mexico"],
  // cluburi cu nume diferite
  inter: ["internazionale", "inter milan"], milan: ["ac milan"], roma: ["as roma"], psg: ["paris saint germain"],
  bayern: ["bayern munich", "bayern munchen"], "bayern munchen": ["bayern munich"], dortmund: ["borussia dortmund"],
  leverkusen: ["bayer leverkusen"], frankfurt: ["eintracht frankfurt"], koln: ["cologne", "fc cologne"], "fc koln": ["cologne", "fc cologne"],
  "borussia monchengladbach": ["monchengladbach", "borussia mgladbach"], gladbach: ["monchengladbach"], mainz: ["mainz 05", "mainz"],
  stuttgart: ["vfb stuttgart", "stuttgart"], leipzig: ["rb leipzig"], hoffenheim: ["tsg hoffenheim", "hoffenheim"],
  "athletic bilbao": ["athletic club"], bilbao: ["athletic club"], betis: ["real betis"], celta: ["celta vigo"], "celta vigo": ["celta vigo"],
  "racing santander": ["racing santander"], "atletico madrid": ["atletico madrid"], atletico: ["atletico madrid"],
  sporting: ["sporting cp", "sporting lisbon"], porto: ["fc porto"], braga: ["sc braga", "braga"], benfica: ["benfica"],
  tottenham: ["tottenham hotspur"], spurs: ["tottenham hotspur"], brighton: ["brighton hove albion", "brighton"],
  newcastle: ["newcastle united"], wolves: ["wolverhampton wanderers"], forest: ["nottingham forest"], "west ham": ["west ham united"],
  leeds: ["leeds united"], ipswich: ["ipswich town"], hull: ["hull city"], coventry: ["coventry city"], leicester: ["leicester city"],
  "man utd": ["manchester united"], "man city": ["manchester city"],
  psv: ["psv eindhoven", "psv"], nec: ["nec nijmegen", "nec"], az: ["az alkmaar"], feyenoord: ["feyenoord"],
  "steaua rosie belgrad": ["red star belgrade", "crvena zvezda"], "steaua rosie": ["red star belgrade", "crvena zvezda"],
  "fc copenhagen": ["fc copenhagen", "copenhagen", "kobenhavn", "fc kobenhavn"], copenhaga: ["fc copenhagen", "copenhagen", "kobenhavn", "fc kobenhavn"],
  copenhagen: ["fc copenhagen", "kobenhavn", "fc kobenhavn"], shakhtar: ["shakhtar donetsk"],
  "bodo glimt": ["bodo glimt"], besiktas: ["besiktas"], fenerbahce: ["fenerbahce"], galatasaray: ["galatasaray"],
  "union sg": ["union st gilloise", "union saint gilloise", "royale union saint gilloise"], standard: ["standard liege"],
  "club brugge": ["club brugge"], brugge: ["club brugge"], celtic: ["celtic"], rangers: ["rangers"],
  sabah: ["sabah fk", "sabah"], olympiacos: ["olympiacos"], kairat: ["kairat almaty", "kairat"],
  fcsb: ["fcsb", "steaua bucuresti"], "cfr cluj": ["cfr cluj"], "u cluj": ["universitatea cluj"], "universitatea cluj": ["universitatea cluj"],
  "universitatea craiova": ["universitatea craiova", "cs universitatea craiova", "craiova"], craiova: ["universitatea craiova"],
  "dinamo bucuresti": ["dinamo bucuresti", "dinamo bucharest"], "rapid bucuresti": ["rapid bucuresti", "rapid bucharest"],
  "farul constanta": ["farul constanta"], "petrolul ploiesti": ["petrolul ploiesti", "petrolul"], "corvinul hunedoara": ["corvinul hunedoara", "corvinul"],
  "fc arges": ["fc arges", "arges pitesti"], sepsi: ["sepsi osk", "sepsi"],
};

function tokens(name) { return plain(name).split(" ").filter((t) => t && !STOP.has(t)); }
function core(name) { return tokens(name).join(" "); }

// Toate formele „canonice” sub care poate apărea numele nostru.
function forms(name) {
  const p = plain(name);
  const c = core(name);
  const out = new Set([p, c]);
  for (const k of [p, c]) (ALIASES[k] || []).forEach((a) => { out.add(a); out.add(core(a)); });
  return [...out].filter(Boolean);
}

// ── Cât de sigur e că echipa noastră (ours) e echipa ESPN (team)?
// 3 = identic / echivalență explicită; 2 = una o conține pe cealaltă;
// 1 = au un cuvânt distinctiv comun; 0 = nu. ──
export function teamScore(ours, team) {
  const espnNames = [team?.displayName, team?.shortDisplayName, team?.name, team?.location].filter(Boolean);
  let best = 0;
  for (const f of forms(ours)) {
    const fTok = f.split(" ").filter((t) => t && !STOP.has(t));
    for (const en of espnNames) {
      const e = core(en), ep = plain(en);
      if (!e) continue;
      if (f === e || f === ep) return 3;
      if ((f.length >= 4 && (e.includes(f) || ep.includes(f))) || (e.length >= 4 && f.includes(e))) best = Math.max(best, 2);
      const eTok = new Set(e.split(" "));
      if (fTok.some((t) => t.length >= 4 && !WEAK.has(t) && eTok.has(t))) best = Math.max(best, 1);
    }
  }
  return best;
}

// ── Legarea: alegem evenimentul cu cel mai bun scor; refuzăm dacă nu e
// clar (ambele echipe trebuie recunoscute, iar al doilea candidat nu are
// voie să fie la fel de bun). Ora contează doar ca departajare + limită. ──
export function findBestEvent(match, events) {
  const kickoffMs = match.kickoffAtMs ?? null;
  const scored = [];
  for (const ev of events || []) {
    const comp = ev?.competitions?.[0];
    const home = comp?.competitors?.find((c) => c.homeAway === "home");
    const away = comp?.competitors?.find((c) => c.homeAway === "away");
    if (!home || !away) continue;
    const evMs = Date.parse(ev.date || comp.date || "");
    if (kickoffMs && Number.isFinite(evMs) && Math.abs(evMs - kickoffMs) > 6 * 3600e3) continue;
    const straight = [teamScore(match.homeTeam, home.team), teamScore(match.awayTeam, away.team)];
    const swapped = [teamScore(match.homeTeam, away.team), teamScore(match.awayTeam, home.team)];
    const useSwap = Math.min(...swapped) > Math.min(...straight) || (Math.min(...swapped) === Math.min(...straight) && swapped[0] + swapped[1] > straight[0] + straight[1]);
    const [a, b] = useSwap ? swapped : straight;
    const diffMin = kickoffMs && Number.isFinite(evMs) ? Math.abs(evMs - kickoffMs) / 60000 : null;
    if (a === 0 || b === 0) {
      // Doar o echipă recunoscută: acceptăm DOAR dacă e recunoscută sigur
      // (nume identic / echivalență) și ora de start e aceeași (±20 min).
      // O echipă nu joacă de două ori în aceeași zi, deci nu poate fi alt meci.
      if (Math.max(a, b) < 3 || diffMin === null || diffMin > 20) continue;
      scored.push({ ev, swapped: useSwap, score: 3 + 0.5, minTeam: 2, oneSide: true });
      continue;
    }
    const timeBonus = diffMin !== null ? Math.max(0, 1 - diffMin / 180) : 0;
    scored.push({ ev, swapped: useSwap, score: a + b + timeBonus, minTeam: Math.min(a, b) });
  }
  if (!scored.length) return { status: "unmatched" };
  scored.sort((x, y) => y.score - x.score);
  const top = scored[0];
  if (scored[1] && scored[1].score >= top.score - 0.5) {
    return { status: "ambiguous", candidates: scored.slice(0, 4).map((s) => s.ev.id) };
  }
  // un singur cuvânt comun pe ambele părți, fără oră apropiată = prea slab
  if (top.minTeam < 2 && top.score < 3.5) return { status: "weak", candidates: [top.ev.id] };
  return { status: "matched", event: top.ev, swapped: top.swapped };
}

// ── Starea ESPN → codurile aplicației (aceleași ca la vechiul API, deja
// folosite de getDisplayMatchState: 1H HT 2H ET BT P | FT AET PEN). ──
export function mapStatus(status) {
  const t = status?.type || {};
  const name = String(t.name || "").toUpperCase();
  const state = t.state || "pre";
  if (/POSTPONED/.test(name)) return "PST";
  if (/CANCEL/.test(name)) return "CANC";
  if (/ABANDON/.test(name)) return "ABD";
  if (/SUSPEND/.test(name)) return "SUSP";
  if (state === "pre") return "NS";
  if (state === "post") {
    if (/PEN|SHOOTOUT/.test(name)) return "PEN";
    if (/AET|EXTRA|OVERTIME/.test(name)) return "AET";
    return "FT";
  }
  if (/SHOOTOUT|PENALT/.test(name)) return "P";
  if (/HALFTIME/.test(name)) return (status.period || 0) > 2 ? "BT" : "HT";
  if (/END_OF_REGULATION|END_REGULATION/.test(name)) return "BT";
  if (/EXTRA|OVERTIME/.test(name)) return "ET";
  if (/FIRST_HALF/.test(name)) return "1H";
  if (/SECOND_HALF/.test(name)) return "2H";
  const p = status.period || 0;
  return p >= 3 ? "ET" : p === 2 ? "2H" : "1H";
}

// „67'” → 67 ; „45'+2'” → 45 (+2 separat) ; „HT” → null
export function parseClock(display) {
  const m = String(display || "").match(/^(\d+)'?(?:\s*\+\s*(\d+))?/);
  if (!m) return { minute: null, extra: null };
  return { minute: Number(m[1]), extra: m[2] ? Number(m[2]) : null };
}

const statNum = (competitor, name) => {
  const s = (competitor?.statistics || []).find((x) => x.name === name);
  const n = Number(s?.displayValue);
  return Number.isFinite(n) ? n : null;
};

// ── Un eveniment ESPN → forma noastră, orientat ca în aplicație
// (swapped = la ESPN gazdele sunt invers decât la noi). ──
export function normalizeEvent(ev, league, swapped = false) {
  const comp = ev.competitions?.[0] || {};
  const espnHome = comp.competitors?.find((c) => c.homeAway === "home") || {};
  const espnAway = comp.competitors?.find((c) => c.homeAway === "away") || {};
  const ourHome = swapped ? espnAway : espnHome;
  const ourAway = swapped ? espnHome : espnAway;
  const sideOf = (teamId) => (String(teamId) === String(ourHome.team?.id) ? "home" : String(teamId) === String(ourAway.team?.id) ? "away" : null);
  const status = ev.status || comp.status || {};
  const code = mapStatus(status);
  const { minute, extra } = parseClock(status.displayClock);
  const num = (x) => (x === undefined || x === null || x === "" ? null : Number(x));

  // Loviturile de departajare (shootout) NU sunt goluri/cartonașe — le
  // ignorăm complet. Tipul se ia din steagurile ESPN + text exact
  // („Penalty - Scored” conține „red”, deci nu căutăm litere la întâmplare).
  const details = comp.details || [];
  const events = details.filter((d) => !d.shootout).map((d) => {
    const txt = String(d.type?.text || "").toLowerCase();
    const type = d.redCard || /\bred card\b|second yellow/.test(txt) ? "red"
      : d.yellowCard || /\byellow card\b/.test(txt) ? "yellow"
      : d.scoringPlay || /\bgoal\b/.test(txt) ? "goal" : null;
    if (!type) return null;
    const clock = parseClock(d.clock?.displayValue);
    const player = d.athletesInvolved?.[0]?.displayName || null;
    const side = sideOf(d.team?.id);
    return {
      id: `${ev.id}_${type}_${d.clock?.value ?? clock.minute}_${d.athletesInvolved?.[0]?.id || player || side}`,
      type, team: side, minute: clock.minute, extraMinute: clock.extra, minuteLabel: d.clock?.displayValue || null,
      player, ownGoal: !!d.ownGoal, penalty: !!d.penaltyKick,
    };
  }).filter(Boolean);

  // ── Noi punctăm DOAR cele 90 de minute (cu adaosul reprizei a 2-a).
  // Prelungirile (minutul 91–120) și penaltiurile NU contează: din clipa
  // în care s-a terminat timpul regulamentar, meciul e „Final” pentru noi,
  // cu scorul, golurile și cartonașele de până în minutul 90+. ──
  const afterRegulation = ["BT", "ET", "P", "AET", "PEN"].includes(code);
  const inRegulation = (e) => e.minute == null || e.minute <= 90;
  const regEvents = events.filter(inRegulation);
  const etGoals = (side) => events.filter((e) => e.type === "goal" && e.team === side && !inRegulation(e)).length;
  // Cornerele vin de la ESPN doar ca total pe meci (cu prelungiri cu tot);
  // dacă s-au jucat prelungiri, liveSync păstrează ultima citire din 90'.
  const extraTimePlayed = afterRegulation && code !== "BT" && (["ET", "AET"].includes(code) || (minute ?? 0) > 90 || events.some((e) => !inRegulation(e)));
  const count = (type, side) => regEvents.filter((e) => e.type === type && e.team === side).length;
  const total = (c) => (code === "NS" ? null : num(c.score));
  const sA = total(ourHome);
  const sB = total(ourAway);
  return {
    eventId: String(ev.id), league, swapped: !!swapped,
    espnHome: ourHome.team?.displayName || null, espnAway: ourAway.team?.displayName || null,
    state: status.type?.state || "pre", statusName: status.type?.name || null,
    status: afterRegulation ? "FT" : code, espnStatus: code, afterRegulation, extraTimePlayed,
    clock: afterRegulation ? "90'" : status.displayClock || null,
    minute: afterRegulation ? 90 : minute, extraMinute: afterRegulation ? null : extra,
    scoreA: sA == null ? null : afterRegulation ? sA - etGoals("home") : sA,
    scoreB: sB == null ? null : afterRegulation ? sB - etGoals("away") : sB,
    events: regEvents,
    corners: { home: statNum(ourHome, "wonCorners"), away: statNum(ourAway, "wonCorners") },
    yellow: { home: count("yellow", "home"), away: count("yellow", "away") },
    red: { home: count("red", "home"), away: count("red", "away") },
    kickoffIso: ev.date || null,
  };
}

// ── Cartonașe după regula noastră: galben = 1, roșu direct = 2, al doilea
// galben (roșu după un galben) = încă 1. Pe jucător, ca să nu conteze dacă
// ESPN trimite la al doilea galben și „Yellow Card”, și „Red Card”. ──
export function appCardsTotal(events) {
  const byPlayer = new Map();
  let total = 0;
  for (const e of [...(events || [])].sort((a, b) => (a.minute ?? 0) - (b.minute ?? 0))) {
    if (e.type !== "yellow" && e.type !== "red") continue;
    const key = `${e.team}|${e.player || e.id}`;
    const p = byPlayer.get(key) || { y: 0 };
    if (e.type === "yellow") { if (p.y < 2) { p.y++; total++; } }
    else { total += p.y >= 2 ? 0 : p.y === 1 ? 1 : 2; p.y = 2; }
    byPlayer.set(key, p);
  }
  return total;
}

// Ziua ESPN (YYYYMMDD) a unui meci. ESPN grupează pe zile după ora SUA;
// meciurile noastre (13:00–23:00 la București = 11:00–21:00 UTC) cad mereu
// în aceeași zi și acolo, deci ajunge ziua UTC.
export function espnDateFor(kickoffMs) {
  const d = new Date(kickoffMs);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}
