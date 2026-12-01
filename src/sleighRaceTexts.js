// ══════════════════════════════════════════════════════════════════
// 🛷 Cursa Săniilor — textele amuzante (DOAR prezentare: regulile, punctele și viețile nu se schimbă).
//   • Casele aparțin personajelor din tabăra ADVERSĂ: Santa livrează la Grinch & co, Grinch fură de la Santa & co.
//   • După alegere, proprietarul iese din casă și reacționează (win = cadou livrat / furat, coal = cărbune, trap = capcană).
//   • Replica personajului TĂU la start, sfătuitorul (glume, NU ponturi), îngerașul și drăcușorul, titlul de final.
// ══════════════════════════════════════════════════════════════════

// Casele: proprietar = personaj. win/coal/trap = ce spune când iese din casă.
export const OWNERS = {
  // ── TEAM GRINCH: casele la care livrează Santa ──
  "grinch": { house: "Peștera lui Grinch", desc: "preș cu „PLEACĂ”, sonerie cu șoc electric",
    win: "Un cadou?! Nu plâng… mi-a intrat zăpadă în ochi.", coal: "Cărbune? Măcar îmi încălzesc peștera. Mersi de nimic!", trap: "Hihi! Ai călcat pe preșul cu ace, Moșule!" },
  "marv": { house: "Casa lui Marv", desc: "geamul spart, robinetul lăsat să curgă",
    win: "Un cadou! Sper că nu e iar o tarantulă…", coal: "Cărbune?! Iar sunt eu ăla prost din poveste…", trap: "Capcană! Acum știi și tu cum e, Moșule!" },
  "harry": { house: "Casa lui Harry", desc: "clanța încinsă la roșu, atenție la degete",
    win: "Cadou? Îl iau și fug, nu-mi pune întrebări.", coal: "Cărbune… Marv, ți-am zis că e o idee proastă!", trap: "Am învățat de la cel mai bun: Kevin. Pa, Moșule!" },
  "scrooge": { house: "Bârlogul lui Scrooge", desc: "12 lacăte și un cont în Elveția",
    win: "Un cadou… gratis? Fără dobândă? Foarte suspect.", coal: "Cărbune! Îl vând la bursă cu profit. Mulțumesc!", trap: "Taxă de intrare: o viață. Afacere bună pentru mine!" },
  "bad-santa": { house: "Vila lui Bad Santa", desc: "miroase a whisky, hornul e lipicios",
    win: "Un cadou? Pentru MINE? Mă las de băut… de mâine.", coal: "Cărbune? Bine că nu mi-ai luat sticla.", trap: "Ho-ho-hopa! Nu ești singurul Moș din oraș!" },
  "cheloo": { house: "Studioul lui Cheloo", desc: "boxele la maxim, vecinii au chemat poliția",
    win: "Cadou de la Moș? Ce-am ajuns… mersi, frate.", coal: "Cărbune?! Fac o piesă despre asta, să știi.", trap: "Ai picat ca un începător. Respect: zero." },
  "banciu": { house: "Garsoniera lui Radu Banciu", desc: "„Moș Crăciun? Quelle imposture!”",
    win: "Un cadou… Totuși, mă îndoiesc profund de existența dumneavoastră.", coal: "Cărbune. Exact cum am anticipat. Imposture!", trap: "V-am demascat, domnule „Moș”!" },
  "marcus": { house: "Căsuța lui Marcus", desc: "spiridușul care numără seiful noaptea",
    win: "Cadou pentru un spiriduș? Ți-ai greșit adresa, dar îl păstrez.", coal: "Cărbune?! Șefu', sunt și eu spiriduș, hai să fim colegi!", trap: "Ai căzut în capcana de spiriduș, Moșule!" },
  // ── TEAM SANTA: casele pe care le jefuiește Grinch ──
  "mos-craciun": { house: "Casa lui Moș Crăciun", desc: "lista cu copii cuminți stă pe masă",
    win: "MI-AI FURAT SACUL?! Te trec pe lista neagră pe viață!", coal: "Ho-ho-ho! Ai aspirat cărbunii pentru copiii obraznici!", trap: "Te-am prins! Spiriduși, la mine!" },
  "kevin": { house: "Casa lui Kevin", desc: "ATENȚIE: capcane peste tot",
    win: "Mi-ai furat cadourile?! Mamăăă! A, stai… sunt singur acasă.", coal: "Ai aspirat cărbunii puși special pentru hoți. Crăciun fericit!", trap: "Fierul de călcat! A mers și de data asta!" },
  "rudolf": { house: "Grajdul lui Rudolf", desc: "nasul roșu luminează toată curtea",
    win: "Mi-ai furat morcovii de Crăciun?! Sunt roșu de nervi!", coal: "Ai aspirat paiele din grajd. Și ce era sub ele.", trap: "Nasul meu te-a văzut de la un kilometru!" },
  "buddy": { house: "Căsuța Spiridușului Buddy", desc: "totul e acoperit cu sirop de arțar",
    win: "Mi-ai luat cadourile?! Dar… dar… e Crăciunul!", coal: "Ai aspirat cărbunii? Îi pun în bradul tău, cu drag!", trap: "Te-am prins! Acum cântăm colinde împreună. Tare!" },
  "olaf": { house: "Igloul lui Olaf", desc: "nu aprinde lumina, se topește",
    win: "Mi-ai furat cadourile?! Mă topesc… de supărare.", coal: "Ai aspirat cărbunii? Erau nasturii mei de rezervă!", trap: "Ai alunecat pe gheața mea. Ups! ☃️" },
  "hrusca": { house: "Vila lui Ștefan Hrușcă", desc: "cântă colinde la 3 noaptea",
    win: "Mi-ai furat cadourile?! Îți cânt colinde până te predai!", coal: "Ai aspirat cărbunii? Îi pun în sobă și cânt mai departe.", trap: "Te-am prins cu chitara! Acum asculți tot albumul." },
  "fuego": { house: "Casa lui Fuego", desc: "brad cu 10.000 de beculețe",
    win: "Mi-ai furat cadourile?! Opresc concertul de Crăciun!", coal: "Ai aspirat cărbunii? Îi foloseam pentru focul de pe scenă!", trap: "Te-am prins! Acum vii la concert, în rândul întâi." },
  "craciunita": { house: "Casa Crăciuniței", desc: "cozonacul abia scos din cuptor",
    win: "Mi-ai furat cadourile? Măcar cozonacul l-ai lăsat?", coal: "Ai aspirat cărbunii din sobă. Ce băiat harnic!", trap: "Te-am prins cu făcălețul! Hai la masă, te iert." },
};

