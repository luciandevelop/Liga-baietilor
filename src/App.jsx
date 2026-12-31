import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import { useS3AvatarsReady } from "./assets/avatars";
import { ensureUserProfile, translateAuthError, logout, consumePendingNickname, needsNicknamePrompt } from "./services/authService";
import { checkIsAdmin, getPlayerStatus } from "./services/adminService";
import AuthScreen from "./screens/AuthScreen";
import WelcomeScreen from "./screens/WelcomeScreen";
// Siguranță la publicări noi: dacă cineva are aplicația deschisă dinainte și cere un ecran
// din versiunea veche (fișier care nu mai există), pagina se reîncarcă singură O DATĂ,
// în loc să rămână albă.
function lazyRetry(loader) {
  return lazy(() => loader().then((mod) => {
    try { sessionStorage.removeItem("chunkReloaded"); } catch { /* ignorăm */ }
    return mod;
  }).catch((err) => {
    try {
      if (!sessionStorage.getItem("chunkReloaded")) {
        sessionStorage.setItem("chunkReloaded", "1");
        window.location.reload();
        return new Promise(() => {});
      }
    } catch { /* fără sessionStorage: aruncăm eroarea mai jos */ }
    throw err;
  }));
}
const LiveScreen = lazyRetry(() => import("./screens/LiveScreen"));

const FeaturedMatchScreen = lazyRetry(() => import("./screens/FeaturedMatchScreen"));
const StoriesArchiveScreen = lazyRetry(() => import("./screens/StoriesArchiveScreen"));
const AdminScreen = lazyRetry(() => import("./screens/AdminScreen"));
import PredictionsScreen from "./screens/PredictionsScreen";
const LeaderboardScreen = lazyRetry(() => import("./screens/LeaderboardScreen"));
const SpecialsScreen = lazyRetry(() => import("./screens/SpecialsScreen"));
const FeedScreen = lazyRetry(() => import("./screens/FeedScreen"));
const ProfileScreen = lazyRetry(() => import("./screens/ProfileScreen"));
const SurprisesScreen = lazyRetry(() => import("./screens/SurprisesScreen"));
const RulesScreen = lazyRetry(() => import("./screens/RulesScreen"));
import NicknameScreen from "./screens/NicknameScreen";
import PendingApprovalScreen from "./screens/PendingApprovalScreen";
import BottomTabBar from "./components/BottomTabBar";
import { PollGate } from "./components/PollCard";
import ShowGate, { PredictionsLock } from "./components/ShowGate";
import SeasonIntro from "./components/SeasonIntro";
import { SeasonDecor, loadSeasonCast } from "./components/SeasonIdentity";
import { S5Decor, S5FrameHost, S5PreviewBar, S5AutoIntro, syncSeasonTheme } from "./components/SeasonS5";
import { applySeasonThemeState, SEASON_THEME } from "./seasonTheme";
// 🎄 Intro-ul Sezonului 4 — încărcat separat, doar când tema S4 e activă
const SeasonIntroS4 = lazy(() => import("./components/SeasonIntroS4"));

// profileState: "idle" | "checking" | "ready" | "needs-nickname" | "pending" | "disabled" | "error"
// Stare centrală, unică — nimic altceva din aplicație nu mai apelează
// ensureUserProfile. WelcomeScreen NU mai afișează nimic doar pentru că
// există un user Firebase Auth — trebuie explicit profileState === "ready".
// "needs-nickname" blochează TOATĂ aplicația (inclusiv Admin) până la
// alegerea definitivă a nickname-ului — vezi needsNicknamePrompt().
// ⚡ Performanță: ecranele secundare (Admin, Surprize, Clasament, Speciale, Feed, Profil, Reguli,
// Live, Story-uri) se încarcă DOAR când sunt deschise, nu la pornirea aplicației. Pornirea pe
// iPhone devine mult mai ușoară (mai puțin JavaScript de citit la deschidere).
function ScreenLoader() {
  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#8b93a7", fontSize: 13 }}>
      Se încarcă…
    </div>
  );
}

