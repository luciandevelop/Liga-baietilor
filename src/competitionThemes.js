// ── Competition Theme System v2 ──────────────────────────────────────
// Cheile sunt EXACT slug-urile din src/assets/competitions — nicio
// schimbare de slug, nicio atingere a lookup.js.
//
// Fiecare temă:
//   primaryColor      — accent principal (linie sus, border, glow, badge text)
//   secondaryColor    — accent secundar (gradient, detalii)
//   accentColor       — un al treilea ton, distinctiv, din identitatea
//                       reală a competiției (ex. auriul UCL, negrul
//                       Bundesligii, bleumarinul Ligue 1, culorile
//                       drapelului pentru SuperLiga) — asta separă
//                       vizual competițiile care altfel ar cădea în
//                       aceeași "familie" de culoare (ex. albastru)
//   borderColor       — conturul cardului (derivat din primary, opac redus)
//   glowColor         — culoare pentru glow-ul discret din spatele cardului
//   backgroundGradient — gradient foarte transparent, sugestie de fundal
//   badgeBackground / badgeTextColor — eticheta cu numele competiției
//   pattern           — 'geometric' (competiții UEFA/FIFA — linii+stadion)
//                       sau 'diagonal' (campionate naționale) — folosit
//                       de card pentru un micro-pattern discret de fundal
export const COMPETITION_THEMES = {
  "uefa-champions-league": {
    name: "Champions League",
    primaryColor: "#0C2AAB",
    secondaryColor: "#5B7FFF",
    accentColor: "#F4C430",
    borderColor: "rgba(12,42,171,0.4)",
    glowColor: "rgba(12,42,171,0.35)",
    backgroundGradient: "linear-gradient(135deg, rgba(12,42,171,0.20), rgba(244,196,48,0.03))",
    badgeBackground: "rgba(12,42,171,0.18)",
    badgeTextColor: "#8CA3FF",
    pattern: "geometric",
  },
  "uefa-europa-league": {
    name: "Europa League",
    primaryColor: "#F0930C",
    secondaryColor: "#FFC857",
    accentColor: "#4A3AFF",
    borderColor: "rgba(240,147,12,0.4)",
    glowColor: "rgba(240,147,12,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(240,147,12,0.18), rgba(74,58,255,0.04))",
    badgeBackground: "rgba(240,147,12,0.18)",
    badgeTextColor: "#FFB84D",
    pattern: "geometric",
  },
  "uefa-conference-league": {
    name: "Conference League",
    primaryColor: "#00D46A",
    secondaryColor: "#6FFFB0",
    accentColor: "#003D2E",
    borderColor: "rgba(0,212,106,0.4)",
    glowColor: "rgba(0,212,106,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(0,212,106,0.18), rgba(0,61,46,0.05))",
    badgeBackground: "rgba(0,212,106,0.18)",
    badgeTextColor: "#5CFFA8",
    pattern: "geometric",
  },
  // ── UEFA Nations League — competiție între echipe NAȚIONALE, nu
  // cluburi. Cerut explicit: fundal predominant alb/foarte deschis (opacități
  // mult mai mici decât restul temelor — 0.06/0.02 față de 0.18/0.05 uzual),
  // identitate vizuală distinctă de fotbalul de club. Bleumarin + roșu —
  // cele două culori care apar cel mai des în steagurile echipelor din
  // etapa asta (România, Danemarca, Elveția, Turcia, Polonia, Croația —
  // roșu; majoritatea — nuanțe de albastru), nu culorile oficiale de
  // brand UEFA. Pattern "geometric", ca restul competițiilor UEFA/FIFA.
  "uefa-nations-league": {
    name: "UEFA Nations League",
    primaryColor: "#1A2B6D",
    secondaryColor: "#5B8DEF",
    accentColor: "#E63946",
    borderColor: "rgba(26,43,109,0.25)",
    glowColor: "rgba(26,43,109,0.18)",
    backgroundGradient: "linear-gradient(135deg, rgba(26,43,109,0.06), rgba(230,57,70,0.02))",
    badgeBackground: "rgba(26,43,109,0.12)",
    badgeTextColor: "#5B8DEF",
    pattern: "geometric",
  },
  "fifa-club-world-cup": {
    name: "Club World Cup",
    primaryColor: "#00B8A9",
    secondaryColor: "#FFD23F",
    accentColor: "#6A00F4",
    borderColor: "rgba(0,184,169,0.4)",
    glowColor: "rgba(0,184,169,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(0,184,169,0.18), rgba(106,0,244,0.05))",
    badgeBackground: "rgba(0,184,169,0.18)",
    badgeTextColor: "#5CE8DA",
    pattern: "geometric",
  },
  "english-premier-league": {
    name: "Premier League",
    primaryColor: "#3D195B",
    secondaryColor: "#E90052",
    accentColor: "#04F5FF",
    borderColor: "rgba(61,25,91,0.45)",
    glowColor: "rgba(233,0,82,0.28)",
    backgroundGradient: "linear-gradient(135deg, rgba(61,25,91,0.22), rgba(233,0,82,0.04))",
    badgeBackground: "rgba(61,25,91,0.22)",
    badgeTextColor: "#C48CFF",
    pattern: "diagonal",
  },
  "efl-cup": {
    name: "EFL Cup",
    primaryColor: "#003C7E",
    secondaryColor: "#D91E36",
    accentColor: "#FFB81C",
    borderColor: "rgba(0,60,126,0.4)",
    glowColor: "rgba(0,60,126,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(0,60,126,0.2), rgba(217,30,54,0.05))",
    badgeBackground: "rgba(0,60,126,0.2)",
    badgeTextColor: "#6FA8FF",
    pattern: "diagonal",
  },
  "la-liga": {
    name: "LaLiga",
    primaryColor: "#FFC72C",
    secondaryColor: "#C8102E",
    accentColor: "#1D2B53",
    borderColor: "rgba(255,199,44,0.4)",
    glowColor: "rgba(255,199,44,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(255,199,44,0.18), rgba(200,16,46,0.06))",
    badgeBackground: "rgba(255,199,44,0.18)",
    badgeTextColor: "#FFDD7A",
    pattern: "diagonal",
  },
  "bundesliga": {
    name: "Bundesliga",
    primaryColor: "#D3010C",
    secondaryColor: "#1C1C1C",
    accentColor: "#FFFFFF",
    borderColor: "rgba(211,1,12,0.4)",
    glowColor: "rgba(211,1,12,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(211,1,12,0.20), rgba(28,28,28,0.10))",
    badgeBackground: "rgba(211,1,12,0.18)",
    badgeTextColor: "#FF6B6B",
    pattern: "diagonal",
  },
  "serie-a": {
    name: "Serie A",
    primaryColor: "#16213E",
    secondaryColor: "#4A6FA5",
    accentColor: "#7FDBFF",
    borderColor: "rgba(74,111,165,0.4)",
    glowColor: "rgba(22,33,62,0.4)",
    backgroundGradient: "linear-gradient(135deg, rgba(74,111,165,0.16), rgba(22,33,62,0.12))",
    badgeBackground: "rgba(74,111,165,0.18)",
    badgeTextColor: "#8FB1DC",
    pattern: "diagonal",
  },
  // Coppa Italia — verde + roșu din tricolorul italian, ca să nu semene
  // nici cu Serie A (bleumarin), nici cu Conference League (verde neon).
  "coppa-italia": {
    name: "Coppa Italia",
    primaryColor: "#0B5D3B",
    secondaryColor: "#CE2B37",
    accentColor: "#FFFFFF",
    borderColor: "rgba(11,93,59,0.45)",
    glowColor: "rgba(206,43,55,0.25)",
    backgroundGradient: "linear-gradient(135deg, rgba(11,93,59,0.2), rgba(206,43,55,0.05))",
    badgeBackground: "rgba(11,93,59,0.2)",
    badgeTextColor: "#5CC98E",
    pattern: "diagonal",
  },
  // Supercoppa Italiana — albastru închis + auriu (trofeul), ca să nu
  // semene cu Coppa Italia (verde-roșu) sau cu Serie A (bleumarin-gri).
  "supercoppa-italiana": {
    name: "Supercoppa Italiana",
    primaryColor: "#0B2A6B",
    secondaryColor: "#C9A227",
    accentColor: "#FFFFFF",
    borderColor: "rgba(201,162,39,0.4)",
    glowColor: "rgba(201,162,39,0.28)",
    backgroundGradient: "linear-gradient(135deg, rgba(11,42,107,0.2), rgba(201,162,39,0.06))",
    badgeBackground: "rgba(201,162,39,0.18)",
    badgeTextColor: "#E8C85A",
    pattern: "diagonal",
  },
  "ligue-1": {
    name: "Ligue 1",
    primaryColor: "#DAE000",
    secondaryColor: "#001E62",
    accentColor: "#DAE000",
    borderColor: "rgba(218,224,0,0.35)",
    glowColor: "rgba(218,224,0,0.28)",
    backgroundGradient: "linear-gradient(135deg, rgba(218,224,0,0.14), rgba(0,30,98,0.10))",
    badgeBackground: "rgba(218,224,0,0.18)",
    badgeTextColor: "#E8ED5C",
    pattern: "diagonal",
  },
  "eredivisie": {
    name: "Eredivisie",
    primaryColor: "#E8480C",
    secondaryColor: "#003DA5",
    accentColor: "#FFFFFF",
    borderColor: "rgba(232,72,12,0.4)",
    glowColor: "rgba(232,72,12,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(232,72,12,0.18), rgba(0,61,165,0.06))",
    badgeBackground: "rgba(232,72,12,0.18)",
    badgeTextColor: "#FF8A5C",
    pattern: "diagonal",
  },
  // Scoția și Belgia — sigla există deja în assets/competitions, lipsea
  // doar tema (fără ea meciurile se importau gri și fără siglă).
  "scottish-premiership": {
    name: "Scottish Premiership",
    primaryColor: "#0F3B5F",
    secondaryColor: "#1FA2A8",
    accentColor: "#FFFFFF",
    borderColor: "rgba(31,162,168,0.4)",
    glowColor: "rgba(31,162,168,0.28)",
    backgroundGradient: "linear-gradient(135deg, rgba(15,59,95,0.2), rgba(31,162,168,0.06))",
    badgeBackground: "rgba(31,162,168,0.18)",
    badgeTextColor: "#6FD6DA",
    pattern: "diagonal",
  },
  "belgian-pro-league": {
    name: "Jupiler Pro League",
    primaryColor: "#1A1A1A",
    secondaryColor: "#E8B500",
    accentColor: "#EF3340",
    borderColor: "rgba(232,181,0,0.38)",
    glowColor: "rgba(232,181,0,0.26)",
    backgroundGradient: "linear-gradient(135deg, rgba(232,181,0,0.16), rgba(239,51,64,0.05))",
    badgeBackground: "rgba(232,181,0,0.18)",
    badgeTextColor: "#F2CC4D",
    pattern: "diagonal",
  },
  "superliga": {
    name: "SuperLiga",
    primaryColor: "#8B1E3F",
    secondaryColor: "#002B7F",
    accentColor: "#FCD116",
    borderColor: "rgba(139,30,63,0.4)",
    glowColor: "rgba(139,30,63,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(139,30,63,0.2), rgba(0,43,127,0.06))",
    badgeBackground: "rgba(139,30,63,0.2)",
    badgeTextColor: "#E888A3",
    pattern: "diagonal",
  },
  "primeira-liga": {
    name: "Liga Portugal",
    primaryColor: "#046A38",
    secondaryColor: "#DA020E",
    accentColor: "#FFE900",
    borderColor: "rgba(4,106,56,0.4)",
    glowColor: "rgba(4,106,56,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(4,106,56,0.2), rgba(218,2,14,0.06))",
    badgeBackground: "rgba(4,106,56,0.2)",
    badgeTextColor: "#5CD98E",
    pattern: "diagonal",
  },
  "cupa-romaniei": {
    name: "Cupa României",
    primaryColor: "#D4AF37",
    secondaryColor: "#8B1E3F",
    accentColor: "#002B7F",
    borderColor: "rgba(212,175,55,0.4)",
    glowColor: "rgba(212,175,55,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(212,175,55,0.2), rgba(139,30,63,0.05))",
    badgeBackground: "rgba(212,175,55,0.2)",
    badgeTextColor: "#F0D875",
    pattern: "diagonal",
  },
  "liga-2-romania": {
    name: "Liga 2",
    primaryColor: "#5A6472",
    secondaryColor: "#8B1E3F",
    accentColor: "#FCD116",
    borderColor: "rgba(90,100,114,0.4)",
    glowColor: "rgba(90,100,114,0.3)",
    backgroundGradient: "linear-gradient(135deg, rgba(90,100,114,0.2), rgba(139,30,63,0.05))",
    badgeBackground: "rgba(90,100,114,0.2)",
    badgeTextColor: "#B4BBC7",
    pattern: "diagonal",
  },
  // Adăugate pentru Sezonul 5 (dec. 2026). Sigla există doar la Super League Grecia;
  // celelalte apar cu banda colorată și numele, fără siglă.
  "fa-cup": {
    name: "FA Cup",
    primaryColor: "#141B3D",
    secondaryColor: "#B8913A",
    accentColor: "#E4002B",
    borderColor: "rgba(184,145,58,0.4)",
    glowColor: "rgba(20,27,61,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(184,145,58,0.18), rgba(20,27,61,0.08))",
    badgeBackground: "rgba(184,145,58,0.18)",
    badgeTextColor: "#E6C878",
    pattern: "diagonal",
  },
  "taca-da-liga": {
    name: "Taça da Liga",
    primaryColor: "#00525B",
    secondaryColor: "#00A3AD",
    accentColor: "#F2C230",
    borderColor: "rgba(0,163,173,0.4)",
    glowColor: "rgba(0,82,91,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(0,163,173,0.18), rgba(0,82,91,0.08))",
    badgeBackground: "rgba(0,163,173,0.18)",
    badgeTextColor: "#5FD4DC",
    pattern: "diagonal",
  },
  "supercupa-turciei": {
    name: "Supercupa Turciei",
    primaryColor: "#7E0912",
    secondaryColor: "#E30A17",
    accentColor: "#FFFFFF",
    borderColor: "rgba(227,10,23,0.4)",
    glowColor: "rgba(126,9,18,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(227,10,23,0.18), rgba(126,9,18,0.08))",
    badgeBackground: "rgba(227,10,23,0.18)",
    badgeTextColor: "#FF8A90",
    pattern: "diagonal",
  },
  "super-league-1": {
    name: "Super League Grecia",
    primaryColor: "#0A4A9E",
    secondaryColor: "#3D8BE0",
    accentColor: "#FFFFFF",
    borderColor: "rgba(61,139,224,0.4)",
    glowColor: "rgba(10,74,158,0.32)",
    backgroundGradient: "linear-gradient(135deg, rgba(61,139,224,0.18), rgba(10,74,158,0.08))",
    badgeBackground: "rgba(61,139,224,0.18)",
    badgeTextColor: "#8CC2FF",
    pattern: "diagonal",
  },
};

