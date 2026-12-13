// ══════════════════════════════════════════════════════════════════
// ❄️ BĂTAIA CU BULGĂRI — date pentru spectacol (fără logică de joc).
//   SHOW_BEATS: bătăile melodiei muz_bulgari.mp3 (secunde), măsurate
//               din piesă — pe ele cad aruncările, impacturile, tăieturile.
//   SHOW_FACES: unde e fața în fiecare poză (pixeli în imaginea 720×1080),
//               ca bulgărele să lovească fix în față / ureche.
//   SHOW_LINES: replicile din bule (fără voci), pe situații.
// ══════════════════════════════════════════════════════════════════
export const SHOW_BEATS = [0.139, 0.557, 0.952, 1.347, 1.741, 2.136, 2.531, 2.902, 3.297, 3.692, 4.063, 4.435, 4.83, 5.201, 5.596, 5.991, 6.385, 6.803, 7.198, 7.593, 7.964, 8.359, 8.731, 9.102, 9.497, 9.915, 10.31, 10.681, 11.076, 11.471, 11.865, 12.26, 12.655, 13.05, 13.444, 13.862, 14.257, 14.675, 15.093, 15.511, 15.952, 16.393, 16.811, 17.229, 17.647, 18.042, 18.437, 18.855, 19.249, 19.667, 20.062, 20.48, 20.875, 21.269, 21.664, 22.059, 22.454, 22.872, 23.266, 23.684, 24.102, 24.497, 24.892, 25.287, 25.681, 26.099, 26.517, 26.912, 27.307, 27.725, 28.119, 28.514, 28.932, 29.35, 29.768, 30.163, 30.581, 30.975, 31.37, 31.765, 32.16, 32.578, 32.996, 33.39, 33.785, 34.18, 34.575, 34.946, 35.364, 35.805, 36.223, 36.641, 37.036, 37.431, 37.825, 38.22, 38.592, 39.033, 39.451, 39.845, 40.24, 40.635, 41.03, 41.424, 41.842, 42.26, 42.678, 43.073, 43.491, 43.886, 44.28, 44.675, 45.07, 45.488, 45.906, 46.301, 46.695, 47.09, 47.485, 47.88, 48.274, 48.692, 49.11, 49.528, 49.923, 50.318, 50.712, 51.107, 51.502, 51.943, 52.338, 52.756, 53.15, 53.545, 53.94, 54.358, 54.776, 55.194, 55.589, 55.983, 56.401, 56.819, 57.214, 57.609, 57.98, 58.421, 58.839, 59.234, 59.652, 60.047, 60.442, 60.836, 61.231, 61.649, 62.044, 62.462, 62.856, 63.251, 63.646, 64.041, 64.459, 64.877, 65.295, 65.689, 66.107, 66.502, 66.897, 67.291, 67.686, 68.081, 68.499, 68.894, 69.312, 69.706, 70.101, 70.473, 70.867];
export const SHOW_FACES = {"adireal":{"n":[355,208],"v":[359,221],"i":[320,225]},"alex-nicoara":{"n":[405,211],"v":[420,161],"i":[410,245]},"bogdanb":{"n":[420,195],"v":[410,210],"i":[415,375]},"bona":{"n":[440,200],"v":[400,165],"i":[490,225]},"cristian":{"n":[390,175],"v":[380,245],"i":[380,180]},"doctoru":{"n":[350,190],"v":[355,190],"i":[345,190]},"ghioca":{"n":[370,212],"v":[365,215],"i":[410,260]},"luck87":{"n":[415,250],"v":[405,240],"i":[430,390]},"pannnnn":{"n":[415,210],"v":[480,195],"i":[400,290]},"rzvn":{"n":[385,232],"v":[370,215],"i":[355,290]},"sammy20":{"n":[395,262],"v":[385,240],"i":[385,240]},"sexu-ciobanu":{"n":[385,235],"v":[380,240],"i":[395,270]},"ursuleo":{"n":[400,230],"v":[375,205],"i":[355,225]},"utzy":{"n":[357,213],"v":[366,206],"i":[364,195]},"vikigbt":{"n":[425,240],"v":[415,228],"i":[430,295]},"vladinhuu":{"n":[385,195],"v":[400,195],"i":[470,300]}};

