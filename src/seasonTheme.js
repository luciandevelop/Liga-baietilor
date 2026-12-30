// ══════════════════════════════════════════════════════════════════
// 🎄 TEMA DE SEZON — se activează DOAR după ce Adminul activează sezonul.
//
// Cum funcționează (fără să atingem ecranele unul câte unul):
//   • theme.js și matchdayTheme.js își suprascriu culorile la pornire,
//     DACĂ pe acest telefon e memorat că sezonul e activ (localStorage).
//   • După logare, aplicația citește seasonNumbers/season4 (o singură
//     citire). Dacă starea diferă de cea memorată → o memorează și
//     reîncarcă pagina O SINGURĂ DATĂ, ca toate ecranele să ia tema nouă.
//   • Funcționalitățile, navigarea, punctajele: NEATINSE. Doar culori.
// ══════════════════════════════════════════════════════════════════
const KEY = "pl_season_theme";

export function seasonThemeKey() {
  try { return localStorage.getItem(KEY) || null; } catch { return null; }
}
// 🐺 Previzualizarea Sezonului 5: DOAR pe telefonul Adminului (buton în Admin), nu schimbă nimic pentru jucători.
const S5_PREVIEW_KEY = "pl_s5_preview";
export const S5_PREVIEW = (() => { try { return localStorage.getItem(S5_PREVIEW_KEY) === "1"; } catch { return false; } })();
export function setS5Preview(on) {
  try {
    if (on) localStorage.setItem(S5_PREVIEW_KEY, "1"); else localStorage.removeItem(S5_PREVIEW_KEY);
    sessionStorage.removeItem("pl_s5_intro_seen");
  } catch { /* ignore */ }
  window.location.href = "/";
}
export const SEASON_THEME = S5_PREVIEW ? "s5" : seasonThemeKey(); // citit o dată, la pornire
export const isSeasonTheme = (key) => SEASON_THEME === key;

// Sincronizare cu starea reală din Firestore. true = s-a schimbat și pagina se reîncarcă.
export function applySeasonThemeState(key, active) {
  if (S5_PREVIEW) return false; // în previzualizarea S5 nu sincronizăm tema S4
  const want = active ? key : null;
  if (want === SEASON_THEME) return false;
  try {
    if (want) localStorage.setItem(KEY, want); else localStorage.removeItem(KEY);
    // protecție: cel mult o reîncărcare pe sesiune, chiar dacă ceva n-ar merge
    if (sessionStorage.getItem("pl_theme_reloaded") === String(want)) return false;
    sessionStorage.setItem("pl_theme_reloaded", String(want));
  } catch { return false; }
  window.location.reload();
  return true;
}

// Paletele Sezonului 4 — extind ANTETUL APROBAT (vișiniu → bleumarin, lumina roșie a lui Santa
// în stânga, cea verde a lui Grinch în dreapta, auriul titlului). Fundalul paginilor devine
// transparent: în spate stă scena sezonului (SeasonBackdrop). Auriul și textele rămân cele de acum.
const S4 = {
  base: { bg: "transparent", surface: "#111A2B", surfaceElevated: "#162036", surfaceInset: "#0C1322", border: "#263149", borderSubtle: "#1D2740" },
  matchday: { bgBase: "transparent", surface: "#121A2B", surfaceElevated: "#18223A", surfaceInset: "#0D1424" },
};
// Fundalul cardurilor importante (meci, profil): același gradient ca antetul aprobat.
export const S4_CARD_BG = "radial-gradient(11px 11px at 6% 94%, rgba(255,200,110,0.4), transparent 100%), radial-gradient(7px 7px at 13% 88%, rgba(255,90,90,0.4), transparent 100%), radial-gradient(9px 9px at 91% 92%, rgba(110,240,160,0.38), transparent 100%), radial-gradient(12px 12px at 97% 85%, rgba(255,214,140,0.3), transparent 100%), radial-gradient(10px 10px at 9% 7%, rgba(255,200,110,0.55), transparent 100%), radial-gradient(7px 7px at 17% 13%, rgba(255,90,90,0.5), transparent 100%), radial-gradient(14px 14px at 26% 5%, rgba(255,214,140,0.32), transparent 100%), radial-gradient(9px 9px at 78% 9%, rgba(110,240,160,0.45), transparent 100%), radial-gradient(12px 12px at 88% 4%, rgba(255,200,110,0.4), transparent 100%), radial-gradient(6px 6px at 94% 14%, rgba(140,255,190,0.5), transparent 100%), linear-gradient(180deg, rgba(220,235,255,0.07) 0%, rgba(220,235,255,0) 22%), radial-gradient(120% 90% at 0% 0%, rgba(225,29,52,0.22), transparent 55%), radial-gradient(110% 90% at 100% 0%, rgba(74,222,128,0.12), transparent 50%), linear-gradient(160deg, #26101a 0%, #121a2c 55%, #0e1524 100%)";
export const S4_CARD_BORDER = "rgba(232,199,102,0.32)";
// 🐺 Sezonul 5: fier înnegrit, cu lumina caldă a Tronului sus și câte o urmă din culorile caselor în colțuri.
export const S5_CARD_BG = "radial-gradient(120% 70% at 50% -10%, rgba(224,188,74,0.16), transparent 60%), radial-gradient(60% 60% at 0% 100%, rgba(184,196,204,0.08), transparent 70%), radial-gradient(60% 60% at 100% 100%, rgba(234,90,60,0.10), transparent 70%), linear-gradient(180deg, rgba(255,240,210,0.05) 0%, rgba(255,240,210,0) 25%), linear-gradient(160deg, #1d1a14 0%, #15171d 50%, #0f1014 100%)";
export const S5_CARD_BORDER = "rgba(224,188,74,0.34)";
// Sezonul 5 (neutru, până după Etapa 1): piatră întunecată + auriu; fundalul vine din S5Decor.
const S5 = {
  base: { bg: "transparent", surface: "#15171D", surfaceElevated: "#1B1E26", surfaceInset: "#0F1116", border: "#2A2E38", borderSubtle: "#21242C" },
  matchday: { bgBase: "transparent", surface: "#16181E", surfaceElevated: "#1C1F27", surfaceInset: "#101217" },
};
const PALETTES = { s4: S4, s5: S5 };

// Apelat din theme.js / matchdayTheme.js, imediat după definirea culorilor.
export function applySeasonPalette(colorObj, which) {
  const p = SEASON_THEME && PALETTES[SEASON_THEME]?.[which];
  if (p) Object.assign(colorObj, p);
  return colorObj;
}
if (SEASON_THEME && typeof document !== "undefined") {
  document.documentElement.setAttribute("data-season", SEASON_THEME);
}
