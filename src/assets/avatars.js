// avatarId e stocat pe users/{uid} ca string compus "pachet/index"
// (ex: "adireal/3") — refolosește câmpul avatarId deja existent în
// schema Firestore/regulile reale, fără niciun câmp nou.
//
// Numele fișierelor reale (orice nume, orice extensie din lista
// suportată) vin din manifestul generat automat de
// scripts/generate-avatar-manifest.js — comis în git de
// .github/workflows/avatar-manifest.yml, pentru stabilitate reală între
// build-uri Vercel (vezi comentariile din script pentru detalii). NU
// există limită de câte avataruri poate avea un pachet — un jucător
// poate ajunge la 5, 8, 20, oricâte, fără nicio schimbare de cod aici.
import manifest from "./avatarManifest.generated.js";
import { useEffect, useState } from "react";
import { SEASON_THEME } from "../seasonTheme";

// ⚡ Avatarele Sezonului 3 (~0,7 MB) se încarcă DOAR când chiar e nevoie de unul (arhivă, istoric,
// jocurile S3) — nu la fiecare pornire a aplicației. Până sosesc, avatarul afișează inițiala.
let S3_AVATARS = null;
const s3Subs = new Set();
let s3Loading = null;
function loadS3Avatars() {
  if (!s3Loading) {
    s3Loading = import("./s3Avatars.js")
      .then((m) => { S3_AVATARS = m.S3_AVATARS || {}; })
      .catch(() => { S3_AVATARS = {}; }) // fără rețea → fișierele din public/avatars/s3, ca rezervă
      .then(() => { s3Subs.forEach((f) => f()); });
  }
  return s3Loading;
}
// Compatibil cu folosirea veche (s3Promise.catch(...).then(...)): pornește încărcarea abia la cerere.
const s3Promise = { then: (a, b) => loadS3Avatars().then(a, b), catch: (b) => loadS3Avatars().catch(b) };
export const s3AvatarsLoaded = () => S3_AVATARS !== null;
// Hook: re-randează componenta când avatarele S3 au sosit.
export function useS3AvatarsReady() {
  const [ready, setReady] = useState(S3_AVATARS !== null);
  useEffect(() => {
    if (S3_AVATARS !== null) { setReady(true); return undefined; }
    const f = () => setReady(true);
    s3Subs.add(f);
    return () => s3Subs.delete(f);
  }, []);
  return ready;
}
export { s3Promise };

// FALLBACK pentru compatibilitate — dacă un pachet nu apare deloc în
// manifest (ex: fișierul nu s-a regenerat încă dintr-un motiv oarecare),
// presupunem convenția veche {index}.png pentru primele 5, exact cum
// funcționa la început. Pachetele reale apar oricum corect în manifest,
// deci fallback-ul e doar o plasă de siguranță, nu calea normală.
const FALLBACK_COUNT = 5;

function filesForPack(pack) {
  const entry = manifest[pack];
  if (entry && entry.files && Object.keys(entry.files).length > 0) return entry.files;
  const fallback = {};
  for (let i = 1; i <= FALLBACK_COUNT; i++) fallback[String(i)] = `${i}.png`;
  return fallback;
}

// Parsează "pachet/index" — întoarce null dacă lipsește, e gol, sau nu
// respectă formatul (userii fără avatar personalizat au avatarId: null,
// exact cazul care trebuie să cadă pe fallback-ul cu inițiala).
// NU mai limitează indexul la un maxim fix — orice index pozitiv e
// sintactic valid; dacă acel index chiar există pentru pachet se decide
// la getAvatarUrl (unde manifestul e consultat), nu aici.
//
// Normalizează mereu pachetul la minuscule (nickname-urile pot avea
// majuscule, folderele nu).
export function parseAvatarId(avatarId) {
  if (!avatarId || typeof avatarId !== "string") return null;
  const m = /^([a-z0-9_-]+)\/([1-9][0-9]*)$/i.exec(avatarId.trim());
  if (!m) return null;
  return { pack: m[1].toLowerCase(), index: parseInt(m[2], 10) };
}

