import { useState } from "react";
import { logout } from "../services/authService";
import { updateOwnAvatar } from "../services/profilesService";
import { parseAvatarId, getAvatarPackVariants, isS3Avatar } from "../assets/avatars";
import { color, font, radius, shadow } from "../matchdayTheme";
import PlayerAvatar from "../components/PlayerAvatar";
import { PushSettingsRow } from "../components/PushCard";
import { getAvatarUrl } from "../assets/avatars";
import { TeamIcon, useIdentity } from "../components/SeasonIdentity";
import { S4_CARD_BG, S4_CARD_BORDER, S5_CARD_BG, S5_CARD_BORDER, SEASON_THEME } from "../seasonTheme";

// Nickname-ul NU se poate schimba de aici — decizie explicită: identitate
// stabilă pentru toți jucătorii (evită și confuzia cu pachetele de
// avataruri, denumite după nickname-ul de la momentul alocării). O
// corectare reală (cineva a pus din greșeală numele lui real etc.) se
// face DOAR din Admin, cu control, nu liber de către jucător.
export default function ProfileScreen({ user, profile, isAdmin, onOpenAdmin, onOpenSurprises, onOpenRules, onBack }) {
  const [avatarId, setAvatarId] = useState(profile?.avatarId || null);
  const [saving, setSaving] = useState(null); // avatarId în curs de salvare, sau null
  const [error, setError] = useState("");

  // Sezonul 3: avatarul Squid Game e obligatoriu și blocat; pachetul personal apare decolorat, nefolosibil.
  const locked = profile?.avatarLocked === true || isS3Avatar(avatarId);
  const personalId = locked ? profile?.avatarBackup || null : avatarId;
  const parsed = parseAvatarId(personalId);
  const variants = parsed && !isS3Avatar(personalId) ? getAvatarPackVariants(parsed.pack) : [];
  // 🎄 Sezonul 4: cartea de identitate (portret + personaj + tabără) — doar când sezonul e activ.
  const identity = useIdentity(user?.uid);
  const s4Portrait = identity ? getAvatarUrl(avatarId) : null;

  async function handlePick(candidateId) {
    if (locked || candidateId === avatarId || saving) return;
    const previous = avatarId;
    setAvatarId(candidateId); // optimist — apare instant peste tot, cerut explicit
    setSaving(candidateId);
    setError("");
    try {
      await updateOwnAvatar(user.uid, candidateId);
    } catch (err) {
      console.error("Eroare la salvarea avatarului:", err);
      setAvatarId(previous); // revenim dacă scrierea a eșuat
      setError("Nu s-a putut salva avatarul. Încearcă din nou.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div style={s.page}>
      <div style={s.wrap}>
        <div style={s.head}>
          <button type="button" onClick={onBack} style={s.backBtn} aria-label="Înapoi">‹</button>
          <div style={s.headTitle}>Profil</div>
        </div>

        {identity ? (
          <div style={{ ...s.idCard, borderColor: SEASON_THEME === "s5" ? S5_CARD_BORDER : S4_CARD_BORDER, background: `radial-gradient(90% 60% at 50% 18%, ${identity.team.c1}66, transparent 70%), ${SEASON_THEME === "s5" ? S5_CARD_BG : S4_CARD_BG}` }}>
            <div style={{ ...s.idPortrait, boxShadow: `0 0 0 2px ${identity.team.text}, 0 0 26px ${identity.team.c1}` }}>
              {s4Portrait ? <img src={s4Portrait} alt="" style={s.idImg} /> : <PlayerAvatar avatarId={avatarId} nickname={profile?.nickname} size={120} />}
            </div>
            <div style={s.nickname}>{profile?.nickname || "Jucător"}</div>
            <div style={{ ...s.idChar, color: identity.team.text }}>{identity.characterName}</div>
            <div style={{ ...s.idTeam, background: `linear-gradient(90deg, ${identity.team.c1}, ${identity.team.c1}AA)` }}>
              <TeamIcon team={identity.teamId} size={20} ring={false} /> {identity.team.label}
            </div>
          </div>
        ) : (
          <div style={s.heroCard}>
            <PlayerAvatar avatarId={avatarId} nickname={profile?.nickname} size={84} />
            <div style={s.nickname}>{profile?.nickname || "Jucător"}</div>
          </div>
        )}

        <div style={s.sectionLabel}>Alege avatarul</div>
        {locked && (
          parseAvatarId(avatarId)?.pack === "s4"
            ? <div style={s.lockNote}>🎄 <b>Sezonul 4 „Cine Fură Crăciunul?”</b>: avatarul tău de Crăciun e obligatoriu tot sezonul. Avatarele tale personale revin după sezon.</div>
            : <div style={s.lockNote}>🦑 <b>Sezonul 3 „Scapă cine poate”</b>: avatarul tău Squid Game e obligatoriu tot sezonul. Avatarele tale personale revin după sezon.</div>
        )}
        {variants.length > 0 ? (
          <div style={locked ? { opacity: 0.32, filter: "grayscale(1)", pointerEvents: "none" } : undefined}>
          <div style={s.grid}>
            {variants.map((v) => {
              const active = v.avatarId === avatarId;
              return (
                <button
                  key={v.avatarId}
                  type="button"
                  onClick={() => handlePick(v.avatarId)}
                  disabled={saving !== null}
                  style={{ ...s.variantBtn, border: `2px solid ${active ? color.gold : "transparent"}` }}
                >
                  <img src={v.url} alt={`Variantă ${v.index}`} style={s.variantImg} />
                  {active && <span style={s.activeCheck}>✓</span>}
                  {saving === v.avatarId && <span style={s.savingOverlay}>…</span>}
                </button>
              );
            })}
          </div>
          </div>
        ) : locked ? null : (
          <div style={s.emptyNote}>
            Nu ai încă un pachet de avataruri alocat — scrie-i lui Lu ca să ți-l seteze din Admin.
          </div>
        )}
        {error && <div style={s.error}>{error}</div>}

        <div style={s.sectionLabel}>Cont</div>
        <div style={s.accountCard}>
          <PushSettingsRow />
          <button type="button" onClick={onOpenRules} style={s.accountItem}>📖 Reguli · Cum se joacă</button>
          <button type="button" onClick={onOpenSurprises} style={s.accountItem}>🎭 Surprizele Săptămânii</button>
          {isAdmin && (
            <button type="button" onClick={onOpenAdmin} style={s.accountItem}>⚙️ Panou Admin</button>
          )}
          <button type="button" onClick={logout} style={{ ...s.accountItem, color: "#E5534B" }}>Deconectează-te</button>
        </div>
      </div>
    </div>
  );
}

const s = {
  idCard: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, border: "1px solid", borderRadius: 18, padding: "18px 14px 16px", marginBottom: 18 },
  idPortrait: { width: 120, height: 168, borderRadius: 14, overflow: "hidden", marginBottom: 8, display: "flex", alignItems: "center", justifyContent: "center", background: "#0b151b" },
  idImg: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 20%", display: "block" },
  idChar: { fontSize: 15, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase" },
  idTeam: { display: "inline-flex", alignItems: "center", gap: 6, marginTop: 4, padding: "4px 11px", borderRadius: 999, fontSize: 10.5, fontWeight: 900, letterSpacing: "0.12em", color: "#fff" },
  lockNote: { fontSize: 12.5, lineHeight: 1.5, color: "#F5C451", background: "rgba(245,196,81,0.08)", border: "1px solid rgba(245,196,81,0.3)", borderRadius: 12, padding: "10px 12px", marginBottom: 10 },
  page: { minHeight: "100vh", background: color.bgBase, paddingBottom: 40 },
  wrap: { maxWidth: 480, margin: "0 auto", padding: "16px 16px 0" },

  head: { display: "flex", alignItems: "center", gap: 12, marginBottom: 20 },
  backBtn: {
    width: 32, height: 32, borderRadius: "50%", background: color.surfaceElevated, border: `1px solid ${color.border}`,
    color: color.textPrimary, fontSize: 18, cursor: "pointer", flexShrink: 0,
  },
  headTitle: { fontFamily: font.display, fontSize: 19, fontWeight: 700, color: color.textPrimary },

  heroCard: {
    display: "flex", flexDirection: "column", alignItems: "center", gap: 10,
    background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.lg,
    padding: "26px 16px", marginBottom: 22, boxShadow: shadow.card,
  },
  nickname: { fontFamily: font.display, fontSize: 18, fontWeight: 700, color: color.textPrimary },

  sectionLabel: {
    fontSize: 10, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase",
    color: color.textFaint, marginBottom: 10, fontFamily: font.body,
  },
  grid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 8 },
  variantBtn: {
    position: "relative", borderRadius: radius.md, overflow: "hidden", padding: 0, cursor: "pointer",
    background: color.surfaceInset, aspectRatio: "1 / 1",
  },
  variantImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  activeCheck: {
    position: "absolute", top: 6, right: 6, width: 20, height: 20, borderRadius: "50%",
    background: color.gold, color: color.goldOn, fontSize: 12, fontWeight: 800,
    display: "flex", alignItems: "center", justifyContent: "center",
  },
  savingOverlay: {
    position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)", color: "#fff",
    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
  },
  emptyNote: {
    fontSize: 12.5, color: color.textSecondary, background: color.surfaceInset, border: `1px solid ${color.border}`,
    borderRadius: radius.sm, padding: "12px 14px", marginBottom: 8, lineHeight: 1.5, fontFamily: font.body,
  },
  error: { fontSize: 11.5, color: "#F0555A", marginBottom: 8, fontFamily: font.body },

  accountCard: {
    background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.lg, overflow: "hidden", marginBottom: 20,
  },
  accountItem: {
    display: "block", width: "100%", textAlign: "left", background: "none", border: "none",
    borderBottom: `1px solid ${color.borderSubtle}`, color: color.textPrimary, fontSize: 13.5, fontWeight: 600,
    padding: "14px 16px", cursor: "pointer", fontFamily: font.body,
  },
};
