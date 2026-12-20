// ═════════════════════════════════════════════════════════════════
// 📺 RĂZBOIUL SĂRBĂTORILOR — textele emisiunii (umor pentru adulți, fără mame).
// Prezentator: NAN DEGRU (caricatură parodică, personaj inventat). Coprezentatori: maimuța
// TEAM SANTA și maimuța TEAM GRINCH. Personajele participanților sunt costume din joc —
// replicile lor sunt ficțiune, nu declarații reale ale nimănui.
// {name} = numele personajului, {team} = TEAM SANTA / TEAM GRINCH.
// ═════════════════════════════════════════════════════════════════

export const EDITION_OPENING = {
  1: {
    host: ["Bună seara, România! Bine ați venit la RĂZBOIUL SĂRBĂTORILOR!", "Covor roșu, smoching, șampanie pe datorie. În seara asta aflăm cine sunt capii de afiș!"],
    santa: "Ai noștri sunt cuminți, frumoși și au pronosticuri de aur.",
    grinch: "Ai voștri sunt cuminți pentru că n-au curaj. Hai să-i vedem pe scenă.",
  },
  2: {
    host: ["Ediția a doua: CRĂCIUN SUB ASEDIU!", "Cineva a furat beculețele, a mâncat cozonacul și a lăsat bileței cu înjurături. Nu dăm nume."],
    santa: "Grinch, recunoaște, tu ai fost.",
    grinch: "Eu? Eu doar am redecorat. Minimalist.",
  },
  3: {
    host: ["REVELION EXPLOZIV! Șampanie, lasere, confetti și decizii proaste!", "De data asta, capii de afiș i-au ales propriii coechipieri. Să vedem cât de mult se iubesc."],
    santa: "Noi ne-am ales cei mai buni oameni.",
    grinch: "Noi ne-am ales cei mai beți oameni. E strategie.",
  },
  4: {
    host: ["BĂTĂLIA FINALĂ! Arena e plină, trofeul e uriaș, nervii sunt întinși.", "Ultima ediție. Cine pierde acum, pierde tot anul. Mă rog, doar trofeul."],
    santa: "Trofeul ăsta stă deja bine pe șemineul nostru.",
    grinch: "Pe șemineul vostru o să stea doar ciorapul gol.",
  },
};

