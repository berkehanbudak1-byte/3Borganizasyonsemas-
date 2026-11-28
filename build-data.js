#!/usr/bin/env node
// Kullanım: node build-data.js [kaynak.txt] [structure.json] [data.json]
// Kaynak canvas metnindeki tabloları (const yonetim = g([...]) vb.) okuyup data.json üretir.
// Kimlik (ID) sütunu bilerek okunmaz ve çıktıya girmez. Hiçbir ağ çağrısı yok.
const fs = require("fs");
const [src = "kaynak-sema-canvas.txt", stru = "structure.json", out = "data.json"] = process.argv.slice(2);
if (!fs.existsSync(src)) { console.error("Kaynak dosya yok: " + src); process.exit(1); }
const text = fs.readFileSync(src, "utf8");
const S = JSON.parse(fs.readFileSync(stru, "utf8"));

const tr = (s) => s.toLocaleLowerCase("tr");
const slug = (s) => s.replace(/İ/g, "i").toLowerCase()
  .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Kişisel veri ayıklama: sosyal hesap adları ve e-posta benzeri kalıplar çıkarılır.
const clean = (s) => s
  .replace(/\s?\([0-9a-f]{8}\)/g, "").replace(/\([0-9a-f]{8}, /g, "(")           // 8 karakterlik bot kimlikleri
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[e-posta]")
  .replace(/@sbbuddd( hesabı)?/g, "dernek sosyal medya hesabı").replace(/@\w+/g, "[sosyal hesap]")
  .replace(/\bnewsmatrix\.news\b/g, "NewsMatrix sitesi")
  .replace(/\b\d+\s*bot(?:lar|u|ları)?\b/gi, "bot");

// const ad = g([ ["..", ".."], ... ]);  bloklarını güvenli (JSON) biçimde oku
function table(name) {
  const m = text.match(new RegExp("const " + name + " = g\\(\\[\\n([\\s\\S]*?)\\n\\]\\);"));
  if (!m) throw new Error("Tablo bulunamadı: " + name);
  return m[1].split("\n").map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l.replace(/,$/, "")));
}