// Ipostaza proprietarului după rezultat (pozele: neutru / victorie / infrangere).
export function ownerPose(team, kind) {
  if (kind === "trap") return "victorie";                        // te-a prins → râde
  if (team === "santa") return kind === "win" ? "victorie" : "infrangere"; // cadou → bucuros · cărbune → supărat
  return kind === "win" ? "infrangere" : "neutru";               // jefuit → supărat · cărbune → zâmbet șmecher
}

// Replica personajului TĂU, la pornirea saniei.
export const MY_LINE = {
  "mos-craciun": "Hoo-hoo-hoo! Liderul pornește primul. Spiriduși, la posturi!",
  "kevin": "Ai lăsat capcane acasă. Speri doar să-ți amintești unde.",
  "rudolf": "Nasul e încărcat 100%. Faruri de ceață: nasul.",
  "buddy": "Ai mâncat 4 kile de bomboane la micul dejun. Ești gata!",
  "olaf": "Atenție la hornurile calde. Ești din zăpadă, totuși.",
  "hrusca": "Chitara acordată, căciula pe cap. Colindăm și livrăm!",
  "fuego": "Sania are 10.000 de beculețe. Te vede tot satul.",
  "craciunita": "Cozonacul e în cuptor, Moșul pe drum. Tu conduci treaba.",
  "grinch": "Urăști Crăciunul. Dar iubești cadourile altora.",
  "marv": "Ultima dată n-a mers. Nici de data trecută. Acum sigur iese.",
  "harry": "Planul e perfect. Ca de fiecare dată. (N-a mers niciodată.)",
  "scrooge": "Fiecare cadou furat e profit curat. La muncă!",
  "bad-santa": "Încă o gură din sticlă înainte de decolare.",
  "cheloo": "Boxele la maxim, gluga pe cap. Nimeni nu te aude venind.",
  "banciu": "Moș Crăciun? O impostură. Demonstrezi în noaptea asta.",
  "marcus": "Tu ai planul. Șeful doar ține hățurile.",
};

