// Flex (doğalgaz bağlantı hortumu, HS 8307.10) için ikinci ürün puanlaması.
// Gaz hortumu ihale ilanında adıyla neredeyse hiç geçmez; bu yüzden takıldığı işler aranır:
// kombi / gazlı kazan değişimi ve bakımı, bina içi gaz tesisatı.

// Sadece flex için eklenen ihale konu numaraları: gaz tesisatı, kazan bakımı/onarımı.
const FLEX_CPV_QUERY = "45333000 50531100 50720000";

// "gaz" geçen ama bizimle ilgisi olmayan ifadeler; önce bunlar metinden silinir.
const NOISE = [
  /gaz[\p{L}\d]* cu efect de ser\S*/giu, /gaz\S* cieplarnian\S*/giu, /gaz[\p{L}\d]* à effet de serre/giu, /greenhouse gas[\p{L}\d]*/giu, /treibhausgas[\p{L}\d]*/giu,
  /(medizinisch[\p{L}\d]*|medical|médica[\p{L}\d]*|medicin[\p{L}\d]*|medyczn[\p{L}\d]*|medicinál[\p{L}\d]*|technisch[\p{L}\d]*) (gas[\p{L}\d]*|gaz[\p{L}\d]*|plyn[\p{L}\d]*)/giu, /(gaz[\p{L}\d]*|fluides) (medyczn[\p{L}\d]*|médica[\p{L}\d]*|medicinal[\p{L}\d]*)/giu,
  /(prozess|reinst?|reinst|bulk|labor|edel|flüssig|ab|rauch|bio|faul|deponie|lösch|kälte|holz|inert)gas[\p{L}\d]*/giu,
  /gas(warn|flasche|speicher|fackel|motor|turbin|lösch|station|bhkw)[\p{L}\d]*/giu, /gas[- ]?bhkw/giu, /motoare termice pe gaz[\p{L}\d]* natural[\p{L}\d]*/giu,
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

function scoreFlex(n, title, priorityPts = 0) {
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
  let s = (hose ? 60 : 0) + (boil ? 40 : 0) + (inn ? 25 : 0) + (boilT || innT ? 15 : 0) + (gasCpv ? 10 : 0) + (home ? 15 : 0) + priorityPts;
  if (grade === "B") s = Math.min(s, 55);
  if (grade === "C") s = Math.min(s, 20);
  const reasons = [
    hose && "ilanda gaz hortumu geçiyor",
    boil && (care ? "kombi / gazlı kazan bakımı" : "kombi / gazlı kazan işi"),
    inn && "bina içi gaz tesisatı",
    gasCpv && "ihale konusu gaz tesisatı",
    !boil && !inn && boilerplateTitle && "su ve gaz tesisatı başlığı, gaz olup olmadığını kontrol et",
    home && "konut",
    priorityPts && "öncelikli ülke",
  ].filter(Boolean);
  return { grade, score: Math.max(0, Math.min(100, s)), reasons };
}

module.exports = { scoreFlex, FLEX_CPV_QUERY };
