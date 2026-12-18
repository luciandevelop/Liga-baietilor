// ══════════════════════════════════════════════════════════════════
// Cardul „AZI” din Home — conținut STATIC (zero citiri Firestore).
//
// 1) CURIOZITATEA ZILEI — fapte reale, verificate, amuzante, mai ales
//    comparații (stilul aprobat de Lu: cangurii vs Jamaica). Rotație pe
//    zi calendaristică LOCALĂ, pornind de la ROTATION_START; după ultima
//    se reia de la prima.
// 2) ÎN ACEASTĂ ZI — câte o intrare pentru FIECARE zi: întâi un moment
//    mare din fotbal; dacă nu există, alt sport mare sau un eveniment
//    istoric mare (regula lui Lu). Lista acoperă 18 dec – 28 feb; în
//    zilele fără intrare blocul pur și simplu nu apare. De completat
//    înainte de 1 martie.
// ══════════════════════════════════════════════════════════════════

export const ROTATION_START = { y: 2026, m: 12, d: 18 };

export const DAILY_CURIOSITIES = [
  "În Australia trăiesc între 30 și 50 de milioane de canguri. Jamaica are cam 2,8 milioane de oameni. Dacă s-ar ajunge la bătaie, fiecare jamaican ar avea de luptat cu 10–17 canguri.",
  "Cel mai scurt război din istorie: Anglia – Zanzibar, 1896. A durat între 38 și 45 de minute. Mai puțin decât o repriză de fotbal.",
  "Oxford predă cursuri cam din 1096. Tenochtitlan, capitala aztecilor, a fost fondată abia în 1325. Universitatea e mai veche decât imperiul aztec.",
  "Isner – Mahut, Wimbledon 2010: 11 ore și 5 minute de joc, în 3 zile, setul 5 terminat 70–68. Cât peste 7 meciuri de fotbal jucate cap la cap.",
  "Nintendo a fost fondată în 1889, ca fabrică de cărți de joc. În același an s-a inaugurat Turnul Eiffel.",
  "Recordul de cel mai rapid gol din Premier League: Shane Long, 7,69 secunde (2019). Mai puțin decât îți ia să-ți legi un șiret.",
  "Cleopatra a trăit mai aproape de aselenizarea din 1969 decât de construirea Marii Piramide.",
  "Finala Mondialului din 1930 s-a jucat cu două mingi: o repriză cu mingea Argentinei, una cu a Uruguayului. La pauză conducea Argentina (2–1), cu mingea ei. Cu mingea Uruguayului, Uruguay a câștigat cu 4–2.",
  "O zi pe Venus (243 de zile pământene) e mai lungă decât un an pe Venus (225 de zile). Acolo ți-ar veni ziua de naștere mai repede decât weekendul.",
  "În martie 1966, Cupa Mondială a fost furată în Anglia. După o săptămână a găsit-o un câine pe nume Pickles, împachetată în ziar, sub un gard viu.",
  "Australia are cam 4.000 km de la est la vest. Diametrul Lunii e de 3.474 km. Australia e mai lată decât Luna.",
  "Cel mai rapid cartonaș roșu: Lee Todd, după 2 secunde. Fotbal de amatori, Anglia, 2000: arbitrul a fluierat începutul, Todd a înjurat din cauza zgomotului fluierului și a fost eliminat pe loc.",
  "Pe Pământ sunt aproximativ 3.000 de miliarde de copaci. În Calea Lactee sunt între 100 și 400 de miliarde de stele. Sunt mai mulți copaci decât stele.",
  "Leroy Rosenior a fost numit antrenor la Torquay în 2007 și dat afară după 10 minute: clubul tocmai fusese vândut, iar noii proprietari voiau pe altcineva.",
  "Pluto a fost descoperit în 1930. Îi trebuie 248 de ani ca să facă un tur complet în jurul Soarelui. De când îl știm, n-a terminat nici măcar unul.",
  "Uruguay are în jur de 3,4 milioane de locuitori și 2 titluri mondiale. Anglia are peste 55 de milioane și unul singur.",
  "Rusia are 17,1 milioane de km². Toată suprafața lui Pluto are cam 16,7 milioane. Rusia e mai mare decât o planetă pitică.",
  "Madagascar, 2002: AS Adema – SO l'Emyrne 149–0. Toate cele 149 de goluri au fost autogoluri, date intenționat de SOE, în semn de protest față de arbitraj.",
  "Animalul național al Scoției e unicornul.",
  "Primul meci internațional din istoria fotbalului: Scoția – Anglia, 1872. Scor final: 0–0.",
  "Ca să numeri până la un miliard, câte un număr pe secundă, fără somn și fără pauze, îți trebuie aproape 32 de ani.",
  "San Marino a câștigat primul meci în 2004: 1–0 cu Liechtenstein. Pe al doilea l-a câștigat după 20 de ani, în 2024: tot 1–0, tot cu Liechtenstein.",
  "Fax-ul a fost patentat în 1843. Telefonul abia în 1876. Lumea putea trimite poze prin fir înainte să poată vorbi prin el.",
  "Brazilia juca în alb până în 1950, când a pierdut finala Mondialului acasă, cu Uruguay. Albul a fost abandonat, iar tricoul galben a apărut în 1954, după un concurs de design.",
  "Am pus omul pe Lună în 1969. Valiza pe roți a fost patentată abia în 1972.",
  "Cristiano Ronaldo a fost botezat după Ronald Reagan, actorul preferat al tatălui său. Când s-a născut Ronaldo, în 1985, Reagan era deja președintele SUA.",
  "Conserva a fost inventată în 1810. Deschizătorul de conserve abia în 1858. Aproape 50 de ani, oamenii le-au deschis cu ciocanul și dalta.",
  "Cel mai mare producător de anvelope din lume, ca număr de bucăți, e LEGO: în jur de 306 milioane de anvelope mici pe an, mai multe decât Michelin.",
  "Primul contract al lui Messi cu Barcelona a fost semnat pe un șervețel de hârtie, în decembrie 2000, la un restaurant.",
  "Palatul Parlamentului din București e, conform Guinness, cea mai grea clădire din lume.",
  "Între Diomede Mare (Rusia) și Diomede Mică (SUA) sunt doar 3,8 km. Și aproape o zi întreagă: între ele trece linia de schimbare a datei.",
  "Imnul Greciei are 158 de strofe. La meciuri se cântă doar primele două. Din fericire pentru toată lumea.",
  "Zlatan Ibrahimović are centură neagră la taekwondo.",
  "Dacă ai putea împături o foaie de hârtie de 42 de ori, grosimea ei ar trece de distanța până la Lună.",
  "Finala CCE din 1986, la Sevilla: Helmuth Duckadam a apărat toate cele 4 penaltiuri ale Barcelonei. Steaua a câștigat cu 2–0 la loviturile de departajare.",
  "Bananele sunt, botanic vorbind, bace. Căpșunile nu sunt.",
  "Pe Marte, apusul e albastru.",
  "Un fulger e de vreo 5 ori mai fierbinte decât suprafața Soarelui.",
  "În Burj Khalifa, cei care stau peste etajul 80 trebuie să întrerupă postul de Ramadan cu 2 minute mai târziu decât restul orașului: de acolo, Soarele apune mai târziu. Peste etajul 150, cu 3 minute.",
  "La Euro 2016, Islanda a ajuns în sferturi avându-l ca antrenor (împreună cu Lars Lagerbäck) pe Heimir Hallgrímsson. Meseria lui de bază: dentist.",
  "Sunt mai multe feluri de a amesteca un pachet de 52 de cărți decât atomi pe Pământ. Aproape sigur, ordinea în care ai amestecat ultima dată n-a mai existat niciodată.",
  "Elveția are locuri în buncăre antiatomice pentru mai mulți oameni decât are locuitori.",
  "Statele Unite au cumpărat Alaska în 1867 cu 7,2 milioane de dolari. Cam 2 cenți pe acru.",
  "Pe vremea când egiptenii construiau Marea Piramidă, pe insula Wrangel din Arctica încă trăiau mamuți.",
  "Turnul Eiffel crește cu până la 15 cm vara, din cauza căldurii care dilată metalul.",
  "Pe Stația Spațială Internațională, astronauții văd cam 16 răsărituri pe zi.",
  "Muntele Olympus Mons de pe Marte e de aproape 2,5 ori mai înalt decât Everestul.",
  "Monarhul britanic are două zile de naștere: cea reală și una oficială, vara, ca parada să nu fie pe ploaie.",
  "Franța are 12 fusuri orare, mai multe decât orice altă țară, datorită teritoriilor de peste mări.",
  "Pinguinul Sir Nils Olav III, de la grădina zoologică din Edinburgh, are gradul de general-maior în Garda Regală a Norvegiei.",
  "Cu mașina, cu 130 km/h, fără nicio oprire, ai ajunge pe Lună (384.400 km) în aproximativ 4 luni.",
  "Vaticanul are 0,44 km² și un papă. Asta înseamnă cam 2,3 papi pe kilometru pătrat, cea mai mare densitate de papi din lume.",
  "În sezonul 2022-23 din Premier League, mingea a fost efectiv în joc, în medie, doar 54 de minute și 49 de secunde pe meci. Restul din cele 90: aruncări, faulturi, VAR și pierdere de timp.",
];