// {o} = numele adversarului. Fiecare categorie = o situație din bătaie.
export const SHOW_LINES = {
  open: [
    "Bă, azi te fac om de zăpadă!",
    "Ți-am pregătit bulgări cu gheață în ei. Din dragoste.",
    "Hai, mă, că te iau ușor. Promit. Nu.",
    "Te bat de-ți îngheață mucii-n nas!",
    "Ai adus chiloți de schimb? O să-ți trebuiască.",
    "Azi te fac țurțur, să știi!",
    "Stai liniștit, nu dau în față. Mint.",
    "Azi plângi, mâine povestești.",
    "Bulgării mei au certificat de calitate, bă!",
    "{o}, scrie-ți testamentul pe zăpadă!",
  ],
  head: [
    "Du-te-n pula mea, dar fix în cap?!",
    "Bă, ai pus cărămidă în el?!",
    "Văd stele… și pe Moș Crăciun printre ele!",
    "Mi-a sărit căciula până-n Vaslui!",
    "Ce dracu' ai în bulgări, bă, beton?!",
    "Am uitat cum mă cheamă. Cine sunt?!",
    "Bă, nebunule, am venit la joacă!",
    "Stai să-mi pun căciula, animalule!",
  ],
  ear: [
    "Ți-am zis, în pula mea, să nu dai la ureche!",
    "Mi-ai mutat urechea pe partea ailaltă!",
    "Ce-ai zis? N-aud, am zăpadă-n timpan!",
    "Îmi țiuie urechea ca toaca la mănăstire!",
    "Urechea mea! Unde e urechea mea?!",
  ],
  butt: [
    "Stai, mă, că mi-a intrat zăpadă în chiloți!",
    "Fix în bucă, frate?! Fix în bucă?!",
    "Mi-a înghețat curu', boule!",
    "Am fundul ca un țurțur acum!",
    "Ăsta a fost personal. Și rece. Foarte rece.",
  ],
  belly: [
    "Uff! Mi-ai scos sarmalele din mine!",
    "Mi-a ieșit tot cozonacul pe nas!",
    "Bă, eu am mâncat acum zece minute!",
    "Fix în burta de Crăciun, animalule!",
  ],
  mouthPre: ["Bă, tu ai ceva personal cu m—", "Stai, mă, că vreau să zic ceva—", "Ascultă-mă bine, {o}—"],
  mouth: ["MMMF!!", "GLOMF!", "PFFFT!"],
  brag: [
    "Ia de-aici, să ai de Crăciun!",
    "Țintă, bă! Ochi de vultur!",
    "Încă unul și te pun în vârful bradului!",
    "Ăsta a fost cadou de la Moș!",
    "Livrare la domiciliu, semnează aici!",
    "Ai mâncat zăpadă? Mai vrei?",
    "Ăsta se vede din satelit, bă!",
    "Fără garanție, fără retur!",
  ],
  taunt: [
    "Aruncă, mă, cu mâna, nu cu curul!",
    "Hai acasă, că ți s-a răcit ciorba!",
    "Ți-ai uitat ochelarii acasă?",
    "Mai la stânga, orbule! Nu, cealaltă stângă!",
    "Bă, ai aruncat cu ochii închiși?",
    "Cucu! Aici sunt, prostănacule!",
    "Asta a fost aruncare sau dans popular?",
    "Nici bradul nu-l nimerești, și e cât blocul!",
    "Mai antrenează-te pe găini, {o}!",
    "Nici cu GPS-ul nu mă găsești!",
    "Mai încearcă, poate nimerești la anul!",
  ],
  whiff: [
    "Futu-i, era acolo, jur!",
    "Stai, că nu m-am încălzit!",
    "Mi-a alunecat, bă! Mănușa-i de vină!",
    "Vântul, mă! A fost vântul!",
    "Se mută ăsta ca tâmpitul!",
    "Lasă, că te prind eu, pe cuvânt!",
  ],
  snowman: ["Ce ți-a făcut, bă, omul de zăpadă?!", "L-ai decapitat pe Ghiță! Criminalule!", "Omu' de zăpadă avea familie, bă!", "Ai omorât omul de zăpadă. Ești mulțumit?", "Ghiță n-avea nicio vină, nenorocitule!"],
  tree: ["Bradul e de partea mea, fraiere!", "Ai bătut bradul. Felicitări, campionule.", "Lasă bradul, că nu ți-a greșit cu nimic!", "Ai nimerit bradul. Moș Crăciun e mândru de tine.", "Bradul ți-a făcut ceva, bă?"],
  sled: ["Mi-ai trimis sania la Brașov!", "Sania nu-i de vină, bă!", "Ai lovit sania. Sania! Ce-i în capul tău?", "Lasă sania în pace, că e de la bunicu'!", "Sania n-are nicio treabă, orbule!"],
  house: ["CE FACEȚI, MĂ, ACOLO?! E TREI NOAPTEA!", "VĂ BAT CU MĂTURA, GOLANILOR!", "PLĂTEȘTI GEAMUL, AUZI?!"],
  slip: [
    "Ce pula mea de gheață e asta?!",
    "N-a văzut nimeni. NIMENI!",
    "Cine a pus patinoar aici?!",
    "Sunt bine! Sunt bine! …Nu sunt bine.",
  ],
  move: ["Mă mut, mă mut, nu te uita!", "Nu mă vezi, sunt ninja!", "Pe vârfuri… pe vârfuri…", "Ce te uiți, bă? Uită-te în altă parte!"],
  aim: ["Te văd, bă! Te văd!", "Unde fugi, iepurașule?", "Ține-te bine de căciulă!", "Zi mersi că nu pun pietre!", "Pregătește-ți fundul, {o}!"],
  roundWin: ["Runda e a mea, du-te și te încălzește!", "Una pentru mine, plângi la Moș!", "Asta se numește talent, bă!", "Așa se aruncă la noi la bloc!"],
  roundLose: ["Stai să-mi pun căciula, că acum m-am supărat!", "Asta n-a fost corect! Cer VAR!", "Acum m-am supărat de-adevăratelea!", "Bă, tu ai ceva personal cu mine?"],
  roundTie: ["Egal? Nu se poate! Încă o dată!", "Bine, mă, egal. Dar eu am fost mai frumos.", "Nici tu, nici eu. Mai dăm o tură!"],
  finalWin: ["Hai, că-ți dau un ceai cald… după ce plângi.", "Spune-le la toți cine e șeful curții!", "Mă duc la Moș după cadou, pa!", "Du-te acasă și pune-ți gheață pe tot!"],
  finalLose: ["Să-mi bag pula în Crăciunul vostru!", "Gata, mă, că mă faci om de zăpadă!", "Revanșa la anul, pe gheață!", "Nu mai vin la nicio bătaie, gata!"],
  finalTie: ["Egal, bă! Hai la o țuică și ne împăcăm.", "Nici tu, nici eu. Hai la sarmale."],
  buried: ["Gata, mă, că mă faci om de zăpadă!", "Scoate-mă de aici, futu-i!", "Spuneți-le băieților că am murit eroic."],
  absent: ["Unde ești, bă? Ți-e frică?", "Ieși, mă, de după brad, că te văd! …Nu te văd.", "A fugit acasă. Clasic."],
};