// 👁 CONT DE VIZITATOR (status "viewer", setat de Admin din tab-ul Jucători):
// intră în aplicație și vede clasamentele, LIVE-ul și Feed-ul, dar NU apare în
// clasamente (acolo intră doar conturile "active"), nu poate pune pronosticuri și
// nu intră la surprize. Protecția reală e în regulile Firestore (pronosticuri,
// Joker, Speciale, toate jocurile: doar conturile "active" pot scrie); ecranele
// de mai jos doar îi spun clar că e vizitator.
function ViewerPill() {
  return (
    <div style={{ position: "fixed", left: 10, bottom: "calc(env(safe-area-inset-bottom, 0px) + 66px)", zIndex: 41, pointerEvents: "none", padding: "5px 10px", borderRadius: 999, background: "rgba(10,14,26,.88)", border: "1px solid rgba(201,162,39,.45)", color: "#E0BC4A", fontSize: 10.5, fontWeight: 800, letterSpacing: "0.06em", fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      👁 VIZITATOR
    </div>
  );
}

function ViewerNotice({ text, onBack }) {
  return (
    <div style={{ ...loadingStyle, paddingBottom: 90 }}>
      <div style={{ ...errorCardStyle, boxSizing: "border-box" }}>
        <div style={{ fontSize: 36, marginBottom: 10 }}>👁</div>
        <h2 style={errorTitleStyle}>Cont de vizitator</h2>
        <p style={{ fontSize: 13.5, color: "#C9CFDD", lineHeight: 1.55, margin: "0 0 10px" }}>
          Poți urmări clasamentele, LIVE-ul și Feed-ul.
        </p>
        <p style={errorTextMutedStyle}>{text}</p>
        <div style={errorBtnRowStyle}>
          {onBack && <button type="button" style={retryBtnStyle} onClick={onBack}>← Înapoi</button>}
          <button type="button" style={logoutBtnStyle} onClick={logout}>Deconectează-te</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [viewer, setViewer] = useState(false);
  const [gate, setGate] = useState({ enabled: false, isAdmin: false });
  return (
    <>
      <Suspense fallback={<ScreenLoader />}>
        <AppInner onViewerChange={setViewer} onGateChange={setGate} />
      </Suspense>
      {/* 🗳️ Votul etapei — obligatoriu până votezi (peste orice ecran) */}
      <PollGate enabled={gate.enabled} isAdmin={gate.isAdmin} />
      {/* 📺🎄 Etapa 4: pop-up-urile surprizelor (votul capilor de afiș, jocul mic) */}
      <ShowGate enabled={gate.enabled} />
      {/* 🎄 Zăpada + lumina taberelor — doar cu tema Sezonului 4 activă */}
      <SeasonDecor />
      {/* 🐺 Sezonul 5 — doar în previzualizarea Adminului (fundal, pastila „Ieși”, intro/surprize peste aplicație) */}
      <S5Decor />
      <S5PreviewBar />
      <S5FrameHost />
      {viewer && <ViewerPill />}
    </>
  );
}

function AppInner({ onViewerChange = () => {}, onGateChange = () => {} }) {
  useS3AvatarsReady(); // o singură re-randare când sosesc avatarele S3 (dueluri, intro, liste)
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileState, setProfileState] = useState("idle");
  const [profileError, setProfileError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isViewer, setIsViewer] = useState(false);
  useEffect(() => { onViewerChange(isViewer); }, [isViewer]);
  const [view, setView] = useState("welcome"); // "welcome" | "admin" | "predictions" | "leaderboard" | "specials" | "feed" | "profile"
  // Meciul-țintă când "Progres etapă" e apăsat — PredictionsScreen derulează
  // automat la el, în loc să deschidă mereu lista de la început.
  const [predictionsTarget, setPredictionsTarget] = useState(null);
  // 🗳️ Votul obligatoriu: doar jucătorii intrați complet (nu vizitatorii), nu în panoul Admin
  const gateOn = !!user && profileState === "ready" && !isViewer && view !== "admin";
  useEffect(() => { onGateChange({ enabled: gateOn, isAdmin }); }, [gateOn, isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  // 🎄 Tema Sezonului 4: pornește/se oprește pe toate telefoanele după butonul din Admin
  // (o citire a distribuției la pornire; dacă starea s-a schimbat → o singură reîncărcare).
  useEffect(() => {
    if (!user) return;
    // 🐺 Dacă Sezonul 5 e lansat, are prioritate; altfel rămâne starea Sezonului 4 (ca până acum).
    loadSeasonCast();
    syncSeasonTheme(applySeasonThemeState);
  }, [user]);

  // ── Meciul deschis din ⭐ Meciul Săptămânii — STRICT stare React, NU
  // trece prin window.history.pushState (obiectul de meci conține un
  // Timestamp Firestore, nu e serializabil curat) — evită orice risc de
  // corupere a istoricului. "Înapoi" tot funcționează normal (revine la
  // orice ecran era înainte), doar reîmprospătarea paginii EXACT pe acest
  // ecran nu va reconstitui automat meciul (edge-case acceptabil, fără
  // nicio citire suplimentară necesară pentru asta).
  const [featuredMatchTarget, setFeaturedMatchTarget] = useState(null);
  const [featuredMatchGameweekId, setFeaturedMatchGameweekId] = useState(null);
  function openFeaturedMatch(match, gameweekId) {
    setFeaturedMatchTarget(match);
    setFeaturedMatchGameweekId(gameweekId || null);
    navigateTo("featuredMatch");
  }



  // ── Istoric real de navigare, pe window.history — NU un router nou,
  // doar API-ul nativ. O singură sursă de adevăr: butonul "Înapoi" din UI
  // ȘI Android Back fizic fac EXACT același lucru (history.back()), nu
  // două logici separate. Fără asta, orice schimbare de "view" era doar
  // state React, fără nicio intrare în istoricul browserului — Android
  // Back ieșea direct din aplicație de pe orice ecran intern.
  const navigatingFromPopRef = useRef(false);

  function navigateTo(nextView, extra) {
    setView(nextView);
    if (extra && "predictionsTarget" in extra) setPredictionsTarget(extra.predictionsTarget ?? null);
    if (navigatingFromPopRef.current) return; // venim deja dintr-un popstate, nu mai împingem din nou
    // Plasă de siguranță: history.pushState cere date serializabile (nu
    // obiecte DOM, evenimente etc.) — dacă vreun apelator pasează din
    // greșeală ceva de genul (ex. un buton neîmpachetat, event -> arg),
    // NU lăsăm crash-ul să scoată utilizatorul din aplicație. Păstrăm
    // doar tipuri simple (string/number), orice altceva devine null.
    const rawTarget = extra?.predictionsTarget;
    const safeTarget = (typeof rawTarget === "string" || typeof rawTarget === "number") ? rawTarget : null;
    window.history.pushState({ view: nextView, predictionsTarget: safeTarget }, "");
  }

  function goBack() {
    window.history.back();
  }

  // Bara de jos e acum globală (randată din App, nu din fiecare ecran în
  // parte) — de-asta rămâne vizibilă la navigare între Home/Pronosticuri/
  // Clasament/Speciale/Surpriza, inclusiv pe subpagini ca Etapa 5. Fiind
  // position:fixed, nu se mișcă la scroll. Nu apare pe ecrane secundare
  // (Profil, Feed, Reguli, Admin) — Profilul rămâne accesibil doar din
  // avatarul din header, ca înainte.
  function handleBottomTabGlobal(id) {
    if (id === "home") return navigateTo("welcome");
    if (id === "pronosticuri") return navigateTo("predictions");
    if (id === "clasament") return navigateTo("leaderboard");
    if (id === "speciale") return navigateTo("specials");
    if (id === "surpriza") return navigateTo("surprises");
  }

  useEffect(() => {
    // Ancora de bază — starea inițială (Home), ca să existe mereu ceva
    // de comparat la primul popstate.
    window.history.replaceState({ view: "welcome", predictionsTarget: null }, "");

    function handlePopState(event) {
      navigatingFromPopRef.current = true;
      const nextView = event.state?.view || "welcome";
      setView(nextView);
      setPredictionsTarget(event.state?.predictionsTarget ?? null);
      navigatingFromPopRef.current = false;
    }

    window.addEventListener("popstate", handlePopState);
    // 📺🎄 Pop-up-urile surprizelor trimit jucătorul direct la surpriză.
    function handleGateNavigate(event) { if (event.detail?.view === "surprises") navigateTo("surprises"); }
    window.addEventListener("pl:navigate", handleGateNavigate);
    return () => { window.removeEventListener("popstate", handlePopState); window.removeEventListener("pl:navigate", handleGateNavigate); };
  }, []);

  // Incrementat la fiecare loadProfile() nou și la logout — orice cerere
  // în zbor care nu mai corespunde cu requestRef.current curent la momentul
  // în care revine din await e ignorată (user schimbat/delogat între timp).
  const requestRef = useRef(0);

  // BUG REPARAT — cauza reală a nickname-ului care nu se salva pentru
  // conturile email/parolă: onAuthStateChanged poate declanșa loadProfile()
  // de DOUĂ ori la înregistrare (comportament normal Firebase — o dată
  // imediat, o dată când tokenul se stabilizează). Fără protecție, ambele
  // apeluri porneau propriul ensureUserProfile() concurent; al doilea
  // găsea pendingNickname deja golit de primul (consumePendingNickname e
  // "citește o singură dată") și putea suprascrie scrierea corectă cu una
  // fără nickname. inFlightRef ține minte cererea în curs PER uid — un al
  // doilea apel pentru ACELAȘI user așteaptă exact aceeași promisiune, nu
  // mai pornește o scriere separată în Firestore.
  const inFlightRef = useRef(null); // { uid, promise } | null

  function loadProfileDeduped(u) {
    if (inFlightRef.current && inFlightRef.current.uid === u.uid) {
      return inFlightRef.current.promise;
    }
    const promise = loadProfile(u).finally(() => {
      if (inFlightRef.current?.promise === promise) inFlightRef.current = null;
    });
    inFlightRef.current = { uid: u.uid, promise };
    return promise;
  }

  const loadProfile = useCallback(async (u) => {
    const myRequestId = ++requestRef.current;
    setProfileState("checking");
    setProfileError("");
    try {
      // BUG REPARAT — varianta anterioară folosea `u.displayName ||
      // consumePendingNickname()`, presupunând greșit că displayName e gol
      // pentru conturile Google. NU e — Google Sign-In completează automat
      // displayName cu numele real din cont, deci orice user nou cu Google
      // primea acel nume direct ca nickname, sărind complet peste
      // NicknameScreen. Acum folosim STRICT consumePendingNickname() —
      // populat doar în fereastra scurtă de după registerWithEmail, null
      // pentru orice alt caz (Google sau login normal), ceea ce lasă
      // nickname-ul gol la primul profil și declanșează corect ecranul de
      // alegere, indiferent de metoda de autentificare.
      const data = await ensureUserProfile(u, consumePendingNickname());
      if (requestRef.current !== myRequestId) return; // cerere învechită, ignorăm
      setProfile(data);
      // Verificăm admin ÎNAINTE de a decide profileState — altfel linkul
      // "Continuă ca Admin" din NicknameScreen ar apărea cu o mică
      // întârziere la primul randare (isAdmin încă false).
      const adminStatus = await checkIsAdmin(u.uid);
      if (requestRef.current !== myRequestId) return;
      setIsAdmin(adminStatus);
      // Admin NU poate fi blocat NICIODATĂ de statusul de aprobare, indiferent
      // ce are în users/{uid}.status — altfel un admin dezactivat din greșeală
      // s-ar bloca singur pe dinafară, fără nicio cale de intrare.
      const playerStatus = getPlayerStatus(data);
      const viewer = !adminStatus && playerStatus === "viewer"; // 👁 vizitator: intră, doar vede
      setIsViewer(viewer);
      if (!adminStatus && playerStatus !== "active" && !viewer) {
        setProfileState(playerStatus === "pending" ? "pending" : "disabled");
        return;
      }
      setProfileState(needsNicknamePrompt(data) ? "needs-nickname" : "ready");
    } catch (err) {
      if (requestRef.current !== myRequestId) return; // cerere învechită, ignorăm
      console.error("Profil indisponibil:", err);
      setProfileError(translateAuthError(err.code));
      setProfileState("error");
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthChecked(true);
      if (u) {
        loadProfileDeduped(u);
      } else {
        requestRef.current++; // invalidează orice cerere rămasă în zbor
        setProfile(null);
        setProfileState("idle");
        setIsAdmin(false);
        setIsViewer(false);
        setView("welcome");
      }
    });
    return unsubscribe;
  }, [loadProfile]);


  if (!authChecked) {
    return (
      <div style={loadingStyle}>
        <div style={spinnerStyle} />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (profileState === "checking" || profileState === "idle") {
    return (
      <div style={loadingStyle}>
        <div style={spinnerStyle} />
        <p style={loadingTextStyle}>Se pregătește contul…</p>
      </div>
    );
  }

  if (profileState === "pending" || profileState === "disabled") {
    return <PendingApprovalScreen status={profileState} />;
  }

  if (profileState === "error") {
    return (
      <div style={loadingStyle}>
        <div style={errorCardStyle}>
          <h2 style={errorTitleStyle}>Profilul nu s-a putut salva</h2>
          <p style={errorTextStyle}>{profileError}</p>
          <p style={errorTextMutedStyle}>
            Ești autentificat, dar contul tău nu e încă gata de folosit. Poți încerca din nou.
          </p>
          <div style={errorBtnRowStyle}>
            <button style={retryBtnStyle} onClick={() => loadProfile(user)}>
              Încearcă din nou
            </button>
            <button style={logoutBtnStyle} onClick={logout}>
              Deconectează-te
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Verificat ÎNAINTE de blocarea de nickname — admin trebuie să poată
  // intra în panou chiar dacă nu și-a ales încă nickname-ul (cerut explicit).
  if (view === "admin" && isAdmin) {
    return <AdminScreen onBack={goBack} />;
  }

  if (profileState === "needs-nickname") {
    return (
      <NicknameScreen
        user={user}
        isAdmin={isAdmin}
        onOpenAdmin={() => navigateTo("admin")}
        onDone={(updated) => {
          setProfile((prev) => ({ ...prev, ...updated }));
          setProfileState("ready");
        }}
      />
    );
  }

  // 👁 Vizitator: fără pronosticuri, fără surprize, fără schimbări de profil.
  if (isViewer && view === "predictions") {
    return (
      <>
        <ViewerNotice text="Pronosticurile sunt doar pentru jucătorii din competiție." />
        <BottomTabBar active="pronosticuri" onChange={handleBottomTabGlobal} />
      </>
    );
  }
  if (isViewer && view === "surprises") {
    return (
      <>
        <ViewerNotice text="Surprizele sunt doar pentru jucătorii din competiție." />
        <BottomTabBar active="surpriza" onChange={handleBottomTabGlobal} />
      </>
    );
  }
  if (isViewer && view === "profile") {
    return <ViewerNotice text="Contul tău e doar pentru vizionare." onBack={goBack} />;
  }

  if (view === "predictions") {
    return (
      <>
        <PredictionsLock isAdmin={isAdmin}>
          <PredictionsScreen user={user} isAdmin={isAdmin} onBack={goBack} scrollToMatchId={predictionsTarget} onOpenFeaturedMatch={openFeaturedMatch} />
        </PredictionsLock>
        <BottomTabBar active="pronosticuri" onChange={handleBottomTabGlobal} />
      </>
    );
  }

  if (view === "leaderboard") {
    return (
      <>
        <PredictionsLock isAdmin={isAdmin} only="game" title="Clasamentul e blocat" after="vezi Clasamentul">
          <LeaderboardScreen user={user} isAdmin={isAdmin} onBack={goBack} />
        </PredictionsLock>
        <BottomTabBar active="clasament" onChange={handleBottomTabGlobal} />
      </>
    );
  }

  // Reutilizează exact tiparul lui "feed"/"rules" (fără BottomTabBar) —
  // LIVE se accesează din bara de SUS (nu are un tab propriu jos, iar
  // Clasamentul rămâne neschimbat, tot în bara de jos).
  if (view === "live") {
    return (
      <PredictionsLock isAdmin={isAdmin} only="game" title="Live-ul e blocat" after="vezi Live-ul">
        <LiveScreen onBack={goBack} onOpenFeaturedMatch={openFeaturedMatch} onOpenSurprises={() => navigateTo("surprises")} />
      </PredictionsLock>
    );
  }

  // ⭐ Meciul Săptămânii — o singură pagină, accesibilă din Home/Urmează,
  // hero-ul din Home, Pronosticuri și LIVE. Fără BottomTabBar (același
  // tipar ca "live"/"feed"/"rules" — ecran secundar, nu o destinație de
  // navigare de bază).
  if (view === "featuredMatch" && featuredMatchTarget) {
    return (
      <FeaturedMatchScreen
        match={featuredMatchTarget}
        gameweekId={featuredMatchGameweekId}
        onBack={goBack}
      />
    );
  }

  // 📖 Poveștile PLAY LEAGUE — arhivă, ecran secundar, același tipar.
  if (view === "storiesArchive") {
    return <StoriesArchiveScreen onBack={goBack} onOpenLeaderboard={() => navigateTo("leaderboard")} />;
  }

  if (view === "specials") {
    return (
      <>
        <SpecialsScreen user={user} onBack={goBack} />
        <BottomTabBar active="speciale" onChange={handleBottomTabGlobal} />
      </>
    );
  }

  if (view === "feed") {
    return <FeedScreen onBack={goBack} />;
  }

  if (view === "surprises") {
    return (
      <>
        <SurprisesScreen user={user} onBack={goBack} />
        <BottomTabBar active="surpriza" onChange={handleBottomTabGlobal} />
      </>
    );
  }

  if (view === "rules") {
    return <RulesScreen onBack={goBack} />;
  }

  if (view === "profile") {
    return (
      <ProfileScreen
        user={user}
        profile={profile}
        isAdmin={isAdmin}
        onOpenAdmin={() => navigateTo("admin")}
        onOpenSurprises={() => navigateTo("surprises")}
        onOpenRules={() => navigateTo("rules")}
        onBack={goBack}
      />
    );
  }

  return (
    <>
      <WelcomeScreen
        user={user}
        profile={profile}
        isAdmin={isAdmin}
        onOpenAdmin={() => navigateTo("admin")}
        onOpenPredictions={(matchId) => navigateTo("predictions", { predictionsTarget: matchId || null })}
        onOpenLeaderboard={() => navigateTo("leaderboard")}
        onOpenLive={() => navigateTo("live")}
        onOpenFeaturedMatch={openFeaturedMatch}
        onOpenStoriesArchive={() => navigateTo("storiesArchive")}
        onOpenSpecials={() => navigateTo("specials")}
        onOpenFeed={() => navigateTo("feed")}
        onOpenSurprises={() => navigateTo("surprises")}
        onOpenProfile={() => navigateTo("profile")}
      />
      <BottomTabBar active="home" onChange={handleBottomTabGlobal} />
      {/* 🦑 Intro Sezonul 3 — o singură dată, după ce Adminul a aplicat avatarele Squid Game */}
      <SeasonIntro uid={user.uid} avatarId={profile?.avatarId} nickname={profile?.nickname} />
      {/* 🎄 Intro Sezonul 4 — o singură dată, după ACTIVAREA din Admin */}
      {SEASON_THEME === "s4" && <Suspense fallback={null}><SeasonIntroS4 uid={user.uid} nickname={profile?.nickname} /></Suspense>}
      {SEASON_THEME === "s5" && <S5AutoIntro nickname={profile?.nickname} />}
    </>
  );
}

const loadingStyle = {
  minHeight: "100vh",
  background: "#0A0E1A",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 14,
  padding: "24px 16px",
};

const spinnerStyle = {
  width: 34,
  height: 34,
  borderRadius: "50%",
  border: "3px solid #232B42",
  borderTopColor: "#C9A227",
  animation: "spin 0.8s linear infinite",
};

const loadingTextStyle = {
  color: "#8B93A8",
  fontSize: 13,
  fontFamily: "'Helvetica Neue', Arial, sans-serif",
};

const errorCardStyle = {
  width: "100%",
  maxWidth: 400,
  background: "#12182B",
  borderRadius: 20,
  padding: "28px 24px",
  border: "1px solid #232B42",
  textAlign: "center",
  fontFamily: "'Helvetica Neue', Arial, sans-serif",
};

const errorTitleStyle = { fontSize: 18, fontWeight: 800, color: "#F5F5F0", margin: "0 0 12px" };
const errorTextStyle = { fontSize: 13.5, color: "#E08A82", lineHeight: 1.5, margin: "0 0 10px" };
const errorTextMutedStyle = { fontSize: 12.5, color: "#5A6280", lineHeight: 1.5, margin: "0 0 22px" };
const errorBtnRowStyle = { display: "flex", gap: 10, justifyContent: "center" };

const retryBtnStyle = {
  background: "linear-gradient(180deg, #E0BC4A, #C9A227)",
  color: "#0A0E1A",
  border: "none",
  borderRadius: 10,
  padding: "11px 20px",
  fontSize: 13,
  fontWeight: 800,
  cursor: "pointer",
};

const logoutBtnStyle = {
  background: "#0D1220",
  border: "1px solid #232B42",
  color: "#8B93A8",
  borderRadius: 10,
  padding: "11px 20px",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
};
