// Flex (çelik esnek hortum, HS 8307.10) için ikinci ürün puanlaması.
// Türler: gaz, sprinkler, fancoil, hortum (su / petrol / sanayi alımı), kompansatör.
// Hortum ihale ilanında adıyla az geçer; bu yüzden takıldığı işler de aranır
// (kombi değişimi ve bakımı, bina içi gaz tesisatı, sprinkler ve fancoil işleri).

// Sadece flex için eklenen ihale konu numaraları: gaz tesisatı, kazan bakımı, yangın söndürme tesisatı,
// hortum, boru parçaları, kompresör parçaları.
const FLEX_CPV_QUERY = "45333000 50531100 50720000 45343000 44165000 44163000 44167000 42124000";
// Konu numarası tutmasa da ilan metninde aranan kelimeler (tıbbi, itfaiye vb. sonradan elenir).
const FLEX_WORDS = ["furtunuri", "hadice", "mangueras", "tubi flessibili", "flexibles hydrauliques", "Kompensatoren", "sprinkler", "ventilo-convecteurs", "fan coil"];
const FLEX_FT_QUERY = FLEX_WORDS.map((w) => `FT ~ ("${w}")`).join(" OR ");

// "gaz" geçen ama bizimle ilgisi olmayan ifadeler; önce bunlar metinden silinir.
const NOISE = [
  /gaz[\p{L}\d]* cu efect de ser\S*/giu, /gaz\S* cieplarnian\S*/giu, /gaz[\p{L}\d]* à effet de serre/giu, /greenhouse gas[\p{L}\d]*/giu, /treibhausgas[\p{L}\d]*/giu,
  /(medizinisch[\p{L}\d]*|medical|médica[\p{L}\d]*|medicin[\p{L}\d]*|medyczn[\p{L}\d]*|medicinál[\p{L}\d]*|technisch[\p{L}\d]*) (gas[\p{L}\d]*|gaz[\p{L}\d]*|plyn[\p{L}\d]*)/giu, /(gaz[\p{L}\d]*|fluides) (medyczn[\p{L}\d]*|médica[\p{L}\d]*|medicinal[\p{L}\d]*)/giu,
  /(prozess|reinst?|reinst|bulk|labor|edel|flüssig|ab|rauch|bio|faul|deponie|lösch|kälte|holz|inert)gas[\p{L}\d]*/giu,
  /gas(warn|flasche|speicher|fackel|motor|turbin|lösch|station|bhkw)[\p{L}\d]*/giu, /gas[- ]?bhkw/giu, /motoare termice pe gaz[\p{L}\d]* natural[\p{L}\d]*/giu,
  /racordat\p{L}*[^.|]{0,90}gaze naturale/giu,
  /vmc gaz/giu, /gazon[\p{L}\d]*/giu, /gazel[\p{L}\d]*/giu, /gazar[\p{L}\d]*/giu, /gazdas[\p{L}\d]*/giu, /gazet[\p{L}\d]*/giu, /gazob\S*/giu, /gazoszcz\S*/giu, /\bgasse[\p{L}\d]*/giu, /\bgast[\p{L}\d]*/giu,
  /(demonta[żz][\p{L}\d]*|likwidacj[\p{L}\d]*|rückbau|demontage|dépose|odstranění)[^.;|,)]{0,60}?(gaz[\p{L}\d]*|gas[\p{L}\d]*|plyn[\p{L}\d]*)( kot[\p{L}\d]*)?/giu,
  /(steht|stehen|vorhanden|bestehend)[^.]{0,60}gas[- ]?[\p{L}\d]*(kessel|therme|heizung)[\p{L}\d]*/giu,
  /chaudi[eè]res? gaz par (de la|une|des) (géothermie|pompe|pac)\S*/giu,
];
// Almanya'da su ve atık su işinin standart başlığı. Gaz yazar ama işte gaz olduğu anlamına gelmez.
const BOILERPLATE = /(ab)?wasser\s*[,.\-–]*\s*(und )?,?\s*-?\s*(trink)?wasser\s*[,.\-–]*\s*(und |u\. ?)?[,.\-–]?\s*gas[- ]?(anlagen|installation[\p{L}\d]*|technik)?|gas\s*[,\-–]*\s*,?\s*wasser\s*[,\-–]*\s*und (ent|ab)wasser[\p{L}\d]*([- ]?[\p{L}\d]*anlagen)?/giu;

