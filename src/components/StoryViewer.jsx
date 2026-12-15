import { useEffect, useMemo, useRef, useState } from "react";
import { color, font } from "../matchdayTheme";
import { storyExtrasFor } from "../storyAssets";

const SLIDE_DURATION_MS = 6000;

// ══════════════════════════════════════════════════════════════════
// StoryViewer — full-screen, fără header/bottom nav (randat separat,
// în afara navigației normale — vezi App.jsx). Nu salvează progres
// intermediar — un Story reînceput pornește mereu de la slide 1.
// "Văzut" se marchează STRICT la finalul ultimului slide, o dată,
// via onComplete (apelantul face scrierea reală pe users/{uid}).
// ══════════════════════════════════════════════════════════════════
export default function StoryViewer({ slideUrls, onClose, onComplete, onOpenArchive, onOpenLeaderboard, isSeasonStory = false }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1, progresul slide-ului curent
  const [reachedEnd, setReachedEnd] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const rafRef = useRef(null);
  const completedRef = useRef(false);
  // Timpul scurs pe slide-ul curent se păstrează la pauză (ca la Instagram):
  // ții apăsat → imaginea rămâne pe ecran, bara se oprește; ridici degetul → continuă de unde a rămas.
  const elapsedRef = useRef(0);
  const lastTsRef = useRef(null);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const total = slideUrls.length;

  // ── Extra opțional (muzică + durate pe slide) — doar story-urile din STORY_EXTRAS ──
  const extras = useMemo(() => storyExtrasFor(slideUrls), [slideUrls]);
  const audioRef = useRef(null);
  const [muted, setMuted] = useState(false);
  const [needsTap, setNeedsTap] = useState(false); // browserul a blocat pornirea automată a sunetului

  // Muzica nu se taie brusc: se stinge în `ms` milisecunde, apoi se oprește.
  // (pe iPhone volumul nu se poate coborî din cod — acolo doar se oprește la final)
  const fadeRef = useRef(null);
  function fadeOut(a, ms, onDone) {
    clearInterval(fadeRef.current);
    const start = a.volume;
    const t0 = Date.now();
    fadeRef.current = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      try { a.volume = Math.max(0, start * (1 - k)); } catch { /* iOS */ }
      if (k >= 1) { clearInterval(fadeRef.current); a.pause(); onDone?.(); }
    }, 50);
  }

  useEffect(() => {
    if (!extras?.music) return undefined;
    const a = new Audio(extras.music);
    a.preload = "auto";
    audioRef.current = a;
    a.play().then(() => setNeedsTap(false)).catch(() => setNeedsTap(true));
    return () => {
      audioRef.current = null;
      // la închidere: stingere scurtă, apoi eliberăm fișierul
      fadeOut(a, 800, () => { a.removeAttribute("src"); a.load(); });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extras]);

  // ținut apăsat = pauză și la muzică; ridici degetul = continuă
  useEffect(() => {
    const a = audioRef.current;
    if (!a || needsTap || reachedEnd) return;
    if (paused) a.pause();
    else if (a.paused && !a.ended) a.play().catch(() => {});
  }, [paused, needsTap, reachedEnd]);

  // Story terminat → piesa se stinge în 2 s. Dacă se întoarce de pe final → reia.
  useEffect(() => {
    const a = audioRef.current;
    if (!a || needsTap) return;
    if (reachedEnd) fadeOut(a, 2000);
    else if (a.paused && !a.ended && a.currentTime > 0) {
      clearInterval(fadeRef.current);
      try { a.volume = 1; } catch { /* iOS */ }
      a.play().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reachedEnd]);

  useEffect(() => { if (audioRef.current) audioRef.current.muted = muted; }, [muted]);

  function startMusicFromTap() {
    const a = audioRef.current;
    if (!a || !needsTap) return;
    a.play().then(() => setNeedsTap(false)).catch(() => {});
  }

  function toggleSound() {
    if (needsTap) { setMuted(false); startMusicFromTap(); return; }
    setMuted((m) => !m);
  }

  // Slide nou: resetăm progresul și imaginea DOAR la schimbarea slide-ului (nu la pauză).
  const imgRef = useRef(null);
  useEffect(() => {
    setProgress(0);
    // dacă imaginea e deja în cache și s-a încărcat instant, nu o mai ascundem (altfel rămânea ecran negru)
    const im = imgRef.current;
    setImgLoaded(!!(im && im.complete && im.naturalWidth > 0));
    elapsedRef.current = 0;
    lastTsRef.current = null;
  }, [index]);

  useEffect(() => {
    if (index >= total - 1 && reachedEnd) return; // ultimul slide, deja oprit acolo
    const slideDuration = extras?.durations?.[index + 1] || SLIDE_DURATION_MS;

    function tick(ts) {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      // pauză (degetul ținut apăsat) sau imaginea încă se încarcă → timpul nu curge
      if (pausedRef.current || !imgLoadedRef.current || last == null) { rafRef.current = requestAnimationFrame(tick); return; }
      elapsedRef.current += Math.min(100, ts - last);
      const elapsed = elapsedRef.current;
      const p = Math.min(1, elapsed / slideDuration);
      setProgress(p);
      if (p >= 1) {
        if (index < total - 1) {
          setIndex((i) => i + 1);
        } else {
          setReachedEnd(true);
          if (!completedRef.current) { completedRef.current = true; onComplete?.(); }
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, reachedEnd]);

  const imgLoadedRef = useRef(false);
  imgLoadedRef.current = imgLoaded;

  // Atingere scurtă = navigare; ținut apăsat = pauză (ridicarea degetului NU mai sare slide-ul).
  const pressRef = useRef({ t: 0, holding: false, timer: null });
  function pressStart() {
    startMusicFromTap(); // pe iPhone sunetul pornește abia la prima atingere
    pressRef.current.t = Date.now();
    pressRef.current.holding = false;
    clearTimeout(pressRef.current.timer);
    pressRef.current.timer = setTimeout(() => { pressRef.current.holding = true; setPaused(true); }, 180);
  }
  function pressEnd(action) {
    clearTimeout(pressRef.current.timer);
    const wasHolding = pressRef.current.holding;
    pressRef.current.holding = false;
    setPaused(false);
    if (!wasHolding && Date.now() - pressRef.current.t < 400) action();
  }

  function goNext() {
    if (index < total - 1) { setIndex((i) => i + 1); }
    else {
      setReachedEnd(true);
      if (!completedRef.current) { completedRef.current = true; onComplete?.(); }
    }
  }
  function goPrev() {
    if (reachedEnd) { setReachedEnd(false); return; } // revino pe ultimul slide, nu inchide
    if (index > 0) setIndex((i) => i - 1);
  }

  return (
    <div style={s.overlay}>
      {extras?.blurFill && (
        <div key={`bg-${index}`} style={{ ...s.blurBg, backgroundImage: `url(${slideUrls[index]})` }} aria-hidden="true" />
      )}
      <div style={s.progressRow}>
        {slideUrls.map((_, i) => (
          <div key={i} style={s.progressTrack}>
            <div style={{
              ...s.progressFill,
              width: i < index || (i === index && reachedEnd) ? "100%" : i === index ? `${progress * 100}%` : "0%",
            }} />
          </div>
        ))}
      </div>

      <button type="button" style={s.closeBtn} onClick={onClose} aria-label="Închide">✕</button>
      {extras?.music && (
        <button type="button" style={s.soundBtn} onClick={toggleSound} aria-label={muted || needsTap ? "Pornește sunetul" : "Oprește sunetul"}>
          {muted || needsTap ? "🔇" : "🔊"}
        </button>
      )}

      <div style={s.imageWrap}>
        {!imgLoaded && <div style={s.imageSkeleton} />}
        <img
          ref={imgRef}
          key={index}
          src={slideUrls[index]}
          alt=""
          style={{ ...s.image, opacity: imgLoaded ? 1 : 0 }}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgLoaded(true)}
          draggable={false}
        />
        {/* preload discret pentru urmatorul slide */}
        {index < total - 1 && <link rel="preload" as="image" href={slideUrls[index + 1]} />}
      </div>

      {!reachedEnd && (
        <div style={s.tapZones}>
          <div
            style={s.tapLeft}
            onPointerDown={pressStart} onPointerUp={() => pressEnd(goPrev)}
            onPointerCancel={() => pressEnd(() => {})} onPointerLeave={() => pressRef.current.holding && pressEnd(() => {})}
            onContextMenu={(e) => e.preventDefault()}
          />
          <div
            style={s.tapRight}
            onPointerDown={pressStart} onPointerUp={() => pressEnd(goNext)}
            onPointerCancel={() => pressEnd(() => {})} onPointerLeave={() => pressRef.current.holding && pressEnd(() => {})}
            onContextMenu={(e) => e.preventDefault()}
          />
        </div>
      )}

      {reachedEnd && (
        <div style={s.endActions}>
          <button type="button" style={s.endBtnPrimary} onClick={onOpenLeaderboard}>🏆 Vezi Clasamentul</button>
          <button type="button" style={s.endBtnSecondary} onClick={onOpenArchive}>📖 Poveștile PLAY LEAGUE</button>
        </div>
      )}

      {isSeasonStory && <div style={s.seasonTag}>🏆 Povestea sezonului</div>}
    </div>
  );
}

const s = {
  overlay: { position: "fixed", inset: 0, background: "#000", zIndex: 9999, display: "flex", flexDirection: "column",
    userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", touchAction: "manipulation" },
  progressRow: { display: "flex", gap: 4, padding: "10px 10px 0", zIndex: 3 },
  progressTrack: { flex: 1, height: 2.5, borderRadius: 2, background: "rgba(255,255,255,0.25)", overflow: "hidden" },
  progressFill: { height: "100%", background: color.goldLight, transition: "width 60ms linear" },
  closeBtn: {
    position: "absolute", top: 18, right: 12, zIndex: 4, width: 40, height: 40, borderRadius: 20,
    background: "rgba(0,0,0,0.35)", border: "none", color: "#fff", fontSize: 16, cursor: "pointer",
  },
  blurBg: {
    position: "absolute", inset: -60, zIndex: 0, pointerEvents: "none",
    backgroundSize: "cover", backgroundPosition: "center",
    filter: "blur(30px) brightness(0.5) saturate(1.2)",
  },
  soundBtn: {
    position: "absolute", top: 18, right: 58, zIndex: 4, width: 40, height: 40, borderRadius: 20,
    background: "rgba(0,0,0,0.35)", border: "none", color: "#fff", fontSize: 16, cursor: "pointer",
  },
  imageWrap: { position: "relative", flex: 1, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  imageSkeleton: { position: "absolute", inset: 0, background: "#0A0D14" },
  image: { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", transition: "opacity 150ms ease" },
  tapZones: { position: "absolute", inset: 0, display: "flex", zIndex: 2 },
  tapLeft: { width: "35%", height: "100%", cursor: "pointer", WebkitTouchCallout: "none", WebkitTapHighlightColor: "transparent" },
  tapRight: { width: "65%", height: "100%", cursor: "pointer", WebkitTouchCallout: "none", WebkitTapHighlightColor: "transparent" },
  endActions: {
    position: "absolute", left: 0, right: 0, bottom: 28, zIndex: 4,
    display: "flex", flexDirection: "column", gap: 10, padding: "0 20px",
  },
  endBtnPrimary: {
    padding: "13px 0", borderRadius: 14, border: "none", background: color.goldLight,
    color: "#12141C", fontWeight: 700, fontSize: 14, fontFamily: font.body, cursor: "pointer",
  },
  endBtnSecondary: {
    padding: "13px 0", borderRadius: 14, border: "1px solid rgba(255,255,255,0.3)", background: "rgba(0,0,0,0.35)",
    color: "#fff", fontWeight: 600, fontSize: 13.5, fontFamily: font.body, cursor: "pointer",
  },
  seasonTag: {
    position: "absolute", top: 18, left: 12, zIndex: 4, background: "rgba(212,175,55,0.18)",
    border: `1px solid ${color.gold}`, borderRadius: 20, padding: "4px 10px", color: color.goldLight,
    fontSize: 10.5, fontWeight: 700, fontFamily: font.body,
  },
};