// ---- düğümler
const nodes = [];
const byId = new Map();
const add = (n) => { if (byId.has(n.id)) throw new Error("Yinelenen id: " + n.id); byId.set(n.id, n); nodes.push(n); };
const rankOf = (unvan) => { const w = tr(unvan).split(/[\s(]/)[0]; for (const [k, r] of S.ranks) if (tr(k) === w) return r; return 4; };

for (const e of S.ekDugumler) add({ ...e, kaynakta: !e.kaynaktaYok });
const collapsed = []; // tek düğüme toplanan botlar (kişisel kol)
const stripSeat = (a) => a.replace(/\s*\((planlı, )?boş( koltuk)?\)/i, "").trim();
for (const [tname, cfg] of Object.entries(S.tablolar)) {
  for (const r of table(tname)) {
    const [unvan, ajanHam, , lod, rapor, gorev] = r; // 3. sütun (kimlik) bilerek atlanır
    const bos = /boş/i.test(unvan) || /\(.*boş.*\)/i.test(ajanHam);
    const ajan = stripSeat(ajanHam).replace(/\s*\(bot\)\s*$/i, "").trim();
    if (cfg.tekDugum) { collapsed.push({ ad: ajan, tablo: tname, pasif: /pasif/.test(unvan) }); continue; }
    const lodStr = String(lod).trim();
    const lodNum = /^[1-5]/.test(lodStr) ? lodStr[0] : null;
    const yer = (S.yerlesim || {})[ajan] || {};
    add({
      id: slug(ajan), ad: ajan, layer: cfg.layer, branch: yer.branch || cfg.branch,
      tur: bos ? "bos-koltuk" : "bot", kaynakta: true,
      unvan: unvan.replace(/\s*\(BOŞ KOLTUK\)/, ""), rank: rankOf(unvan), lod: lodNum, yerLod: yer.lod || null, lodMetin: lodStr,
      pasif: !bos && /pasif/.test(unvan), rezerv: /rezerv/.test(lodStr),
      raporHatti: clean(rapor), gorev: clean(gorev), _rapor: rapor,
    });
  }
}
// bot sayıları düğüm üzerinde tutulur; sayfa toplamı çalışma anında data.json'dan hesaplar
for (const n of nodes) {
  if (n.tur === "bot") n.botlar = { toplam: 1, aktif: n.pasif ? 0 : 1, pasif: n.pasif ? 1 : 0 };
}
if (collapsed.length) {
  const k = byId.get("kisisel");
  const pas = collapsed.filter((c) => c.pasif).length;
  k.botlar = { toplam: collapsed.length, aktif: collapsed.length - pas, pasif: pas };
}

// ---- ad çözümleyici: id, ad ya da takma ad
const terms = new Map(); // düğüm id -> aranacak ifadeler
for (const n of nodes) {
  const al = S.aliases[n.ad] || [];
  const t = n.tur === "tuzel" ? [...al] : [n.ad, ...al];
  terms.set(n.id, t.map(tr));
}
const findAll = (str) => {
  const s = tr(str), hits = [];
  for (const [id, t] of terms) if (t.some((x) => s.includes(x))) hits.push(id);
  return hits;
};
const resolveOne = (str) => {
  if (byId.has(str)) return str;
  const s = tr(str.trim());
  for (const [id, t] of terms) if (t.includes(s)) return id;
  for (const [id, t] of terms) if (t.some((x) => s.startsWith(x))) return id;
  return null;
};

// ---- bağlantılar
const links = [];
const linkIdx = new Map();
function addLink(kaynak, hedef, tip, rel) {
  if (!byId.has(kaynak) || !byId.has(hedef)) throw new Error(`Bilinmeyen düğüm: ${kaynak} -> ${hedef}`);
  if (kaynak === hedef) return;
  const key = `${kaynak}|${hedef}|${tip}`;
  let l = linkIdx.get(key);
  if (!l) { l = { kaynak, hedef, tip, iliskiler: [] }; linkIdx.set(key, l); links.push(l); }
  if (!l.iliskiler.some((x) => x.tur === rel.tur && x.etiket === rel.etiket)) l.iliskiler.push(rel);
}
const warnings = [];

// 1) rapor hattı (yetki): üst -> alt, cc / bilgi: yatay kesikli
for (const n of nodes.filter((x) => x._rapor)) {
  const first = n._rapor.split(/[;(]/)[0].trim();
  const up = resolveOne(first);
  if (!up) { warnings.push("Rapor hattı çözülemedi: " + n.ad + " -> " + n._rapor); continue; }
  n.raporId = up;
  if (n.tur === "bos-koltuk" && /\(YK\)/.test(n.unvan)) { addLink(up, n.id, "yatay", { tur: "yk", etiket: "Aynı Dernek YK'sında koltuk (yetki değil)" }); continue; }
  addLink(up, n.id, "dikey", { tur: "yetki", etiket: "Rapor hattı: " + n.ad + " → " + byId.get(up).ad });
  const cc = n._rapor.match(/cc ([^)]+)\)/);
  if (cc) { const t = resolveOne(cc[1]); if (t) addLink(n.id, t, "yatay", { tur: "cc", etiket: "cc" }); }
  const bilgi = n._rapor.match(/;\s*([^']+)'ye bilgi/);
  if (bilgi) { const t = resolveOne(bilgi[1]); if (t) addLink(n.id, t, "yatay", { tur: "bilgi", etiket: "Yalnızca bilgi" }); }
}
// kişisel kolun vekil GMY'si Lumi'ye bağlıdır (tek düğüm)
if (collapsed.length) {
  const lumi = byId.get("lumi");
  const row = table("kisisel").find((r) => /GMY/.test(r[0]));
  const up = row && resolveOne(row[4]);
  if (up) { addLink(up, "kisisel", "dikey", { tur: "yetki", etiket: "Rapor hattı (vekil GMY) → " + byId.get(up).ad }); byId.get("kisisel").raporId = up; }
}

// 2) üretici-denetçi haritası: denetçi -> üretici (dikey)
const denetim = table("denetim");
denetim.forEach(([uretici, denetci]) => {
  const prods = findAll(uretici), auds = findAll(denetci);
  if (!prods.length || !auds.length) warnings.push("Denetim satırı eşleşmedi: " + uretici + " | " + denetci);
  for (const a of auds) for (const p of prods) addLink(a, p, "dikey", { tur: "denetim", etiket: "Üretici-denetçi haritası: " + byId.get(p).ad + " işini " + byId.get(a).ad + " denetler" });
});

// 3) yapı dosyasındaki ek bağlantılar (görev metninden çıkarılan yatay kenarlar üretilmez)
for (const e of S.ekLinkler || []) addLink(e.kaynak, e.hedef, e.tip, { tur: e.tur, etiket: e.etiket, ...(e.yorum ? { yorum: true } : {}), ...(e.not ? { not: e.not } : {}) });

// 4) Hatlar arası raporlama: kaynak kenarlar, çizilmez; ayrıntı panelinde metin
function optionalTable(name) {
  const m = text.match(new RegExp("const " + name + " = g\\(\\[\\n([\\s\\S]*?)\\n\\]\\);"));
  if (!m) return [];
  return m[1].split("\n").map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l.replace(/,$/, "")));
}
const hatlarArasi = optionalTable("hatlarArasi").map(([akis, siklik, metin]) => ({
  akis: clean(String(akis)), siklik: clean(String(siklik || "")), metin: clean(String(metin || "")),
}));
if (!hatlarArasi.length) warnings.push("Hatlar arası raporlama tablosu yok.");

