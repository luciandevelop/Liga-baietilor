import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { isS3Avatar, parseAvatarId, seasonPackAvatarId } from "../assets/avatars";
import { slugify } from "../utils/slugify";
import { buildPublicCast } from "./seasonCast";

// ══════════════════════════════════════════════════════════════════
// 🎄 Distribuția sezonului — citire/scriere Firestore.
//   seasonDraft/<docId>    ciorna Adminului (tabere calculate, personaje) — DOAR Admin o citește
//   seasonNumbers/<docId>  distribuția PUBLICĂ, scrisă la activare: { active, cast, activatedAt }
// Avatarul personal se păstrează în avatarBackup (inclusiv când jucătorul
// are încă avatarul Squid al Sezonului 3) și revine la „Restaurează”.
// ══════════════════════════════════════════════════════════════════
const draftRef = (cfg) => doc(db, "seasonDraft", cfg.docId);
const castRef = (cfg) => doc(db, "seasonNumbers", cfg.docId);

export async function getSeasonDraft(cfg) {
  const s = await getDoc(draftRef(cfg));
  return s.exists() ? s.data() : null;
}
export async function saveSeasonDraft(cfg, draft) {
  await setDoc(draftRef(cfg), { ...draft, savedAt: serverTimestamp() }, { merge: true });
}
export async function getSeasonCast(cfg) {
  const s = await getDoc(castRef(cfg));
  return s.exists() ? s.data() : null;
}

// Avatarul personal al jucătorului (cel de dinainte de sezoanele tematice).
export function personalAvatarOf(p) {
  return isS3Avatar(p.avatarId) || p.avatarLocked ? p.avatarBackup ?? null : p.avatarId ?? null;
}
// Codul jucătorului = numele folderului lui de avatare (sau porecla, fără diacritice).
export function playerCode(p) {
  return parseAvatarId(personalAvatarOf(p))?.pack || slugify(p.nickname || p.uid);
}
export function seasonAvatarIdFor(cfg, p) {
  return seasonPackAvatarId(cfg.avatarPack, playerCode(p));
}

// 🎄 ACTIVAREA: avatarele de sezon (blocate) + distribuția publică + active=true.
// onlyUids: aplicare de test (ex. doar pe Admin), fără activarea sezonului.
export async function activateSeason(cfg, players, snake, chars, { onlyUids = null } = {}) {
  const byUid = Object.fromEntries(players.map((p) => [p.uid, p]));
  const targets = snake.rows.filter((r) => !onlyUids || onlyUids.includes(r.uid));
  let n = 0;
  for (const r of targets) {
    const p = byUid[r.uid];
    if (!p) continue;
    const avatarId = seasonAvatarIdFor(cfg, p);
    if (!avatarId) throw new Error(`Lipsește portretul lui ${p.nickname} (avatars/${cfg.avatarPack}/${playerCode(p)}.webp). Nimic nu s-a activat după el.`);
    await updateDoc(doc(db, "users", r.uid), { avatarId, avatarBackup: personalAvatarOf(p), avatarLocked: true });
    n++;
  }
  if (onlyUids) return { applied: n, activated: false };
  const cast = buildPublicCast(snake, chars, (uid) => (byUid[uid] ? seasonAvatarIdFor(cfg, byUid[uid]) : null));
  await setDoc(castRef(cfg), { key: cfg.key, active: true, cast, activatedAt: serverTimestamp() }, { merge: true });
  return { applied: n, activated: true };
}

// Oprire de urgență a temei (avatarele rămân). Reactivarea folosește aceeași distribuție.
export async function setSeasonActive(cfg, active) {
  await setDoc(castRef(cfg), { active: !!active, [active ? "activatedAt" : "pausedAt"]: serverTimestamp() }, { merge: true });
}

// Final de sezon: fiecare își primește avatarul personal înapoi, deblocat.
export async function restorePersonalAvatars(players) {
  let n = 0;
  for (const p of players) {
    if (!(isS3Avatar(p.avatarId) || p.avatarLocked)) continue;
    await updateDoc(doc(db, "users", p.uid), { avatarId: p.avatarBackup ?? null, avatarLocked: false });
    n++;
  }
  return n;
}
