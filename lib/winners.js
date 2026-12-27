// TED, bir ilandaki kazananların isim, site, e-posta, şehir, büyüklük ve vergi numarasını
// ayrı listeler halinde verir. Bu listelerin sırası her zaman aynı değil, eksik değerler de atlanabiliyor.
// Bu yüzden sıraya bakarak eşleştirmek bazen bir firmanın yanına başka firmanın sitesini koyuyor.
// Burada site ve e-postayı firma adıyla karşılaştırıp yanlış olanları ayıklıyoruz.

const STOP = new Set(("gmbh sarl ltd limited spolka societe company group holding ooo eood sabiedriba atbildibu ierobezotu " +
  "bauunternehmen srl sas sasu bvba bv nv ag kg co und the and des der die les sro spol zoo komandytowa jawna akcyjna " +
  "odpowiedzialnoscia ograniczona sociedad limitada anonima impresa entreprise etablissements ets firma").split(" "));

const deaccent = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const germanish = (s) => String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");

// Sektörde çok geçen genel kelimeler tek başına eşleşme sayılmaz (ör. "property", "haustechnik")
const GENERIC = new Set(("property properties maintenance services service solutions construction constructii construct " +
  "instalatii instalacje installation installations installateur haustechnik gebaudetechnik gebaeudetechnik technik " +
  "engineering energie energy building buildings bau sanitar sanitaer heizung montage tehnica technique techniques " +
  "plomberie chauffage batiment travaux climatisation general generale romania polska deutschland france group " +
  "industrie industrial systems system tech electricite normandie").split(" "));

function words(name) {
  const out = [];
  for (const v of [deaccent(name), deaccent(germanish(name))])
    for (const w of v.split(/[^a-z0-9]+/)) if (w && !STOP.has(w) && !GENERIC.has(w)) out.push(w);
  return out;
}

function domainOf(urlOrMail) {
  const s = String(urlOrMail || "").toLowerCase().trim();
  const d = s.includes("@") ? s.split("@")[1] : s.replace(/^https?:\/\//, "").split(/[\/:?#]/)[0];
  return d.replace(/^www\./, "");
}

// Alan adının firma adına ne kadar benzediği: 0 = hiç, 2 = kelime eşleşmesi, 1 = baş harfler
function nameScore(name, domain) {
  if (!name || !domain) return 0;
  let d = domain;
  try { d = require("url").domainToUnicode(domain) || domain; } catch (e) { /* olduğu gibi */ }
  const parts = d.split(".");
  const label = deaccent(germanish(parts.length > 1 ? parts.slice(0, -1).join("") : d)).replace(/[^a-z0-9]/g, "");
  const label2 = deaccent(parts.length > 1 ? parts.slice(0, -1).join("") : d).replace(/[^a-z0-9]/g, "");
  if (!label) return 0;
  const ws = words(name);
  for (const w of ws) {
    if (w.length >= 4 && (label.includes(w.slice(0, 6)) || label2.includes(w.slice(0, 6)))) return 2;
    if (w.length === 3 && (label.startsWith(w) || label2.startsWith(w))) return 2;
  }
  // Baş harfler: Compagnie Générale de Maintenance Immobilière -> cgmi
  const all = deaccent(name).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));
  const ini = all.filter((w) => !/^(de|du|la|le|et|of|und|i|a)$/.test(w)).map((w) => w[0]).join("");
  if (ini.length >= 3 && label.startsWith(ini)) return 1;
  if (all.length && all[0].length >= 2 && all[0].length <= 4 && /^[a-z0-9]+$/.test(all[0]) && label.startsWith(all[0])) return 1;
  return 0;
}

// winners: [{name, email, website, websiteSrc, city, post, size, vat, country}]
// pool: ilandaki bütün aday siteler ve e-postalar (sırasız)
function fixWinners(winners, buyer, pool = []) {
  const domainsOf = (w) => [w.email && domainOf(w.email), w.website && domainOf(w.website)].filter(Boolean);
  const buyerHit = (d) => buyer && nameScore(buyer, d) > 0;
  const winnerName = (d, self) => winners.find((o) => o !== self && nameScore(o.name, d) > nameScore(self.name, d));

  // 1) İhaleyi açan kurumun sitesi / e-postası kazanana yazılmışsa sil (ör. ERI yanında louvre.fr)
  for (const w of winners) {
    if (w.email && buyerHit(domainOf(w.email)) && !nameScore(w.name, domainOf(w.email))) w.email = null;
    if (w.website && buyerHit(domainOf(w.website)) && !nameScore(w.name, domainOf(w.website))) { w.website = null; w.websiteSrc = null; }
  }
  if (winners.length < 2) return { winners, misaligned: false };

  // 2) Bir firmanın sitesi başka bir kazananın adına uyuyorsa, sıra kaymış demektir.
  const misaligned = winners.some((w) => domainsOf(w).some((d) => winnerName(d, w)));
  if (!misaligned) return { winners, misaligned };

  // 3) Sıra kaymışsa: bütün siteleri ve e-postaları havuza at, her firmaya adına uyanı ver.
  const mails = new Set(), sites = new Set();
  for (const w of winners) { if (w.email) mails.add(w.email); if (w.website) sites.add(w.website); }
  for (const x of pool) (String(x).includes("@") ? mails : sites).add(x);
  const best = (list, name) => {
    let top = null, s = 0;
    for (const x of list) { const v = nameScore(name, domainOf(x)); if (v > s) { s = v; top = x; } }
    return top;
  };
  for (const w of winners) {
    const m = best(mails, w.name);
    const site = best(sites, w.name);
    w.email = m || null;
    if (site) { w.website = "https://" + domainOf(site); w.websiteSrc = "TED"; }
    else if (m) { w.website = "https://" + domainOf(m); w.websiteSrc = "e-posta"; }
    else { w.website = null; w.websiteSrc = null; }
    // Şehir, posta kodu, büyüklük ve vergi numarası da aynı sırayla geldiği için artık güvenilmez.
    w.city = ""; w.post = ""; w.size = ""; w.vat = "";
  }
  return { winners, misaligned };
}

module.exports = { fixWinners, nameScore, domainOf };