// URL-ul real, gata de pus într-un <img src>. null dacă avatarId nu
// rezolvă la nimic valid (indexul respectiv nu există în manifest —
// PlayerAvatar cade pe inițială prin onError, ca înainte).
// ══ SEZONUL 3 („Scapă cine poate”): avatarele Squid Game ══
// avatarId = "s3/<număr>" (ex. "s3/11" = Player 011). Fișierele stau în public/avatars/s3/
// și încep cu NUMĂRUL: 001.png sau 001_ghioca.png … 018_… (orice extensie de imagine).
// Se caută întâi în manifest (după numele fișierului, oricare extensie), apoi se presupune .png.
export const S3_PACK = "s3";
// Avatarele de SEZON (portrete 600×840, blocate pe durata sezonului): s3 = Squid Game, s4 = Santa vs Grinch.
// isS3Avatar = „portret de sezon” (încadrare + blocare) — numele vechi rămâne, ca să nu atingem
// toate ecranele care îl folosesc. isSquidAvatar = STRICT avatarele Sezonului 3 (numerele Player 0xx).
export const SEASON_PACKS = [S3_PACK, "s4", "s5"];
export const isS3Avatar = (avatarId) => SEASON_PACKS.includes(parseAvatarId(avatarId)?.pack);
export const isSquidAvatar = (avatarId) => parseAvatarId(avatarId)?.pack === S3_PACK;
// Avatarul de sezon al unui jucător, după numele fișierului (ex. public/avatars/s4/ghioca.webp → "s4/7").
export function seasonPackAvatarId(pack, code) {
  const files = (manifest[pack] && manifest[pack].files) || {};
  const want = String(code || "").toLowerCase();
  const hit = Object.entries(files).find(([, f]) => f.toLowerCase().replace(/\.[a-z0-9]+$/, "") === want);
  return hit ? `${pack}/${hit[0]}` : null;
}
export const s3AvatarId = (num) => `${S3_PACK}/${parseInt(num, 10)}`;
function s3Url(index) {
  const base = String(index).padStart(3, "0");
  // întâi varianta MICȘORATĂ, inclusă în cod (~30 KB); fișierele mari din public/avatars/s3 rămân doar rezervă
  if (S3_AVATARS && S3_AVATARS[base]) return S3_AVATARS[base];
  if (S3_AVATARS === null) { loadS3Avatars(); return null; } // se încarcă acum → inițiala, apoi re-randare
  const files = (manifest[S3_PACK] && manifest[S3_PACK].files) || {};
  // acceptă și nume cu text după număr: „001_ghioca.png”, „001-ghioca.jpg”, „001.webp”
  const hit = Object.values(files).find((f) => new RegExp(`^${base}(?![0-9])`).test(f));
  return `/avatars/${S3_PACK}/${encodeURIComponent(hit || `${base}.png`)}`;
}

// 🐺 Previzualizarea Sezonului 5: portretul GoT al jucătorului (public/avatars/s5/<cod>.webp), după
// avatarul lui de acum (cel de Crăciun s4/… sau folderul personal). Fără previzualizare: nimic schimbat.
const S5_CODES = new Set(["luck87", "utzy", "cristian", "sammy20", "ursuleo", "vladinhuu", "doctoru", "pannnnn", "ghioca", "bogdanb", "sexu-ciobanu", "alex-nicoara", "adireal", "bona", "vikigbt", "rzvn"]);
export function s5CodeOf(avatarId) {
  if (SEASON_THEME !== "s5") return null;
  const p = parseAvatarId(avatarId);
  if (!p) return null;
  const code = p.pack === "s4" ? String(filesForPack("s4")[String(p.index)] || "").replace(/\.[a-z0-9]+$/i, "").toLowerCase() : p.pack;
  return S5_CODES.has(code) ? code : null;
}
export function getAvatarUrl(avatarId) {
  const s5 = s5CodeOf(avatarId);
  if (s5) return `/avatars/s5/${s5}.webp`;
  const parsed = parseAvatarId(avatarId);
  if (!parsed) return null;
  if (parsed.pack === S3_PACK) return s3Url(parsed.index);
  const files = filesForPack(parsed.pack);
  const filename = files[String(parsed.index)];
  if (!filename) return null;
  return `/avatars/${parsed.pack}/${encodeURIComponent(filename)}`;
}

// ⚡ Varianta MICĂ (240 px lățime, ~25 KB în loc de ~140 KB) a portretelor de sezon s4,
// pentru cerculețele mici (clasament, feed, dueluri). Fișierele stau în public/avatars/s4/mini/
// cu ACELAȘI nume ca originalele (subfolderul e ignorat de manifest). null = nu există variantă mică.
export function getAvatarMiniUrl(avatarId) {
  const s5 = s5CodeOf(avatarId);
  if (s5) return `/avatars/s5/mini/${s5}.webp`;
  const parsed = parseAvatarId(avatarId);
  if (!parsed || parsed.pack !== "s4") return null;
  const filename = filesForPack("s4")[String(parsed.index)];
  if (!filename || !/\.webp$/i.test(filename)) return null;
  return `/avatars/s4/mini/${encodeURIComponent(filename)}`;
}

// Toate variantele unui pachet — pentru grila din "Alege avatarul".
// Numărul de variante întoarse = numărul REAL de imagini din manifest
// pentru acest pachet (oricât ar fi) — grila din ProfileScreen e deja
// dinamică (`variants.map(...)` într-un CSS grid responsive), deci nu
// mai trebuie atinsă nimic acolo pentru orice număr de avataruri.
export function getAvatarPackVariants(pack) {
  if (!pack) return [];
  const files = filesForPack(pack);
  return Object.keys(files)
    .map((idx) => parseInt(idx, 10))
    .sort((a, b) => a - b)
    .map((index) => ({
      index,
      avatarId: `${pack}/${index}`,
      url: `/avatars/${pack}/${encodeURIComponent(files[String(index)])}`,
    }));
}