const HOSE = /(gas(anschluss)?schl(a|ä)uch|gas hose|(flexible|tuyau)s? (de )?gaz\b|w(ąż|ęże) gazow|racord[\p{L}\d]* flexibil[\p{L}\d]* (de |pentru )?gaz|plynov[\p{L}\d]+ hadic|manguera[\p{L}\d]* (de )?gas|tub[oi] flessibil[\p{L}\d]* gas|EN 14800)/iu;
const BOILER = /(chaudi[eè]re[\p{L}\d]* (individuelle[\p{L}\d]* )?(à |au )?gaz|individuel[\p{L}\d]* de chauffage à énergie gaz|kot[łl][\p{L}\d]* gazow|gas[- ­]?(therme|kombi|brennwert|heizkessel|kessel|heizung)[\p{L}\d]*|plynov[\p{L}\d]+ (kondenza[\p{L}\d]+ )?kot|gas (fired )?boiler|central[\p{L}\d]* termic[\p{L}\d]* (pe|cu|murale? pe) gaz|cald(e|ai)r[\p{L}\d]* (a|de|murale? a) gas|gáz(kazán|készülék)|газов[\p{L}\d]* кот|dujin[\p{L}\d]* katil)/iu;
const INNER = /(instalacj[\p{L}\d]*[^.;|]{0,90}gazow|instala[tț]i[\p{L}\d]*[^.;|]{0,40}gaze|gas(installation|leitung|versorgung|anlage|verbrauch)[\p{L}\d]*|gas-verbrauchsleitung|gas(-| )?fitting|rozvod[\p{L}\d]* plynu|vnitřní[\p{L}\d]* plynovod|installation[\p{L}\d]* (de )?gaz|gas conversion|gázszerel|gázvezeték|impiant[\p{L}\d]* (a |del )?gas|instalaci[\p{L}\d]* de gas|plomberie\S*gaz|\bgas,\s*wasser)/iu;
const ANY = /(?<![a-zà-ž])(gas|gaz|erdgas|zemní(ho)? plyn|plyn(u|ov)|metano|földgáz|gáz|dujų|газ)/iu;
const HOME = /(wohn|mietobjekt|logement|r[ée]sidence|mieszkal|locuin|bytov|apartment|flats|housing|residential|viviend|lakás|жилищ|individuel)/iu;
const CARE = /(wartung|entretien|maintenance|bakım|konserwac|serwis|údržb|instandhaltung|între[tț]inere|prüfung|contrôle)/iu;
// Bina içi değil: sokak şebekesi, enerji santrali, laboratuvar, endüstri.
const OUT = /(re[tț]ele[\p{L}\d]*[^.|]{0,30}distribu[tț]ie a gaz|distribution network|gasnetz|gazoci[ąa]g|gasoducto|gas supply mains|biogas|biomethan|kl[aä]ranlage|kraftwerk|heizkraftwerk|cogenerare|cogener|labor(gebäude|atori)?\b|reinraum|reinstgas|biophotonik|medizinische gase)/iu;

const flat = (v) => { if (!v) return ""; if (typeof v === "string") return v; const x = Array.isArray(v) ? v : Object.values(v)[0]; return Array.isArray(x) ? x.filter(Boolean).join(" | ") : x || ""; };
const clean = (t) => { let s = String(t || "").replace(/­/g, "-"); for (const re of NOISE) s = s.replace(re, " "); return s; };

function scoreGas(n, title) {
  const cpvs = n["classification-cpv"] || [];
  const rawT = String(title || "");
  const rawAll = [rawT, flat(n["description-proc"]), flat(n["description-lot"])].join(" || ");
  const t = clean(rawT), all = clean(rawAll);
  const tG = t.replace(BOILERPLATE, " "), allG = all.replace(BOILERPLATE, " ");
  const boilerplateTitle = t !== tG;

  const hose = HOSE.test(allG);
  const boilT = BOILER.test(tG), boil = BOILER.test(allG);
  const innT = INNER.test(tG), inn = INNER.test(allG);
  const any = ANY.test(allG);
  const gasCpv = cpvs.some((c) => /^45333/.test(c));
  const home = HOME.test(rawAll), care = CARE.test(rawT);
  const out = OUT.test(rawT) || (OUT.test(rawAll) && !boil && !inn);

  let grade = "C";
  if (hose) grade = "A";
  else if (!out) {
    if (boilT || innT || ((boil || inn) && home)) grade = "A";
    else if (boil || inn || (gasCpv && any) || (gasCpv && boilerplateTitle)) grade = "B";
  }
  let s = (hose ? 60 : 0) + (boil ? 40 : 0) + (inn ? 25 : 0) + (boilT || innT ? 15 : 0) + (gasCpv ? 10 : 0) + (home ? 15 : 0);
  if (grade === "B") s = Math.min(s, 55);
  if (grade === "C") s = Math.min(s, 20);
  const reasons = [
    hose && "ilanda gaz hortumu geçiyor",
    boil && (care ? "kombi / gazlı kazan bakımı" : "kombi / gazlı kazan işi"),
    inn && "bina içi gaz tesisatı",
    gasCpv && "ihale konusu gaz tesisatı",
    !boil && !inn && boilerplateTitle && "su ve gaz tesisatı başlığı, gaz olup olmadığını kontrol et",
    home && "konut",
  ].filter(Boolean);
  return { grade, score: Math.max(0, Math.min(100, s)), reasons };
}

