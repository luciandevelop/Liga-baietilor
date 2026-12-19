// ═════════════════════════════════════════════════════════════════
// 🎤 COLINDĂTORII — ce zic gazdele când deschid ușa (umor pentru adulți, fără mame).
// good = te primește (+5 PCT) · bad = te gonește (−1 viață). Personajele sunt costume din joc;
// replicile sunt ficțiune, nu declarații reale ale nimănui.
// ═════════════════════════════════════════════════════════════════
export const COLIND_HOSTS = {
  // ── gazde TEAM GRINCH (le colindă jucătorii Santa) ──
  grinch: { good: ["Bine, intrați. Dar dacă atingeți bradul, vă mănânc.", "Am furat cozonacul de la vecini, luați și voi o felie."], bad: ["Colindători? La MINE? Pleacă, că-ți fur și căciula!", "Te-am prins! Am pus câinele să cânte cu tine."] },
  marv: { good: ["Intrați, intrați! Nu călcați pe cuie, sunt de la Kevin.", "Bravo, cântați mai bine ca Harry. Luați colacul!"], bad: ["Pleacă, bă, că am capcane și eu acum!", "Ți-am turnat găleata cu apă, cum mi-a făcut mie puștiul."] },
  harry: { good: ["Am studiat colindul vostru. E acceptabil. Intrați.", "Uite o țuică. N-o furați, e numărată."], bad: ["Nu deschid la necunoscuți. Am fost spărgător, știu cum e.", "Te-am prins pe cameră! Fugi până nu chem garda."] },
  cheloo: { good: ["Bine, bă, colind acceptat. Intrați, dar fără predici.", "Hai că a fost cu flow. Luați colacii."], bad: ["Ce-i cu hărmălaia asta, bă? Valea!", "Colindul tău sună ca o reclamă proastă. Pleacă!"] },
  scrooge: { good: ["Vă dau un colac... unul! Și mi-l aduceți înapoi la anul.", "Bine, intrați. Lumina o plătiți voi."], bad: ["Colindători? Asta costă. Pleacă!", "Nu dau nimic, nici măcar un sfat. Valea!"] },
  banciu: { good: ["Doar aici vezi colindători sinceri. Intrați, mă, înainte să mă răzgândesc.", "Ați cântat fals, dar cu convingere. Respect. Colacul."], bad: ["Ce să colindați voi, mă? Voi nu știți nici imnul!", "Pleacă, că fac o emisiune despre tine și pierzi tot."] },
  "bad-santa": { good: ["Intrați, beau cu voi. Țuica e pe masă, eu sub masă.", "Bravo, băieți! Colacul e uscat, dar băutura e udă."], bad: ["Să-mi bag pula, iar colindători? Valea, că dorm!", "Te-am prins! Ți-am vărsat țuica în cap, nu mai am chef."] },
  marcus: { good: ["Intrați, intrați. Lăsați portofelele la intrare, le păzesc eu.", "Bună colinda. Uite un colac, l-am luat de la vecini."], bad: ["Ușa e închisă. Și buzunarul tău, de acum, e gol.", "Valea, că te pun să dansezi cu Bad Santa."] },
  // ── gazde TEAM SANTA (le colindă jucătorii Grinch) ──
  "mos-craciun": { good: ["Ho-ho-ho! Intrați, colindătorilor, Moșul vă dă colaci!", "Frumos cântat! Primiți colaci și o nuia de rezervă."], bad: ["Ho-ho... NU! Pleacă, că-ți dau cu nuiaua!", "Te-am prins, obraznicule! Treci pe listă la nuiele."] },
  rudolf: { good: ["Intrați! Vă luminez eu drumul cu nasul.", "Colind bun! Luați colacii, eu iau morcovii."], bad: ["Ți-am stins lumina în nas. Pleacă!", "Pleacă, că te calc cu sania!"] },
  kevin: { good: ["Intrați, dar călcați pe unde calc eu. Restul e capcană.", "Bravo! Luați colacul, nu-i otrăvit. Cred."] , bad: ["TE-AM PRINS! Găleată cu vopsea, fix în cap!", "Pleacă de-aici, că am fier de călcat legat de ușă!"] },
  hrusca: { good: ["Intrați, intrați! Cântăm împreună, că așa se face.", "Ce frumos! Mi-au dat lacrimile. Luați colacii."], bad: ["Ați cântat atât de fals că plânge chitara. Valea!", "Nu, nu, nu! Colindul ăsta nu e al meu. Pleacă!"] },
  craciunita: { good: ["Vai, ce băieți cuminți! Intrați, am făcut sarmale.", "Colind frumos! Uite un colac și un pupic pe obraz."], bad: ["Pleacă, că te bat cu tigaia!", "Te-am prins, obraznicule! Niciun colac pentru tine."] },
  buddy: { good: ["COLINDĂTORI! Cel mai frumos lucru din lume! Intrați!", "Am făcut spaghete cu sirop. Mâncați, sunteți prietenii mei!"], bad: ["Ați zis că nu credeți în Moș? Pleacă!", "Mi-ați stricat bradul cântând! Afară!"] },
  fuego: { good: ["Intrați! Colindul l-ați cântat aproape ca mine.", "Bravo! Luați colacii și un autograf."], bad: ["Ați cântat pe lângă. Și eu am nervi. Valea!", "Pleacă, că-mi strici vocea doar uitându-te."] },
  olaf: { good: ["Intrați! Îmi plac îmbrățișările calde! Mai puțin aerul cald, că mă topesc.", "Colind bun! Uite un morcov, e cel mai bun cadou."], bad: ["Pleacă, că-ți arunc nasul în cap!", "Mi-ai suflat cald în față, mă topesc! Afară!"] },
};

export const COLIND_END = {
  max: "Ai colindat toată ulița! 20 PCT și colaci pentru tot anul!",
  stop: "Te-ai oprit la timp. Colacii sunt ai tăi.",
  end: "Ai ajuns la capătul uliței.",
  bust: "Te-au gonit de două ori. Pleci acasă fără colaci.",
  auto: "Timpul a expirat — ai rămas cu ce ai strâns.",
};
