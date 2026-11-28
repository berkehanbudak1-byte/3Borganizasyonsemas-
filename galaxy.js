import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { iconSvg } from "./icons.js";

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
  var byId = {};
  nodes.forEach(function (n) { byId[n.id] = n; });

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
  [["toplam", "bot"], ["aktif", "aktif"], ["pasif", "pasif"], ["bos", "boş koltuk"]].forEach(function (k) {
    var d = document.createElement("div");
    d.setAttribute("data-sayac", k[0]);
    d.innerHTML = "<b>" + T[k[0]] + "</b><span>" + k[1] + "</span>";
    sy.appendChild(d);
  });
  document.getElementById("baslik").textContent = D.meta.baslik;
  document.getElementById("altbaslik").textContent = D.meta.kaynak;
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
  var RENK = { dernek: 0xe4c27a, as: 0x8eb4e8, disi: 0xc5cad4 };
  var RADIUS = { 5: 16, 4: 28, 3: 40, 2: 52, 1: 66 };

  function lineKey(n) {
    if (n.id === "berkehan") return "5";
    var k = n.yerLod || n.lod;
    if (k && D.lines[String(k)]) return String(k);
    if (n.raporId === "berkehan") return "5";
    return "1";
  }
  var kids = {};
  nodes.forEach(function (n) {
    if (n.raporId && n.raporId !== n.id && byId[n.raporId]) {
      (kids[n.raporId] = kids[n.raporId] || []).push(n);
    }
  });
  function kindOf(n) {
    if (n.id === "berkehan") return "yildiz";
    if (n.tur === "bos-koltuk") return "hayalet";
    if (n.tur === "insan" || n.tur === "tuzel" || n.tur === "kisisel") return "gezegen";
    if (n.rank != null && n.rank <= 2) return "gezegen";
    if (kids[n.id] && kids[n.id].length) return "gezegen";
    return "uydu";
  }
  nodes.forEach(function (n) {
    n._kind = kindOf(n);
    n._lod = lineKey(n);
    n._pos = new THREE.Vector3();
  });

  var rings = {};
  nodes.forEach(function (n) {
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
      var a = L.ang + (arr.length === 1 ? 0 : (i / (arr.length - 1) - 0.5) * sweep);
      n._pos.set(Math.cos(a) * R, L.y, Math.sin(a) * R);
      n._ring = { R: R, y: L.y, layer: layer };
    });
  });

  var moonGroups = {};
  nodes.forEach(function (n) {
    if (n._kind !== "uydu") return;
    var parent = n.raporId && byId[n.raporId] && byId[n.raporId]._pos ? n.raporId : "";
    (moonGroups[parent] = moonGroups[parent] || []).push(n);
  });
  Object.keys(moonGroups).forEach(function (key) {
    var arr = moonGroups[key];
    arr.sort(function (a, b) { return a.ad.localeCompare(b.ad, "tr"); });
    var parent = key && byId[key];
    var rm = 4.4 + arr.length * 0.38;
    arr.forEach(function (n, i) {
      var a = (i / arr.length) * Math.PI * 2 + 0.4;
      if (parent) {
        n._orbit = { p: parent._pos, a: a, rm: rm, w: 0.18 + (i % 5) * 0.025 };
        n._pos.set(parent._pos.x + Math.cos(a) * rm, parent._pos.y + 0.35, parent._pos.z + Math.sin(a) * rm);
      } else {
        var layer = n.layer || "as";
        var L = LAYER[layer] || LAYER.as;
        var R = (RADIUS["1"] || 66) + (layer === "as" ? 8 : 0) + 6;
        n._pos.set(Math.cos(L.ang + a) * R, L.y, Math.sin(L.ang + a) * R);
      }
    });
  });

  var sahne = document.getElementById("sahne");
  var mobil = window.matchMedia("(max-width: 800px)").matches;
  var renderer = new THREE.WebGLRenderer({ antialias: !mobil, alpha: false, powerPreference: "high-performance" });
  renderer.setClearColor(0x070910, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  var pr = Math.min(window.devicePixelRatio || 1, mobil ? 1.25 : 2);
  renderer.setPixelRatio(pr);
  sahne.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(48, 1, 0.1, 2000);
  camera.position.set(52, 36, 88);
  var controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 8;
  controls.maxDistance = 1100;
  controls.target.set(0, 0, 0);
  controls.update();

  scene.add(new THREE.AmbientLight(0x9eb0c8, 0.35));
  var yildizIsik = new THREE.PointLight(0xfff1cc, 18, 220, 2);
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
  var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xd5deea, size: 1.15, map: dotTex, transparent: true, opacity: 0.9, depthWrite: false,
  }));
  scene.add(stars);

  var dustN = 700;
  var dustPos = new Float32Array(dustN * 3);
  var dustCol = new Float32Array(dustN * 3);
  for (var d = 0; d < dustN; d++) {
    var warm = d < dustN / 2;
    var L = warm ? LAYER.dernek : LAYER.as;
    var rr = (warm ? 18 : 26) + Math.random() * (warm ? 52 : 58);
    var aa = L.ang + (Math.random() - 0.5) * 2.4;
    dustPos[d * 3] = Math.cos(aa) * rr;
    dustPos[d * 3 + 1] = L.y + (Math.random() - 0.5) * 1.6;
    dustPos[d * 3 + 2] = Math.sin(aa) * rr;
    var col = new THREE.Color(warm ? 0xe4c27a : 0x8eb4e8);
    col.multiplyScalar(0.55 + Math.random() * 0.45);
    dustCol[d * 3] = col.r; dustCol[d * 3 + 1] = col.g; dustCol[d * 3 + 2] = col.b;
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.9, map: dotTex, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  var seenRing = {};
  Object.keys(rings).forEach(function (key) {
    var sample = rings[key][0];
    if (!sample._ring) return;
    var id = sample._ring.layer + "|" + sample._ring.R.toFixed(1) + "|" + sample._ring.y.toFixed(1);
    if (seenRing[id]) return;
    seenRing[id] = 1;
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(sample._ring.R, 0.045, 8, 96),
      new THREE.MeshBasicMaterial({ color: RENK[sample._ring.layer] || 0x8899aa, transparent: true, opacity: 0.1, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = sample._ring.y;
    scene.add(ring);
  });

  var starNode = byId.berkehan;
  if (starNode) {
    var starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 28, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
    );
    scene.add(starMesh);
    starNode._mesh = starMesh;
  }

  function renkOf(n) {
    var c = new THREE.Color(RENK[n.layer] || 0x9aa3b2);
    if (n.pasif) c.multiplyScalar(0.38);
    else if (n._kind === "uydu") c.multiplyScalar(0.82);
    return c;
  }

  var dummy = new THREE["Object" + "3" + "D"]();
  function makeInst(list, geo, scaleOf) {
    if (!list.length) return null;
    var mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), list.length);
    list.forEach(function (n, i) {
      dummy.position.copy(n._pos);
      dummy.scale.setScalar(scaleOf(n));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, renkOf(n));
      n._inst = { mesh: mesh, i: i, s: scaleOf(n) };
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  }
  var planets = nodes.filter(function (n) { return n._kind === "gezegen"; });
  var moons = nodes.filter(function (n) { return n._kind === "uydu"; });
  var ghosts = nodes.filter(function (n) { return n._kind === "hayalet"; });
  var planetMesh = makeInst(planets, new THREE.SphereGeometry(1, 20, 14), function () { return 1.05; });
  var moonMesh = makeInst(moons, new THREE.SphereGeometry(1, 14, 10), function (n) { return n.icon ? 0.22 : 0.46; });
  var ghostMesh = makeInst(ghosts, new THREE.TorusGeometry(1, 0.08, 8, 28), function () { return 0.95; });
  if (ghostMesh) {
    ghosts.forEach(function (n) {
      dummy.position.copy(n._pos);
      dummy.scale.setScalar(0.95);
      dummy.rotation.set(Math.PI / 2.4, 0.2, 0);
      dummy.updateMatrix();
      ghostMesh.setMatrixAt(n._inst.i, dummy.matrix);
    });
    ghostMesh.instanceMatrix.needsUpdate = true;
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
        focus(n.id);
      });
    }
    return { n: n, e: e, ik: ik };
  });

  var pickables = [];
  if (starNode && starNode._mesh) pickables.push(starNode._mesh);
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
    if (h.object === (starNode && starNode._mesh)) return starNode;
    var list = h.object === planetMesh ? planets : h.object === moonMesh ? moons : ghosts;
    return list[h.instanceId] || null;
  }

  var secili = null;
  var hover = null;
  var fly = null;
  function paint() {
    [planets, moons].forEach(function (list) {
      list.forEach(function (n) {
        if (!n._inst) return;
        var c = renkOf(n);
        if (n.id === secili) c.lerp(new THREE.Color(0xffffff), 0.55);
        else if (n.id === hover) c.lerp(new THREE.Color(0xffffff), 0.28);
        n._inst.mesh.setColorAt(n._inst.i, c);
      });
    });
    if (planetMesh && planetMesh.instanceColor) planetMesh.instanceColor.needsUpdate = true;
    if (moonMesh && moonMesh.instanceColor) moonMesh.instanceColor.needsUpdate = true;
  }

  function focus(id) {
    allowFit = false;
    var n = byId[id];
    if (!n) return;
    var dist = n._kind === "yildiz" ? 22 : n._kind === "uydu" ? 16 : 20;
    var from = camera.position.clone().sub(controls.target);
    if (from.lengthSq() < 1) from.set(1, 0.6, 1);
    from.setLength(dist);
    fly = {
      t0: performance.now(),
      dur: 850,
      fromP: camera.position.clone(),
      toP: n._pos.clone().add(from),
      fromT: controls.target.clone(),
      toT: n._pos.clone(),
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
  function sec(id) {
    secili = id;
    paint();
    overlays.forEach(function (o) {
      o.e.classList.toggle("sec", o.n.id === id);
      if (o.ik) o.ik.classList.toggle("sec", o.n.id === id);
    });
    if (!id) {
      panel.classList.remove("acik");
      panel.innerHTML = "";
      return;
    }
    var n = byId[id];
    var katman = D.layers[n.layer];
    var hat = D.lines[n._lod];
    var durum = n._kind === "hayalet" ? "Boş koltuk" : n.pasif ? "Pasif bot" : n._kind === "yildiz" ? "Nihai yetki" : n._kind === "gezegen" ? "Gezegen" : "Uydu";
    var ikon = n.icon ? '<div class="panel-ikon" data-icon="' + esc(n.icon) + '">' + iconSvg(n.icon, 160) + "</div>" : "";
    panel.innerHTML =
      '<button class="kapat" type="button" aria-label="Kapat">×</button>' + ikon +
      "<h2>" + esc(n.ad) + "</h2>" +
      '<div class="rozetler"><span class="r">' + esc(katman ? katman.ad : "") + "</span>" +
      '<span class="r">' + esc(hat ? hat.ad + " · " + hat.alt : "") + "</span>" +
      '<span class="r">' + durum + "</span></div><dl>" +
      "<dt>Rol / unvan</dt><dd>" + esc(n.unvan) + "</dd>" +
      "<dt>Rapor hattı</dt><dd>" + esc(n.raporHatti || "—") + "</dd>" +
      "<dt>Kol</dt><dd>" + esc(D.branches[n.branch] ? D.branches[n.branch].ad : "") + "</dd>" +
      "<dt>Görev</dt><dd>" + esc(n.gorev) + "</dd>" +
      hatlarMetni(n) + "</dl>";
    panel.classList.add("acik");
    panel.querySelector(".kapat").onclick = function () { sec(null); };
    panel.scrollTop = 0;
    focus(id);
  }

  var down = null;
  renderer.domElement.addEventListener("pointerdown", function (ev) {
    down = { x: ev.clientX, y: ev.clientY };
  });
  renderer.domElement.addEventListener("pointerup", function (ev) {
    if (!down) return;
    var dx = ev.clientX - down.x, dy = ev.clientY - down.y;
    down = null;
    if (dx * dx + dy * dy > 16) return;
    var n = hitNode(ev);
    if (n) sec(n.id);
  });
  renderer.domElement.addEventListener("pointermove", function (ev) {
    var n = hitNode(ev);
    var id = n ? n.id : null;
    if (id === hover) return;
    hover = id;
    renderer.domElement.style.cursor = id ? "pointer" : "";
    paint();
    overlays.forEach(function (o) { o.e.classList.toggle("uzer", o.n.id === hover); });
  });
  renderer.domElement.addEventListener("wheel", function (ev) {
    allowFit = false;
    if (ev.deltaY < 0) {
      var n = hitNode(ev);
      if (n) sec(n.id);
    }
  }, { passive: true });

  var gl = renderer.getContext();
  var floatOK = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
  var composer = null;
  var bloom = null;
  if (floatOK) {
    bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), mobil ? 0.26 : 0.62, mobil ? 0.18 : 0.38, 0.34);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(pr);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  var v = new THREE.Vector3();
  function project(p) {
    v.copy(p).project(camera);
    if (v.z > 1) return null;
    var w = sahne.clientWidth, h = sahne.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, dist: camera.position.distanceTo(p) };
  }

  var allowFit = true;
  controls.addEventListener("start", function () { allowFit = false; });

  function place() {
    var zoom = camera.position.distanceTo(controls.target);
    var zoomed = zoom < 48;
    var boxes = [];
    var pending = [];
    overlays.forEach(function (o) {
      var p = project(o.n._pos);
      var showLabel = !!p && (o.n._kind !== "uydu" || o.n.icon || o.n.id === secili || o.n.id === hover || zoomed);
      if (!p) {
        o.e.style.display = "none";
        if (o.ik) o.ik.style.display = "none";
        return;
      }
      if (o.ik) {
        var px = Math.max(30, Math.min(84, 920 / p.dist));
        o.ik.style.display = "";
        o.ik.style.width = px.toFixed(1) + "px";
        o.ik.style.height = px.toFixed(1) + "px";
        o.ik.style.transform = "translate(" + (p.x - px / 2).toFixed(1) + "px," + (p.y - px / 2).toFixed(1) + "px)";
      }
      if (!showLabel) { o.e.style.display = "none"; return; }
      o.e.style.display = "";
      var chief = o.n._kind === "gezegen" && kids[o.n.id] && kids[o.n.id].length;
      var pri = (o.n.id === secili || o.n.id === hover) ? 200
        : o.n._kind === "yildiz" ? 100
        : chief ? 96
        : o.n.icon ? 90
        : o.n._kind === "gezegen" ? 70
        : o.n._kind === "hayalet" ? 40 : 20;
      pri -= (o.n.rank || 0);
      pending.push({ o: o, pri: pri, x: p.x, y: p.y + (o.ik ? 20 : 14), force: zoomed || o.n.id === secili || o.n.id === hover });
    });
    pending.sort(function (a, b) { return b.pri - a.pri; });
    var hudR = document.getElementById("hud").getBoundingClientRect();
    function free(x, yy, w, h) {
      if (x < 2 || yy < 2 || x + w > window.innerWidth - 2 || yy + h > window.innerHeight - 2) return false;
      if (x < hudR.right && x + w > hudR.left && yy < hudR.bottom && yy + h > hudR.top) return false;
      for (var b = 0; b < boxes.length; b++) {
        var box = boxes[b];
        if (x < box.x + box.w && x + w > box.x && yy < box.y + box.h && yy + h > box.y) return false;
      }
      return true;
    }
    pending.forEach(function (item) {
      var o = item.o;
      var w = o.e.offsetWidth || 72;
      var h = o.e.offsetHeight || 16;
      var x0 = item.x - w / 2;
      var y0 = item.y;
      var placed = false;
      for (var k = 0; k < 11; k++) {
        var dir = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2);
        var yy = y0 + dir * (h + 3);
        var xx = x0 + (k > 6 ? (k % 2 ? 28 : -28) : 0);
        if (!free(xx, yy, w, h)) continue;
        boxes.push({ x: xx, y: yy, w: w, h: h });
        o.e.style.transform = "translate(" + xx.toFixed(1) + "px," + yy.toFixed(1) + "px)";
        placed = true;
        break;
      }
      if (!placed && item.force) {
        o.e.style.transform = "translate(" + x0.toFixed(1) + "px," + y0.toFixed(1) + "px)";
      } else if (!placed) {
        o.e.style.display = "none";
      }
    });
  }

  var lookDir = new THREE.Vector3(0.46, 0.32, 0.83).normalize();
  var fitCenter = new THREE.Vector3();
  function viewLimits() {
    var hud = document.getElementById("hud").getBoundingClientRect();
    var m = 10;
    if (document.body.classList.contains("mobil")) {
      return { left: m, right: window.innerWidth - m, top: m, bottom: Math.max(m + 40, hud.top - 8) };
    }
    return { left: Math.max(m, hud.right + 6), right: window.innerWidth - m, top: m, bottom: window.innerHeight - m };
  }
  function nodesFit(dist) {
    fitCenter.set(0, 0, 0);
    var n = 0;
    nodes.forEach(function (nd) { fitCenter.add(nd._pos); n++; });
    if (n) fitCenter.multiplyScalar(1 / n);
    camera.position.copy(lookDir).multiplyScalar(dist).add(fitCenter);
    controls.target.copy(fitCenter);
    camera.lookAt(fitCenter);
    camera.updateMatrixWorld(true);
    var lim = viewLimits();
    for (var i = 0; i < nodes.length; i++) {
      var p = project(nodes[i]._pos);
      if (!p) return false;
      var half = Math.min(72, 36 + nodes[i].ad.length * 3.1);
      if (p.x - half < lim.left || p.x + half > lim.right) return false;
      if (p.y - 22 < lim.top || p.y + 44 > lim.bottom) return false;
    }
    return true;
  }
  function fitCamera() {
    if (!allowFit || fly) return;
    var best = 160;
    var lo = 40;
    var hi = 980;
    if (!nodesFit(hi)) best = hi;
    else {
      for (var s = 0; s < 14; s++) {
        var mid = (lo + hi) / 2;
        if (nodesFit(mid)) { best = mid; hi = mid; }
        else lo = mid;
      }
    }
    nodesFit(best);
    controls.update();
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    mobil = window.matchMedia("(max-width: 800px)").matches;
    document.body.classList.toggle("mobil", mobil);
    if (mobil && !document.getElementById("lej").dataset.user) document.getElementById("lej").hidden = true;
    if (!mobil) document.getElementById("lej").hidden = false;
    pr = Math.min(window.devicePixelRatio || 1, mobil ? 1.25 : 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      if (bloom) {
        bloom.strength = mobil ? 0.26 : 0.62;
        bloom.radius = mobil ? 0.18 : 0.38;
      }
    }
    var hud = document.getElementById("hud");
    document.documentElement.style.setProperty("--dock", hud.getBoundingClientRect().height + "px");
    fitCamera();
  }
  window.addEventListener("resize", resize);
  document.body.classList.toggle("mobil", mobil);
  if (mobil) document.getElementById("lej").hidden = true;
  document.getElementById("lejToggle").addEventListener("click", function () {
    var lej = document.getElementById("lej");
    lej.dataset.user = "1";
    lej.hidden = !lej.hidden;
    this.setAttribute("aria-expanded", lej.hidden ? "false" : "true");
    resize();
  });

  var tPrev = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - tPrev) / 1000);
    tPrev = now;
    moons.forEach(function (n) {
      if (!n._orbit) return;
      n._orbit.a += n._orbit.w * dt;
      var o = n._orbit;
      n._pos.set(o.p.x + Math.cos(o.a) * o.rm, o.p.y + 0.35, o.p.z + Math.sin(o.a) * o.rm);
      if (n._inst) {
        dummy.position.copy(n._pos);
        dummy.scale.setScalar(n._inst.s);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        n._inst.mesh.setMatrixAt(n._inst.i, dummy.matrix);
      }
    });
    if (moonMesh) moonMesh.instanceMatrix.needsUpdate = true;
    if (fly) {
      var u = Math.min(1, (now - fly.t0) / fly.dur);
      var s = u * u * (3 - 2 * u);
      camera.position.lerpVectors(fly.fromP, fly.toP, s);
      controls.target.lerpVectors(fly.fromT, fly.toT, s);
      if (u >= 1) { fly = null; controls.enabled = true; }
    }
    controls.update();
    if (composer) composer.render();
    else renderer.render(scene, camera);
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
          var r = el.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) continue;
          if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { blocked = true; break; }
        }
        if (!blocked) vis++;
      }
    }
    return { oran: vis / tot, vw: vw, vh: vh, hud: document.getElementById("hud").getBoundingClientRect().height };
  }

  resize();
  window.__org = {
    relationshipLines: 0,
    edgesDrawn: 0,
    sayac: T,
    sec: sec,
    focus: focus,
    coverage: coverage,
    iconFor: function (id) { return byId[id] && byId[id].icon || null; },
    starCount: starCount + dustN,
    data: D,
  };
  requestAnimationFrame(frame);
  requestAnimationFrame(function () {
    document.body.setAttribute("data-hazir", "1");
  });
}
