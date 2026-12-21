// ═════════════════════════════════════════════════════════════════
// 🐷 PORCUL NOROCOS (Sezonul 4 · Etapa 4 · 21–24 dec) — LOGICA PURĂ.
// Fără Firebase: o folosesc serverul (api, cu aleatoriu criptografic) și
// demo-ul. Telefonul NU primește niciodată valorile porcilor nevânduți.
//
// Regulile (aprobate):
//  • 5 porci, fiecare cu o valoare ascunsă: 0, 5, 10, 15, 20 (o dată fiecare),
//    atribuită aleatoriu la începutul jocului și NESCHIMBATĂ după aceea.
//  • Vinzi pe rând 3 porci; la fiecare vânzare valoarea porcului se arată și
//    iese din joc (NU se adaugă la puncte). Cumpărătorii: 3 personaje adverse
//    diferite, alese aleatoriu.
//  • Rămân 2 porci: știi cele 2 valori, nu și care e a cui.
//    OFERTA = media celor două, rotunjită în sus (ex. 0 și 15 → 8) — apare la orice pereche
//    (e mereu strict între ele). Acceptă (puncte sigure) sau RISCĂ (alegi un porc).
//    Fără ofertă validă: alegi direct unul dintre cei doi.
//  • La final se dezvăluie ambii porci rămași.
// ═════════════════════════════════════════════════════════════════

export const PORC_VALUES = [0, 5, 10, 15, 20];
export const PIGS = [
  { id: "interlop", name: "Interlopul" },
  { id: "profesor", name: "Profesorul" },
  { id: "zburator", name: "Porcul Zburător" },
  { id: "betiv", name: "Bețivul" },
  { id: "lux", name: "Porcul de Lux" },
];
export const PORC_SALES = 3;
const PIG_IDS = PIGS.map((p) => p.id);

class PorcError extends Error { constructor(code) { super(code); this.code = code; } }

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Configurația ascunsă (stă DOAR pe server). buyerPool = personajele adverse.
export function makePorcSecret(rng, buyerPool) {
  if (!Array.isArray(buyerPool) || buyerPool.length < PORC_SALES) throw new PorcError("buyers");
  const vals = shuffle(PORC_VALUES, rng);
  return {
    values: Object.fromEntries(PIG_IDS.map((id, i) => [id, vals[i]])),
    buyers: shuffle(buyerPool, rng).slice(0, PORC_SALES),
  };
}

export function initialPorcState() {
  return { step: 0, phase: "sell", sold: [], remainingValues: null, offer: null, decision: null, keptPig: null, points: null, reveal: null, auto: false };
}

// Oferta: media rotunjită în sus (decizia lui Lu, 21 dec), doar dacă e STRICT între cele două valori
// (cu valorile 0/5/10/15/20 e mereu: ex. 0 și 15 → 8, 10 și 15 → 13, 0 și 5 → 3).
export function porcOffer(a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const o = Math.ceil((lo + hi) / 2);
  return o > lo && o < hi ? o : null;
}

const unsoldPigs = (st) => PIG_IDS.filter((id) => !st.sold.some((s) => s.pig === id));

function finish(st, secret, points, keptPig, decision) {
  const reveal = Object.fromEntries(unsoldPigs(st).map((id) => [id, secret.values[id]]));
  return { ...st, step: st.step + 1, phase: "done", points, keptPig, decision, reveal };
}

// Vânzarea unui porc. `step` = pasul pe care îl vede clientul (o cerere
// retrimisă sau de pe alt telefon nu poate vinde de două ori).
export function applySell(st, secret, pigId, step = st.step) {
  if (step !== st.step) throw new PorcError("stale");
  if (st.phase !== "sell") throw new PorcError("phase");
  if (!PIG_IDS.includes(pigId)) throw new PorcError("pig");
  if (st.sold.some((s) => s.pig === pigId)) throw new PorcError("sold");
  const sold = [...st.sold, { pig: pigId, value: secret.values[pigId], buyer: secret.buyers[st.sold.length] }];
  const next = { ...st, step: st.step + 1, sold };
  if (sold.length < PORC_SALES) return next;
  const remainingValues = PORC_VALUES.filter((v) => !sold.some((s) => s.value === v));
  const offer = porcOffer(remainingValues[0], remainingValues[1]);
  return { ...next, phase: offer != null ? "offer" : "pick", remainingValues, offer };
}

// Decizia finală: { accept: true } (doar dacă există ofertă) sau { pig } (riscă / alege).
export function applyDecision(st, secret, choice, step = st.step) {
  if (step !== st.step) throw new PorcError("stale");
  if (st.phase !== "offer" && st.phase !== "pick") throw new PorcError("phase");
  if (choice?.accept) {
    if (st.phase !== "offer") throw new PorcError("no_offer");
    return finish(st, secret, st.offer, null, "accept");
  }
  const pig = choice?.pig;
  if (!unsoldPigs(st).includes(pig)) throw new PorcError("pig");
  return finish(st, secret, secret.values[pig], pig, st.phase === "offer" ? "risk" : "pick");
}

// Joc început și neterminat la expirare: vânzări aleatorii; dacă există
// ofertă, o ACCEPTĂ (varianta prudentă); altfel alege aleatoriu.
export function autoFinishPorc(st, secret, rng) {
  let s = st;
  while (s.phase === "sell") { const left = unsoldPigs(s); s = applySell(s, secret, left[Math.floor(rng() * left.length)]); }
  if (s.phase === "offer") s = applyDecision(s, secret, { accept: true });
  else if (s.phase === "pick") { const left = unsoldPigs(s); s = applyDecision(s, secret, { pig: left[Math.floor(rng() * left.length)] }); }
  return { ...s, auto: true };
}

// Ce vede telefonul: valorile porcilor nevânduți apar DOAR la final.
export function publicPorcView(st, secret) {
  return {
    ...st,
    unsold: unsoldPigs(st),
    nextBuyer: st.phase === "sell" ? secret.buyers[st.sold.length] : null,
    offerBuyer: st.phase === "offer" || (st.phase === "done" && st.offer != null) ? secret.buyers[PORC_SALES - 1] : null,
  };
}
