// ═════════════════════════════════════════════════════════════════
// 🤢 MAHMUREALA (Jocurile de sărbători, 1–3 ian) — LOGICA PURĂ.
// Fără Firebase: o folosesc serverul (api/xmas, aleatoriu criptografic) și demo-ul.
//
// Regulile (aprobate de Lu, 28 dec):
//  • 3 runde: Noptiera (3 căni), Frigiderul (3 caserole), Dulăpiorul (3 cutiuțe).
//  • În fiecare rundă, un singur leac e bun: 5 · 5 · 10 PCT. Maxim 20 PCT.
//  • Alegi unul; maimuța taberei îți deschide UNUL DIN CELE RELE (niciodată pe al tău)
//    și te întreabă: rămâi sau schimbi pe celălalt rămas închis?
//  • Se joacă toate cele 3 runde, o singură dată.
// (Dacă schimbi, nimerești în 2 cazuri din 3 — nu scrie nicăieri în aplicație.)
// ═════════════════════════════════════════════════════════════════

export const MAHMUR_ROUNDS = [
  { id: "noptiera", name: "NOPTIERA", what: "3 căni", pts: 5, closed: "cana_inchisa",
    items: [{ id: "apa", good: true, label: "Apă rece cu gheață" }, { id: "varza", label: "Zeamă de varză" }, { id: "vodca", label: "Vodcă rămasă de aseară" }] },
  { id: "frigider", name: "FRIGIDERUL", what: "3 caserole", pts: 5, closed: "caserola_inchisa",
    items: [{ id: "ciorba", good: true, label: "Ciorbă de burtă fierbinte" }, { id: "sarmale", label: "Sarmale reci de ieri" }, { id: "salata", label: "Salată de boeuf de acum 3 zile" }] },
  { id: "dulapior", name: "DULĂPIORUL", what: "3 cutiuțe", pts: 10, closed: "cutie_inchisa",
    items: [{ id: "pastila", good: true, label: "Pastila de durere de cap" }, { id: "albastra", label: "Pastila albastră" }, { id: "bomboana", label: "Bomboană de tuse" }] },
];
export const MAHMUR_SLOTS = 3;
export const MAHMUR_MAX = MAHMUR_ROUNDS.reduce((a, r) => a + r.pts, 0);

class MahmurError extends Error { constructor(code) { super(code); this.code = code; } }
function shuffle(list, rng) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const isGood = (round, itemId) => !!MAHMUR_ROUNDS[round].items.find((x) => x.id === itemId)?.good;

// Secretul: pentru fiecare rundă, ce leac stă pe fiecare din cele 3 locuri.
export function makeMahmurealaSecret(rng) {
  return { rounds: MAHMUR_ROUNDS.map((r) => shuffle(r.items.map((x) => x.id), rng)) };
}
export function initialMahmurealaState() {
  return { step: 0, phase: "pick", round: 0, points: 0, picks: [], cur: null, auto: false };
}

// 1) Alegerea: maimuța deschide un leac rău, diferit de cel ales (dacă ai ales leacul bun,
//    deschide la întâmplare unul din cele două rele).
export function applyLeac(st, secret, pos, step = st.step, rng = Math.random) {
  if (step !== st.step) throw new MahmurError("stale");
  if (st.phase !== "pick") throw new MahmurError("phase");
  const p = Number(pos);
  if (!Number.isInteger(p) || p < 0 || p >= MAHMUR_SLOTS) throw new MahmurError("pos");
  const row = secret.rounds[st.round];
  const bad = [0, 1, 2].filter((i) => i !== p && !isGood(st.round, row[i]));
  const opened = bad.length === 1 ? bad[0] : bad[Math.floor(rng() * bad.length)];
  return { ...st, step: st.step + 1, phase: "swap", cur: { first: p, opened } };
}

// 2) Decizia: rămâi (switched=false) sau schimbi pe celălalt rămas închis.
export function applySchimb(st, secret, switched, step = st.step) {
  if (step !== st.step) throw new MahmurError("stale");
  if (st.phase !== "swap" || !st.cur) throw new MahmurError("phase");
  const { first, opened } = st.cur;
  const final = switched ? [0, 1, 2].find((i) => i !== first && i !== opened) : first;
  const item = secret.rounds[st.round][final];
  const good = isGood(st.round, item);
  const pts = good ? MAHMUR_ROUNDS[st.round].pts : 0;
  const next = {
    ...st, step: st.step + 1, cur: null, round: st.round + 1, points: st.points + pts,
    picks: [...st.picks, { round: st.round, first, opened, final, switched: !!switched, item, good, pts }],
  };
  return next.round >= MAHMUR_ROUNDS.length ? { ...next, phase: "done" } : { ...next, phase: "pick" };
}

// Joc început și neterminat la termen: ce a rămas se alege la întâmplare.
export function autoFinishMahmureala(st, secret, rng) {
  let s = st;
  while (s.phase !== "done") {
    s = s.phase === "pick" ? applyLeac(s, secret, Math.floor(rng() * MAHMUR_SLOTS), s.step, rng) : applySchimb(s, secret, rng() < 0.5, s.step);
  }
  return { ...s, auto: true };
}

// Ce vede telefonul: leacul deschis de maimuță (doar al rundei curente) și, după decizie,
// toate cele 3 leacuri ale rundei încheiate. Rundele viitoare rămân ascunse.
export function publicMahmurealaView(st, secret) {
  const last = st.picks[st.picks.length - 1];
  return {
    ...st,
    openedItem: st.phase === "swap" && st.cur ? secret.rounds[st.round][st.cur.opened] : null,
    roundReveal: last ? secret.rounds[last.round] : null,
    reveal: st.phase === "done" ? secret.rounds : null,
  };
}
