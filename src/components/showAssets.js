// ══════════════════════════════════════════════════════════════════
// 🎭 Materialele numerelor artistice (Sezonul 4): pozele personajului, trupa, obiectele.
// Aceleași tabele ca în demo-ul aprobat de Lu; codurile sunt folderele de avatare ale sezonului.
// ══════════════════════════════════════════════════════════════════
const P = (code, pose, R = "") => `${R}/s4/personaje/${code}_${pose}.webp`;
const SH = (f, R = "") => `${R}/s4/show/${f}.webp`;

// personaj → codul jucătorului (folderul de avatare)
export const SHOW_CODE = {
  cheloo: "vladinhuu", "mos-craciun": "ghioca", rudolf: "luck87", kevin: "utzy", marv: "adireal", harry: "bogdanb",
  grinch: "ursuleo", buddy: "pannnnn", olaf: "rzvn", hrusca: "bona", "bad-santa": "cristian", marcus: "sammy20", fuego: "alex-nicoara", craciunita: "sexu-ciobanu", scrooge: "vikigbt", banciu: "doctoru",
};
const NAMES = ["neutru", "victorie", "infrangere"];
const EXTRA = {
  ghioca: ["balet", "cadou"], luck87: ["coregraf", "dj", "maini", "sare"], utzy: ["detonator", "tipat", "deget", "tada"], adireal: ["salut", "incalcit"],
  bogdanb: ["mana", "umar", "prada", "microfon"], ursuleo: ["sac", "maini", "microfon", "stea"], pannnnn: ["intrare", "cazacesc", "saritura", "caciula", "soc", "oftica"],
  rzvn: ["intrare", "garda", "pumn", "picior", "centura", "baclava", "topit"], bona: ["canta", "stea", "bate", "nuia", "rock", "final"], "alex-nicoara": ["canta", "glob", "hipnotizat", "maneta", "disperat"],
  "sexu-ciobanu": ["cancan", "evantai", "pupic", "steaua", "fcsb", "doua_fulare", "reverenta"],
  vikigbt: ["alearga", "monede", "fumeaza", "medalie"],
  doctoru: ["acru", "arata", "ridica", "rade", "micdrop"],
  vladinhuu: ["intrare", "bea", "rap", "lasati", "bani", "inima", "pleaca"],
};
const SANTA = [["mos", "ghioca"], ["kevin", "utzy"], ["hrusca", "bona"], ["craciunita", "sexu-ciobanu"], ["buddy", "pannnnn"], ["fuego", "alex-nicoara"], ["olaf", "rzvn"]];
const GRINCH = [["marv", "adireal"], ["banciu", "doctoru"], ["scrooge", "vikigbt"], ["harry", "bogdanb"], ["marcus", "sammy20"], ["bad-santa", "cristian"], ["cheloo", "vladinhuu"], ["grinch", "ursuleo"]];

