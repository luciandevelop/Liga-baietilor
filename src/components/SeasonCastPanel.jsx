import { useEffect, useMemo, useState } from "react";
import { auth } from "../firebase";
import { color } from "../theme";
import { getAvatarUrl } from "../assets/avatars";
import { listGeneralLeaderboard } from "../services/adminService";
import { IMAGE_LABELS, characterById, charactersOfTeam, computeSnake, figureUrl, leaderCharacters, validateCast } from "../services/seasonCast";
import {
  activateSeason, getSeasonCast, getSeasonDraft, playerCode, restorePersonalAvatars, saveSeasonDraft, seasonAvatarIdFor, setSeasonActive,
} from "../services/seasonCastService";

// ══════════════════════════════════════════════════════════════════
// 🎄 Admin — PANOUL DE SEZON (general, refolosibil pentru orice sezon cu tabere).
//   ① sursa clasamentului → ② Snake (doar taberele) → ③ personajele (în tabăra proprie)
//   → ④ verificare → ⑤ ACTIVARE (avatare blocate + distribuție publică + tema)
//   → la final: restaurarea avatarelor personale.
// Ciorna stă în seasonDraft (vizibilă doar Adminului) până la activare.
// ══════════════════════════════════════════════════════════════════
export default function SeasonCastPanel({ cfg, players = [], onChanged }) {
  const [excluded, setExcluded] = useState([]);        // retrași: nu intră în Sezonul 4 (nu sunt dezactivați de aici)
  const [ranking, setRanking] = useState(null);
  const [placed, setPlaced] = useState({});
  const [chars, setChars] = useState({});
  const [cast, setCast] = useState(null);
  const [imgOk, setImgOk] = useState({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [dirty, setDirty] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const active = useMemo(() => players.filter((p) => p.status === "active"), [players]);
  const participants = useMemo(() => active.filter((p) => !excluded.includes(p.uid)), [active, excluded]);
  const byUid = useMemo(() => Object.fromEntries(players.map((p) => [p.uid, p])), [players]);
  const [ta, tb] = cfg.teamOrder;

  useEffect(() => {
    Promise.all([getSeasonDraft(cfg), getSeasonCast(cfg)]).then(([d, c]) => {
      if (d) { setExcluded(d.excluded || []); setPlaced(d.placed || {}); setChars(d.chars || {}); }
      setCast(c); setLoaded(true);
    }).catch((e) => { setMsg(`Eroare la citire: ${e.code || e.message}`); setLoaded(true); });
  }, [cfg]);

  // Clasamentul GENERAL (cumulat, toate sezoanele) — decizia Adminului pentru Sezonul 4.
  useEffect(() => {
    listGeneralLeaderboard().then((rows) => setRanking(rows.map((r) => ({ uid: r.uid, nickname: r.nickname, points: r.seasonPoints || 0 })))).catch((e) => setMsg(`Eroare clasament: ${e.message}`));
  }, [players]);

  const snake = useMemo(() => (ranking ? computeSnake(cfg, ranking, participants.map((p) => ({ uid: p.uid, nickname: p.nickname })), placed) : null), [cfg, ranking, participants, placed]);
  // Personajele automate (locul 1, locul 2) — mereu din Snake-ul curent.
  const allChars = useMemo(() => {
    if (!snake) return chars;
    const lead = leaderCharacters(cfg, snake.rows);
    const leadIds = new Set(Object.values(cfg.leaders));
    const out = {};
    Object.entries(chars).forEach(([u, c]) => { if (!leadIds.has(c)) out[u] = c; });
    return { ...out, ...lead };
  }, [cfg, snake, chars]);

  // Verificarea celor 4 imagini ale fiecăruia: portretul (avatars/<pack>/<cod>.webp) + personajul întreg (3 ipostaze).
  const [checkRun, setCheckRun] = useState(0);
  useEffect(() => {
    if (!snake) return;
    const mark = (uid, k, ok) => setImgOk((m) => ({ ...m, [uid]: { ...(m[uid] || {}), [k]: ok } }));
    snake.rows.forEach((r) => {
      const p = byUid[r.uid];
      const code = playerCode(p || { nickname: r.nickname });
      const urls = { portret: p ? getAvatarUrl(seasonAvatarIdFor(cfg, p)) : null };
      cfg.figureKinds.forEach((k) => { urls[k] = figureUrl(cfg, code, k); });
      Object.entries(urls).forEach(([k, url]) => {
        if (!url) { mark(r.uid, k, false); return; }
        const im = new Image();
        im.onload = () => mark(r.uid, k, im.naturalWidth > 0);
        im.onerror = () => mark(r.uid, k, false);
        im.src = url + (checkRun ? `?v=${checkRun}` : "");
      });
    });
  }, [snake, byUid, cfg, checkRun]);

  const verdict = useMemo(() => {
    if (!snake) return null;
    const v = validateCast(cfg, snake, allChars, imgOk);
    const still = active.filter((p) => excluded.includes(p.uid));
    if (still.length) v.checks.push({ ok: false, level: "warn", text: `Retrași, dar încă activi: ${still.map((p) => p.nickname).join(", ")} — scoate-i din competiție înainte de prima tragere` });
    return v;
  }, [cfg, snake, allChars, imgOk, active, excluded]);
  function toggleExcluded(uid) { setExcluded((l) => (l.includes(uid) ? l.filter((u) => u !== uid) : [...l, uid])); setDirty(true); }
  const ties = useMemo(() => {
    if (!snake) return [];
    const out = [];
    for (let i = 1; i < snake.rows.length; i++) {
      const a = snake.rows[i - 1], b = snake.rows[i];
      if (a.points != null && a.points === b.points && a.team !== b.team) out.push(`locurile ${a.pos}–${b.pos} (${a.nickname} / ${b.nickname}, ${a.points}p)`);
    }
    return out;
  }, [snake]);

  function setChar(uid, cid) { setChars((m) => ({ ...m, [uid]: cid || undefined })); setDirty(true); }
  function place(uid, pos) { setPlaced((m) => ({ ...m, [uid]: pos ? Number(pos) : undefined })); setDirty(true); }

  async function run(key, fn) {
    setBusy(key); setMsg("");
    try { await fn(); } catch (e) { setMsg(`Eroare: ${e.code || e.message}`); }
    setBusy("");
  }
  async function doSave() {
    const clean = Object.fromEntries(Object.entries(allChars).filter(([, c]) => c));
    await saveSeasonDraft(cfg, { source: "general", excluded, placed: Object.fromEntries(Object.entries(placed).filter(([, v]) => v)), chars: clean });
    setDirty(false);
  }
  const save = () => run("save", async () => { await doSave(); setMsg("✓ Ciorna e salvată (o vede doar Adminul)."); });
  const testOnMe = () => run("test", async () => {
    const me = auth.currentUser?.uid;
    if (!me || !snake.rows.some((r) => r.uid === me)) throw new Error("Nu ești în distribuție.");
    if (!window.confirm("Aplici avatarul de Crăciun DOAR pe contul tău, ca test? Sezonul NU se activează.")) return;
    await activateSeason(cfg, players, snake, allChars, { onlyUids: [me] });
    setMsg("✓ Avatarul tău de sezon e aplicat (test). Restaurezi cu butonul de jos."); onChanged?.();
  });
  const activate = () => run("activate", async () => {
    const a = snake.counts[ta], b = snake.counts[tb];
    if (!window.confirm(`ACTIVEZI SEZONUL ${cfg.number} — ${cfg.name.toUpperCase()}\n\n• ${cfg.teams[ta].label}: ${a} · ${cfg.teams[tb].label}: ${b}\n• avatarele de sezon se aplică și se blochează pentru toți\n• tema, antetul și intro-urile pornesc pentru toată lumea\n\nAvatarele personale se păstrează și revin la final.`)) return;
    await doSave();
    const r = await activateSeason(cfg, players, snake, allChars);
    setCast(await getSeasonCast(cfg));
    setMsg(`🎄 ${cfg.name} e ACTIV. Avatare aplicate: ${r.applied}.`); onChanged?.();
  });
  const pause = (on) => run("pause", async () => {
    if (!window.confirm(on ? "Repornești tema sezonului pentru toți?" : "OPREȘTI tema sezonului (urgență)? Avatarele rămân.")) return;
    await setSeasonActive(cfg, on); setCast(await getSeasonCast(cfg));
    setMsg(on ? "✓ Tema a repornit." : "⏸ Tema e oprită.");
  });
  const restore = () => run("restore", async () => {
    if (!window.confirm("Restaurezi avatarele personale pentru TOȚI (final de sezon)?")) return;
    const n = await restorePersonalAvatars(players);
    setMsg(`✓ ${n} avatare personale restaurate.`); onChanged?.();
  });

  if (!loaded) return <p style={st.hint}>Se încarcă…</p>;
  const isActive = cast?.active === true;
  const teamBox = (t) => {
    const team = cfg.teams[t];
    const rows = snake.rows.filter((r) => r.team === t);
    const used = new Set(rows.map((r) => allChars[r.uid]).filter(Boolean));
    return (
      <div key={t} style={{ ...st.team, borderColor: team.c1, background: `linear-gradient(180deg, ${team.c1}33, transparent 70%)` }}>
        <div style={{ ...st.teamHead, color: team.text }}>{team.label} <span style={st.count}>{rows.length}</span></div>
        {rows.map((r) => {
          const p = byUid[r.uid];
          const leader = cfg.leaders[r.pos];
          const ok = imgOk[r.uid] || {};
          const url = ok.portret ? getAvatarUrl(seasonAvatarIdFor(cfg, p)) : null;
          return (
            <div key={r.uid} style={st.row}>
              <div style={st.thumb}>{url ? <img src={url} alt="" style={st.img} /> : <span style={{ fontSize: 10 }}>{ok.portret === false ? "❌" : "…"}</span>}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={st.nick}><span style={{ color: team.text }}>#{r.pos}</span> {r.nickname}{r.newcomer ? " 🆕" : ""}</div>
                <div style={st.sub}>{r.points != null ? `${r.points}p · ` : ""}cod: <b>{playerCode(p || { nickname: r.nickname })}</b></div>
                <div style={st.imgs}>
                  {["portret", ...cfg.figureKinds].map((k) => (
                    <span key={k} style={{ ...st.imgChip, ...(ok[k] === true ? st.imgOk : ok[k] === false ? st.imgNo : {}) }}>{ok[k] === true ? "✓" : ok[k] === false ? "✗" : "…"} {IMAGE_LABELS[k]}</span>
                  ))}
                </div>
                {leader ? (
                  <div style={{ ...st.leader, color: team.text }}>★ {characterById(cfg, leader)?.name} (automat)</div>
                ) : (
                  <select style={st.sel} value={allChars[r.uid] || ""} disabled={!!cast} onChange={(e) => setChar(r.uid, e.target.value)}>
                    <option value="">— alege personajul —</option>
                    {charactersOfTeam(cfg, t).filter((c) => !Object.values(cfg.leaders).includes(c.id) && (!used.has(c.id) || allChars[r.uid] === c.id)).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div>
      <div style={{ ...st.status, ...(isActive ? st.statusOn : {}) }}>
        {isActive ? `🎄 ACTIV — ${cfg.name}` : cast ? "⏸ Oprit (distribuția e publicată, tema e oprită)" : "📝 Ciornă — nimic nu e vizibil pentru jucători"}
      </div>

      <div style={st.step}>① Participanții Sezonului 4</div>
      <p style={st.hint}>Snake folosește clasamentul <b>General</b> (cumulat, toate sezoanele). Debifează cine se retrage: locurile se renumerotează între cei rămași.</p>
      <div style={st.chips}>
        {active.map((p) => {
          const out = excluded.includes(p.uid);
          return (
            <button key={p.uid} type="button" disabled={!!cast} onClick={() => toggleExcluded(p.uid)} style={{ ...st.chip, ...(out ? st.chipOut : {}) }}>
              {out ? "✗" : "✓"} {p.nickname}
            </button>
          );
        })}
      </div>
      {!ranking && <p style={st.hint}>Se calculează clasamentul…</p>}

      {snake && (
        <>
          <p style={st.hint}>
            <b>{snake.rows.length} participanți.</b>
            {snake.dropped.length > 0 && <> Nu intră în calcul: {snake.dropped.map((r) => r.nickname).join(", ")}.</>}
          </p>
          {snake.newcomers.map((p) => (
            <div key={p.uid} style={st.warnBox}>
              🆕 <b>{p.nickname}</b> nu e în clasament. Poziția lui o decizi tu:{" "}
              <select style={st.sel} value={placed[p.uid] || ""} disabled={!!cast} onChange={(e) => place(p.uid, e.target.value)}>
                <option value="">— loc —</option>
                {Array.from({ length: snake.rows.length + snake.missing.length }, (_, i) => i + 1).map((n) => <option key={n} value={n}>locul {n}</option>)}
              </select>
            </div>
          ))}
          {ties.length > 0 && <div style={st.warnBox}>⚠️ Egalitate de puncte între tabere: {ties.join("; ")}. Ordinea e cea din clasamentul aplicației.</div>}

          <div style={st.step}>② Taberele (Snake) și personajele</div>
          <div style={st.teams}>{cfg.teamOrder.map(teamBox)}</div>

          <div style={{ ...st.step, display: "flex", justifyContent: "space-between", alignItems: "center" }}>③ Verificare automată
            <button type="button" style={st.mini} onClick={() => { setImgOk({}); setCheckRun((x) => x + 1); }}>↻ Reverifică imaginile</button>
          </div>
          <div style={st.checks}>
            {verdict.checks.map((c, i) => (
              <div key={i} style={{ ...st.check, color: c.level === "ok" ? "#9be3a9" : c.level === "warn" ? "#f3cf6b" : "#f28b82" }}>
                {c.level === "ok" ? "✓" : c.level === "warn" ? "⚠️" : "✗"} {c.text}
              </div>
            ))}
          </div>

          <div style={st.step}>④ Acțiuni</div>
          <div style={st.rowWrap}>
            <button type="button" style={st.btn} disabled={!!busy || isActive} onClick={save}>{busy === "save" ? "…" : `💾 Salvează ciorna${dirty ? " •" : ""}`}</button>
            <button type="button" style={st.btn} disabled={!!busy || isActive} onClick={testOnMe}>🧪 Aplică doar pe mine (test)</button>
          </div>
          {!cast && (
            <button type="button" style={{ ...st.big, opacity: verdict.ready && !busy ? 1 : 0.45 }} disabled={!verdict.ready || !!busy} onClick={activate}>
              {busy === "activate" ? "Se activează…" : `🎄 ACTIVEAZĂ ${cfg.name.toUpperCase()}`}
            </button>
          )}
        </>
      )}
      {cast && (
        <div style={st.rowWrap}>
          <button type="button" style={st.btn} disabled={!!busy} onClick={() => pause(!isActive)}>{isActive ? "⏸ Oprește tema (urgență)" : "▶ Repornește tema"}</button>
        </div>
      )}
      <div style={st.rowWrap}>
        <button type="button" style={st.btnGhost} disabled={!!busy} onClick={restore}>↩ Restaurează avatarele personale (final de sezon)</button>
      </div>
      {msg && <p style={{ ...st.hint, color: color.goldLight, fontWeight: 700 }}>{msg}</p>}
    </div>
  );
}

const st = {
  hint: { fontSize: 11.5, color: color.textMuted, lineHeight: 1.5, margin: "0 0 8px" },
  status: { fontSize: 12, fontWeight: 800, padding: "8px 10px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: `1px solid ${color.border}`, color: color.textSecondary, marginBottom: 10 },
  statusOn: { background: "linear-gradient(90deg, rgba(179,18,31,0.35), rgba(30,122,58,0.35))", color: "#fff", borderColor: "rgba(227,176,75,0.6)" },
  step: { fontSize: 11, fontWeight: 900, letterSpacing: "0.08em", color: color.gold, margin: "14px 0 6px", textTransform: "uppercase" },
  rowWrap: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8, alignItems: "center" },
  imgs: { display: "flex", flexWrap: "wrap", gap: 3, marginBottom: 4 },
  imgChip: { fontSize: 9.5, fontWeight: 700, padding: "1px 5px", borderRadius: 4, background: "rgba(255,255,255,0.06)", color: color.textMuted },
  imgOk: { background: "rgba(63,168,92,0.16)", color: "#9be3a9" },
  imgNo: { background: "rgba(181,69,61,0.22)", color: "#f6a39b" },
  mini: { background: "transparent", border: `1px solid ${color.border}`, color: color.textSecondary, borderRadius: 6, padding: "3px 7px", fontSize: 10.5, fontWeight: 700, letterSpacing: 0, textTransform: "none" },
  chips: { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 },
  chip: { background: "rgba(63,168,92,0.14)", border: "1px solid rgba(63,168,92,0.45)", color: "#cfeed6", borderRadius: 999, padding: "5px 10px", fontSize: 11.5, fontWeight: 700 },
  chipOut: { background: "rgba(181,69,61,0.12)", border: "1px solid rgba(181,69,61,0.45)", color: "#f0a59e", textDecoration: "line-through" },
  seg: { background: "rgba(255,255,255,0.05)", border: `1px solid ${color.border}`, borderRadius: 999, padding: "7px 12px", fontSize: 12, fontWeight: 700, color: color.textSecondary },
  segOn: { background: color.goldGradient, border: "none", borderRadius: 999, padding: "7px 12px", fontSize: 12, fontWeight: 800, color: color.goldOn },
  teams: { display: "grid", gridTemplateColumns: "1fr", gap: 10 },
  team: { border: "1.5px solid", borderRadius: 12, padding: "8px 8px 4px" },
  teamHead: { fontSize: 12.5, fontWeight: 900, letterSpacing: "0.1em", marginBottom: 4, display: "flex", justifyContent: "space-between" },
  count: { fontSize: 11, color: "#fff", opacity: 0.7 },
  row: { display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: "1px solid rgba(255,255,255,0.07)" },
  thumb: { width: 38, height: 53, borderRadius: 6, overflow: "hidden", background: color.surfaceInset, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  img: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 22%" },
  nick: { fontSize: 12.5, fontWeight: 800, color: color.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  sub: { fontSize: 10.5, color: color.textMuted, marginBottom: 3 },
  leader: { fontSize: 11.5, fontWeight: 800 },
  sel: { background: color.surfaceInset, color: color.textPrimary, border: `1px solid ${color.border}`, borderRadius: 6, padding: "5px 4px", fontSize: 12, maxWidth: "100%" },
  warnBox: { fontSize: 11.5, color: "#f3cf6b", background: "rgba(243,207,107,0.08)", border: "1px solid rgba(243,207,107,0.3)", borderRadius: 8, padding: "7px 9px", marginBottom: 8, lineHeight: 1.5 },
  checks: { background: "rgba(0,0,0,0.25)", borderRadius: 8, padding: "6px 9px" },
  check: { fontSize: 11.5, lineHeight: 1.7, fontWeight: 600 },
  btn: { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 6, padding: "8px 12px", fontSize: 12, fontWeight: 700, color: "#fff" },
  btnGhost: { background: "transparent", border: `1px dashed ${color.border}`, borderRadius: 6, padding: "7px 10px", fontSize: 11.5, fontWeight: 700, color: color.textMuted, marginTop: 6 },
  big: { width: "100%", marginTop: 6, marginBottom: 8, padding: "13px 12px", borderRadius: 10, border: "1px solid rgba(227,176,75,0.8)", background: "linear-gradient(90deg, #8E1A22, #B3121F 45%, #1E7A3A 55%, #145227)", color: "#FFF3D6", fontSize: 13.5, fontWeight: 900, letterSpacing: "0.04em", boxShadow: "0 0 22px rgba(227,176,75,0.35)" },
};
