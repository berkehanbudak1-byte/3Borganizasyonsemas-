// Faz 1 gezegen ikonları. Tamamı kod; raster dosya yok.
// Aynı ışık (sol üst), aynı atmosfer halkası, aynı gövde geometrisi.

export const ICON_IDS = ["gece-nobeti", "operasyon", "not-ve-iletisim"];

const PALET = {
  "gece-nobeti": { govde: "#8eadd6", golge: "#1c2a46", atmosfer: "#e4c27a", isik: "#f4f7ff" },
  operasyon: { govde: "#e4c27a", golge: "#6d5122", atmosfer: "#f3e6c2", isik: "#fff8ea" },
  "not-ve-iletisim": { govde: "#d9cbb8", golge: "#463f36", atmosfer: "#e4c27a", isik: "#fff6ec" },
};

export function iconSvg(id, px) {
  const c = PALET[id];
  if (!c) return "";
  const gid = "ik" + id.replace(/[^a-z]/g, "");
  const s = px || 256;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 100 100" role="img">' +
    "<defs><radialGradient id=\"" + gid + "\" cx=\"32%\" cy=\"30%\" r=\"68%\">" +
    '<stop offset="0%" stop-color="' + c.isik + '"/>' +
    '<stop offset="24%" stop-color="' + c.govde + '"/>' +
    '<stop offset="72%" stop-color="' + c.golge + '"/>' +
    '<stop offset="100%" stop-color="#0b1220"/>' +
    "</radialGradient></defs>" +
    '<circle cx="50" cy="50" r="46" fill="none" stroke="' + c.atmosfer + '" stroke-width="1.25" opacity="0.9"/>' +
    '<circle cx="50" cy="50" r="36" fill="url(#' + gid + ')"/>' +
    '<ellipse cx="38" cy="34" rx="11" ry="6.5" fill="#ffffff" opacity="0.32"/>' +
    '<circle cx="50" cy="50" r="40.5" fill="none" stroke="' + c.atmosfer + '" stroke-width="0.7" opacity="0.55"/>' +
    "</svg>"
  );
}