function troupeAssets(id, R) {
  const p = (c, x) => P(c, x, R), sh = (f) => SH(f, R);
  const team = (codes) => codes.map((c) => [p(c, "neutru"), p(c, "victorie")]);
  switch (id) {
    case "mos-craciun": return { rudolf: [sh("luck87_coregraf"), sh("luck87_maini"), sh("luck87_sare"), p("luck87", "victorie")], reindeer: [sh("ren_cancan"), sh("ren_disco"), sh("ren_pas")] };
    case "rudolf": return {
      booth: sh("pupitru_dj"), bodyguard: [sh("bodyguard_brate"), sh("bodyguard_no")],
      santa: SANTA.map(([k, c]) => ({ id: k, poses: k === "mos" ? [p(c, "neutru"), p(c, "victorie"), sh("ghioca_balet")] : [p(c, "neutru"), p(c, "victorie")] })),
      grinch: GRINCH.map(([k, c]) => ({ id: k, poses: [p(c, "neutru"), p(c, "infrangere")] })),
    };
    case "harry": return { nan: [sh("nan_3"), sh("nan_buzunare"), sh("nan_camasa")] };
    case "grinch": return {
      brad: `${R}/s4/bulgari/brad.webp`, bradAspect: "701 / 900", stea: sh("grinch_stea"), beculete: sh("grinch_beculete"), cadouri: sh("grinch_sac"), caciula: sh("grinch_caciula"),
      gteam: team(["adireal", "doctoru", "vikigbt", "bogdanb", "sammy20", "cristian", "vladinhuu"]), mos: [p("ghioca", "infrangere"), p("ghioca", "neutru")], sanie: sh("sanie_grinch"),
    };
    case "buddy": return { team: team(["luck87", "utzy", "bona", "sexu-ciobanu", "alex-nicoara", "rzvn"]), podium: sh("buddy_podium"), flacari: sh("buddy_flacari"), mos: [p("ghioca", "neutru"), sh("ghioca_rade")] };
    case "olaf": return { team: team(["luck87", "utzy", "bona", "sexu-ciobanu", "alex-nicoara", "pannnnn"]), manechin: sh("olaf_manechin"), manechinJos: sh("olaf_manechin_jos") };
    case "hrusca": return { team: team(["luck87", "utzy", "sexu-ciobanu", "pannnnn", "alex-nicoara", "rzvn"]), usa: [sh("hrusca_usa"), sh("hrusca_usa_grinch")] };
    case "bad-santa": case "marcus": return {
      bs: ["petrece", "obosit", "flotare", "prabusit"].map((n) => sh("cristian_" + n)), mk: ["stretch", "shake", "scandalizat", "beat", "victorie"].map((n) => sh("sammy20_" + n)),
      masa: sh("chef_masa"), saltea: sh("chef_saltea"), shotZoom: sh("cristian_shot"),
    };
    case "fuego": return { brad: [sh("fuego_brad_gol"), `${R}/s4/bulgari/brad.webp`], irina: [sh("fuego_irina_canta"), sh("fuego_irina_scandalizata")], pacanea: sh("fuego_pacanea"), ruleta: sh("fuego_ruleta") };
    case "craciunita": return { mos: [p("ghioca", "neutru"), sh("ghioca_rade"), p("ghioca", "infrangere")], grinch: [p("ursuleo", "neutru"), p("ursuleo", "victorie"), p("ursuleo", "infrangere")] };
    case "scrooge": return { shop: sh("scrooge_coffeeshop"), nor: sh("scrooge_nor"), dormit: sh("vikigbt_intins"), finish: sh("scrooge_finish") };
    case "banciu": return { comedy: sh("banciu_comedy") };
    case "cheloo": return { lada: sh("cheloo_lada") };
    default: return {};
  }
}
function propsOf(id, R) {
  const sh = (f) => SH(f, R);
  switch (id) {
    case "bad-santa": case "marcus": return { shot: sh("chef_shot"), smoothie: sh("chef_smoothie") };
    case "olaf": return { centura: sh("olaf_centura"), baclava: sh("olaf_baclava") };
    case "buddy": return { caciula: sh("buddy_caciula") };
    case "fuego": return { glob: sh("fuego_glob") };
    case "craciunita": return { inima: sh("craciunita_inima") };
    case "scrooge": return { moneda: sh("scrooge_moneda") };
    case "cheloo": return { bere: sh("cheloo_bere"), bani: sh("cheloo_bani") };
    case "grinch": return { beculete: sh("grinch_beculete"), caciula: sh("grinch_caciula"), cadouri: sh("grinch_sac"), stea: sh("grinch_stea"), brad: `${R}/s4/bulgari/brad.webp` };
    case "harry": return { mic: sh("harry_mic"), ceas: sh("harry_ceas"), telefon: sh("harry_telefon"), cheie: sh("harry_cheie"), portofel: sh("harry_portofel"), papion: sh("harry_papion") };
    case "marv": return { fly: sh("adireal_zbor"), tumble: sh("adireal_rostogolire"), tangled: sh("adireal_incalcit"), tree: `${R}/s4/bulgari/brad.webp`, treeDown: sh("marv_brad_cazut"), cannonFull: sh("marv_tun"), net: sh("marv_plasa") };
    default: return undefined;
  }
}
const SLEIGH = { "mos-craciun": "sanie_mos", grinch: "sanie_grinch" };

// Tot ce îi trebuie scenei pentru un personaj; null = n-are încă număr propriu (rămâne numărul simplu).
export function showAssetsFor(character, name, team, R = "") {
  const code = SHOW_CODE[character]; if (!code) return null;
  const extra = EXTRA[code] || [];
  return {
    performer: { name, team, names: [...NAMES, ...extra], poses: [...NAMES.map((x) => P(code, x, R)), ...extra.map((x) => SH(`${code}_${x}`, R))], dance: [0, 1] },
    troupe: troupeAssets(character, R),
    assets: { root: R, sleigh: SLEIGH[character] ? SH(SLEIGH[character], R) : undefined, props: propsOf(character, R) },
    music: `${R}/s4/show/numar_${character}.mp3`,
  };
}
