import { useEffect, useMemo, useRef, useState } from "react";
import {
  getMyPenaltyPairing, listOtherPenaltyPairings, getPenaltySubmittedUids,
  submitSnowballChoices, getSnowballChoices,
} from "../services/surprisesService";
import { getUserPublicProfiles } from "../services/profilesService";
import { computeSnowballDuel } from "../services/snowballLogic";
import { getAvatarUrl } from "../assets/avatars";
import { useSeasonCast } from "./SeasonIdentity";
import { useXmasSound, unlockAudio } from "./xmasAudio";
import SnowballExperience from "./SnowballExperience";
import SnowballShow from "./SnowballShow";

// ══════════════════════════════════════════════════════════════════
// ❄️ BĂTAIA CU BULGĂRI — legătura cu etapa (Surpriza mică, Sezonul 4).
//   Perechile vin din tragerea de la Dezvăluire (ca la Penalty); alegerile se
//   salvează o singură dată (create-only), iar alegerile adversarului se pot
//   citi doar după ce ați trimis amândoi (regulile Firestore decid, nu ecranul).
//   Jos: bătăile celorlalți — le poți vedea după ce ai trimis și tu.
// ══════════════════════════════════════════════════════════════════

// jucătorul cu personajul lui din Sezonul 4 (poză întreagă: neutru / victorie / înfrângere)
function playerOf(uid, profile, cast) {
  const url = getAvatarUrl(profile?.avatarId) || "";
  const m = /avatars\/s4\/([^/?#]+)\.[a-z0-9]+$/i.exec(decodeURIComponent(url));
  const code = m ? m[1] : null; const base = url.slice(0, Math.max(0, url.indexOf("avatars/s4/")));
  const fig = (pose) => (code ? `${base}s4/personaje/${code}_${pose}.webp` : null);
  return { uid, name: profile?.nickname || "?", img: url, code: code || uid, faction: cast?.[uid]?.team === "grinch" ? "grinch" : "santa", figure: { neutru: fig("neutru"), victorie: fig("victorie"), infrangere: fig("infrangere") } };
}

export default function SnowballSurprise({ gameweekId, uid, resolved, myResult }) {
  const { cast } = useSeasonCast();
  const { on: soundOn, toggle } = useXmasSound();
  const [st, setSt] = useState({ loading: true });
  const [watch, setWatch] = useState(null); // { A, B, duel }
  const [watchErr, setWatchErr] = useState("");
  const alive = useRef(true);

  async function refresh() {
    const [pair, others, submitted, mine] = await Promise.all([
      getMyPenaltyPairing(gameweekId, uid).catch(() => null),
      listOtherPenaltyPairings(gameweekId, uid).catch(() => []),
      getPenaltySubmittedUids(gameweekId),
      getSnowballChoices(gameweekId, uid),
    ]);
    const oppUid = pair?.opponentUid || null;
    const uids = [...new Set([uid, oppUid, ...others.flatMap((p) => [p.playerA, p.playerB])].filter(Boolean))];
    const profiles = uids.length ? await getUserPublicProfiles(uids).catch(() => ({})) : {};
    const opp = mine && oppUid && submitted.has(oppUid) ? await getSnowballChoices(gameweekId, oppUid) : null;
    if (alive.current) setSt({ loading: false, pair, others, submitted, mine, opp, profiles });
  }
  useEffect(() => { alive.current = true; refresh(); return () => { alive.current = false; }; /* eslint-disable-next-line */ }, [gameweekId, uid]);
  // cât aștepți adversarul, verificăm din când în când dacă a trimis
  const waiting = !st.loading && st.mine && st.pair?.opponentUid && !st.opp && !resolved;
  useEffect(() => { if (!waiting) return undefined; const id = setInterval(refresh, 20000); return () => clearInterval(id); /* eslint-disable-next-line */ }, [waiting]);

  const me = useMemo(() => playerOf(uid, st.profiles?.[uid], cast), [uid, st.profiles, cast]);
  const oppUid = st.pair?.opponentUid || null;
  const opp = useMemo(() => (oppUid ? playerOf(oppUid, st.profiles?.[oppUid], cast) : null), [oppUid, st.profiles, cast]);

  if (st.loading) return <div style={s.note}>Se încarcă bătaia…</div>;
  if (!st.pair) return <div style={s.note}>Nu ai pereche la bătaia cu bulgări etapa asta.</div>;

  async function openOther(p) {
    setWatchErr("");
    const [a, b] = await Promise.all([getSnowballChoices(gameweekId, p.playerA), getSnowballChoices(gameweekId, p.playerB)]);
    if (!a || !b) { setWatchErr("Bătaia lor nu se poate vedea încă."); return; }
    unlockAudio();
    setWatch({ A: playerOf(p.playerA, st.profiles?.[p.playerA], cast), B: playerOf(p.playerB, st.profiles?.[p.playerB], cast), duel: computeSnowballDuel(a, b), key: `${p.playerA}-${p.playerB}` });
  }

  const absentOpp = resolved && st.mine && oppUid && !st.submitted.has(oppUid);
  const iMissed = resolved && !st.mine && !st.pair.isBye;

  return (
    <div>
      {iMissed ? (
        <div style={s.card}><div style={s.big}>🥶 N-ai trimis bulgării</div><div style={s.sub}>Bătaia s-a încheiat fără tine: 0 puncte.</div></div>
      ) : absentOpp ? (
        <div style={s.card}><div style={s.big}>🏃 {opp?.name || "Adversarul"} n-a venit la bătaie</div><div style={s.sub}>Primești {myResult?.bonusPoints ?? 50} de puncte fără să arunci.</div></div>
      ) : (
        <SnowballExperience
          me={me} opp={opp} myChoice={st.mine} oppChoice={st.opp} oppSubmitted={!!(oppUid && st.submitted.has(oppUid))}
          resolved={resolved} isBye={!!st.pair.isBye}
          onSubmit={async (draft) => { await submitSnowballChoices(gameweekId, uid, draft); await refresh(); }}
        />
      )}

      {st.others.length > 0 && (
        <div style={s.list}>
          <div style={s.listHead}>🎬 Bătăile celorlalți</div>
          {!st.mine && !resolved && <div style={s.sub}>Le poți vedea după ce îți trimiți și tu bulgării.</div>}
          {st.others.map((p) => {
            const both = st.submitted.has(p.playerA) && st.submitted.has(p.playerB);
            const can = both && (st.mine || resolved);
            const A = st.profiles?.[p.playerA], B = st.profiles?.[p.playerB];
            return (
              <div key={`${p.playerA}-${p.playerB}`} style={s.row}>
                <div style={s.names}><b>{A?.nickname || "?"}</b><span style={s.vs}>vs</span><b>{B?.nickname || "?"}</b></div>
                {can ? <button type="button" style={s.play} onClick={() => openOther(p)}>▶ Vezi bătaia</button>
                  : <span style={s.wait}>{both ? "🔒 după ce trimiți și tu" : "își fac bulgării…"}</span>}
              </div>
            );
          })}
          {watchErr && <div style={s.err}>{watchErr}</div>}
        </div>
      )}

      {watch && (
        <SnowballShow A={watch.A} B={watch.B} duel={watch.duel} seed={watch.key} soundOn={soundOn}
          onToggleSound={(v) => { if (v !== soundOn) toggle(); }} onDone={() => setWatch(null)} />
      )}
    </div>
  );
}

const s = {
  note: { padding: 18, textAlign: "center", color: "#9AA6BF", fontSize: 13.5 },
  card: { padding: "18px 16px", borderRadius: 16, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", textAlign: "center" },
  big: { fontSize: 18, fontWeight: 800, color: "#fff" },
  sub: { fontSize: 12.5, color: "#9AA6BF", marginTop: 4 },
  list: { marginTop: 14, padding: "12px 12px 6px", borderRadius: 16, background: "rgba(255,255,255,0.035)", border: "1px solid rgba(255,255,255,0.08)" },
  listHead: { fontSize: 14, fontWeight: 800, color: "#fff", marginBottom: 6 },
  row: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "9px 0", borderTop: "1px solid rgba(255,255,255,0.06)" },
  names: { display: "flex", alignItems: "center", gap: 6, minWidth: 0, fontSize: 13.5, color: "#fff", overflow: "hidden", whiteSpace: "nowrap" },
  vs: { color: "#8FA3C8", fontSize: 11.5 },
  play: { flexShrink: 0, padding: "8px 12px", borderRadius: 10, border: "none", background: "linear-gradient(180deg,#F5D77E,#E8C766)", color: "#2A1C00", fontWeight: 800, fontSize: 12.5 },
  wait: { flexShrink: 0, fontSize: 11.5, color: "#8FA3C8" },
  err: { fontSize: 12, color: "#FF8A8A", padding: "6px 0" },
};
