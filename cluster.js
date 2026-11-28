// Küme yerleşimi. Çizilen kenar yalnızca rapor hattıdır (raporId).

export var RENK = { dernek: 0xe4c27a, as: 0x8eb4e8, disi: 0xc5cad4 };

var GAP = 2.15;

export function annotate(nodes) {
  var byId = {};
  nodes.forEach(function (n) { byId[n.id] = n; });
  var kids = {};
  nodes.forEach(function (n) {
    if (n.raporId && n.raporId !== n.id && byId[n.raporId]) {
      (kids[n.raporId] = kids[n.raporId] || []).push(n);
    }
  });
  Object.keys(kids).forEach(function (k) {
    kids[k].sort(function (a, b) { return a.ad.localeCompare(b.ad, "tr"); });
  });
  function kindOf(n) {
    if (n.id === "berkehan") return "yildiz";
    if (n.tur === "bos-koltuk") return "hayalet";
    if (n.tur === "insan" || n.tur === "tuzel" || n.tur === "kisisel") return "gezegen";
    if (n.rank != null && n.rank <= 2) return "gezegen";
    if (kids[n.id] && kids[n.id].length) return "gezegen";
    return "uydu";
  }
  nodes.forEach(function (n) { n._kind = kindOf(n); });
  return { byId: byId, kids: kids };
}

export function hierarchyPairs(nodes, byId) {
  return nodes.filter(function (n) { return n.raporId && byId[n.raporId]; }).map(function (n) {
    return [n.raporId, n.id];
  });
}

export function durumYazi(n) {
  if (!n) return "";
  if (n._kind === "hayalet" || n.tur === "bos-koltuk") return "Boş koltuk";
  if (n.pasif) return "Pasif";
  if (n._kind === "yildiz" || n.id === "berkehan") return "Nihai yetki";
  return "Aktif";
}

export function clusterLabel(n, byId, kids) {
  if (!n) return "";
  if (n.id === "berkehan") return "Merkez";
  if (kids[n.id] && kids[n.id].length) return n.ad;
  var p = n.raporId && byId[n.raporId];
  return p ? p.ad : n.ad;
}

export function parentAd(n, byId) {
  if (!n || !n.raporId || !byId[n.raporId]) return "—";
  return byId[n.raporId].ad;
}

function foot(n, kids) {
  if (n.id === "berkehan" || n._kind === "yildiz") return 3.1;
  if (n._kind === "hayalet") return 1.55;
  if (n._kind === "gezegen") return (kids[n.id] && kids[n.id].length) ? 2.15 : 1.65;
  return n.pasif ? 1.2 : 1.35;
}

function yOf(n) {
  if (n.id === "berkehan") return 0.45;
  if (n.layer === "dernek") return 0.18;
  if (n.layer === "disi") return 0;
  return -0.12;
}

export function layoutClusters(nodes, byId, kids, rot, collapsed) {
  var closed = collapsed || new Set();
  function live(n) {
    if (closed.has(n.id)) return [];
    return kids[n.id] || [];
  }
  function metrics(n) {
    var ch = live(n);
    var self = foot(n, kids);
    if (!ch.length) return { self: self, ring: 0, sub: self, ch: [], cms: [], weights: [], totalW: 0 };
    var cms = ch.map(metrics);
    var radii = cms.map(function (m) { return m.sub; });
    var maxC = Math.max.apply(null, radii);
    var weights = radii.map(function (r) { return r * 2 + GAP; });
    var totalW = weights.reduce(function (a, b) { return a + b; }, 0);
    var leafKids = ch.every(function (c) { return !(kids[c.id] && kids[c.id].length); });
    var parentGap = leafKids ? (ch.length >= 5 ? 12.5 : 9) : 6.2;
    var chordWant = leafKids ? (ch.length >= 5 ? 11.5 : 8.2) : 6.2;
    var ring = Math.max(self + maxC + GAP * 0.8, totalW / (2 * Math.PI), parentGap);
    var iter;
    for (iter = 0; iter < 16; iter++) {
      var tight = false;
      for (var k = 0; k < ch.length; k++) {
        var arc = (weights[k] / totalW) * Math.PI * 2;
        var half = Math.min(Math.PI / 2 - 0.02, arc / 2);
        if (ring * Math.sin(Math.max(0.12, half)) < radii[k] + GAP * 0.35) tight = true;
        var chord = 2 * ring * Math.sin(Math.max(0.12, half));
        if (chord < chordWant) tight = true;
      }
      if (!tight) break;
      ring *= 1.1;
    }
    return { self: self, ring: ring, sub: ring + maxC, ch: ch, cms: cms, weights: weights, totalW: totalW };
  }
  var out = {};
  function park(n, x, y, z) {
    out[n.id] = { x: x, y: y, z: z };
    (kids[n.id] || []).forEach(function (c) { park(c, x, y, z); });
  }
  function place(n, m, x, z, ang) {
    var y = yOf(n);
    out[n.id] = { x: x, y: y, z: z };
    if (!m.ch.length) {
      if (closed.has(n.id)) (kids[n.id] || []).forEach(function (c) { park(c, x, y, z); });
      return;
    }
    var cursor = ang;
    m.ch.forEach(function (c, i) {
      var arc = (m.weights[i] / m.totalW) * Math.PI * 2;
      var a = cursor + arc / 2;
      place(c, m.cms[i], x + Math.cos(a) * m.ring, z + Math.sin(a) * m.ring, a);
      cursor += arc;
    });
  }
  function discR(n) {
    if (n._kind === "yildiz") return 3.2;
    if (n._kind === "gezegen") return ((kids[n.id] && kids[n.id].length) ? 1.02 : 0.74) * 2.05;
    if (n._kind === "hayalet") return 0.95;
    if (n.icon) return 1.15;
    return 0.55;
  }
  function separate(a, b) {
    var A = out[a.id], B = out[b.id];
    if (!A || !B) return;
    var dx = B.x - A.x, dz = B.z - A.z;
    var dist = Math.hypot(dx, dz);
    var need = discR(a) + discR(b);
    if (dist >= need) return;
    var nx = dist < 1e-4 ? 1 : dx / dist;
    var nz = dist < 1e-4 ? 0 : dz / dist;
    var midX = (A.x + B.x) / 2, midZ = (A.z + B.z) / 2;
    var half = need / 2;
    A.x = midX - nx * half;
    A.z = midZ - nz * half;
    B.x = midX + nx * half;
    B.z = midZ + nz * half;
  }
  var root = byId.berkehan || nodes[0];
  if (root) place(root, metrics(root), 0, 0, rot || -Math.PI / 2);
  var guardSep = 0;
  for (guardSep = 0; guardSep < 6; guardSep++) {
    nodes.forEach(function (n) {
      var ch = (kids[n.id] || []).filter(function (c) { return !closed.has(n.id); });
      ch.forEach(function (c) { separate(n, c); });
      for (var i = 0; i < ch.length; i++) {
        for (var j = i + 1; j < ch.length; j++) separate(ch[i], ch[j]);
      }
    });
  }
  var orphans = nodes.filter(function (n) { return !out[n.id]; });
  var maxX = 0;
  Object.keys(out).forEach(function (id) { if (out[id].x > maxX) maxX = out[id].x; });
  orphans.forEach(function (n, i) {
    var col = i % 4;
    var row = Math.floor(i / 4);
    out[n.id] = { x: maxX + 8 + col * 3.2, y: yOf(n), z: (row - 1) * 3.2 };
  });
  return out;
}
