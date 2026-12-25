// ══════════════════════════════════════════════════════════════════
// Căi către imaginile Stories — STATICE, în public/stories/, încărcate
// manual de Lu în GitHub, deja comprimate WebP. Niciun upload, nicio
// citire Firestore pentru asta — doar construcție de URL, din numărul
// de sezon/etapă deja cunoscut.
//
// Structură pe disc (exact cum a cerut):
//   public/stories/sezon-{N}/etapa-{N}/01.webp, 02.webp, ...
//   public/stories/sezon-{N}/sezon/01.webp, 02.webp, ...        (Story de Sezon)
// ══════════════════════════════════════════════════════════════════

export function slideUrl({ seasonNumber, etapaNumber, slideIndex }) {
  const folder = etapaNumber != null
    ? `sezon-${seasonNumber}/etapa-${etapaNumber}`
    : `sezon-${seasonNumber}/sezon`;
  const num = String(slideIndex).padStart(2, "0");
  return `/stories/${folder}/${num}.webp`;
}

// ── Extra OPȚIONAL pe un anumit story: muzică + durate personalizate
// pe slide (numărul slide-ului, de la 1 → milisecunde). Cheia = folderul
// din public/stories/. Story-urile fără intrare aici rămân exact ca
// înainte (6 s/slide, fără sunet). ──
export const STORY_EXTRAS = {
  "sezon-3/sezon": {
    music: "/stories/sezon-3/sezon/muzica.mp3",
    durations: { 12: 10000, 13: 10000, 14: 10000, 15: 9000 }, // total 1:45, cât piesa
    blurFill: true, // fără benzi negre: spațiul liber se umple cu aceeași imagine, estompată
  },
  "sezon-4/etapa-1": {
    music: "/stories/sezon-4/etapa-1/muzica.mp3",
    // 55 s — piesa se încheie în pauza dintre strofe (stingere 51,4 → 54,8 s)
    durations: { 1: 8500, 2: 9500, 3: 7500, 4: 7500, 5: 7000, 6: 7500, 7: 7500 },
    blurFill: true,
  },
  "sezon-4/etapa-2": {
    music: "/stories/sezon-4/etapa-2/melodie.mp3", // nume nou: telefonul ținea minte 1 zi vechea piesă
    // 40 s: remixul Home Alone (doar melodia) — cele 7 slide-uri se termină odată cu piesa
    durations: { 1: 6000, 2: 7000, 3: 5500, 4: 5500, 5: 5500, 6: 5500, 7: 5000 },
    blurFill: true,
  },
  "sezon-4/etapa-3": {
    music: "/stories/sezon-4/etapa-3/muzica.mp3",
    // seria „dosar de poliție” — piesa lui Lu (31 s) prelungită la 59 s, stingere de la 56 s
    durations: { 1: 7500, 2: 7000, 3: 7000, 4: 7000, 5: 6500, 6: 7500, 7: 7000, 8: 7000 },
    blurFill: true,
  },
};

export function storyExtrasFor(slideUrls) {
  const m = (slideUrls?.[0] || "").match(/^\/stories\/(.+)\/\d+\.webp$/);
  return m ? STORY_EXTRAS[m[1]] || null : null;
}

// ── seasons/{id} NU are un câmp numeric de sezon — numerotarea vine
// STRICT din poziția cronologică (listSeasons(), deja folosit oricum
// pentru arhivă/selector, nicio citire nouă). Sezonul cel mai vechi
// (createdAt cel mai mic) = Sezonul 1. ──
export function seasonNumberFromList(seasonId, allSeasons) {
  const sortedAsc = [...allSeasons].sort((a, b) => {
    const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return ta - tb;
  });
  const idx = sortedAsc.findIndex((s) => s.id === seasonId);
  return idx >= 0 ? idx + 1 : null;
}
