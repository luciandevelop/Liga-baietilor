import { getAvatarUrl } from "../assets/avatars";
import { color } from "../theme";

// ══════════════════════════════════════════════════════════════════
// 🎲 Selectorul modului de tragere (Admin) + 📜 Jurnalul public al tragerii.
// Universal: orice surpriză cu dueluri folosește aceleași două piese.
// ══════════════════════════════════════════════════════════════════

export function DrawModeRow({ cfg, value, onChange, disabled, seasonActive, labelStyle, rowStyle, selectStyle }) {
  const [a, b] = cfg.teamOrder;
  return (
    <div style={rowStyle || st.row}>
      <label style={labelStyle || st.label}>🎲 TRAGERE</label>
      <select style={{ ...(selectStyle || st.select), minWidth: 0, maxWidth: "100%" }} value={value || ""} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Random clasic</option>
        <option value="faction" disabled={!seasonActive}>
          {cfg.teams[a].label} vs {cfg.teams[b].label}{seasonActive ? "" : " (după activare)"}
        </option>
      </select>
    </div>
  );
}

const FORMAT_LABEL = { pairs: "Dueluri 1 vs 1", teams: "Dueluri 2 vs 2", halves: "Tabără contra tabără" };

function Who({ uid, profiles, cfg, team, align = "left", size = 34 }) {
  const p = profiles[uid] || {};
  const t = team ? cfg.teams[team] : null;
  const url = getAvatarUrl(p.avatarId);
  const ring = t ? t.text : "rgba(255,255,255,0.3)";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, flexDirection: align === "right" ? "row-reverse" : "row", minWidth: 0, flex: 1 }}>
      <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", border: `2px solid ${ring}`, flexShrink: 0, background: t ? `${t.c1}55` : "#222", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, color: "#fff" }}>
        {url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 22%" }} /> : (p.nickname || "?").slice(0, 1).toUpperCase()}
      </div>
      <div style={{ minWidth: 0, textAlign: align }}>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.nickname || uid}</div>
        {t && <div style={{ fontSize: 9.5, fontWeight: 900, letterSpacing: "0.08em", color: t.text }}>{t.label}</div>}
      </div>
    </div>
  );
}

export function DrawLogView({ log, cfg, profiles = {}, title }) {
  if (!log) return null;
  const teamOf = Object.fromEntries((log.participants || []).map((p) => [p.uid, p.team]));
  const names = Object.fromEntries((log.participants || []).map((p) => [p.uid, { nickname: p.nickname }]));
  const prof = Object.fromEntries(Object.keys(teamOf).map((u) => [u, { ...names[u], ...(profiles[u] || {}) }]));
  const when = log.createdAt?.toMillis ? new Date(log.createdAt.toMillis()) : null;
  const faction = log.mode === "faction";
  const [a, b] = cfg.teamOrder;
  const counts = faction ? cfg.teamOrder.map((t) => `${cfg.teams[t].short} ${log.participants.filter((p) => p.team === t).length}`).join(" · ") : `${log.participants.length} jucători`;
  const vs = <div style={st.vs}>VS</div>;

  return (
    <div style={st.box}>
      <div style={st.head}>📜 JURNALUL TRAGERII{title ? ` · ${title}` : ""}</div>
      <div style={{ ...st.mode, ...(faction ? { background: `linear-gradient(90deg, ${cfg.teams[a].c1}, ${cfg.teams[b].c1})` } : {}) }}>
        {faction ? `${cfg.teams[a].label} vs ${cfg.teams[b].label}` : "Random clasic"} · {FORMAT_LABEL[log.format] || log.format}
      </div>
      <div style={st.meta}>
        🔒 Tras pe server, cu aleatoriu criptografic, o singură dată{when ? ` · ${when.toLocaleString("ro-RO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""} · {counts}
      </div>

      {log.pairs && log.pairs.map((p, i) => (
        <div key={i} style={st.pair}>
          <Who uid={p.a} profiles={prof} cfg={cfg} team={teamOf[p.a]} />
          {vs}
          <Who uid={p.b} profiles={prof} cfg={cfg} team={teamOf[p.b]} align="right" />
        </div>
      ))}
      {log.bye && <div style={st.bye}>Fără adversar (Bye): <b>{prof[log.bye]?.nickname || log.bye}</b></div>}

      {log.groups && log.groups.map((g, i) => (
        <div key={i} style={st.group}>
          <div style={st.gTitle}>DUELUL {i + 1}</div>
          <div style={st.pair}>
            <div style={st.col}>{g.teamA.map((u) => <Who key={u} uid={u} profiles={prof} cfg={cfg} team={teamOf[u]} size={30} />)}</div>
            {vs}
            <div style={st.col}>{g.teamB.map((u) => <Who key={u} uid={u} profiles={prof} cfg={cfg} team={teamOf[u]} align="right" size={30} />)}</div>
          </div>
        </div>
      ))}

      {log.halves && (
        <div style={st.pair}>
          <div style={st.col}>{log.halves.top.map((u) => <Who key={u} uid={u} profiles={prof} cfg={cfg} team={teamOf[u]} size={28} />)}</div>
          {vs}
          <div style={st.col}>{log.halves.bottom.map((u) => <Who key={u} uid={u} profiles={prof} cfg={cfg} team={teamOf[u]} align="right" size={28} />)}</div>
        </div>
      )}
      <div style={st.foot}>Nimeni, nici Adminul, nu poate reface sau modifica tragerea din aplicație.</div>
    </div>
  );
}

const st = {
  row: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8, minWidth: 0 },
  label: { fontSize: 11, fontWeight: 800, color: color.gold, flex: "0 0 auto" },
  select: { flex: "1 1 0", minWidth: 0, width: "100%", maxWidth: "100%", textOverflow: "ellipsis", background: color.surfaceInset, color: color.textPrimary, border: `1px solid ${color.border}`, borderRadius: 6, padding: "6px 6px", fontSize: 12 },
  box: { background: "linear-gradient(180deg, rgba(255,255,255,0.05), rgba(0,0,0,0.25))", border: "1px solid rgba(227,176,75,0.35)", borderRadius: 14, padding: "12px 10px" },
  head: { fontSize: 12, fontWeight: 900, letterSpacing: "0.12em", color: "#E3B04B", marginBottom: 8 },
  mode: { fontSize: 12, fontWeight: 900, color: "#fff", padding: "7px 10px", borderRadius: 8, background: "rgba(255,255,255,0.08)", marginBottom: 6, letterSpacing: "0.03em" },
  meta: { fontSize: 10.5, color: "rgba(255,255,255,0.65)", lineHeight: 1.5, marginBottom: 8 },
  pair: { display: "flex", alignItems: "center", gap: 6, padding: "7px 2px", borderTop: "1px solid rgba(255,255,255,0.07)" },
  vs: { fontSize: 11, fontWeight: 900, color: "#E3B04B", padding: "0 2px", flexShrink: 0 },
  col: { flex: 1, display: "flex", flexDirection: "column", gap: 5, minWidth: 0 },
  group: { marginBottom: 4 },
  gTitle: { fontSize: 9.5, fontWeight: 900, letterSpacing: "0.14em", color: "rgba(255,255,255,0.5)", marginTop: 4 },
  bye: { fontSize: 11.5, color: "rgba(255,255,255,0.75)", padding: "6px 2px" },
  foot: { fontSize: 10, color: "rgba(255,255,255,0.5)", marginTop: 8, textAlign: "center" },
};