// --- Gaz dışındaki türler ---
const SPRINKLER = /(sprin[ck]{1,2}ler|tryskacz|sprinklerov|rociadores automáticos|extinction automatique à eau)/iu;
const FANCOIL = /(ventilo[- ]?conv|fan[- ]?coil|gebläsekonv|klimakonwektor|ventilconv|ventiloconv)/iu;
// Almanca "Umluftkühlgerät" hem fancoil hem split klima için kullanılır; soğuk su hattı varsa fancoil sayılır.
const COOLER = /umluftkühl/iu, CHILLED = /(kaltwasser|kälteverteiler)/iu;
const HOSES = /((?<!\p{L})furtun(uri)?(?!\p{L})|flexibles?,? (et )?raccords|flexibles? (inox|métallique|hydraulique)|(edelstahl|metall|well|industrie|hydraulik)schl[aä]uch|(?<!\p{L})hadice(?!\p{L})|(?<!\p{L})mangueras?(?!\p{L})|latiguillo|tubi flessibili|(metal|steel|flexible|hydraulic) hoses?|węże (metalowe|stalowe|hydrauliczne|przemysłowe|elastyczne))/iu;
const COMP = /(kompensatoren|compensatori (pentru|de dilat)|compensateurs? de dilatation|manchons? compensateur|expansion joint|dilatační kompenz|kompensator\p{L}* (stalow|mieszk|rurow)|giunti (di dilatazione|compensatori))/iu;
const STEEL = /(edelstahl|stainless|inox|métalli|metal|steel|stalow|nerez|oțel|otel|acero|acciaio)/iu;
const OIL = /(petrol|pétrol|țiței|titei|\boil\b|erdöl|rafin|hidrocarburi|foraj|sond[ăe]|comprimare|compresoare de camp|gaze naturale)/iu;
// Hortum kelimesi geçse de çelik hortum olmayanlar: tıbbi, laboratuvar, araç, itfaiye, bahçe, finans, danışmanlık.
const NOT_HOSE_CPV = /^(501|33|38|34|351|30|66|79|71|72|85|03|31|45221|77)/;
const NOT_HOSE = /(brandslang|feuerwehr|schlauchpflege|lances? (à |d')incendie|incendio|medical|sanitar[ăe]|zdravotnick|chirurg|cathéter|tuinslang|irrigation|riego)/iu;

function scoreOther(n, title) {
  const cpvs = n["classification-cpv"] || [];
  const T = String(title || ""), all = [T, flat(n["description-proc"]), flat(n["description-lot"])].join(" || ").replace(/­/g, "-");
  const main = String(cpvs[0] || "");
  const out = [];
  const consult = /^(71|79|72|66|33|38)/.test(main);
  if (!consult && (SPRINKLER.test(all) || cpvs.some((c) => /^45343230/.test(c)))) {
    const t = SPRINKLER.test(T) || cpvs.some((c) => /^45343230/.test(c));
    out.push({ kind: "sprinkler", grade: t ? "A" : "B", score: t ? 65 : 35, why: t ? "sprinkler tesisatı" : "işin içinde sprinkler var" });
  }
  if (!consult && (FANCOIL.test(all) || (COOLER.test(all) && CHILLED.test(all)))) {
    const t = FANCOIL.test(T);
    out.push({ kind: "fancoil", grade: t ? "A" : "B", score: t ? 65 : 35, why: t ? "fancoil işi" : "işin içinde fancoil var" });
  }
  const bad = NOT_HOSE_CPV.test(main) || NOT_HOSE.test(all);
  const hoseCpv = /^44165/.test(main);
  const comp = !bad && COMP.test(all);
  if (!bad && (hoseCpv || HOSES.test(all))) {
    const steel = STEEL.test(all), t = HOSES.test(T) || hoseCpv, oil = OIL.test(all);
    const strong = t || comp || oil;
    out.push({ kind: "hortum", grade: strong ? "A" : "B", score: (strong ? 55 : 30) + (steel ? 15 : 0) + (comp ? 10 : 0),
      why: (oil ? "petrol / gaz sahası için hortum alımı" : "hortum alımı") + (steel ? "" : ", malzemesi yazmıyor, kontrol et") });
  }
  if (comp) out.push({ kind: "kompansatör", grade: "B", score: 45, why: "kompansatör geçiyor" });
  return out;
}

function scoreFlex(n, title, priorityPts = 0) {
  const g = scoreGas(n, title);
  const parts = scoreOther(n, title);
  if (g.grade !== "C") parts.unshift({ kind: "gaz", grade: g.grade, score: g.score, why: g.reasons.join(", ") });
  if (!parts.length) return { grade: "C", score: 0, reasons: [], kinds: [] };
  const best = parts.slice().sort((a, b) => a.grade.localeCompare(b.grade) || b.score - a.score)[0];
  return {
    // Fabrikanın hazır ürünü gaz flexi; diğer türler talep olursa yapılır, o yüzden biraz geride sıralanır.
    grade: best.grade, score: Math.min(100, Math.max(0, best.score + priorityPts - (parts.some((p) => p.kind === "gaz") ? 0 : 20))),
    kinds: parts.map((p) => p.kind),
    reasons: [...parts.map((p) => p.why), priorityPts && "öncelikli ülke"].filter(Boolean),
  };
}

module.exports = { scoreFlex, FLEX_CPV_QUERY, FLEX_FT_QUERY };
