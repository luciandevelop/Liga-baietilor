// ══════════════════════════════════════════════════════════════════
// 🎭 DISTRIBUȚIA SEZONULUI — tabere + personaje (logică PURĂ, fără Firestore)
//
// Generic: un sezon tematic = o configurație (SEASON_CASTS.s4 mai jos).
// Un sezon viitor cu tabere/personaje = încă o configurație, fără cod nou.
//
// Reguli Sezonul 4 (aprobate):
//   • Snake pe clasamentul final: tabăra 1 = locurile 1,4,5,8,9,12,13,16;
//     tabăra 2 = locurile 2,3,6,7,10,11,14,15 (modelul continuă la fel).
//   • Snake decide DOAR tabăra. Locul 1 → Moș Crăciun, locul 2 → Grinch, automat.
//   • Celelalte personaje le atribuie Adminul, doar din tabăra jucătorului.
// ══════════════════════════════════════════════════════════════════

export const SEASON_CASTS = {
  s4: {
    key: "s4",
    number: 4,
    docId: "season4",          // seasonNumbers/season4 (public după activare)
    avatarPack: "s4",          // portretul: public/avatars/s4/<cod>.webp
    figureDir: "/s4/personaje", // personajul întreg: public/s4/personaje/<cod>_neutru|victorie|infrangere.webp
    figureKinds: ["neutru", "victorie", "infrangere"],
    name: "Cine Fură Crăciunul?",
    slogan: "All I want for Christmas is points",
    teamOrder: ["santa", "grinch"],
    teams: {
      santa: { id: "santa", label: "TEAM SANTA", short: "Santa", c1: "#B3121F", c2: "#E3B04B", text: "#F0C45A", ink: "#FFF3D6", glow: "rgba(227,176,75,0.55)" },
      grinch: { id: "grinch", label: "TEAM GRINCH", short: "Grinch", c1: "#1E7A3A", c2: "#8A4FC0", text: "#86E05F", ink: "#EAFBE6", glow: "rgba(122,214,92,0.5)" },
    },
    leaders: { 1: "mos-craciun", 2: "grinch" },
    characters: [
      { id: "mos-craciun", name: "Moș Crăciun", team: "santa" },
      { id: "kevin", name: "Kevin", team: "santa" },
      { id: "rudolf", name: "Rudolf", team: "santa" },
      { id: "buddy", name: "Spiridușul Buddy", team: "santa" },
      { id: "olaf", name: "Olaf", team: "santa" },
      { id: "hrusca", name: "Ștefan Hrușcă", team: "santa" },
      { id: "fuego", name: "Fuego", team: "santa" },
      { id: "craciunita", name: "Crăciunița", team: "santa" },
      { id: "grinch", name: "Grinch", team: "grinch" },
      { id: "harry", name: "Harry", team: "grinch" },
      { id: "marv", name: "Marv", team: "grinch" },
      { id: "scrooge", name: "Scrooge", team: "grinch" },
      { id: "bad-santa", name: "Bad Santa", team: "grinch" },
      { id: "cheloo", name: "Cheloo", team: "grinch" },
      { id: "banciu", name: "Radu Banciu", team: "grinch" },
      { id: "marcus", name: "Marcus", fullName: "Spiridușul lui Bad Santa – Marcus", team: "grinch" },
    ],
  },
  // 🐺 Sezonul 5 — Game of Thrones: 4 case fixe (distribuția aprobată 28–29 dec 2026), fără Snake.
  s5: {
    key: "s5",
    number: 5,
    docId: "season5",          // seasonNumbers/season5
    avatarPack: "s5",
    figureDir: "/s5/personaje",
    figureKinds: ["intreg", "victorie", "infrangere"],
    name: "Poate Anul Ăsta",
    slogan: "Winter is coming",
    teamOrder: ["stark", "lannister", "baratheon", "targaryen"],
    teams: {
      stark: { id: "stark", label: "CASA STARK", short: "Stark", c1: "#5B6670", c2: "#B8C4CC", text: "#C9D3DA", ink: "#EEF2F4", glow: "rgba(184,196,204,0.5)", motto: "Iarna vine" },
      lannister: { id: "lannister", label: "CASA LANNISTER", short: "Lannister", c1: "#8F1A22", c2: "#E9B949", text: "#E9B949", ink: "#FFF3D6", glow: "rgba(233,185,73,0.5)", motto: "Ascultați-mă cum răcnesc" },
      baratheon: { id: "baratheon", label: "CASA BARATHEON", short: "Baratheon", c1: "#3D3518", c2: "#F2C230", text: "#F2C230", ink: "#FFF6D8", glow: "rgba(242,194,48,0.5)", motto: "A noastră e furia" },
      targaryen: { id: "targaryen", label: "CASA TARGARYEN", short: "Targaryen", c1: "#7A1610", c2: "#EA5A3C", text: "#FF7A52", ink: "#FFE9E2", glow: "rgba(234,90,60,0.5)", motto: "Foc și sânge" },
    },
    leaders: {},
    characters: [
      { id: "ned-stark", name: "Ned Stark", team: "stark", code: "luck87" },
      { id: "robb-stark", name: "Robb Stark", team: "stark", code: "utzy" },
      { id: "tormund", name: "Tormund", team: "stark", code: "cristian" },
      { id: "jon-snow", name: "Jon Snow", team: "stark", code: "sammy20" },
      { id: "bronn", name: "Bronn", team: "lannister", code: "ursuleo" },
      { id: "muntele", name: "Muntele", team: "lannister", code: "vladinhuu" },
      { id: "tywin", name: "Tywin Lannister", team: "lannister", code: "doctoru" },
      { id: "jaime", name: "Jaime Lannister", team: "lannister", code: "pannnnn" },
      { id: "robert-baratheon", name: "Robert Baratheon", team: "baratheon", code: "ghioca" },
      { id: "stannis", name: "Stannis Baratheon", team: "baratheon", code: "bogdanb" },
      { id: "gendry", name: "Gendry", team: "baratheon", code: "sexu-ciobanu" },
      { id: "davos", name: "Davos Seaworth", team: "baratheon", code: "alex-nicoara" },
      { id: "khal-drogo", name: "Khal Drogo", team: "targaryen", code: "adireal" },
      { id: "daario", name: "Daario Naharis", team: "targaryen", code: "bona" },
      { id: "daemon", name: "Daemon Targaryen", team: "targaryen", code: "vikigbt" },
      { id: "jorah", name: "Jorah Mormont", team: "targaryen", code: "rzvn" },
    ],
  },
};

