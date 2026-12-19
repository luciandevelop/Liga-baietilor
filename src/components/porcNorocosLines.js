// ═════════════════════════════════════════════════════════════════
// 🐷 PORCUL NOROCOS — replicile negustorilor (umor pentru adulți).
// Personajele sunt costume din joc; replicile sunt ficțiune/parodie,
// nu declarații reale ale nimănui. Regulă fixă: fără mame.
//   vine   – când vine să ia porcul
//   bun    – a luat un porc de 15/20 (râde de tine)
//   prost  – a luat un porc de 0/5 (înjură)
//   oferta – oferta finală ({x} = punctele oferite)
// ═════════════════════════════════════════════════════════════════
export const PORC_LINES = {
  buyers: {
    // ── TEAM GRINCH (cumpără de la jucătorii Santa) ──
    grinch: {
      vine: "Ăla de-l ții de Crăciun? Gata, l-am furat. Dă-l încoa'!",
      bun: "Hă-hă! V-am furat și Crăciunul, și porcu' bun, fraierilor!",
      prost: "Futu-i, am furat un porc de căcat. Nici de furat nu mai e nimic pe-aici.",
      oferta: "Îți las jumate de Crăciun: {x} PCT pe porcu' rămas. Hotărăște-te, că îngheț!",
    },
    marv: {
      vine: "Ăsta e? Îl bag sub geacă, nu vede nimeni. Dă-l, bă!",
      bun: "HARRY! Am dat lovitura, bă! Porcu' bun e al meu!",
      prost: "Iar m-am ars, coaie. Mai rău ca-n casa aia cu capcane.",
      oferta: "{x} PCT pe ăla rămas. Cinstit. Adică cinstit ca la mine.",
    },
    harry: {
      vine: "Am studiat țarcul ăsta trei nopți. Pe ăsta-l vreau. Dă-l încoa'!",
      bun: "Plan perfect. Eu am porcu' bun, tu ai rămas cu rahatu'.",
      prost: "Pula mea, trei nopți de studiu pentru un porc de doi lei.",
      oferta: "Îți dau {x} PCT și dispar ca un hoț adevărat. Bate palma, nu mai sta ca prostu'.",
    },
    cheloo: {
      vine: "Dă porcu', bă, că n-am venit să-ți țin predici.",
      bun: "Ăsta e porc de cartier, bă! Tu rămâi cu porcii de plastic.",
      prost: "Mi-ai dat un porc plin de căcat în loc de slănină. Țepar ordinar!",
      oferta: "{x} PCT pe porcu' rămas și nu mai comenta. Hai, că-ngheț ca prostu' aici!",
    },
    scrooge: {
      vine: "Plătesc... da' mă doare-n suflet. Dă-l până nu mă răzgândesc.",
      bun: "Ieftin și bun! Cea mai bună afacere a mea din ultimii 180 de ani!",
      prost: "Banii mei! Mi-ai luat banii pe un purcel de căcat, hoțule!",
      oferta: "Îți dau {x} PCT. Și mă doare ca o operație fără anestezie.",
    },
    banciu: {
      vine: "Doar aici vezi așa ceva. Dă porcu', mă, că n-am toată noaptea.",
      bun: "Evident că am luat porcu' bun. Voi vă pricepeți la porci cum mă pricep eu la colinde.",
      prost: "Un porc de doi lei. Exact cum vă bănuiam: niște țepari de cartier.",
      oferta: "{x} PCT, mă. Ia-i și taci, că mă enervezi ca o emisiune fără audiență.",
    },
    "bad-santa": {
      vine: "Sughiț... Dă-mi porcu' ăla, că-l iau la pachet cu țuica.",
      bun: "Să-mi bag pula, ce afacere am făcut! Fac pomana porcului până dimineață!",
      prost: "Mi-ai dat porcu' bețivilor, bă. Și eu știu ce zic, crede-mă.",
      oferta: "Ascultă, șefu': {x} PCT pe porcu' rămas și-ți dau și o dușcă.",
    },
    marcus: {
      vine: "Liniștit, sunt elf profesionist. Dă porcu' și nu pune întrebări.",
      bun: "Ți l-am luat de sub nas, fraiere. Asta e meserie, nu joacă!",
      prost: "Fir-ar al dracu', ăsta face cât un cadou de la benzinărie.",
      oferta: "{x} PCT, cash, fără bon. Decide-te repede, că vine garda.",
    },
    // ── TEAM SANTA (cumpără de la jucătorii Grinch) ──
    "mos-craciun": {
      vine: "Ho-ho-ho! Hai, bă, dă porcu-ncoa', că am sacul gol!",
      bun: "Ho-ho-ho! Porcu' bun la Moșu'! Tu primești nuiaua anul ăsta.",
      prost: "Futu-i, ce porc slab! Te trec la obraznici, să știi.",
      oferta: "Moșu' e darnic: {x} PCT și închidem târgul. Hai, că-mi îngheață renii!",
    },
    rudolf: {
      vine: "Am zburat toată noaptea pentru porcu' ăsta. Dă-l încoa'!",
      bun: "Mi s-a aprins nasul de fericire, bă! Ăsta era porcu' bun!",
      prost: "Mi s-a stins nasul. Am cărat un porc de căcat peste jumate de țară.",
      oferta: "{x} PCT pe porcu' rămas. Repede, că pleacă sania fără mine!",
    },
    kevin: {
      vine: "Am rămas singur acasă și mi-e foame. Dă porcu' ăla!",
      bun: "Ha! Ți-am luat porcu' bun! Pune mâinile pe obraji și urlă!",
      prost: "Pula mea, am căzut în propria mea capcană.",
      oferta: "{x} PCT și te las să pleci fără capcane. Ultima ofertă, ciudatule!",
    },
    hrusca: {
      vine: "Am venit tocmai din Canada pentru porcu' ăsta. Nu mă face să plâng.",
      bun: "Ce porc bun! Îi cânt un colind la masă, de bucurie!",
      prost: "Ce porc trist... mai trist decât toate colindele mele la un loc.",
      oferta: "Îți dau {x} PCT și-ți cânt și un colind gratis. Hai, că-mi îngheață vocea.",
    },
    craciunita: {
      vine: "Vai, ce porc drăguț! Dă-l încoa', că-l fac sarmale!",
      bun: "Cel mai bun porc din sat e al meu! Tu rămâi cu oasele, iubi.",
      prost: "Ce porc slab! Nu iese din el nici o tochitură, frate.",
      oferta: "Hai, dragă, {x} PCT pe ăla rămas. Decide-te, că-mi îngheață fundu'!",
    },
    buddy: {
      vine: "Un porc! Iubesc porcii! Pot să-l iau? Pot? POT?",
      bun: "Cel mai fericit Crăciun din viața mea! Am luat porcu' bun!",
      prost: "Mi-ai dat un porc care face cât un căcat de spiriduș.",
      oferta: "{x} PCT pe ultimul porc! Zi da! Zi da! ZI DA!",
    },
    fuego: {
      vine: "Îți cânt și la tăiere, numa' dă-mi porcu' ăsta.",
      bun: "Pentru porcu' ăsta fac turneu în toată țara! Mersi, fraiere!",
      prost: "Am cântat la nunți mai proaste, da' porc mai prost n-am luat.",
      oferta: "{x} PCT și-ți dau și autograf pe slănină. Hai, că răcesc pe voce.",
    },
    olaf: {
      vine: "Salut! Sunt Olaf și-mi plac îmbrățișările calde. Și porcii. Dă-l încoa'!",
      bun: "Mă topesc de fericire, bă! Ăsta era porcu' bun!",
      prost: "Am morcov în loc de nas și tot am mirosit că e un porc de căcat.",
      oferta: "{x} PCT pe porcu' rămas. Mie nu mi-e frig, da' ție da, așa că grăbește-te.",
    },
  },
  // porc de 10 vândut: negustorul e nici-nici
  mijloc: [
    "Porc de 10. Nici bun, nici prost, ca salariu' de la stat.",
    "Merge de-o tochitură. Atât.",
    "Nu m-ai țepuit, da' nici om nu m-ai făcut.",
  ],
  // jucătorul bate palma pe ofertă
  accept: [
    "Bravo, bă! Bate palma și du-te acasă!",
    "Așa da, om cu cap! Pa, porcilor!",
    "Gata, s-a făcut. Fugi până nu mă răzgândesc.",
  ],
  // jucătorul refuză și riscă
  refuz: [
    "Bine, bă, rămâi cu porcu' și cu prostia.",
    "Du-te-n pula mea cu porcii tăi, atunci!",
    "Lasă, că vezi tu acasă ce-ai luat.",
  ],
  // nu există ofertă (valorile rămase sunt vecine)
  faraOferta: "N-am ce să-ți dau pe ăștia doi, bă. Alege tu și să-ți fie de bine.",
  // sub moneda dezvăluită (din perspectiva jucătorului)
  reveal: {
    0: "Ai scăpat de porcu' de 0! Bravo, șmechere!",
    5: "Porc de 5. Nicio pagubă.",
    10: "Pleacă 10 PCT. Se poate și mai rău.",
    15: "Au! 15 PCT au plecat cu negustoru'.",
    20: "Ai vândut porcu' de 20, prostule!",
  },
  finalTitle: { 0: "ȚEAPĂ!", 5: "PURCEL SLAB", 10: "MERGE ȘI AȘA", 15: "PORC GRAS!", 20: "JACKPOT!" },
  final: {
    0: "Ai luat acasă porcu' de 0. Fă-l sarmale și taci.",
    5: "Un purcel slăbănog. Măcar n-ai plecat cu mâna goală.",
    10: "Porc de mijloc. Nici bine, nici rău.",
    15: "Porc gras! Ai de cârnați până la Paști.",
    20: "Ai luat acasă porcu' de 20! Ești regele târgului!",
  },
};

export const pickLine = (list) => (Array.isArray(list) ? list[Math.floor(Math.random() * list.length)] : list || "");
export const fillLine = (s, x) => String(s || "").replace("{x}", x);
