import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { iconSvg } from "./icons.js";
import { RENK, annotate, hierarchyPairs, layoutClusters, durumYazi, clusterLabel, parentAd } from "./cluster.js";

var GLOW_MAX_PX = 12;
var NODE_R_MAX = 48;
var FIT_SCALE = 1;
var FIT_BIAS = 0;
var LABEL_NEAR = 24;
var LABEL_PUSH = 0;
var CLIP_LABELS = false;
var COVER_PANEL = false;
var EXTRA_SEG = false;
var FIT_NOOP = false;
var YER_NOOP = false;
var HUD_COLLAPSE = true;
var DPR_CAP = 2;
var TRAIL_FADE = [0.42, 0.28, 0.16, 0.07, 0.02];

var hataKutu = document.getElementById("hata");
function hata(m) {
  hataKutu.textContent = m;
  hataKutu.style.display = "flex";
}

fetch("data.json", { cache: "no-cache" })
  .then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  })
  .then(basla)
  .catch(function (e) {
    hata("data.json yüklenemedi (" + e.message + "). Sayfayı bir sunucu üzerinden açın.");
  });

function basla(D) {
  var nodes = D.nodes;
  var ann = annotate(nodes);
  var byId = ann.byId;
  var kids = ann.kids;
  var hierPairs = hierarchyPairs(nodes, byId);
  var hierSet = new Set(hierPairs.map(function (p) { return p[0] + "|" + p[1]; }));

  var T = { toplam: 0, aktif: 0, pasif: 0, bos: 0 };
  nodes.forEach(function (n) {
    if (n.botlar) {
      T.toplam += n.botlar.toplam;
      T.aktif += n.botlar.aktif;
      T.pasif += n.botlar.pasif;
    }
    if (n.tur === "bos-koltuk") T.bos++;
  });
  var sy = document.getElementById("sayac");
    var lejBos = document.getElementById("lejBos");
    if (lejBos) lejBos.hidden = T.bos === 0;
    [["toplam", "bot"], ["aktif", "aktif"], ["pasif", "pasif"], ["bos", "boş koltuk"]].forEach(function (k) {
    var d = document.createElement("div");
    d.setAttribute("data-sayac", k[0]);
    d.innerHTML = "<b>" + T[k[0]] + "</b><span>" + k[1] + "</span>";
    sy.appendChild(d);
  });
  document.getElementById("uyari").textContent = D.meta.uyari;

  var lk = document.getElementById("lejKatman");
  [
    ["#e4c27a", "Dernek halkası"],
    ["#8eb4e8", "AŞ halkası"],
    ["#c5cad4", "AŞ ve Dernek dışı"],
  ].forEach(function (r) {
    var d = document.createElement("div");
    d.className = "lej";
    d.innerHTML = '<span class="nokta" style="background:' + r[0] + '"></span><span>' + r[1] + "</span>";
    lk.appendChild(d);
  });

  var LAYER = {
    dernek: { y: 3.2, ang: 0.2 },
    as: { y: -4.4, ang: Math.PI * 0.97 },
    disi: { y: 0.2, ang: 2.15 },
  };
  var RADIUS = { 5: 16, 4: 28, 3: 40, 2: 52, 1: 66 };

  function lineKey(n) {
    if (n.id === "berkehan") return "5";
    var k = n.yerLod || n.lod;
    if (k && D.lines[String(k)]) return String(k);
    if (n.raporId === "berkehan") return "5";
    return "1";
  }
  nodes.forEach(function (n) {
    n._lod = lineKey(n);
    n._gok = new THREE.Vector3();
    n._kume = new THREE.Vector3();
    n._pos = new THREE.Vector3();
    n._from = new THREE.Vector3();
  });

  var gorunum = "kume";
  var collapsed = new Set();
  var layoutRot = -Math.PI / 2;
  var gokSpin = 0;
  var anim = null;
  var secili = null;
  var hover = null;
  var fly = null;
  var allowFit = true;
  var fitDist = 220;
  var drawnPairs = [];
  var edgesDrawn = 0;
  var crossLineEdges = 0;
  var relationshipLines = 0;

  function applyCluster(rot) {
    var next = layoutClusters(nodes, byId, kids, rot, collapsed);
    nodes.forEach(function (n) {
      var p = next[n.id];
      n._kume.set(p.x, p.y, p.z);
    });
  }

  function layoutGalaxy(spin) {
    var rings = {};
    nodes.forEach(function (n) {
      n._gok.set(0, 0, 0);
      n._orbit = null;
      n._ring = null;
      if (n._kind === "uydu" || n._kind === "yildiz") return;
      var key = (n.layer || "as") + "|" + n._lod;
      (rings[key] = rings[key] || []).push(n);
    });
    Object.keys(rings).forEach(function (key) {
      var arr = rings[key];
      arr.sort(function (a, b) {
        return (a.branch || "").localeCompare(b.branch || "") || a.ad.localeCompare(b.ad, "tr");
      });
      var layer = arr[0].layer || "as";
      var L = LAYER[layer] || LAYER.as;
      var line = key.split("|")[1];
      var R = RADIUS[line] || 66;
      if (layer === "as") R += 8;
      if (layer === "disi") R = 92;
      arr.forEach(function (n, i) {
        var sweep = Math.min(Math.PI * 1.35, 0.42 * Math.max(arr.length, 1));
        var a = L.ang + spin + (arr.length === 1 ? 0 : (i / (arr.length - 1) - 0.5) * sweep);
        n._gok.set(Math.cos(a) * R, L.y, Math.sin(a) * R);
        n._ring = { R: R, y: L.y, layer: layer };
      });
    });
    var moonGroups = {};
    nodes.forEach(function (n) {
      if (n._kind !== "uydu") return;
      var parent = n.raporId && byId[n.raporId] && byId[n.raporId]._gok ? n.raporId : "";
      (moonGroups[parent] = moonGroups[parent] || []).push(n);
    });
    Object.keys(moonGroups).forEach(function (key) {
      var arr = moonGroups[key];
      arr.sort(function (a, b) { return a.ad.localeCompare(b.ad, "tr"); });
      var parent = key && byId[key];
      var rm = 4.4 + arr.length * 0.38;
      arr.forEach(function (n, i) {
        var a = (i / arr.length) * Math.PI * 2 + 0.4 + spin;
        if (parent) {
          n._orbit = { p: parent._gok, a: a, rm: rm, w: 0.18 + (i % 5) * 0.025 };
          n._gok.set(parent._gok.x + Math.cos(a) * rm, parent._gok.y + 0.35, parent._gok.z + Math.sin(a) * rm);
        } else {
          var layer = n.layer || "as";
          var L = LAYER[layer] || LAYER.as;
          var R = (RADIUS["1"] || 66) + (layer === "as" ? 8 : 0) + 6;
          n._gok.set(Math.cos(L.ang + a) * R, L.y, Math.sin(L.ang + a) * R);
        }
      });
    });
    return rings;
  }

  function spinGalaxy(delta) {
    var c = Math.cos(delta), s = Math.sin(delta);
    function rot(v) {
      var x = v.x * c - v.z * s;
      v.z = v.x * s + v.z * c;
      v.x = x;
    }
    nodes.forEach(function (n) {
      if (n._kind === "uydu" && n._orbit) return;
      rot(n._gok);
    });
    moons.forEach(function (n) {
      if (!n._orbit) { rot(n._gok); return; }
      n._orbit.a += delta;
      var o = n._orbit;
      n._gok.set(o.p.x + Math.cos(o.a) * o.rm, o.p.y + 0.35, o.p.z + Math.sin(o.a) * o.rm);
    });
    var attr = dustGeo.getAttribute("position");
    for (var i = 0; i < attr.count; i++) {
      var x = attr.getX(i), z = attr.getZ(i);
      attr.setX(i, x * c - z * s);
      attr.setZ(i, x * s + z * c);
    }
    attr.needsUpdate = true;
  }

  var galRings = layoutGalaxy(0);
  applyCluster(layoutRot);
  nodes.forEach(function (n) { n._pos.copy(n._kume); });

  var sahne = document.getElementById("sahne");
  var mobil = window.matchMedia("(max-width: 800px)").matches;
  var renderer = new THREE.WebGLRenderer({ antialias: !mobil, alpha: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x070910, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  var pr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  renderer.setPixelRatio(pr);
  renderer.domElement.style.touchAction = "none";
  sahne.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(48, 1, 0.1, 2000);
  camera.position.set(40, 70, 48);
  var controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.2;
  controls.maxDistance = 1400;
  controls.target.set(0, 0, 0);
  controls.update();

  scene.add(new THREE.AmbientLight(0xc9d3e2, 0.78));
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x121826, 0.38));
  var gun = new THREE.DirectionalLight(0xfff3d4, 0.62);
  gun.position.set(-28, 46, 22);
  scene.add(gun);
  var yildizIsik = new THREE.PointLight(0xfff1cc, 1.4, 90, 2);
  scene.add(yildizIsik);

  var starCount = 1800;
  var starPos = new Float32Array(starCount * 3);
  for (var i = 0; i < starCount; i++) {
    var r = 140 + Math.random() * 280;
    var th = Math.random() * Math.PI * 2;
    var ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.cos(ph);
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  var starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  var dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  var dg = dot.getContext("2d");
  var grd = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.75)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  dg.fillStyle = grd;
  dg.beginPath();
  dg.arc(32, 32, 32, 0, Math.PI * 2);
  dg.fill();
  var dotTex = new THREE.CanvasTexture(dot);

  var glowC = document.createElement("canvas");
  glowC.width = glowC.height = 64;
  var gg = glowC.getContext("2d");
  var ggRd = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
  ggRd.addColorStop(0, "rgba(255,255,255,0.95)");
  ggRd.addColorStop(0.22, "rgba(255,246,230,0.45)");
  ggRd.addColorStop(0.5, "rgba(255,255,255,0.08)");
  ggRd.addColorStop(1, "rgba(255,255,255,0)");
  gg.fillStyle = ggRd;
  gg.fillRect(0, 0, 64, 64);
  var glowTex = new THREE.CanvasTexture(glowC);

  var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xd5deea, size: 1.15, map: dotTex, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(stars);

  var dustN = 700;
  var dustPos = new Float32Array(dustN * 3);
  var dustCol = new Float32Array(dustN * 3);
  for (var d = 0; d < dustN; d++) {
    var warm = d < dustN / 2;
    var Ld = warm ? LAYER.dernek : LAYER.as;
    var rr = (warm ? 18 : 26) + Math.random() * (warm ? 52 : 58);
    var aa = Ld.ang + (Math.random() - 0.5) * 2.4;
    dustPos[d * 3] = Math.cos(aa) * rr;
    dustPos[d * 3 + 1] = Ld.y + (Math.random() - 0.5) * 1.6;
    dustPos[d * 3 + 2] = Math.sin(aa) * rr;
    var col = new THREE.Color(warm ? 0xe4c27a : 0x8eb4e8);
    col.multiplyScalar(0.55 + Math.random() * 0.45);
    dustCol[d * 3] = col.r; dustCol[d * 3 + 1] = col.g; dustCol[d * 3 + 2] = col.b;
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  var dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.9, map: dotTex, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(dustPts);

  var orbitRings = [];
  var orbitOpacity = [];
  var seenRing = {};
  Object.keys(galRings).forEach(function (key) {
    var sample = galRings[key][0];
    if (!sample || !sample._ring) return;
    var id = sample._ring.layer + "|" + sample._ring.R.toFixed(1) + "|" + sample._ring.y.toFixed(1);
    if (seenRing[id]) return;
    seenRing[id] = 1;
    var op = Math.max(0.012, Math.min(0.05, 0.85 / sample._ring.R));
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(sample._ring.R, 0.035, 6, 80),
      new THREE.MeshBasicMaterial({ color: RENK[sample._ring.layer] || 0x8899aa, transparent: true, opacity: op, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = sample._ring.y;
    scene.add(ring);
    orbitRings.push(ring);
    orbitOpacity.push(op);
  });

  function renkOf(n) {
    if (n._kind === "yildiz") return new THREE.Color(0xfff3d4);
    if (n._kind === "hayalet") return new THREE.Color(0xd5dbe8);
    if (gorunum === "kume") {
      if (n.pasif) return new THREE.Color(0x5c5344);
      if (n._kind === "gezegen") return new THREE.Color(0xe4c27a);
      return new THREE.Color(0x8eb4e8);
    }
    var c = new THREE.Color(RENK[n.layer] || 0xc5cad4);
    if (n._kind === "uydu") c.multiplyScalar(0.9);
    if (n.pasif) c.multiplyScalar(0.4);
    return c;
  }

  function shown(n) {
    if (gorunum !== "kume") return true;
    var p = n;
    var guard = 0;
    while (p && p.raporId && byId[p.raporId] && guard++ < 24) {
      if (collapsed.has(p.raporId)) return false;
      p = byId[p.raporId];
    }
    return true;
  }

  function bodyScale(n) {
    if (gorunum === "gok") {
      if (n._kind === "gezegen") return 1.05;
      if (n._kind === "hayalet") return 0.95;
      return n.icon ? 0.22 : 0.46;
    }
    if (n._kind === "hayalet") return 0.82;
    if (n._kind === "gezegen") return (kids[n.id] && kids[n.id].length) ? 1.02 : 0.74;
    return n.pasif ? 0.32 : 0.42;
  }
  function starScale() { return gorunum === "kume" ? 1.5 : 2.15; }
  function worldR(n) {
    if (n._drawScale > 0) return n._drawScale;
    if (n._kind === "yildiz") return starScale();
    return bodyScale(n);
  }
  function maxWorldR(dist) {
    var h = renderer.domElement.clientHeight || window.innerHeight || 1;
    var worldH = 2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.25, dist);
    return (NODE_R_MAX / h) * worldH;
  }
  function ringMul(n) {
    if (n._kind === "yildiz") return 1.7;
    if (n._kind === "gezegen") return 1.92;
    return 1;
  }
  function drawScale(n) {
    var natural = n._kind === "yildiz" ? starScale() : bodyScale(n);
    var dist = Math.max(0.25, camera.position.distanceTo(n._pos));
    var cap = maxWorldR(dist) / ringMul(n);
    var s = Math.min(natural, cap);
    n._drawScale = s;
    return shown(n) ? s : 0;
  }

  var dummy = new THREE["Object" + "3" + "D"]();
  function makeInst(list, geo, mat) {
    if (!list.length) return null;
    var mesh = new THREE.InstancedMesh(geo, mat || new THREE.MeshBasicMaterial({ color: 0xffffff }), list.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    list.forEach(function (n, i) { n._inst = { mesh: mesh, i: i }; });
    scene.add(mesh);
    return mesh;
  }

  function dashedRingGeometry() {
    var positions = [];
    var inner = 0.42, outer = 1, nDash = 12;
    for (var i = 0; i < nDash; i++) {
      var a0 = (i / nDash) * Math.PI * 2;
      var a1 = a0 + (Math.PI * 2 / nDash) * 0.46;
      function ring(a, rad) { return [Math.cos(a) * rad, 0, Math.sin(a) * rad]; }
      var p0 = ring(a0, inner), p1 = ring(a0, outer), p2 = ring(a1, outer), p3 = ring(a1, inner);
      positions.push(
        p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
        p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
      );
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return geo;
  }

  var litMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  var planets = nodes.filter(function (n) { return n._kind === "gezegen"; });
  var moons = nodes.filter(function (n) { return n._kind === "uydu"; });
  var ghosts = nodes.filter(function (n) { return n._kind === "hayalet"; });
  var planetMesh = makeInst(planets, new THREE.SphereGeometry(1, 24, 18), litMat);
  var moonMesh = makeInst(moons, new THREE.SphereGeometry(1, 18, 14), litMat);
  var ghostMesh = makeInst(ghosts, dashedRingGeometry());
  var starNode = byId.berkehan;
  var starMesh = null;
  if (starNode) {
    starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 28, 20),
      new THREE.MeshLambertMaterial({ color: 0xfff3d4 })
    );
    scene.add(starMesh);
    starNode._mesh = starMesh;
  }

  var ringGrp = new THREE.Group();
  scene.add(ringGrp);
  nodes.forEach(function (n) {
    if (n._kind !== "gezegen" && n._kind !== "yildiz") return;
    var col = n._kind === "yildiz" ? 0xfff3d4 : (RENK[n.layer] || 0xc5cad4);
    var list = [];
    function add(color, opacity) {
      var m = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.015, 6, 48),
        new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity, depthWrite: false })
      );
      m.rotation.x = Math.PI / 2;
      m.renderOrder = 2;
      ringGrp.add(m);
      list.push(m);
    }
    add(col, 0.45);
    if (n._kind === "yildiz") add(0xe4c27a, 0.28);
    n._rings = list;
  });

  var MAX_E = Math.max(8, (hierPairs.length + 8) * 2);
  var ePos = new Float32Array(MAX_E * 2 * 3);
  var eCol = new Float32Array(MAX_E * 2 * 3);
  var edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
  edgeGeo.setAttribute("color", new THREE.BufferAttribute(eCol, 3));
  var edgeLines = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false,
  }));
  edgeLines.frustumCulled = false;
  edgeLines.renderOrder = 1;
  scene.add(edgeLines);
  var dPos = new Float32Array(MAX_E * 2 * 3);
  var dCol = new Float32Array(MAX_E * 2 * 3);
  var dashGeo = new THREE.BufferGeometry();
  dashGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dashGeo.setAttribute("color", new THREE.BufferAttribute(dCol, 3));
  var dashLines = new THREE.LineSegments(dashGeo, new THREE.LineDashedMaterial({
    vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
    dashSize: 0.55, gapSize: 0.32,
  }));
  dashLines.frustumCulled = false;
  dashLines.renderOrder = 1;
  scene.add(dashLines);

  var segN = TRAIL_FADE.length;
  var trailCount = Math.max(1, moons.length) * segN;
  var tPos = new Float32Array(trailCount * 2 * 3);
  var tCol = new Float32Array(trailCount * 2 * 3);
  var trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(tPos, 3));
  trailGeo.setAttribute("color", new THREE.BufferAttribute(tCol, 3));
  var trailLines = new THREE.LineSegments(trailGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false,
  }));
  trailLines.frustumCulled = false;
  scene.add(trailLines);

  var glowPos = new Float32Array(nodes.length * 3);
  var glowCol = new Float32Array(nodes.length * 3);
  var glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3));
  glowGeo.setAttribute("color", new THREE.BufferAttribute(glowCol, 3));
  var glowMat = new THREE.PointsMaterial({
    size: GLOW_MAX_PX * 2,
    sizeAttenuation: false,
    map: glowTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
  });
  var gl = renderer.getContext();
  var pRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
  if (pRange && pRange[1] && glowMat.size > pRange[1]) glowMat.size = pRange[1];
  var glowPts = new THREE.Points(glowGeo, glowMat);
  glowPts.frustumCulled = false;
  glowPts.renderOrder = 3;
  scene.add(glowPts);

  function paintColors(list) {
    list.forEach(function (n) {
      if (!n._inst) return;
      var c = renkOf(n);
      if (n.id === secili) c.lerp(new THREE.Color(0xffffff), 0.55);
      else if (n.id === hover) c.lerp(new THREE.Color(0xffffff), 0.28);
      n._inst.mesh.setColorAt(n._inst.i, c);
    });
  }
  function paint() {
    paintColors(planets);
    paintColors(moons);
    paintColors(ghosts);
    if (planetMesh && planetMesh.instanceColor) planetMesh.instanceColor.needsUpdate = true;
    if (moonMesh && moonMesh.instanceColor) moonMesh.instanceColor.needsUpdate = true;
    if (ghostMesh && ghostMesh.instanceColor) ghostMesh.instanceColor.needsUpdate = true;
    syncGlow();
  }

  function writeInst(mesh, list, tilt) {
    if (!mesh) return;
    list.forEach(function (n) {
      var s = drawScale(n);
      dummy.position.copy(n._pos);
      dummy.scale.setScalar(s);
      if (tilt) dummy.rotation.set(0.42, 0.2, 0.05);
      else dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(n._inst.i, dummy.matrix);
      var c = renkOf(n);
      if (n.id === secili) c.lerp(new THREE.Color(0xffffff), 0.55);
      else if (n.id === hover) c.lerp(new THREE.Color(0xffffff), 0.28);
      mesh.setColorAt(n._inst.i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function syncBodies() {
    writeInst(planetMesh, planets, false);
    writeInst(moonMesh, moons, false);
    writeInst(ghostMesh, ghosts, true);
    if (starMesh && starNode) {
      starMesh.position.copy(starNode._pos);
      starMesh.scale.setScalar(drawScale(starNode));
      yildizIsik.position.copy(starNode._pos);
    }
  }

  function syncRings() {
    ringGrp.visible = gorunum === "kume";
    nodes.forEach(function (n) {
      if (!n._rings) return;
      var show = gorunum === "kume" && shown(n) && (n._drawScale || 0) > 0;
      n._rings.forEach(function (m, idx) {
        m.visible = show;
        m.position.copy(n._pos);
        var mul = n._kind === "yildiz" ? (idx === 0 ? 1.35 : 1.7) : 1.92;
        m.scale.setScalar((n._drawScale || 0) * mul);
        m.material.opacity = n.id === secili ? 0.8 : (idx === 0 ? 0.42 : 0.22);
      });
    });
  }

  function syncGlow() {
    nodes.forEach(function (n, i) {
      glowPos[i * 3] = n._pos.x;
      glowPos[i * 3 + 1] = n._pos.y;
      glowPos[i * 3 + 2] = n._pos.z;
      var c = renkOf(n);
      var a = shown(n) ? (n.pasif ? 0.28 : n._kind === "yildiz" ? 1 : n._kind === "hayalet" ? 0.35 : 0.72) : 0;
      glowCol[i * 3] = c.r * a;
      glowCol[i * 3 + 1] = c.g * a;
      glowCol[i * 3 + 2] = c.b * a;
    });
    glowGeo.attributes.position.needsUpdate = true;
    glowGeo.attributes.color.needsUpdate = true;
  }

  function occluders() {
    var list = [];
    var hud = document.getElementById("hud").getBoundingClientRect();
    if (hud.width > 2 && hud.height > 2) list.push(hud);
    var panelEl = document.getElementById("panel");
    if (panelEl && panelEl.classList.contains("acik")) {
      var prc = panelEl.getBoundingClientRect();
      if (prc.width > 2 && prc.height > 2) list.push(prc);
    }
    return list;
  }
  function clipOutside(x1, y1, x2, y2, rect) {
    var dx = x2 - x1, dy = y2 - y1;
    var ts = [0, 1];
    function addT(t) { if (t > 0.001 && t < 0.999) ts.push(t); }
    if (Math.abs(dx) > 1e-6) {
      [rect.left, rect.right].forEach(function (edge) {
        var t = (edge - x1) / dx;
        var y = y1 + dy * t;
        if (y >= rect.top && y <= rect.bottom) addT(t);
      });
    }
    if (Math.abs(dy) > 1e-6) {
      [rect.top, rect.bottom].forEach(function (edge) {
        var t = (edge - y1) / dy;
        var x = x1 + dx * t;
        if (x >= rect.left && x <= rect.right) addT(t);
      });
    }
    ts.sort(function (a, b) { return a - b; });
    var parts = [];
    for (var i = 0; i < ts.length - 1; i++) {
      var mid = (ts[i] + ts[i + 1]) / 2;
      var mx = x1 + dx * mid, my = y1 + dy * mid;
      var inside = mx >= rect.left && mx <= rect.right && my >= rect.top && my <= rect.bottom;
      if (!inside) parts.push([ts[i], ts[i + 1]]);
    }
    return parts;
  }
  function buildEdges() {
    var nEdge = 0;
    var nDash = 0;
    var pairs = [];
    var blocks = occluders();
    if (gorunum === "kume") {
      hierPairs.forEach(function (pair) {
        var a = byId[pair[0]], b = byId[pair[1]];
        if (!a || !b || !shown(a) || !shown(b)) return;
        var pa = project(a._pos), pb = project(b._pos);
        var spans = [[0, 1]];
        if (pa && pb) {
          blocks.forEach(function (rect) {
            var next = [];
            spans.forEach(function (sp) {
              var x1 = pa.x + (pb.x - pa.x) * sp[0];
              var y1 = pa.y + (pb.y - pa.y) * sp[0];
              var x2 = pa.x + (pb.x - pa.x) * sp[1];
              var y2 = pa.y + (pb.y - pa.y) * sp[1];
              clipOutside(x1, y1, x2, y2, rect).forEach(function (part) {
                next.push([sp[0] + (sp[1] - sp[0]) * part[0], sp[0] + (sp[1] - sp[0]) * part[1]]);
              });
            });
            spans = next;
          });
        }
        var c = new THREE.Color(RENK[a.layer] || RENK.disi);
        if (spans.length) pairs.push(pair[0] + "|" + pair[1]);
        var kesik = !!b.belirsiz;
        spans.forEach(function (sp) {
          if (sp[1] - sp[0] < 0.02) return;
          var slot = kesik ? nDash : nEdge;
          if (slot >= MAX_E) return;
          var pos = kesik ? dPos : ePos;
          var col = kesik ? dCol : eCol;
          var o = slot * 6;
          pos[o] = a._pos.x + (b._pos.x - a._pos.x) * sp[0];
          pos[o + 1] = a._pos.y + (b._pos.y - a._pos.y) * sp[0];
          pos[o + 2] = a._pos.z + (b._pos.z - a._pos.z) * sp[0];
          pos[o + 3] = a._pos.x + (b._pos.x - a._pos.x) * sp[1];
          pos[o + 4] = a._pos.y + (b._pos.y - a._pos.y) * sp[1];
          pos[o + 5] = a._pos.z + (b._pos.z - a._pos.z) * sp[1];
          col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
          col[o + 3] = c.r; col[o + 4] = c.g; col[o + 5] = c.b;
          if (kesik) nDash++;
          else nEdge++;
        });
      });
      if (EXTRA_SEG && nEdge < MAX_E && byId["hayvanicgudu-sefi"] && byId.lumi) {
        var ea = byId["hayvanicgudu-sefi"];
        var eb = byId.lumi;
        var ox = nEdge * 6;
        ePos[ox] = ea._pos.x; ePos[ox + 1] = ea._pos.y; ePos[ox + 2] = ea._pos.z;
        ePos[ox + 3] = eb._pos.x; ePos[ox + 4] = eb._pos.y; ePos[ox + 5] = eb._pos.z;
        nEdge++;
      }
    }
    edgeGeo.setDrawRange(0, nEdge * 2);
    edgeGeo.attributes.position.needsUpdate = true;
    edgeGeo.attributes.color.needsUpdate = true;
    edgeLines.visible = gorunum === "kume" && nEdge > 0;
    dashGeo.setDrawRange(0, nDash * 2);
    dashGeo.attributes.position.needsUpdate = true;
    dashGeo.attributes.color.needsUpdate = true;
    dashLines.visible = gorunum === "kume" && nDash > 0;
    if (nDash) dashLines.computeLineDistances();
    drawnPairs = pairs;
    edgesDrawn = pairs.length;
    crossLineEdges = pairs.filter(function (p) { return !hierSet.has(p); }).length;
    relationshipLines = crossLineEdges;
  }

  function syncTrails() {
    var col = new THREE.Color();
    for (var mi = 0; mi < moons.length; mi++) {
      var n = moons[mi];
      for (var s = 0; s < segN; s++) {
        var base = (mi * segN + s) * 6;
        var f0 = 0, f1 = 0, a0 = 0, a1 = 0, p = null, rm = 0, y = 0;
        if (n._orbit && gorunum === "gok") {
          p = n._orbit.p;
          rm = n._orbit.rm;
          y = 0.35;
          var span = 0.72;
          a0 = n._orbit.a - (s / segN) * span;
          a1 = n._orbit.a - ((s + 1) / segN) * span;
          f0 = TRAIL_FADE[s];
          f1 = TRAIL_FADE[Math.min(segN - 1, s + 1)];
          col.set(RENK[n.layer] || 0x8eb4e8);
        }
        var px = p ? p.x : 0, py = p ? p.y : 0, pz = p ? p.z : 0;
        tPos[base] = px + Math.cos(a0) * rm;
        tPos[base + 1] = py + y;
        tPos[base + 2] = pz + Math.sin(a0) * rm;
        tPos[base + 3] = px + Math.cos(a1) * rm;
        tPos[base + 4] = py + y;
        tPos[base + 5] = pz + Math.sin(a1) * rm;
        tCol[base] = col.r * f0; tCol[base + 1] = col.g * f0; tCol[base + 2] = col.b * f0;
        tCol[base + 3] = col.r * f1; tCol[base + 4] = col.g * f1; tCol[base + 5] = col.b * f1;
      }
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
    trailLines.visible = gorunum === "gok";
  }

  function syncViewBits() {
    dustPts.visible = gorunum === "gok";
    orbitRings.forEach(function (m) { m.visible = gorunum === "gok"; });
    stars.material.opacity = gorunum === "kume" ? 0.4 : 0.85;
    trailLines.visible = gorunum === "gok";
  }

  function syncAll() {
    syncBodies();
    syncRings();
    syncGlow();
    buildEdges();
    syncTrails();
    syncViewBits();
  }

  var etDiv = document.getElementById("etiketler");
  var overlays = nodes.map(function (n) {
    var e = document.createElement("div");
    e.className = "et" + (n.pasif ? " pasif" : "") + (n._kind === "hayalet" ? " bos" : "");
    e.textContent = n.ad;
    etDiv.appendChild(e);
    var ik = null;
    if (n.icon) {
      ik = document.createElement("div");
      ik.className = "ikon";
      ik.setAttribute("data-icon", n.icon);
      ik.setAttribute("data-node", n.id);
      ik.innerHTML = iconSvg(n.icon, 128);
      etDiv.appendChild(ik);
      ik.addEventListener("click", function (ev) {
        ev.stopPropagation();
        sec(n.id);
      });
      ik.addEventListener("dblclick", function (ev) {
        ev.stopPropagation();
        if ((kids[n.id] || []).length) toggleCluster(n.id);
      });
    }
    return { n: n, e: e, ik: ik };
  });

  function labelText(n) {
    if (gorunum === "kume" && collapsed.has(n.id)) {
      var hidden = 0;
      (function walk(id) {
        (kids[id] || []).forEach(function (c) { hidden++; walk(c.id); });
      })(n.id);
      return n.ad + " · " + hidden;
    }
    return n.ad;
  }

  var pickables = [];
  if (starMesh) pickables.push(starMesh);
  [planetMesh, moonMesh, ghostMesh].forEach(function (m) { if (m) pickables.push(m); });
  var ray = new THREE.Raycaster();
  var pointer = new THREE.Vector2();
  function hitNode(ev) {
    var rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(pointer, camera);
    var hits = ray.intersectObjects(pickables, false);
    if (!hits.length) return null;
    var h = hits[0];
    if (starMesh && h.object === starMesh) return shown(starNode) ? starNode : null;
    var list = h.object === planetMesh ? planets : h.object === moonMesh ? moons : ghosts;
    var n = list[h.instanceId] || null;
    if (!n || !shown(n)) return null;
    return n;
  }

  function focus(id) {
    allowFit = false;
    var n = byId[id];
    if (!n) return;
    var group = [n];
    (kids[n.id] || []).forEach(function (c) { if (shown(c)) group.push(c); });
    var savedP = camera.position.clone();
    var savedT = controls.target.clone();
    var savedUp = camera.up.clone();
    focusList = group;
    var best = 80;
    var lo = 6;
    var hi = 1400;
    if (!nodesFit(hi)) best = hi;
    else {
      for (var s = 0; s < 14; s++) {
        var mid = (lo + hi) / 2;
        if (nodesFit(mid)) { best = mid; hi = mid; }
        else lo = mid;
      }
    }
    nodesFit(best);
    var toP = camera.position.clone();
    var toT = controls.target.clone();
    focusList = null;
    camera.up.copy(savedUp);
    camera.position.copy(savedP);
    controls.target.copy(savedT);
    camera.lookAt(savedT);
    camera.updateMatrixWorld(true);
    fly = {
      t0: performance.now(),
      dur: 780,
      fromP: savedP,
      toP: toP,
      fromT: savedT,
      toT: toT,
    };
    controls.enabled = false;
  }

  var panel = document.getElementById("panel");
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function hatlarMetni(n) {
    var rows = D.hatlarArasi || [];
    var hat = D.lines[n._lod] ? D.lines[n._lod].ad : "";
    var ilgili = rows.filter(function (h) {
      return h.akis.indexOf(n.ad) >= 0 || h.metin.indexOf(n.ad) >= 0 || (hat && h.akis.indexOf(hat) >= 0);
    });
    if (!ilgili.length) return "";
    return "<dt>Hatlar arası raporlama</dt><dd class=\"hatlar\">" + ilgili.map(function (h) {
      return "<p><b>" + esc(h.akis) + "</b> · " + esc(h.siklik) + "<br>" + esc(h.metin) + "</p>";
    }).join("") + "</dd>";
  }
  function altHtml(n) {
    var list = kids[n.id] || [];
    if (!list.length) return "—";
    return "<ul class=\"altlar\">" + list.map(function (c) {
      var durum = c.pasif ? " · pasif" : (c._kind === "hayalet" ? " · boş" : "");
      return "<li>" + esc(c.ad) + durum + "</li>";
    }).join("") + "</ul>";
  }
  function fillPanel(id) {
    var n = byId[id];
    if (!n) return;
    var katman = D.layers[n.layer];
    var hat = D.lines[n._lod];
    var ikon = n.icon ? '<div class="panel-ikon" data-icon="' + esc(n.icon) + '">' + iconSvg(n.icon, 160) + "</div>" : "";
    var katla = (kids[n.id] || []).length
      ? '<button class="katla" type="button" data-katla="1">' + (collapsed.has(n.id) ? "Kümeyi aç" : "Kümeyi katla") + "</button>"
      : "";
    panel.innerHTML =
      '<button class="kapat" type="button" aria-label="Kapat">×</button>' + ikon +
      "<h2>" + esc(n.ad) + "</h2>" +
      '<div class="rozetler"><span class="r">' + esc(katman ? katman.ad : "") + "</span>" +
      '<span class="r">' + esc(hat ? hat.ad + " · " + hat.alt : "") + "</span></div><dl>" +
      '<dt>Rol</dt><dd data-alan="rol">' + esc(n.unvan || "—") + "</dd>" +
      '<dt>Küme</dt><dd data-alan="kume">' + esc(clusterLabel(n, byId, kids)) + "</dd>" +
      '<dt>Üstü</dt><dd data-alan="ustu">' + esc(parentAd(n, byId)) + "</dd>" +
      '<dt>Altındakiler</dt><dd data-alan="alt">' + altHtml(n) + "</dd>" +
      '<dt>Durum</dt><dd data-alan="durum">' + esc(durumYazi(n)) + "</dd>" +
      "<dt>Görev</dt><dd>" + esc(n.gorev || "—") + "</dd>" +
      hatlarMetni(n) + "</dl>" + katla;
    panel.classList.add("acik");
    panel.querySelector(".kapat").onclick = function () { sec(null); };
    var btn = panel.querySelector(".katla");
    if (btn) btn.onclick = function () { toggleCluster(n.id); };
    panel.scrollTop = 0;
  }
  function markLabels() {
    overlays.forEach(function (o) {
      o.e.classList.toggle("sec", o.n.id === secili);
      o.e.classList.toggle("uzer", o.n.id === hover);
      if (o.ik) o.ik.classList.toggle("sec", o.n.id === secili);
    });
  }
  function syncHud() {
    var dar = !!(HUD_COLLAPSE && mobil && panel.classList.contains("acik"));
    document.body.classList.toggle("hud-dar", dar);
    var hud = document.getElementById("hud");
    document.documentElement.style.setProperty("--dock", hud.getBoundingClientRect().height + "px");
  }
  function sec(id) {
    secili = id;
    paint();
    markLabels();
    if (!id) {
      panel.classList.remove("acik");
      panel.innerHTML = "";
      syncHud();
      syncRings();
      return;
    }
    fillPanel(id);
    syncHud();
    syncRings();
    focus(id);
  }

  function toggleCluster(id) {
    if (!(kids[id] || []).length) return;
    if (collapsed.has(id)) collapsed.delete(id);
    else collapsed.add(id);
    fly = null;
    controls.enabled = true;
    nodes.forEach(function (n) { n._from.copy(n._pos); });
    applyCluster(layoutRot);
    if (gorunum === "kume") {
      nodes.forEach(function (n) { n._pos.copy(n._kume); });
      fitCamera(true);
      nodes.forEach(function (n) { n._pos.copy(n._from); });
      anim = { t0: performance.now(), dur: 640, mode: "kume" };
    } else {
      nodes.forEach(function (n) { n._pos.copy(n._kume); });
    }
    overlays.forEach(function (o) { o.e.textContent = labelText(o.n); });
    syncAll();
    if (secili && byId[secili]) fillPanel(secili);
  }

  var down = null;
  renderer.domElement.addEventListener("pointerdown", function (ev) {
    down = { x: ev.clientX, y: ev.clientY, t: performance.now() };
  });
  renderer.domElement.addEventListener("pointerup", function (ev) {
    if (!down) return;
    var dx = ev.clientX - down.x, dy = ev.clientY - down.y;
    down = null;
    if (dx * dx + dy * dy > 16) return;
    var n = hitNode(ev);
    if (n) sec(n.id);
    else sec(null);
  });
  renderer.domElement.addEventListener("dblclick", function (ev) {
    var n = hitNode(ev);
    if (n && (kids[n.id] || []).length) toggleCluster(n.id);
  });
  renderer.domElement.addEventListener("pointermove", function (ev) {
    var n = hitNode(ev);
    var id = n ? n.id : null;
    if (id === hover) return;
    hover = id;
    renderer.domElement.style.cursor = id ? "pointer" : "";
    paint();
    markLabels();
  });
  renderer.domElement.addEventListener("wheel", function () { allowFit = false; }, { passive: true });
  controls.addEventListener("start", function () { allowFit = false; });

  var v = new THREE.Vector3();
  function project(p) {
    v.copy(p).project(camera);
    if (v.z > 1) return null;
    var w = sahne.clientWidth, h = sahne.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, dist: camera.position.distanceTo(p) };
  }
  function bodyPx(n) {
    var dist = Math.max(0.25, camera.position.distanceTo(n._pos));
    var h = sahne.clientHeight || 1;
    var worldH = 2 * Math.tan((camera.fov * Math.PI) / 360) * dist;
    return (worldR(n) / worldH) * h;
  }

  function place() {
    var zoom = camera.position.distanceTo(controls.target);
    var gokZoom = gorunum === "gok" && zoom < 48;
    var boxes = [];
    var pending = [];
    var iconBoxes = [];
    overlays.forEach(function (o) {
      var text = labelText(o.n);
      if (o._txt !== text) { o.e.textContent = text; o._txt = text; o._mw = 0; o._mh = 0; }
      var p = project(o.n._pos);
      var on = shown(o.n) && !!p;
      if (!on) {
        o.e.style.display = "none";
        if (o.ik) o.ik.style.display = "none";
        return;
      }
      if (o.ik) {
        var px = Math.min(NODE_R_MAX, Math.max(8, bodyPx(o.n) * 2.2));
        o.n._iconPx = px;
        o.ik.style.display = "";
        o.ik.style.width = px.toFixed(1) + "px";
        o.ik.style.height = px.toFixed(1) + "px";
        o.ik.style.transform = "translate(" + (p.x - px / 2).toFixed(1) + "px," + (p.y - px / 2).toFixed(1) + "px)";
        iconBoxes.push({ x: p.x - px / 2, y: p.y - px / 2, w: px, h: px });
      }
      var yakin = zoom < fitDist * 0.72 || bodyPx(o.n) >= 12;
      var onemli = o.n.id === secili || o.n.id === hover;
      var tepe = o.n.id === "berkehan" || o.n.raporId === "berkehan" || o.n.icon;
      var cocuk = (kids[o.n.id] || []).length;
      var chief = o.n._kind === "gezegen" && cocuk > 0;
      var dar = mobil && gorunum === "kume" && !yakin && !onemli && !tepe && !chief;
      var botGizle = gorunum === "kume" && o.n._kind === "uydu" && !o.n.icon && !yakin && !onemli;
      var gokGizle = gorunum === "gok" && o.n._kind === "uydu" && !o.n.icon && !onemli && !gokZoom && !yakin;
      if (dar || botGizle || gokGizle) { o.e.style.display = "none"; return; }
      o.e.style.display = "";
      o.e.style.fontSize = "12px";
      o.e.style.lineHeight = "16px";
      var pri = (o.n.id === secili || o.n.id === hover) ? 200
        : o.n._kind === "yildiz" ? 100
        : chief ? 96
        : o.n.icon ? 90
        : o.n._kind === "gezegen" ? 70
        : o.n._kind === "hayalet" ? 48 : 24;
      pri -= (o.n.rank || 0);
      var rad = bodyPx(o.n);
      var attach = Math.min(20, Math.max(6, Math.min(rad + 4, LABEL_NEAR - 2)));
      o.e.classList.toggle("zemin", rad > 18);
      pending.push({ o: o, pri: pri, x: p.x, y: p.y + attach + LABEL_PUSH, nx: p.x, ny: p.y });
    });
    pending.sort(function (a, b) { return b.pri - a.pri; });
    iconBoxes.forEach(function (b) { boxes.push(b); });
    var blockers = [document.getElementById("hud").getBoundingClientRect()];
    var panelEl = document.getElementById("panel");
    if (panelEl.classList.contains("acik")) blockers.push(panelEl.getBoundingClientRect());
    function free(x, yy, w, h) {
      if (x < 2 || yy < 2 || x + w > window.innerWidth - 2 || yy + h > window.innerHeight - 2) return false;
      for (var i = 0; i < blockers.length; i++) {
        var br = blockers[i];
        if (br.width < 2 || br.height < 2) continue;
        if (x < br.right && x + w > br.left && yy < br.bottom && yy + h > br.top) return false;
      }
      for (var b = 0; b < boxes.length; b++) {
        var box = boxes[b];
        if (x < box.x + box.w && x + w > box.x && yy < box.y + box.h && yy + h > box.y) return false;
      }
      return true;
    }
    function gapOf(px, py, x, yy, w, h) {
      var dx = px < x ? x - px : px > x + w ? px - (x + w) : 0;
      var dy = py < yy ? yy - py : py > yy + h ? py - (yy + h) : 0;
      return Math.hypot(dx, dy);
    }
    function onScreen(x, yy, w, h) {
      return x >= 1 && yy >= 1 && x + w <= window.innerWidth - 1 && yy + h <= window.innerHeight - 1;
    }
    pending.forEach(function (item) {
      var o = item.o;
      var w = o.e.offsetWidth || Math.min(132, 7.2 * (o.e.textContent || "").length);
      var h = o.e.offsetHeight || 18;
      if (w < 8) w = 72;
      if (h < 8) h = 16;
      var x0 = item.x - w / 2;
      var y0 = item.y;
      var spots = [[0, 0], [0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1]];
      var placed = false;
      for (var k = 0; k < spots.length; k++) {
        var xx = x0 + spots[k][0] * 10;
        var yy = y0 + spots[k][1] * 8;
        if (gapOf(item.nx, item.ny, xx, yy, w, h) > LABEL_NEAR) continue;
        if (!onScreen(xx, yy, w, h) || !free(xx, yy, w, h)) continue;
        boxes.push({ x: xx, y: yy, w: w, h: h });
        o.e.style.transform = "translate(" + xx.toFixed(1) + "px," + yy.toFixed(1) + "px)";
        placed = true;
        break;
      }
      if (!placed) o.e.style.display = "none";
    });
    var kept = [];
    var live = overlays.filter(function (o) { return o.e.style.display !== "none"; });
    live.sort(function (a, b) {
      var pa = (a.n.id === secili || a.n.id === hover) ? 200 : a.n._kind === "yildiz" ? 100 : (kids[a.n.id] && kids[a.n.id].length) ? 90 : a.n.icon ? 80 : 40;
      var pb = (b.n.id === secili || b.n.id === hover) ? 200 : b.n._kind === "yildiz" ? 100 : (kids[b.n.id] && kids[b.n.id].length) ? 90 : b.n.icon ? 80 : 40;
      return pb - pa;
    });
    live.forEach(function (o) {
      var r = o.e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) { o.e.style.display = "none"; return; }
      var hit = false;
      for (var i = 0; i < kept.length; i++) {
        var k = kept[i];
        if (r.left < k.right + 2 && r.right + 2 > k.left && r.top < k.bottom + 2 && r.bottom + 2 > k.top) { hit = true; break; }
      }
      var overPanel = false;
      var blocks = occluders();
      for (var u = 0; u < blocks.length; u++) {
        var br = blocks[u];
        if (r.left < br.right && r.right > br.left && r.top < br.bottom && r.bottom > br.top) { overPanel = true; break; }
      }
      var nodeP = project(o.n._pos);
      var far = !nodeP || gapOf(nodeP.x, nodeP.y, r.left, r.top, r.width, r.height) > LABEL_NEAR;
      var clipped = r.left < 0 || r.top < 0 || r.right > window.innerWidth || r.bottom > window.innerHeight;
      if (hit || overPanel || far || clipped) o.e.style.display = "none";
      else kept.push(r);
    });
    if (CLIP_LABELS) {
      var clipEl = overlays.filter(function (o) { return o.n.id === "berkehan"; })[0];
      if (clipEl) {
        clipEl.e.style.display = "";
        clipEl.e.style.transform = "translate(120px,-18px)";
      }
    }
    if (COVER_PANEL) {
      var coverEl = overlays.filter(function (o) { return o.n.id === "berkehan"; })[0];
      if (coverEl) {
        coverEl.e.style.display = "";
        coverEl.e.style.transform = "translate(28px,140px)";
      }
    }
    overlays.forEach(function (o) {
      if (!o.ik || o.ik.style.display === "none") return;
      var ir = o.ik.getBoundingClientRect();
      var blocks = occluders();
      for (var u = 0; u < blocks.length; u++) {
        var br = blocks[u];
        if (ir.left < br.right && ir.right > br.left && ir.top < br.bottom && ir.bottom > br.top) {
          o.ik.style.display = "none";
          break;
        }
      }
    });
  }

  var focusList = null;
  var lookGok = new THREE.Vector3(0.46, 0.32, 0.83).normalize();
  var lookKume = new THREE.Vector3(0.2, 0.9, 0.38).normalize();
  var fitCenter = new THREE.Vector3();
  function viewLimits() {
    var hud = document.getElementById("hud").getBoundingClientRect();
    var m = 10;
    var lim;
    if (document.body.classList.contains("mobil")) {
      lim = { left: m, right: window.innerWidth - m, top: m, bottom: Math.max(m + 40, hud.top - 8) };
    } else {
      lim = { left: Math.max(m, hud.right + 6), right: window.innerWidth - m, top: m, bottom: window.innerHeight - m };
    }
    var panelEl = document.getElementById("panel");
    if (panelEl.classList.contains("acik")) {
      var prc = panelEl.getBoundingClientRect();
      if (prc.width > 2 && prc.height > 2) {
        if (document.body.classList.contains("mobil")) lim.top = Math.max(lim.top, prc.bottom + 8);
        else lim.right = Math.min(lim.right, prc.left - 8);
      }
    }
    return lim;
  }
  function nodesFit(dist) {
    var list = focusList || nodes.filter(shown);
    var boxMin = new THREE.Vector3(Infinity, Infinity, Infinity);
    var boxMax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    list.forEach(function (nd) { boxMin.min(nd._pos); boxMax.max(nd._pos); });
    fitCenter.copy(boxMin).add(boxMax).multiplyScalar(0.5);
    var overhead = gorunum === "kume" && mobil;
    if (overhead) {
      camera.up.set(0, 0, -1);
      camera.position.set(fitCenter.x, fitCenter.y + dist * FIT_SCALE, fitCenter.z + dist * FIT_SCALE * 0.02);
    } else {
      camera.up.set(0, 1, 0);
      var look = gorunum === "kume" ? lookKume : lookGok;
      camera.position.copy(look).multiplyScalar(dist * FIT_SCALE).add(fitCenter);
    }
    controls.target.copy(fitCenter);
    camera.lookAt(fitCenter);
    camera.updateMatrixWorld(true);
    var lim = viewLimits();
    function screenBox() {
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, n = 0;
      for (var i = 0; i < list.length; i++) {
        var p = project(list[i]._pos);
        if (!p) return null;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        n++;
      }
      if (!n) return null;
      return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
    }
    function slide(axis, amount) {
      fitCenter.addScaledVector(axis, amount);
      camera.position.addScaledVector(axis, amount);
      controls.target.copy(fitCenter);
      camera.lookAt(fitCenter);
      camera.updateMatrixWorld(true);
    }
    var aimX = (lim.left + lim.right) / 2;
    var aimY = (lim.top + lim.bottom) / 2;
    for (var pass = 0; pass < 2; pass++) {
      var box = screenBox();
      if (!box) break;
      var right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      var cup = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      slide(right, 1);
      var boxR = screenBox();
      slide(right, -1);
      if (boxR) {
        var perX = (boxR.minX + boxR.maxX) / 2 - (box.minX + box.maxX) / 2;
        if (Math.abs(perX) > 0.02) slide(right, (aimX - (box.minX + box.maxX) / 2) / perX);
      }
      box = screenBox();
      if (!box) break;
      cup = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      slide(cup, 1);
      var boxU = screenBox();
      slide(cup, -1);
      if (boxU && box) {
        var perY = (boxU.minY + boxU.maxY) / 2 - (box.minY + box.maxY) / 2;
        if (Math.abs(perY) > 0.02) slide(cup, (aimY - (box.minY + box.maxY) / 2) / perY);
      }
    }
    if (FIT_BIAS) {
      var biasAxis = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      slide(biasAxis, FIT_BIAS);
    }
    var lim = viewLimits();
    var vw = Math.max(1, lim.right - lim.left);
    var vh = Math.max(1, lim.bottom - lim.top);
    var inner = {
      left: lim.left + vw * 0.08,
      right: lim.right - vw * 0.08,
      top: lim.top + vh * 0.08,
      bottom: lim.bottom - vh * 0.08,
    };
    var fail = null;
    for (var i = 0; i < list.length; i++) {
      var p = project(list[i]._pos);
      if (!p) { fail = list[i].id + " behind"; break; }
      var rad = 6;
      if (p.x - rad < inner.left || p.x + rad > inner.right || p.y - rad < inner.top || p.y + rad > inner.bottom) {
        fail = list[i].id + " " + p.x.toFixed(0) + "," + p.y.toFixed(0);
        break;
      }
    }
    return !fail;
  }
  function fitCamera(force) {
    if (!force && (!allowFit || fly)) return;
    var best = 160;
    var lo = 12;
    var hi = 1100;
    if (!nodesFit(hi)) best = hi;
    else {
      for (var s = 0; s < 16; s++) {
        var mid = (lo + hi) / 2;
        if (nodesFit(mid)) { best = mid; hi = mid; }
        else lo = mid;
      }
    }
    nodesFit(best);
    controls.update();
    fitDist = camera.position.distanceTo(controls.target);
  }

  function setView(v) {
    if (v !== "kume" && v !== "gok") return;
    gorunum = v;
    document.body.dataset.gorunum = v;
    document.body.classList.toggle("gorunum-kume", v === "kume");
    document.body.classList.toggle("gorunum-gok", v === "gok");
    var bk = document.getElementById("gorKume");
    var bg = document.getElementById("gorGok");
    if (bk) bk.setAttribute("aria-selected", v === "kume" ? "true" : "false");
    if (bg) bg.setAttribute("aria-selected", v === "gok" ? "true" : "false");
    var lkume = document.getElementById("lejKume");
    var lgok = document.getElementById("lejGok");
    if (lkume) lkume.hidden = v !== "kume";
    if (lgok) lgok.hidden = v !== "gok";
    anim = null;
    fly = null;
    controls.enabled = true;
    nodes.forEach(function (n) { n._pos.copy(v === "kume" ? n._kume : n._gok); });
    syncAll();
    allowFit = true;
    fitCamera(true);
    paint();
  }

  function yeniden() {
    if (YER_NOOP) return;
    nodes.forEach(function (n) { n._from.copy(n._pos); });
    if (gorunum === "kume") {
      layoutRot += 0.72;
      applyCluster(layoutRot);
    } else {
      gokSpin += 0.55;
      spinGalaxy(0.55);
    }
    anim = { t0: performance.now(), dur: 740, mode: gorunum };
    nodes.forEach(function (n) { n._pos.copy(gorunum === "kume" ? n._kume : n._gok); });
    fitCamera(true);
    nodes.forEach(function (n) { n._pos.copy(n._from); });
    syncAll();
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    mobil = window.matchMedia("(max-width: 800px)").matches;
    document.body.classList.toggle("mobil", mobil);
    var lej = document.getElementById("lej");
    if (mobil && !lej.dataset.user) lej.hidden = true;
    if (!mobil) lej.hidden = false;
    pr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    syncHud();
    fitCamera(false);
  }
  window.addEventListener("resize", resize);
  document.body.classList.toggle("mobil", mobil);
  document.body.dataset.gorunum = gorunum;
  document.body.classList.add("gorunum-kume");
  if (mobil) document.getElementById("lej").hidden = true;
  var lejKume = document.getElementById("lejKume");
  var lejGok = document.getElementById("lejGok");
  if (lejKume) lejKume.hidden = false;
  if (lejGok) lejGok.hidden = true;
  document.getElementById("lejToggle").addEventListener("click", function () {
    var lej = document.getElementById("lej");
    lej.dataset.user = "1";
    lej.hidden = !lej.hidden;
    this.setAttribute("aria-expanded", lej.hidden ? "false" : "true");
    resize();
  });
  document.getElementById("gorKume").addEventListener("click", function () { setView("kume"); });
  document.getElementById("gorGok").addEventListener("click", function () { setView("gok"); });
  document.getElementById("fitBtn").addEventListener("click", function () {
    if (FIT_NOOP) return;
    fly = null;
    controls.enabled = true;
    fitCamera(true);
  });
  document.getElementById("yerBtn").addEventListener("click", yeniden);

  var tPrev = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - tPrev) / 1000);
    tPrev = now;
    var moved = false;
    if (gorunum === "gok" && !anim) {
      moons.forEach(function (n) {
        if (!n._orbit) return;
        n._orbit.a += n._orbit.w * dt;
        var o = n._orbit;
        n._gok.set(o.p.x + Math.cos(o.a) * o.rm, o.p.y + 0.35, o.p.z + Math.sin(o.a) * o.rm);
        n._pos.copy(n._gok);
      });
      moved = true;
    }
    if (anim && anim.mode === gorunum) {
      var u = Math.min(1, (now - anim.t0) / anim.dur);
      var s = u * u * (3 - 2 * u);
      nodes.forEach(function (n) {
        var tgt = gorunum === "kume" ? n._kume : n._gok;
        n._pos.lerpVectors(n._from, tgt, s);
      });
      if (u >= 1) anim = null;
      moved = true;
    }
    if (fly) {
      var fu = Math.min(1, (now - fly.t0) / fly.dur);
      var fs = fu * fu * (3 - 2 * fu);
      camera.position.lerpVectors(fly.fromP, fly.toP, fs);
      controls.target.lerpVectors(fly.fromT, fly.toT, fs);
      if (fu >= 1) { fly = null; controls.enabled = true; }
    }
    if (moved && gorunum === "gok") syncTrails();
    controls.update();
    syncBodies();
    syncRings();
    syncGlow();
    if (gorunum === "kume") buildEdges();
    renderer.render(scene, camera);
    place();
  }

  function coverage() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var els = [document.getElementById("hud"), document.getElementById("panel")].filter(Boolean);
    var vis = 0, tot = 0, step = 10;
    for (var y = 4; y < vh; y += step) {
      for (var x = 4; x < vw; x += step) {
        tot++;
        var blocked = false;
        for (var i = 0; i < els.length; i++) {
          var el = els[i];
          if (el.id === "panel" && !el.classList.contains("acik")) continue;
          var rc = el.getBoundingClientRect();
          if (rc.width < 2 || rc.height < 2) continue;
          if (x >= rc.left && x <= rc.right && y >= rc.top && y <= rc.bottom) { blocked = true; break; }
        }
        if (!blocked) vis++;
      }
    }
    return { oran: vis / tot, vw: vw, vh: vh, hud: document.getElementById("hud").getBoundingClientRect().height };
  }

  function glowScreenRadius() {
    var size = glowMat.size;
    if (!glowMat.sizeAttenuation) return size * 0.5;
    var dist = Math.max(0.2, camera.position.distanceTo((starNode || nodes[0])._pos));
    var h = renderer.domElement.clientHeight || window.innerHeight;
    return (size * ((h * 0.5) / dist)) * 0.5;
  }

  function zoomOnto(id, dist) {
    var n = byId[id] || starNode;
    if (!n) return;
    var d = dist || 2.4;
    fly = null;
    anim = null;
    controls.enabled = true;
    controls.target.copy(n._pos);
    camera.position.set(n._pos.x + d * 0.35, n._pos.y + d * 0.55, n._pos.z + d * 0.85);
    camera.lookAt(n._pos);
    camera.updateMatrixWorld(true);
    controls.update();
    allowFit = false;
  }

  syncAll();
  resize();
  window.__org = {
    view: gorunum,
    get viewLive() { return gorunum; },
    relationshipLines: 0,
    edgesDrawn: 0,
    crossLineEdges: 0,
    hierarchyEdges: hierPairs.length,
    drawnPairs: [],
    sayac: T,
    sec: sec,
    focus: focus,
    setView: function (v) { setView(v); },
    collapse: function (id) { if (!collapsed.has(id)) toggleCluster(id); },
    expand: function (id) { if (collapsed.has(id)) toggleCluster(id); },
    toggleCluster: toggleCluster,
    coverage: coverage,
    iconFor: function (id) { return byId[id] && byId[id].icon || null; },
    starCount: starCount + dustN,
    data: D,
    pixelRatio: pr,
    dprCap: DPR_CAP,
    renderPasses: 1,
    glowMax: GLOW_MAX_PX,
    glowScreenRadius: glowScreenRadius,
    nodeRMax: NODE_R_MAX,
    labelAnchors: function () {
      var list = [];
      overlays.forEach(function (o) {
        if (o.e.style.display === "none") return;
        var r = o.e.getBoundingClientRect();
        var p = project(o.n._pos);
        if (!p || r.width < 1) return;
        list.push({
          id: o.n.id, text: o.e.textContent,
          x: p.x, y: p.y,
          left: r.left, top: r.top, right: r.right, bottom: r.bottom,
        });
      });
      return list;
    },
    nodeDiscs: function () {
      var list = [];
      nodes.forEach(function (n) {
        if (!shown(n)) return;
        var p = project(n._pos);
        if (!p) return;
        var r = bodyPx(n);
        if (n._rings && gorunum === "kume") r *= ringMul(n);
        if (n._iconPx && n.icon) {
          var ik = overlays.filter(function (o) { return o.n === n && o.ik && o.ik.style.display !== "none"; })[0];
          if (ik) r = Math.max(r, (parseFloat(ik.ik.style.height) || n._iconPx) / 2);
        }
        list.push({ id: n.id, x: p.x, y: p.y, r: r });
      });
      return list;
    },
    visibleFrame: function () {
      var lim = viewLimits();
      return { left: lim.left, right: lim.right, top: lim.top, bottom: lim.bottom, width: lim.right - lim.left, height: lim.bottom - lim.top };
    },
    bufferSegments: function () {
      var out = [];
      function near(x, y, z) {
        var best = null;
        var bd = Infinity;
        for (var i = 0; i < nodes.length; i++) {
          var p = nodes[i]._pos;
          var dx = p.x - x, dy = p.y - y, dz = p.z - z;
          var d = dx * dx + dy * dy + dz * dz;
          if (d < bd) { bd = d; best = nodes[i].id; }
        }
        return best;
      }
      [edgeGeo, dashGeo].forEach(function (geo) {
        var attr = geo.getAttribute("position");
        var count = geo.drawRange.count || 0;
        for (var v = 0; v + 1 < count; v += 2) {
          out.push(near(attr.getX(v), attr.getY(v), attr.getZ(v)) + "|" + near(attr.getX(v + 1), attr.getY(v + 1), attr.getZ(v + 1)));
        }
      });
      return out;
    },
    nodePositions: function () {
      var o = {};
      nodes.forEach(function (n) { o[n.id] = [n._pos.x, n._pos.y, n._pos.z]; });
      return o;
    },
    zoomOnto: zoomOnto,
    orbitOpacity: orbitOpacity,
    trailFade: TRAIL_FADE,
    clientPoint: function (id) {
      var n = byId[id];
      if (!n) return null;
      var p = project(n._pos);
      if (!p) return null;
      var rect = renderer.domElement.getBoundingClientRect();
      return { x: rect.left + p.x, y: rect.top + p.y };
    },
    hiddenCount: function () { return nodes.filter(function (n) { return !shown(n); }).length; },
    visibleChildCount: function (id) {
      return (kids[id] || []).filter(shown).length;
    },
    collapsedIds: function () { return Array.from(collapsed); },
  };
  Object.defineProperty(window.__org, "edgesDrawn", { get: function () { return edgesDrawn; } });
  Object.defineProperty(window.__org, "crossLineEdges", { get: function () { return crossLineEdges; } });
  Object.defineProperty(window.__org, "relationshipLines", { get: function () { return relationshipLines; } });
  Object.defineProperty(window.__org, "drawnPairs", { get: function () { return drawnPairs.slice(); } });
  Object.defineProperty(window.__org, "view", { get: function () { return gorunum; } });
  Object.defineProperty(window.__org, "pixelRatio", { get: function () { return pr; } });
  requestAnimationFrame(frame);
  requestAnimationFrame(function () {
    document.body.setAttribute("data-hazir", "1");
  });
}