// Cele 4 imagini ale fiecărui participant (pentru verificare și pentru dueluri).
export const IMAGE_LABELS = { portret: "portret", neutru: "neutru", victorie: "victorie", infrangere: "înfrângere" };
export const figureUrl = (cfg, code, kind) => `${cfg.figureDir}/${code}_${kind}.webp`;

export const characterById = (cfg, id) => cfg.characters.find((c) => c.id === id) || null;
export const charactersOfTeam = (cfg, team) => cfg.characters.filter((c) => c.team === team);

// Locul (1, 2, 3…) → tabăra, după modelul Snake 1-2-2-2-…: 1→A, 2→B, 3→B, 4→A, 5→A, 6→B…
export function snakeTeam(pos, teamOrder) {
  const r = pos % 4;
  return r === 1 || r === 0 ? teamOrder[0] : teamOrder[1];
}

// ranking: [{ uid, nickname, points }] în ordinea clasamentului ales (locul 1 primul).
// participants: [{ uid, nickname }] — jucătorii Sezonului 4.
// placed: { uid: loc } — DOAR pentru jucătorii fără loc în clasament, poziționați explicit de Admin.
// Cei din clasament care nu participă sunt scoși; locurile se numerotează între participanți.
export function computeSnake(cfg, ranking, participants, placed = {}) {
  const inS4 = new Map(participants.map((p) => [p.uid, p]));
  const ranked = ranking.filter((r) => inS4.has(r.uid));
  const rankedSet = new Set(ranked.map((r) => r.uid));
  const dropped = ranking.filter((r) => !inS4.has(r.uid));
  const newcomers = participants.filter((p) => !rankedSet.has(p.uid));
  const missing = newcomers.filter((p) => !Number.isFinite(placed[p.uid]));

  const order = ranked.map((r, i) => ({ uid: r.uid, nickname: inS4.get(r.uid).nickname || r.nickname, points: r.points ?? null, srcPos: i + 1, newcomer: false }));
  newcomers
    .filter((p) => Number.isFinite(placed[p.uid]))
    .sort((a, b) => placed[a.uid] - placed[b.uid])
    .forEach((p) => {
      const at = Math.max(0, Math.min(order.length, placed[p.uid] - 1));
      order.splice(at, 0, { uid: p.uid, nickname: p.nickname, points: null, srcPos: null, newcomer: true });
    });

  const rows = order.map((r, i) => ({ ...r, pos: i + 1, team: snakeTeam(i + 1, cfg.teamOrder) }));
  const counts = Object.fromEntries(cfg.teamOrder.map((t) => [t, rows.filter((r) => r.team === t).length]));
  return { rows, dropped, newcomers, missing, counts, blocked: missing.length > 0 };
}