// Fallback neutru — pentru orice slug de competiție fără temă definită.
export const NEUTRAL_COMPETITION_THEME = {
  name: "Competiție",
  primaryColor: "#8B92A5",
  secondaryColor: "#9099AC",
  accentColor: "#C4C9D4",
  borderColor: "rgba(139,146,165,0.25)",
  glowColor: "rgba(139,146,165,0.2)",
  backgroundGradient: "linear-gradient(135deg, rgba(139,146,165,0.10), rgba(139,146,165,0.02))",
  badgeBackground: "rgba(139,146,165,0.12)",
  badgeTextColor: "#9099AC",
  pattern: "diagonal",
};

export function getCompetitionTheme(slug) {
  return COMPETITION_THEMES[slug] || NEUTRAL_COMPETITION_THEME;
}

// Rezolvă un nume liber de competiție (scris de admin la import, ex.
// "Champions League", "Europa League") la un preset existent — folosește
// aceeași normalizare ca lookup.js pentru cluburi (slugify), plus câteva
// alias-uri uzuale. Dacă nu găsește nimic, întoarce null — apelantul
// decide fallback-ul (nu inventăm o culoare aleatorie).
const COMPETITION_NAME_ALIASES = {
  "champions-league": "uefa-champions-league",
  "ucl": "uefa-champions-league",
  "europa-league": "uefa-europa-league",
  "uel": "uefa-europa-league",
  "conference-league": "uefa-conference-league",
  "uecl": "uefa-conference-league",
  "nations-league": "uefa-nations-league",
  "unl": "uefa-nations-league",
  "club-world-cup": "fifa-club-world-cup",
  "cwc": "fifa-club-world-cup",
  "premier-league": "english-premier-league",
  "epl": "english-premier-league",
  "laliga": "la-liga",
  "superliga-romania": "superliga",
  "liga-1": "superliga",
  "liga-i": "superliga",
  "liga-portugal": "primeira-liga",
  "cupa-romaniei-betano": "cupa-romaniei",
  "liga-2": "liga-2-romania",
  "liga-ii": "liga-2-romania",
  "liga-2-casa-pariurilor": "liga-2-romania",
  "carabao-cup": "efl-cup",
  "league-cup": "efl-cup",
  "english-league-cup": "efl-cup",
  "coppa-italia-frecciarossa": "coppa-italia",
  "cupa-italiei": "coppa-italia",
  "supercoppa": "supercoppa-italiana",
  "supercupa-italiei": "supercoppa-italiana",
  "spfl": "scottish-premiership",
  "jupiler-pro-league": "belgian-pro-league",
  "pro-league": "belgian-pro-league",
  "emirates-fa-cup": "fa-cup",
  "cupa-angliei": "fa-cup",
  "allianz-cup": "taca-da-liga",
  "cupa-ligii-portugaliei": "taca-da-liga",
  "turkish-super-cup": "supercupa-turciei",
  "super-kupa": "supercupa-turciei",
  "supercupa-turcia": "supercupa-turciei",
  "super-league-grecia": "super-league-1",
  "super-league-greece": "super-league-1",
  "greek-super-league": "super-league-1",
  "superliga-greciei": "super-league-1",
};

export function resolveCompetitionPreset(rawName) {
  if (!rawName) return null;
  const slug = rawName
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const resolvedSlug = COMPETITION_THEMES[slug] ? slug : COMPETITION_NAME_ALIASES[slug];
  if (!resolvedSlug) return null;
  return { id: resolvedSlug, ...COMPETITION_THEMES[resolvedSlug] };
}