// Numerele artistice (~30 s). act = ce se vede; lines = replicile din număr.
export const NUMBERS = {
  "mos-craciun": { act: "Intrare triumfală cu sania, orchestră și balet de Crăciun", fx: "sanie",
    intro: "Doamnelor și domnilor, a aterizat... cu sania pe acoperișul studioului... MOȘ CRĂCIUN!",
    lines: ["Ho-ho-ho! Am lăsat renii în parcare, au băut prea mult.", "Balet, muzica! Moșul a venit să ia puncte, nu să împartă!", "Cine a fost cuminte primește cadou. Cine a votat împotriva mea primește nuiaua."],
    again: "Iar Moșul! Băi, ăsta stă mai mult pe scenă decât în fabrica de jucării!",
    // Ales de adversari (Ediția 1–2): s-a enervat.
    byRivals: {
      intro: "Grinchii au crezut că-l încurcă... și l-au trimis în față chiar pe cel de pe primul loc. MOȘ CRĂCIUN!",
      lines: ["Băi, bulangiilor, asta ați făcut? M-ați votat pe mine? Vă sparg!", "Credeați că mă încurcați? Eu sunt pe primul loc, fraților, nu la mâna voastră.", "Mersi de vot. Acum stați și uitați-vă cum vă iau punctele. Cadou de la Moș."],
    },
    // Ales de echipa lui (Ediția 3–4): liderul care își strânge trupele.
    byTeam: {
      intro: "Echipa lui l-a ales fără să clipească. Liderul, șeful, cel de pe primul loc... MOȘ CRĂCIUN!",
      lines: ["Frații mei, facem tot ce trebuie să-i doborâm. Bazați-vă pe mine!", "Locul 1 nu se ia din noroc, se ia de la Moș. Voi doar să nu-mi stricați media.", "Grinchilor, faceți-vă bagajele. Sania e plină de puncte și nu mă oprește nimeni."],
    },
  },
  kevin: { act: "Reacția în lanț de Revelion", fx: "domino",
    intro: "Urmează un copil singur acasă, cu prea mult timp liber... KEVIN!",
    lines: ["Trei zile am construit-o. Grinchii în trei zile n-au nimerit niciun scor exact.", "Fiecare domino e mai mare decât ăla dinainte. Ca ego-ul Moșului.", "Stai... de ce s-a oprit? Ăsta sigur e domino de la Grinch."],
    again: "Kevin iar? Bine că am mai pus o sută de domino-uri." },
  rudolf: { act: "Show electronic cu lasere sincronizate cu nasul roșu", fx: "lasere",
    intro: "Lumina se stinge... un singur nas roșu în întuneric... RUDOLF!",
    lines: ["DJ Rudolf în casă! Nasul ăsta nu e de la frig, e de la beat.", "Lasere pe ritm, coarnele sus!", "Când se aprinde nasul, se aprind și punctele."],
    again: "Rudolf, iar? Băi, ăsta a ajuns să aibă rezidență la noi în studio." },
  buddy: { act: "Trepak-ul lui Buddy · Mă ardeți și de Crăciun?!", fx: "spiridusi",
    intro: "Cel mai încrezător spiriduș din univers, venit să-i ia locul Moșului... BUDDY!",
    lines: ["Faceți loc, băieți! A venit adevăratul lider al clasamentului!", "Moșule, dă-te la o parte. De azi, eu împart cadourile!", "Ho-ho-ho! Iar în minutul 90, Buddy?", "MĂ ARDEȚI ȘI DE CRĂCIUN?!"],
    again: "Buddy iar! Cineva să-i ia zahărul, că o ia razna.",
    // Ales de adversari (Ediția 1–2): l-au ales Grinchii.
    byRivals: {
      intro: "Grinchii l-au ales pe el. Zic că știu ei de ce... BUDDY!",
      lines: ["M-au ales Grinchii? Perfect. Acum vă arăt ce-i ăla un campion!", "Moșule, dă-te la o parte. De azi, eu împart cadourile!", "Ho-ho-ho! Iar în minutul 90, Buddy?", "MĂ ARDEȚI ȘI DE CRĂCIUN?!"],
    },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: {
      intro: "Team Santa l-a trimis pe cel mai încrezător spiriduș din univers... BUDDY!",
      lines: ["Mersi, Team Santa! Știam eu că-s cel mai bun din echipă!", "Moșule, dă-te la o parte. De azi, eu împart cadourile!", "Ho-ho-ho! Iar în minutul 90, Buddy?", "MĂ ARDEȚI ȘI DE CRĂCIUN?!"],
    } },
  olaf: { act: "Olaf Topuria · Welcome to Hell", fx: "gheata",
    intro: "În colțul roșu, direct de la Istanbul... jumătate turc, jumătate om de zăpadă... OLAF!",
    lines: ["Am zis-o și o repet: KO în prima rundă!", "Topuria, te aștept în cușcă după Revelion!", "Gata antrenamentul. Acum... baclava!", "MĂ TOPESC... DAR MERITĂ! CIMBOM!"],
    again: "Olaf din nou! Dați aerul condiționat la maxim, că se scurge pe covor.",
    // Ales de adversari (Ediția 1–2): l-au ales Grinchii.
    byRivals: {
      intro: "Grinchii l-au trimis în cușcă, să-l vadă bătut. Mare greșeală... OLAF!",
      lines: ["M-ați trimis pe mine în cușcă? KO în prima rundă, pentru voi!", "Topuria, te aștept în cușcă după Revelion!", "Gata antrenamentul. Acum... baclava!", "MĂ TOPESC... DAR MERITĂ! CIMBOM!"],
    },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: {
      intro: "Team Santa și-a trimis luptătorul. Jumătate turc, jumătate om de zăpadă... OLAF!",
      lines: ["Pentru Team Santa: KO în prima rundă!", "Topuria, te aștept în cușcă după Revelion!", "Gata antrenamentul. Acum... baclava!", "MĂ TOPESC... DAR MERITĂ! CIMBOM!"],
    } },
  hrusca: { act: "Florile dalbe · ediția PLAY LEAGUE", fx: "cor",
    intro: "Cu chitara, cu steaua și cu dorul... a venit la colindat... HRUȘCĂ!",
    lines: ["Primiți colindătorii?", "LA ANUL ȘI LA MULȚI ANI... CU PUNCTE!", "NU! Ia nuiaua!"],
    again: "Hrușcă iar? Băi, ăsta își face turneul de iarnă la noi pe gratis.",
    // Ales de adversari (Ediția 1–2): l-au ales Grinchii.
    byRivals: { intro: "Grinchii l-au ales pe el. N-au știut că o să vină să colinde chiar la ușa lor... HRUȘCĂ!", lines: ["Primiți colindătorii?", "LA ANUL ȘI LA MULȚI ANI... CU PUNCTE!", "NU! Ia nuiaua!"] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Team Santa și-a trimis colindătorul-șef. Deschideți ușile... HRUȘCĂ!", lines: ["Primiți colindătorii?", "LA ANUL ȘI LA MULȚI ANI... CU PUNCTE!", "NU! Ia nuiaua!"] } },
  fuego: { act: "Împodobim bradul... la păcănele", fx: "brad",
    intro: "Cel mai iubit de bunici, alături de doamna Irina Logout... FUEGO!",
    lines: ["Hai, Fuego, să împodobim bradul!", "Irina... auzi? Mă strigă păcănelele.", "Fuego, NU! Lasă globurile!", "Totul pe roșu! Globuri, beculețe, tot!", "Am pus tot pe roșu...", "Gata, Fuego. Eu dau... LOGOUT."],
    again: "Fuego din nou! Ascundeți globurile și scoateți păcănelele din priză.",
    // Ales de adversari (Ediția 1–2): l-au ales Grinchii.
    byRivals: { intro: "Grinchii l-au ales pe el. Știu ei că nu rezistă la o păcănea... FUEGO!", lines: ["Hai, Fuego, să împodobim bradul!", "Irina... auzi? Mă strigă păcănelele.", "Fuego, NU! Lasă globurile!", "Totul pe roșu! Globuri, beculețe, tot!", "Am pus tot pe roșu...", "Gata, Fuego. Eu dau... LOGOUT."] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Team Santa l-a trimis să împodobească bradul. Ce-ar putea să meargă prost?... FUEGO!", lines: ["Hai, Fuego, să împodobim bradul!", "Irina... auzi? Mă strigă păcănelele.", "Fuego, NU! Lasă globurile!", "Totul pe roșu! Globuri, beculețe, tot!", "Am pus tot pe roșu...", "Gata, Fuego. Eu dau... LOGOUT."] } },
  craciunita: { act: "Cabaret can-can · Eu țin cu cine câștigă", fx: "cabaret",
    intro: "Elegantă, periculoasă, cu tocuri de 12 centimetri prin zăpadă... CRĂCIUNIȚA!",
    lines: ["Bună seara, băieți... ambele tabere!", "Moșule, pupicul ăsta e doar pentru tine...", "Grinchule, și ăsta e doar pentru tine...", "Eu nu-s trădătoare. Sunt... flexibilă.", "Am două fulare și zero remușcări.", "Nu vă certați, băieți. Vă iubesc pe amândoi... în funcție de clasament.", "Hai Steaua!", "Eu? Am ținut mereu cu FCSB!"],
    again: "Crăciunița iar! Cine a votat-o de două ori să-și ascundă nevasta.",
    // Ales de adversari (Ediția 1–2): au ales-o Grinchii.
    byRivals: { intro: "Grinchii au ales-o pe ea. Habar n-au că face cu ochiul și Moșului... CRĂCIUNIȚA!", lines: ["Bună seara, băieți... ambele tabere!", "Moșule, pupicul ăsta e doar pentru tine...", "Grinchule, și ăsta e doar pentru tine...", "Eu nu-s trădătoare. Sunt... flexibilă.", "Am două fulare și zero remușcări.", "Nu vă certați, băieți. Vă iubesc pe amândoi... în funcție de clasament.", "Hai Steaua!", "Eu? Am ținut mereu cu FCSB!"] },
    // Aleasă de echipa ei (Ediția 3–4).
    byTeam: { intro: "Team Santa și-a trimis vedeta. Doar că ea ține cu cine câștigă... CRĂCIUNIȚA!", lines: ["Bună seara, băieți... ambele tabere!", "Moșule, pupicul ăsta e doar pentru tine...", "Grinchule, și ăsta e doar pentru tine...", "Eu nu-s trădătoare. Sunt... flexibilă.", "Am două fulare și zero remușcări.", "Nu vă certați, băieți. Vă iubesc pe amândoi... în funcție de clasament.", "Hai Steaua!", "Eu? Am ținut mereu cu FCSB!"] } },
  grinch: { act: "Ursu Grinchy · Hoțul de Crăciun", fx: "sabotaj",
    intro: "Ascundeți beculețele, cadourile și sania... URSU GRINCHY!",
    lines: ["Șșșt... nimeni nu mișcă. Eu doar fac curățenie de Crăciun.", "Moșule, ce te uiți așa? Sugi pula, că-i sania mea!"],
    again: "Grinch iar pe scenă! Securitatea, numărați cadourile!",
    // Ales de adversari (Ediția 1–2): Santa l-a trimis în față.
    byRivals: {
      intro: "Team Santa l-a ales pe el... și o să regrete până la Revelion. URSU GRINCHY!",
      lines: ["M-a ales Team Santa? Mulțumesc pentru cadou, fraierilor.", "Moșule, ce te uiți așa? Sugi pula, că-i sania mea!"],
    },
    // Ales de echipa lui (Ediția 3–4): șeful Grinchilor.
    byTeam: {
      intro: "Grinchii l-au trimis pe șef să golească scena. URSU GRINCHY!",
      lines: ["Frații mei Grinchi, mersi de încredere. În seara asta furăm tot!", "Moșule, ce te uiți așa? Sugi pula, că-i sania mea!"],
    },
  },
  harry: { act: "Portofele, portofele · Recital de buzunar", fx: "magie",
    intro: "Aplaudați-l cu amândouă mâinile... ca să știți unde le aveți. HARRY!",
    lines: ["Viața mea e ciordeala, fraților! Voi vă uitați la mine, eu mă uit la buzunarele voastre.", "Liniștește-te, Degrule. Ți-i țin eu, să nu ți-i fure altcineva.", "L-am lăsat pe Degru în pula goală!"],
    again: "Harry din nou! Nan, ține-ți ceasul cu amândouă mâinile." },
  marv: { act: "Omul-ghiulea · Cascadoria secolului", fx: "tun",
    intro: "Omul care a încasat mai multe lovituri decât un sac de box... MARV!",
    lines: ["Am semnat un singur act înainte de spectacol: că nu dau pe nimeni în judecată.", "...Băieți? E normal să miroasă a ars aici?", "Băga-mi-aș pula, am ratat ținta!"],
    again: "Marv iar? Chemați salvarea din timp, să nu mai așteptăm." },
  scrooge: { act: "Maratonul de la Amsterdam", fx: "bani",
    intro: "Omul care plătește bacșiș în sfaturi... SCROOGE!",
    lines: ["Taxa de participare: 50 de euro. Am negociat-o la 5.", "Alerg cu sacul după mine. Banii nu stau singuri acasă.", "Pauză de hidratare. Două minute.", "Gata, alerg... în mintea mea.", "Record personal: zero kilometri, zero lei cheltuiți.", "Dacă eu nu vin la finish... vine finishul la mine.", "E de aur? Stai să verific...", "Și premiul în bani... când îl primesc?"],
    again: "Scrooge din nou! Dacă iese a doua oară, cere și drepturi de autor.",
    // Ales de adversari (Ediția 1–2): l-a ales Team Santa.
    byRivals: { intro: "Team Santa l-a ales pe el. Speră să nu ajungă la finish... SCROOGE!", lines: ["Taxa de participare: 50 de euro. Am negociat-o la 5.", "Alerg cu sacul după mine. Banii nu stau singuri acasă.", "Pauză de hidratare. Două minute.", "Gata, alerg... în mintea mea.", "Record personal: zero kilometri, zero lei cheltuiți.", "Dacă eu nu vin la finish... vine finishul la mine.", "E de aur? Stai să verific...", "Și premiul în bani... când îl primesc?"] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Grinchii și-au trimis maratonistul. Numărul 001, cu sacul de bani după el... SCROOGE!", lines: ["Taxa de participare: 50 de euro. Am negociat-o la 5.", "Alerg cu sacul după mine. Banii nu stau singuri acasă.", "Pauză de hidratare. Două minute.", "Gata, alerg... în mintea mea.", "Record personal: zero kilometri, zero lei cheltuiți.", "Dacă eu nu vin la finish... vine finishul la mine.", "E de aur? Stai să verific...", "Și premiul în bani... când îl primesc?"] } },
  "bad-santa": { act: "Zero alcool. Doar proteine.", fx: "standup",
    intro: "Trei zile de chef, zero ore de somn, direct de la club la muncă... BAD SANTA!",
    lines: ["N-am mai fost acasă de vineri. De aici mă duc direct la muncă!", "Eu vreau să trăiesc 150 de ani. Tu nu apuci nici Revelionul!", "150 de ani fără bere? Și ce să faci cu atâția ani?!", "Bine, mă... dar doar unu\u2019!", "Noroc, campionule!", "150 de ani? Eu îi trăiesc pe toți într-un weekend!"],
    again: "Bad Santa iar! Pentru siguranța tuturor, scoateți sticlele din decor.",
    // Ales de adversari (Ediția 1–2): l-a ales Team Santa.
    byRivals: { intro: "Team Santa l-a ales pe el. N-au știut că vine cu tot barul după el... BAD SANTA!", lines: ["N-am mai fost acasă de vineri. De aici mă duc direct la muncă!", "Eu vreau să trăiesc 150 de ani. Tu nu apuci nici Revelionul!", "150 de ani fără bere? Și ce să faci cu atâția ani?!", "Bine, mă... dar doar unu\u2019!", "Noroc, campionule!", "150 de ani? Eu îi trăiesc pe toți într-un weekend!"] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Grinchii și-au trimis petrecărețul-șef. Ascundeți paharele... BAD SANTA!", lines: ["N-am mai fost acasă de vineri. De aici mă duc direct la muncă!", "Eu vreau să trăiesc 150 de ani. Tu nu apuci nici Revelionul!", "150 de ani fără bere? Și ce să faci cu atâția ani?!", "Bine, mă... dar doar unu\u2019!", "Noroc, campionule!", "150 de ani? Eu îi trăiesc pe toți într-un weekend!"] } },
  cheloo: { act: "Hater de serviciu · Berile din 10 în 10", fx: "rap",
    intro: "A venit doar pentru bani și pentru bere... CHELOO!",
    lines: ["Iar emisiunea asta? Cine m-a votat, mă?", "Pronosticuri? Eu număr doar berile. Din 10 în 10.", "Team Santa, Team Grinch... Eu sunt Team Bere.", "Hai, lăsați-vă, pula mea, de emisiunea asta!", "Hai să terminăm mai repede. Dați-mi banii!", "Clasamentul vostru? Mi se rupe... inima.", "Gata. Am luat banii, am luat berile. Vreau acasă."],
    again: "Cheloo din nou! Puneți încă o ladă de bere, că altfel nu urcă.",
    // Ales de adversari (Ediția 1–2): l-a ales Team Santa.
    byRivals: { intro: "Team Santa l-a ales pe el. Acum stați și ascultați cum vă înjură... CHELOO!", lines: ["Iar emisiunea asta? Cine m-a votat, mă?", "Pronosticuri? Eu număr doar berile. Din 10 în 10.", "Team Santa, Team Grinch... Eu sunt Team Bere.", "Hai, lăsați-vă, pula mea, de emisiunea asta!", "Hai să terminăm mai repede. Dați-mi banii!", "Clasamentul vostru? Mi se rupe... inima.", "Gata. Am luat banii, am luat berile. Vreau acasă."] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Grinchii și-au trimis haterul de serviciu. Cu berea în mână... CHELOO!", lines: ["Iar emisiunea asta? Cine m-a votat, mă?", "Pronosticuri? Eu număr doar berile. Din 10 în 10.", "Team Santa, Team Grinch... Eu sunt Team Bere.", "Hai, lăsați-vă, pula mea, de emisiunea asta!", "Hai să terminăm mai repede. Dați-mi banii!", "Clasamentul vostru? Mi se rupe... inima.", "Gata. Am luat banii, am luat berile. Vreau acasă."] } },
  banciu: { act: "Stand-up · PLAY LEAGUE la control", fx: "stiri",
    intro: "Cel mai acru om din televiziune, în seara asta la Comedy Club... RADU BANCIU!",
    lines: ["Bună seara, PLAY LEAGUE! 18 experți în fotbal... și niciun scor exact.", "Luck87 e și admin, și jucător. Adică arbitru și jucător. Ca la FRF.", "Bogdan B e mereu sus în clasament. Normal, e Harry. Punctele alea erau în buzunarele voastre.", "Utzy și Lauren au pus Jokerul pe meciul dublat. Băieți, aia nu-i strategie, e evaziune fiscală.", "Cristian pune pronosticurile vineri noaptea. Luni dimineață află și el ce-a pus.", "Sammy vrea să trăiască 150 de ani. Exact cât îi trebuie ca să nimerească un scor exact.", "Grupul de WhatsApp: 400 de mesaje pe zi. Toate scrise după meci.", "Eu sunt Doctoru\u2019. V-am pus diagnosticul la pronosticuri: incurabil.", "Mulțumesc, ați fost un public minunat. La pronosticuri... mai puțin."],
    again: "Banciu iar! Ascundeți-vă, că acum vă ia la mișto pe fiecare.",
    // Ales de adversari (Ediția 1–2): l-a ales Team Santa.
    byRivals: { intro: "Team Santa l-a ales pe el. Mare greșeală: acum vă ia la mișto pe toți... RADU BANCIU!", lines: ["Bună seara, PLAY LEAGUE! 18 experți în fotbal... și niciun scor exact.", "Luck87 e și admin, și jucător. Adică arbitru și jucător. Ca la FRF.", "Bogdan B e mereu sus în clasament. Normal, e Harry. Punctele alea erau în buzunarele voastre.", "Utzy și Lauren au pus Jokerul pe meciul dublat. Băieți, aia nu-i strategie, e evaziune fiscală.", "Cristian pune pronosticurile vineri noaptea. Luni dimineață află și el ce-a pus.", "Sammy vrea să trăiască 150 de ani. Exact cât îi trebuie ca să nimerească un scor exact.", "Grupul de WhatsApp: 400 de mesaje pe zi. Toate scrise după meci.", "Eu sunt Doctoru\u2019. V-am pus diagnosticul la pronosticuri: incurabil.", "Mulțumesc, ați fost un public minunat. La pronosticuri... mai puțin."] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Grinchii și-au trimis omul cu microfonul. Nu scapă nimeni... RADU BANCIU!", lines: ["Bună seara, PLAY LEAGUE! 18 experți în fotbal... și niciun scor exact.", "Luck87 e și admin, și jucător. Adică arbitru și jucător. Ca la FRF.", "Bogdan B e mereu sus în clasament. Normal, e Harry. Punctele alea erau în buzunarele voastre.", "Utzy și Lauren au pus Jokerul pe meciul dublat. Băieți, aia nu-i strategie, e evaziune fiscală.", "Cristian pune pronosticurile vineri noaptea. Luni dimineață află și el ce-a pus.", "Sammy vrea să trăiască 150 de ani. Exact cât îi trebuie ca să nimerească un scor exact.", "Grupul de WhatsApp: 400 de mesaje pe zi. Toate scrise după meci.", "Eu sunt Doctoru\u2019. V-am pus diagnosticul la pronosticuri: incurabil.", "Mulțumesc, ați fost un public minunat. La pronosticuri... mai puțin."] } },
  marcus: { act: "Zero alcool. Doar proteine.", fx: "dans",
    intro: "Zero zahăr, zero bere, o sută cincizeci de ani în plan... MARCUS!",
    lines: ["N-am mai fost acasă de vineri. De aici mă duc direct la muncă!", "Eu vreau să trăiesc 150 de ani. Tu nu apuci nici Revelionul!", "150 de ani fără bere? Și ce să faci cu atâția ani?!", "Hai! Unu... doi...", "Noroc, campionule!", "Ziua 1 din 150 de ani!", "Gata, am făcut sport... mă duc direct la muncă."],
    again: "Marcus din nou! Verificați-vă buzunarele după dans.",
    // Ales de adversari (Ediția 1–2): l-a ales Team Santa.
    byRivals: { intro: "Team Santa l-a ales pe el. Pregătiți saltelele... MARCUS!", lines: ["N-am mai fost acasă de vineri. De aici mă duc direct la muncă!", "Eu vreau să trăiesc 150 de ani. Tu nu apuci nici Revelionul!", "150 de ani fără bere? Și ce să faci cu atâția ani?!", "Hai! Unu... doi...", "Noroc, campionule!", "Ziua 1 din 150 de ani!", "Gata, am făcut sport... mă duc direct la muncă."] },
    // Ales de echipa lui (Ediția 3–4).
    byTeam: { intro: "Grinchii și-au trimis antrenorul personal. Zece flotări pentru toată lumea... MARCUS!", lines: ["N-am mai fost acasă de vineri. De aici mă duc direct la muncă!", "Eu vreau să trăiesc 150 de ani. Tu nu apuci nici Revelionul!", "150 de ani fără bere? Și ce să faci cu atâția ani?!", "Hai! Unu... doi...", "Noroc, campionule!", "Ziua 1 din 150 de ani!", "Gata, am făcut sport... mă duc direct la muncă."] } },
};

// Momentele emisiunii (REZUMATUL). Se alege una la întâmplare, stabil per moment.
export const MOMENT_LINES = {
  exact: ["{name} a nimerit scorul exact! Reflectoarele pe el!", "Scor exact pentru {name}. Ceilalți au pus la nimereală, el a pus la fix.", "{name}, scor exact! Și eu care credeam că ghicești doar ce bei."],
  exact_cap: ["CAP DE AFIȘ și scor exact! {name} dublează pentru {team}!", "{name}, cap de afiș, scor exact. Puncte duble pentru {team}. Aplauze!", "Votul a fost un cadou: {name} pune scorul exact și dublează!"],
  lup: ["LUPUL SINGURATIC! {name} a fost singurul care a ghicit. +100!", "Un singur om a văzut scorul ăsta: {name}. Lupul urlă!", "{name} — singur contra tuturor, și a avut dreptate. LUPUL SINGURATIC!"],
  cap_zero_adversari: ["{name}, cap de afiș, zero puncte. Adversarii l-au votat pentru că l-au crezut slab... și au avut dreptate.", "Zero pentru {name}. Cei care l-au votat dansează de bucurie.", "{name} a confirmat votul adversarilor. Bravo, campioane."],
  cap_zero_coechipieri: ["{name}, ales de coechipieri, zero puncte. Încrederea doare.", "Coechipierii au avut încredere în {name}. Greșeală.", "{name}, cap de afiș, zero. Tabăra lui se uită în pământ."],
  lider: ["{team} trece în frunte!", "Schimbare de lider: acum conduce {team}!", "{team} ia conducerea. Confetti pentru unii, nervi pentru alții."],
  revenire: ["REVENIRE DE FILM! {team} întoarce scorul!", "Erau morți, acum conduc: {team} revine spectaculos!", "Nimeni nu mai credea în {team}. Ei au crezut. Revenire!"],
  final_santa: ["TEAM SANTA câștigă ediția! Moșul plătește o rundă.", "Victorie pentru TEAM SANTA! Grinch caută pe cine să dea vina."],
  final_grinch: ["TEAM GRINCH câștigă ediția! Au furat și asta.", "Victorie pentru TEAM GRINCH! Santa se uită după reni să plece acasă."],
  final_tie: ["Egalitate! Nimeni nu câștigă, toată lumea se ceartă.", "Egal! Puncte la jumătate și supărare întreagă."],
};

export const DISTINCTION_LINES = {
  omul: { title: "OMUL SPECTACOLULUI", text: ["Cele mai multe puncte din ediție. {name} a ținut emisiunea în spate.", "{name}, starul serii. Restul au fost figuranți."] },
  teapa: { title: "ȚEAPA EDIȚIEI", text: ["Votul care s-a întors împotriva celor care l-au dat: {name}.", "{name} a fost votat cu o idee și a făcut exact pe dos. ȚEAPĂ!"] },
  erou: { title: "EROU DIN UMBRĂ", text: ["Nu a fost cap de afiș, dar a jucat ca unul: {name}.", "Fără reflectoare, fără vot, cu puncte: {name}."] },
};

export function pickStable(list, key) {
  if (!Array.isArray(list) || !list.length) return "";
  let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
export const fillShow = (s, vars) => String(s || "").replace(/\{(\w+)\}/g, (_, k) => vars?.[k] ?? "");

// Replicile numărului după cine l-a ales cap: adversarii (Ediția 1–2) sau echipa lui (Ediția 3–4).
// Dacă personajul nu are variante, rămân replicile obișnuite.
export function numberText(character, vote) {
  const num = NUMBERS[character] || {};
  const v = vote === "adversari" ? num.byRivals : vote === "coechipieri" ? num.byTeam : null;
  return { intro: v?.intro || num.intro || "Urmează...", lines: v?.lines || num.lines || [], again: num.again };
}