// Personajele implicite: locul 1 și locul 2 (cfg.leaders); restul rămân de atribuit.
export function leaderCharacters(cfg, rows) {
  const out = {};
  rows.forEach((r) => { if (cfg.leaders[r.pos]) out[r.uid] = cfg.leaders[r.pos]; });
  return out;
}

// Verificarea configurației înainte de aplicare. Întoarce o listă de verificări.
// chars: { uid: characterId }. imagesOk: { uid: true|false } (opțional).
export function validateCast(cfg, snake, chars, imagesOk = null) {
  const checks = [];
  const add = (ok, text, level = "error") => checks.push({ ok, text, level: ok ? "ok" : level });
  const { rows, counts } = snake;

  add(!snake.blocked, snake.blocked ? `${snake.missing.length} jucător(i) fără loc în clasament — trebuie poziționați` : "Toți participanții au un loc în clasament");
  const [a, b] = cfg.teamOrder;
  add(counts[a] === counts[b], `Tabere: ${cfg.teams[a].label} ${counts[a]} · ${cfg.teams[b].label} ${counts[b]}${counts[a] === counts[b] ? "" : " — inegale (tragerea pe tabere va refuza)"}`, "warn");

  Object.entries(cfg.leaders).forEach(([pos, cid]) => {
    const r = rows.find((x) => x.pos === Number(pos));
    add(!!r && chars[r.uid] === cid, `Locul ${pos} = ${characterById(cfg, cid)?.name}${r ? ` (${r.nickname})` : ""}`);
  });

  const without = rows.filter((r) => !chars[r.uid]);
  add(without.length === 0, without.length === 0 ? "Toți au personaj" : `Fără personaj: ${without.map((r) => r.nickname).join(", ")}`);

  const wrongTeam = rows.filter((r) => chars[r.uid] && characterById(cfg, chars[r.uid])?.team !== r.team);
  add(wrongTeam.length === 0, wrongTeam.length === 0 ? "Fiecare personaj e din tabăra jucătorului" : `Personaj din altă tabără: ${wrongTeam.map((r) => r.nickname).join(", ")}`);

  const seen = {};
  rows.forEach((r) => { const c = chars[r.uid]; if (c) (seen[c] = seen[c] || []).push(r.nickname); });
  const dup = Object.entries(seen).filter(([, n]) => n.length > 1);
  add(dup.length === 0, dup.length === 0 ? "Niciun personaj folosit de două ori" : `Personaj dublat: ${dup.map(([c, n]) => `${characterById(cfg, c)?.name} (${n.join(", ")})`).join("; ")}`);

  // Imaginile: imagesOk = { uid: { portret, neutru, victorie, infrangere } } (true / false / undefined = se verifică).
  // Portretul lipsă BLOCHEAZĂ (devine avatarul blocat). Personajul întreg lipsă = avertisment: duelurile folosesc portretul până sosește.
  if (imagesOk) {
    const missing = (kinds) => rows.map((r) => ({ r, k: kinds.filter((k) => imagesOk[r.uid]?.[k] === false) })).filter((x) => x.k.length);
    const pending = rows.some((r) => ["portret", ...cfg.figureKinds].some((k) => imagesOk[r.uid]?.[k] === undefined));
    const noPortrait = missing(["portret"]);
    add(noPortrait.length === 0 && !pending, pending ? "Se verifică imaginile…" : noPortrait.length === 0 ? `Toate cele ${rows.length} portrete există` : `Lipsește PORTRETUL: ${noPortrait.map((x) => x.r.nickname).join(", ")}`);
    const noFig = missing(cfg.figureKinds);
    if (!pending) add(noFig.length === 0, noFig.length === 0 ? `Toate personajele întregi există (neutru, victorie, înfrângere × ${rows.length})` : `Lipsesc imagini: ${noFig.map((x) => `${x.r.nickname} (${x.k.map((k) => IMAGE_LABELS[k]).join(", ")})`).join("; ")}`, "warn");
  }
  const ready = checks.every((c) => c.level !== "error");
  return { checks, ready };
}

// Documentul public scris la activare: { uid: { team, pos, character, avatarId } }.
export function buildPublicCast(snake, chars, avatarIdOf) {
  const cast = {};
  snake.rows.forEach((r) => {
    cast[r.uid] = { team: r.team, pos: r.pos, character: chars[r.uid] || null, avatarId: avatarIdOf ? avatarIdOf(r.uid) || null : null };
  });
  return cast;
}

// Identitatea afișată: „Gheoca · MOȘ CRĂCIUN · TEAM SANTA”.
export function identityOf(cfg, castEntry) {
  if (!castEntry) return null;
  const ch = characterById(cfg, castEntry.character);
  const team = cfg.teams[castEntry.team];
  if (!team) return null;
  return { team, teamId: team.id, character: ch, characterName: ch?.name || null };
}