// Faz 1: yalnızca bu üç botun ikonu kodla çizilir (raster dosya yok)
const ICON = { "Gece Nöbeti": "gece-nobeti", "Operasyon": "operasyon", "Not ve İletişim": "not-ve-iletisim" };
for (const n of nodes) if (ICON[n.ad]) n.icon = ICON[n.ad];

// ---- hat tablosu (kapsam metni) ve Lumi'nin ek bilgisi
const lodRows = table("lod");
for (const [no, , kapsam] of lodRows) if (S.lines[no]) S.lines[no].kapsam = clean(kapsam);
if (!byId.has("rex")) warnings.push("Rex koltuğu kaynakta yok.");

for (const n of nodes) delete n._rapor;
const data = {
  meta: { ...S.meta, uretimTarihi: new Date().toISOString().slice(0, 10), kaynakDosya: "kadro-v3.2" },
  layers: S.layers, lines: S.lines, branches: S.branches, rankStep: S.rankStep,
  hatlarArasi, nodes, links,
};
const json = JSON.stringify(data, null, 1) + "\n";
// Güvenlik: çıktıda kimlik/e-posta/telefon benzeri kalıp kalmasın
const bad = [];
if (/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{8}\b/.test(json)) bad.push("8 karakterlik kimlik benzeri");
if (/[0-9a-f]{8}-[0-9a-f]{4}-/.test(json) || new RegExp("ID-" + "SILINDI").test(json)) bad.push("UUID ya da silinmiş-kimlik işareti");
if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(json)) bad.push("e-posta");
if (bad.length) { console.error("Çıktı yazılmadı, kişisel veri kalıbı: " + bad.join(", ")); process.exit(2); }
fs.writeFileSync(out, json);
const sum = (k) => nodes.reduce((a, n) => a + ((n.botlar && n.botlar[k]) || 0), 0);
const seats = nodes.filter((n) => n.tur === "bos-koltuk").length;
console.log(`yazıldı: ${out} | düğüm ${nodes.length} | bot toplam ${sum("toplam")} (aktif ${sum("aktif")}, pasif ${sum("pasif")}) | boş koltuk ${seats} | bağlantı ${links.length} (dikey ${links.filter((l) => l.tip === "dikey").length}, yatay ${links.filter((l) => l.tip === "yatay").length})`);
if (warnings.length) { console.warn("UYARILAR:\n - " + warnings.join("\n - ")); }