// Sfătuitorul de pe sanie — DOAR glume, nu ponturi (scrie „zvon”).
export const SIDEKICK = {
  santa: { who: "📡 Spiridușul-GPS", lines: [
    "Șefu', la una din case latră ceva. Sper că e un cățel.",
    "Zvon: cineva de aici a pus cuie în horn. Sau poate nu.",
    "Eu zic s-o iei la noroc. Eu sunt doar GPS-ul.",
    "Am auzit că unul de-aici dă sarmale la pachet!",
    "Atenție, șefu': un horn miroase a cărbune. Nu știu care.",
    "Recalculez traseul… recalculez… ia-o pe oricare.",
  ] },
  grinch: { who: "🦝 Ratonul complice", lines: [
    "Șefu', acolo stă un pensionar care dă lei de 50!",
    "Zvon: una din case are alarmă. Sau un câine. Sau ambele.",
    "Eu zic să furi tot. Dar eu sunt raton, ce știu eu.",
    "Am văzut pe geam un televizor uriaș. Încape în sac?",
    "Pssst… o casă e capcană. Care? Habar n-am.",
    "Dacă ne prinde cineva, eu nu te cunosc.",
  ] },
};

// La „mă opresc sau mai departe?”: îngerașul și drăcușorul.
export const ANGEL = [
  (t) => `Hai acasă cu ${t} PCT, ești om serios!`,
  (t) => `${t} PCT în buzunar. Mama ar fi mândră. Oprește-te!`,
  (t) => `Lăcomia strică Crăciunul. Ia ${t} PCT și fugi!`,
];
export const DEVIL = [
  () => "Mai bagă una, fricosule!",
  () => "Ce, ți-e frică de un horn? Hai, mai departe!",
  () => "Adevărații campioni nu se opresc la jumătate. 😈",
];

// Rezultate amuzante (pe lângă replicile proprietarilor).
export const FUN = {
  santa: {
    win: ["Bunica din casă ți-a dat și sarmale la pachet.", "Copiii țipă de bucurie. Vecinii, mai puțin.", "Cadou livrat! Renii vor bacșiș."],
    coal: ["Cărbune! Măcar ai cu ce face grătar de 1 Mai.", "Ai greșit sacul. Cărbunii erau pentru alt client.", "Ai ieșit din horn negru ca un coșar."],
    trap: ["Ai rămas înțepenit în horn. Pompierii au fost anunțați.", "Renii au văzut capcana. Tu nu.", "Ai aterizat direct în bradul din sufragerie."],
  },
  grinch: {
    win: ["Ai aspirat și pisica. Pisica nu e de acord.", "Jaf curat. Nici câinele nu s-a trezit.", "Sacul e tot mai greu. Spatele tot mai rău."],
    coal: ["Cof-cof! Aspiratorul e plin de funingine.", "Ai furat un sac de cărbuni. Felicitări, profesionistule.", "Arăți ca un horn ambulant."],
    trap: ["Alarma sună de-ți țiuie urechile!", "Ai alunecat pe acoperiș direct în zăpadă.", "Spiridușii au poze cu tine. Din toate unghiurile."],
  },
};

// Pe sanie, cât coboară cadoul / aspiratorul (suspans).
export const SUSPENSE = {
  santa: ["Coborâm pe horn… 🤞", "Cadoul alunecă… 🤞", "Ține-ți respirația… 🤞"],
  grinch: ["Aspiratorul pornește… 🤞", "Pe vârfuri… 🤞", "Nimeni nu se mișcă… 🤞"],
};

// Titlul de final (bun de pus pe WhatsApp).
export function finalTitle(team, phase, total) {
  if (team === "grinch") {
    if (phase === "treasure") return total >= 100 ? "HOȚUL NOPȚII" : "JEFUITOR PROFESIONIST";
    if (phase === "cashedout") return total >= 50 ? "SPĂRGĂTOR CU CAP" : "AMATOR DE CARTIER";
    return "ARESTAT DE MOȘ ÎN PIJAMA";
  }
  if (phase === "treasure") return total >= 100 ? "MOȘ CRĂCIUNUL ANULUI" : "LIVRATOR DE ELITĂ";
  if (phase === "cashedout") return total >= 50 ? "SPIRIDUȘ PRUDENT" : "STAGIAR LA POLUL NORD";
  return "CONCEDIAT DE SPIRIDUȘI";
}

// Proprietarii caselor pentru fiecare sat: adversarii, în altă ordine la fiecare sat, fără repetări în același sat.
export function ownersForStep(rivals, step, count, seed = 0) {
  if (!rivals || !rivals.length) return [];
  const n = rivals.length;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const stride = [3, 5, 7, 1].find((k) => gcd(k, n) === 1) || 1; // pas prim cu n → fără repetări în același sat
  const start = (seed + step * 3) % n;
  const out = [];
  for (let i = 0; i < Math.min(count, n); i++) out.push(rivals[(start + i * stride) % n]);
  return out;
}
export function seedOf(str) { let h = 7; for (const ch of String(str || "")) h = (h * 31 + ch.charCodeAt(0)) % 100003; return h; }