// Cheie „LL-ZZ”. year = anul afișat; text = povestea, scurtă.
export const ON_THIS_DAY = {
  // ── Decembrie ──
  "12-18": { year: 2022, text: "Argentina devine campioană mondială după poate cea mai nebună finală din istorie: 3–3 cu Franța, hat-trick Mbappé, decisă la penaltiuri. Messi ia, în sfârșit, și Cupa Mondială." },
  "12-19": { year: 2009, text: "Barcelona câștigă Mondialul Cluburilor cu un gol dat de Messi cu pieptul, în prelungiri. E al 6-lea trofeu al anului: primul club care le ia pe toate șase într-un singur an." },
  "12-20": { year: 1998, text: "Se naște Kylian Mbappé. Tot pe 20 decembrie, în 1945, Brazilia bătea Argentina cu 6–2, cea mai mare victorie a ei în derby." },
  "12-21": { year: 1891, text: "Se joacă primul meci de baschet din istorie: 9 contra 9, cu coșuri de piersici în loc de inele. Scor final: 1–0. Un singur coș în tot meciul." },
  "12-22": { year: 1967, text: "Se naște Dan Petrescu: 95 de meciuri la națională și golul de 2–1 cu Anglia, la Mondialul din '98." },
  "12-23": { year: 1950, text: "Se naște Vicente del Bosque, singurul antrenor care a câștigat Cupa Mondială, Campionatul European, Liga Campionilor și Cupa Intercontinentală." },
  "12-24": { year: 1968, text: "George Best primește Balonul de Aur. Cadoul de Crăciun, livrat cu o zi mai devreme." },
  "12-25": { year: 1914, text: "Armistițiul de Crăciun: în Primul Război Mondial, soldați germani și britanici ies din tranșee, își strâng mâinile și, în unele locuri, joacă fotbal. Tot azi, în 1944, se naște Jairzinho, care a marcat în toate cele 6 meciuri ale Braziliei la Mondialul din 1970." },
  "12-26": { year: 1860, text: "Se joacă primul meci din istorie între două cluburi de fotbal: Hallam – Sheffield FC 0–2, în Anglia. Tot pe 26 decembrie, în 1908, Jack Johnson devine primul campion mondial de culoare la box, la categoria grea." },
  "12-27": { year: 1831, text: "Charles Darwin pleacă în călătoria cu nava Beagle. Trebuia să dureze 2 ani. S-a întors după aproape 5, cu ideile care au schimbat biologia." },
  "12-28": { year: 1963, text: "Jim Clark câștigă Marele Premiu al Africii de Sud. E a 7-a lui victorie din 10 curse în acel sezon de Formula 1, un record la vremea lui." },
  "12-29": { year: 2022, text: "Moare Pelé, singurul jucător cu 3 titluri mondiale: 1958, 1962 și 1970." },
  "12-30": { year: 1975, text: "Se naște Tiger Woods. Exact în aceeași zi, în 1984, se naște LeBron James. Doi dintre cei mai mari sportivi din istorie, aceeași zi de naștere." },
  "12-31": { year: 1941, text: "Se naște Sir Alex Ferguson: 26 de ani la Manchester United și 13 titluri de campion al Angliei." },
  // ── Ianuarie ──
  "01-01": { year: 1863, text: "Se naște Pierre de Coubertin, omul care a readus la viață Jocurile Olimpice. Tot de Anul Nou, în 1972, se naște Lilian Thuram: 142 de meciuri pentru Franța și doar 2 goluri, ambele în semifinala Mondialului din 1998." },
  "01-02": { year: 1959, text: "URSS lansează sonda Luna 1, care trebuia să lovească Luna. A ratat-o cu vreo 6.000 km și a devenit primul obiect făcut de om care orbitează Soarele. Se învârte și azi." },
  "01-03": { year: 1969, text: "Se naște Michael Schumacher, 7 titluri mondiale în Formula 1." },
  "01-04": { year: 1990, text: "Se naște Toni Kroos: 6 Ligi ale Campionilor și campion mondial în 2014." },
  "01-05": { year: 1914, text: "Henry Ford anunță ziua de muncă de 8 ore și salariul de 5 dolari pe zi, cam dublu față de cât se plătea atunci." },
  "01-06": { year: 1969, text: "Se naște Ilie Dumitrescu: 62 de meciuri și 20 de goluri pentru România, plus dubla din 3–2 cu Argentina, la Mondialul din '94." },
  "01-07": { year: 1985, text: "Se naște Lewis Hamilton: 7 titluri mondiale în Formula 1, la egalitate cu Schumacher." },
  "01-08": { year: 1979, text: "Se naște Adrian Mutu: 35 de goluri pentru națională, la egalitate cu Hagi în fruntea golgheterilor all-time." },
  "01-09": { year: 2012, text: "Messi ia al treilea Balon de Aur la rând. Tot pe 9 ianuarie, în 1978, se naște Gennaro Gattuso." },
  "01-10": { year: 2011, text: "Podium 100% Barcelona la Balonul de Aur: Messi, Iniesta și Xavi. Toți trei crescuți la La Masia." },
  "01-11": { year: 2016, text: "Messi devine primul jucător din istorie cu 5 Baloane de Aur." },
  "01-12": { year: 2015, text: "Cristiano Ronaldo câștigă al treilea Balon de Aur al carierei." },
  "01-13": { year: 2014, text: "Cristiano Ronaldo câștigă Balonul de Aur și oprește seria lui Messi, care îl luase de 4 ori la rând." },
  "01-14": { year: 1954, text: "Marilyn Monroe se căsătorește cu Joe DiMaggio, legenda baseballului. Căsnicia a ținut 274 de zile." },
  "01-15": { year: 1967, text: "Se joacă primul Super Bowl: Green Bay Packers – Kansas City Chiefs 35–10. Tot pe 15 ianuarie, în 2001, apare Wikipedia." },
  "01-16": { year: 2018, text: "Ronaldinho își anunță oficial retragerea. Tot pe 16 ianuarie, în 2010, Messi marca golul cu numărul 100 pentru Barcelona." },
  "01-17": { year: 1942, text: "Se naște Muhammad Ali. S-a apucat de box la 12 ani, după ce i s-a furat bicicleta și a vrut să-l bată pe hoț." },
  "01-18": { year: 1971, text: "Se naște Pep Guardiola: 3 Ligi ale Campionilor ca antrenor, două cu Barcelona și una cu Manchester City." },
  "01-19": { year: 1736, text: "Se naște James Watt. „W”-ul de pe becuri, de la wați, vine de la numele lui." },
  "01-20": { year: 1985, text: "Paolo Maldini debutează la Milan, la 16 ani. A rămas acolo până la retragere, aproape 25 de ani, la un singur club." },
  "01-21": { year: 1976, text: "Concorde face primul zbor comercial. Mai târziu traversa Atlanticul, Londra – New York, în mai puțin de 3 ore și jumătate: după ceas, aterizai la New York „înainte” să fi plecat din Londra." },
  "01-22": { year: 2006, text: "Kobe Bryant dă 81 de puncte într-un meci NBA, al doilea cel mai mare total din istorie, după cele 100 ale lui Wilt Chamberlain." },
  "01-23": { year: 1984, text: "Se naște Arjen Robben. Toată lumea știa că intră din dreapta spre interior și trage cu stângul. Și tot nu-l putea opri nimeni." },
  "01-24": { year: 1859, text: "Mica Unire: Alexandru Ioan Cuza, ales deja domn în Moldova, e ales și în Țara Românească." },
  "01-25": { year: 1942, text: "Se naște Eusébio, golgheterul Mondialului din 1966, cu 9 goluri. Tot pe 25 ianuarie, în 1924, încep la Chamonix primele Jocuri Olimpice de iarnă." },
  "01-26": { year: 1963, text: "Se naște José Mourinho, care a câștigat Liga Campionilor cu Porto și cu Inter." },
  "01-27": { year: 1756, text: "Se naște Mozart. Până la 12 ani scrisese deja 3 opere și 6 simfonii." },
  "01-28": { year: 1978, text: "Se naște Gianluigi Buffon. Mama lui a fost de trei ori campioană a Italiei la aruncarea greutății și a discului." },
  "01-29": { year: 1966, text: "Se naște Romário, Balonul de Aur al Mondialului din 1994, câștigat de Brazilia." },
  "01-30": { year: 1969, text: "Beatles cântă pe acoperișul casei lor de discuri, în Londra: ultimul lor concert public. Poliția l-a oprit după 42 de minute." },
  "01-31": { year: 1990, text: "Se deschide primul McDonald's din URSS, la Moscova. Peste 30.000 de oameni au venit în prima zi, deși un meniu Big Mac costa cam cât jumătate de zi de muncă." },
  // ── Februarie ──
  "02-01": { year: 1969, text: "Se naște Gabriel Batistuta, cel mai bun marcator din istoria Argentinei până l-a depășit Messi, în 2016." },
  "02-02": { year: 1977, text: "Se naște Shakira. Gerard Piqué s-a născut exact în aceeași zi, în 1987, la 10 ani distanță." },
  "02-03": { year: 1966, text: "Sonda sovietică Luna 9 face prima aselenizare lină și trimite primele fotografii de pe suprafața Lunii." },
  "02-04": { year: 2004, text: "Se lansează Facebook, la început doar pentru studenții de la Harvard." },
  "02-05": { year: 1965, text: "Se naște Gheorghe Hagi. Aceeași zi de naștere o au Cristiano Ronaldo (1985), Carlos Tévez (1984) și Neymar (1992). Cea mai tare zi de naștere din fotbal." },
  "02-06": { year: 1971, text: "Astronautul Alan Shepard joacă golf pe Lună. Capul de crosă l-a strecurat la bord într-o șosetă." },
  "02-07": { year: 2023, text: "LeBron James îl depășește pe Kareem Abdul-Jabbar și devine cel mai bun marcator din istoria NBA. Recordul rezistase aproape 39 de ani." },
  "02-08": { year: 1828, text: "Se naște Jules Verne, care scria despre o călătorie spre Lună cu peste 100 de ani înainte să aibă loc." },
  "02-09": { year: 1969, text: "Boeing 747, „Jumbo Jet”, face primul zbor." },
  "02-10": { year: 1996, text: "Calculatorul Deep Blue îl învinge pe Garry Kasparov într-o partidă de șah, prima dată când o mașină bate un campion mondial în condiții de turneu. Kasparov a câștigat totuși meciul, cu 4–2." },
  "02-11": { year: 1990, text: "Buster Douglas îl face KO pe Mike Tyson, la Tokyo. Cota la pariuri pentru Douglas: 42 la 1." },
  "02-12": { year: 1809, text: "Charles Darwin și Abraham Lincoln se nasc în aceeași zi, același an." },
  "02-13": { year: 1999, text: "Arsenal bate Sheffield United cu un gol marcat după ce adversarii aruncaseră mingea în afara terenului, ca să fie îngrijit un jucător. Wenger a cerut singur rejucarea meciului." },
  "02-14": { year: 1988, text: "Se naște Ángel Di María: gol în finala Mondialului 2022, a Copei América 2021 și a Olimpiadei din 2008." },
  "02-15": { year: 1564, text: "Se naște Galileo Galilei. Biserica Catolică a recunoscut oficial că a greșit în cazul lui abia în 1992." },
  "02-16": { year: 1964, text: "Se naște Bebeto, cel care a inventat celebrarea „leagănul”, după golul cu Olanda, la Mondialul din 1994." },
  "02-17": { year: 1963, text: "Se naște Michael Jordan. În liceu n-a prins echipa mare și a jucat un an la juniori." },
  "02-18": { year: 1967, text: "Se naște Roberto Baggio, Balonul de Aur în 1993." },
  "02-19": { year: 1954, text: "Se naște Sócrates, căpitanul Braziliei la Mondialul din 1982 și medic cu diplomă." },
  "02-20": { year: 1962, text: "John Glenn devine primul american care orbitează Pământul: 3 ture în 4 ore și 55 de minute." },
  "02-21": { year: 1947, text: "Edwin Land prezintă aparatul Polaroid: poza gata în 60 de secunde. Ideea i-a venit de la fiica lui, de 3 ani, care întrebase de ce nu poate vedea poza imediat." },
  "02-22": { year: 1980, text: "„Miracolul pe gheață”: echipa de hochei a SUA, formată din studenți și amatori, învinge URSS-ul la Jocurile Olimpice." },
  "02-23": { year: 2017, text: "Claudio Ranieri e demis de Leicester, la 9 luni după ce le adusese titlul de campioană, pe care casele de pariuri îl cotaseră 5000 la 1." },
  "02-24": { year: 1987, text: "Steaua câștigă Supercupa Europei, 1–0 cu Dinamo Kiev, din lovitura liberă a lui Hagi." },
  "02-25": { year: 1964, text: "Cassius Clay, viitorul Muhammad Ali, îl bate pe Sonny Liston și devine campion mondial. Era cotat cu 7 la 1." },
  "02-26": { year: 1815, text: "Napoleon evadează de pe insula Elba și pornește spre Paris. Încep „cele 100 de zile”." },
  "02-27": { year: 1900, text: "Se înființează Bayern München." },
  "02-28": { year: 1953, text: "Watson și Crick descoperă structura ADN-ului. Crick a anunțat vestea în pubul The Eagle din Cambridge: găsiseră „secretul vieții”." },
};

function pad2(n) { return String(n).padStart(2, "0"); }

// Zile întregi între două date calendaristice LOCALE (fără efect de oră
// de vară: comparăm doar an/lună/zi, prin Date.UTC).
function dayNumber(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }

const LUNI = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
const ZILE = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];

export function getTodayContent(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const n = DAILY_CURIOSITIES.length;
  const idx = (((dayNumber(y, m, d) - dayNumber(ROTATION_START.y, ROTATION_START.m, ROTATION_START.d)) % n) + n) % n;
  return {
    dateLabel: `${ZILE[date.getDay()]}, ${d} ${LUNI[m - 1]}`,
    curiosity: DAILY_CURIOSITIES[idx] || null,
    onThisDay: ON_THIS_DAY[`${pad2(m)}-${pad2(d)}`] || null,
  };
}
