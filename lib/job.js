// İlanın başlığından ve konu numarasından kısa Türkçe "ne kazandı" etiketi çıkarır.
// Kural tabanlıdır; elle yazılmış Türkçe özet varsa panel onu da gösterir.
const flat = (v) => { if (!v) return ""; if (typeof v === "string") return v; const x = Array.isArray(v) ? v : Object.values(v)[0]; return Array.isArray(x) ? x.filter(Boolean).join(" | ") : x || ""; };

const HEAT = /(heating|heizung|heizk|chauffage|chaufferie|ogrzew|(î|i)nc(ă|a)lzir|central\p{L}* termic|topen(í|i)|vyt(á|a)p|šildym|apkur|grijanj|grejanj|ogrevanj|calefacci|riscaldament|verwarming|uppvärm|värme|fűtés|отоплен|θέρμανσ|kütte|\bHLSE?\b|\bHKLS\b|\bHZG\b|c\.o\.|kotł|wärme|warmte|thermique|warmepump|varmepump|varme)/iu;
const SAN = /(sanit(a|ä|ae|ai|á)r|sanitarn|bathroom|salles? de bain|łazien|koupeln|kúpeľ|kopaln|plumbing|plomberie|wod[- .]?kan|abwasser|badezimmer|vannas|vonios|santehnik|vvs|\bSAN\b|zdravotechnik|fontaner|idraulic|водопровод)/iu;
const VENT = /(lüftung|ventilat|wentylac|klimat|air[- ]condition|\bRLT\b|raumluft|kälte|cooling|chłodz|climatis|cvc|hvac|vzduchotech)/iu;
const CARE = /(wartung|maintenance|entretien|exploitation|konserwac|serwis|servicing|instandhaltung|(î|i)ntre(ț|t|ţ)i|mentenan|údržb|underhåll|huolto|service och|vedligehold|onderhoud|manutenzion|mantenimiento|поддръжк)/iu;
const NEW = /(neubau|construction|construire|budowa\b|výstavba|novostavba|nybygg|nieuwbouw|izgradnj|costruzione|construcci|építés|изграждане)/iu;
const RENO = /(sanierung|r(é|e)nov|réhabilit|modernis|modernizac|termomoderniz|remont|reabilit|rekonstruk|refurb|umbau|przebudow|felújít|obnova|energetic|eficien|renovier|renovat|ristruttur|rehabilit|ремонт|обновяв)/iu;

const PLACES = [
  ["hastane", /(krankenhaus|klinik|klinikum|hospital|hôpital|hopital|szpital|spital|nemocnic|болниц|sairaala|ospedal|centre hospitalier)/iu],
  ["bakım evi", /(pflegeheim|seniorenh|altenh|ehpad|dom pomocy|nursing home|care home|geronto|domov (pro|důchod)|cămin (pentru|de) (persoane )?vârst)/iu],
  ["yurt / otel", /(hotel|hôtel|internat|akademik|dormitor|studentenwohn|studentisches wohnen|résidence (étudiante|universitaire)|wohnheim|kolej|căminel|cămine student|общежит)/iu],
  ["konut", /(wohnung|wohnge|wohnhaus|wohnhäus|wiener wohnen|logement|logem|mieszkal|locuin|locuințe|rezidențial|bytov|apartment|flats|housing|residential|viviend|lakás|жилищ|habitat|résidence|chaudi[eè]res individuelles|mietobjekt|bostäder)/iu],
  ["okul / kreş", /(schul|gymnas|école|ecole|collège|college|lycée|szkoł|szkol|școal|scoal|škol|skol|kindergarten|kita\b|kitas\b|crèche|przedszkol|gr(ă|a)dini|óvoda|bölcsőde|školka|vrtec|vrtić|universit|liceu|campus|училищ|детска)/iu],
  ["spor / havuz", /(sporthalle|sportovní|hallenbad|schwimm|piscine|basen|gymnase|sala de sport|sport)/iu],
  ["kamu binası", /(rathaus|mairie|feuerwache|feuerwehr|polizei|police|kreishaus|verwaltung|primări|urząd|museum|musée|biblioth|gericht|kaserne|town hall)/iu],
];

function jobOf(n, title, products) {
  const T = String(title || ""), all = [T, flat(n["description-proc"]), flat(n["description-lot"]), flat(n["buyer-name"])].join(" || ");
  const cp = n["classification-cpv"] || [];
  const heat = HEAT.test(T), san = SAN.test(T), care = CARE.test(T);
  const k = (products.flex && products.flex.kinds) || [], fr = ((products.flex && products.flex.reasons) || []).join(" ");
  let type;
  if (k.includes("hortum") && products.flex.grade === "A") type = "Hortum ve parça alımı";
  else if (k.includes("sprinkler") && /sprinkler tesisatı/.test(fr)) type = care ? "Sprinkler bakımı" : "Sprinkler tesisatı";
  else if (k.includes("fancoil") && /fancoil işi/.test(fr)) type = care ? "Isıtma ve klima bakımı" : "Fancoil yenileme";
  else if (/kombi \/ gazlı kazan (işi|bakımı)/.test(fr) && products.flex.grade === "A") type = care || /bakımı/.test(fr) ? "Kombi / kazan bakımı" : "Kombi / kazan değişimi";
  else if (/^(33|38|39[^7])/.test(cp[0] || "") && !heat && !san) type = "Cihaz alımı ve montajı";
  else if (heat && san) type = "Isıtma ve sıhhi tesisat";
  else if (heat) type = care ? "Isıtma bakımı" : "Isıtma tesisatı";
  else if (san) type = care ? "Sıhhi tesisat bakımı" : "Sıhhi tesisat";
  else if (k.includes("gaz") && products.flex.grade === "A") type = "Gaz tesisatı";
  else if (VENT.test(T)) type = "Havalandırma / klima";
  else if (care) type = "Bakım ve onarım sözleşmesi";
  else if (RENO.test(T)) type = "Bina yenileme (tam paket)";
  else if (NEW.test(T)) type = "Bina yapımı (tam paket)";
  else if (cp.some((c) => /^4533/.test(c))) type = "Tesisat dahil yapım işi";
  else type = "Genel yapım işi";
  // Önce başlık, yoksa metnin tamamı
  const hit = PLACES.find(([, re]) => re.test(T)) || PLACES.find(([, re]) => re.test(all));
  const radiator = /(radiator|radiateur|heizk(ö|oe)rper|grzejnik|radiátor|radiador|calorifer|радиатор|handtuch|sèche[- ]serviette|towel)/iu.test(all);
  return { type, place: hit ? hit[0] : "", radiator };
}
module.exports = { jobOf };
