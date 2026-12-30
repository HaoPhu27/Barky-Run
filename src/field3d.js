/* Barky Run – sân đua 3D. Chỉ hiển thị: nhận trạng thái từ js/ui.js, không biết luật. Đóng gói: npm run build */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import shiba from '../assets/models/shiba.glb';
import husky from '../assets/models/husky.glb';
import pug from '../assets/models/pug.glb';
import shepherd from '../assets/models/shepherd.glb';
import wolf from '../assets/models/wolf.glb';
import fence from '../assets/models/fence.glb';
import pine from '../assets/models/pine.glb';
import bush from '../assets/models/bush.glb';
import bone from '../assets/models/bone.glb';
import stand from '../assets/models/stand.glb';
import woman from '../assets/models/woman.glb';
import cat from '../assets/models/cat.glb';
import dogyellow from '../assets/models/dogyellow.glb';
import dogblack from '../assets/models/dogblack.glb';
import bucket from '../assets/models/bucket.glb';
import bowl from '../assets/models/bowl.glb';
import { makeCrowd } from './crowd.js';
import { makeTable } from './table.js';

const TRACK = window.Barky.TRACK, EVENT_SPACES = window.Barky.EVENT_SPACES, UNIT = 40.4, // UNIT nhỏ hơn thì sân rộng hơn
  CX = 500, CY = 325, INK = '#2B2A33';
const PATH = 'M500 185H668C676 100 800 62 880 122C952 176 944 268 890 325C944 382 952 474 880 528C800 588 676 550 668 465H332C324 550 200 588 120 528C48 474 56 382 110 325C56 268 48 176 120 122C200 62 324 100 332 185Z';
/* tall = độ cao lưng trên sân (để chồng chó đều nhau); paint đổi màu theo tên vật liệu */
const CAST = {
  mochi: { file: shiba, color: '#E4572E', tall: .92 },
  bap: { file: pug, color: '#F2B134', tall: .8, pad: 1.12 },
  reu: { file: shepherd, color: '#4C9F70', tall: .92 },
  song: { file: husky, color: '#3A86C8', tall: .95 },
  man: { file: wolf, color: '#8E5BA6', tall: .95 },
  than: { file: shiba, tall: .9, rogue: true, paint: { Main: '#17171b', Main_Light: '#2b2b33' } },
  bong: { file: shiba, tall: .9, rogue: true, paint: { Main: '#ffffff', Main_Light: '#fff4e2' } }
};
const BALL = { mochi: '#E4572E', bap: '#F2B134', reu: '#4C9F70', song: '#3A86C8', man: '#8E5BA6', grey: '#A9ABA6', than: '#3B3638', bong: '#F7F3EA' };

const loader = new GLTFLoader();
/* Hình khối phẳng không cần vật liệu PBR: Lambert trông gần như nhau mà nhẹ hơn nhiều cho card yếu. */
const plain = m => new THREE.MeshLambertMaterial({ name: m.name, color: m.color, map: m.map, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, vertexColors: m.vertexColors });
const load = async bytes => {
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''), done = new Map();
  gltf.scene.traverse(o => { if (o.isMesh) { if (!done.has(o.material)) done.set(o.material, plain(o.material)); o.material = done.get(o.material); } });
  return gltf;
};
const svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
svgPath.setAttribute('d', PATH);
const total = svgPath.getTotalLength();
const PAD = .17;
const wrap = u => ((u % 1) + 1) % 1;
const at = u => { const p = svgPath.getPointAtLength(wrap(u) * total); return new THREE.Vector3((p.x - CX) / UNIT, 0, (p.y - CY) / UNIT); };
const uOf = space => (space - .5) / TRACK;
const headingAt = u => { const a = at(u - .006), b = at(u + .006); return Math.atan2(b.x - a.x, b.z - a.z); };
const shadow = (o, cast = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } }); return o; };
const mat = (color, { roughness, ...extra } = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

let renderer, scene, camera, controls, host, touched = false, crowd, table;
let popG, tilesG, spotsG, ballsG;
const dogs = {}, props = {}, raw = {}, portraits = {};
let ballCount = 0;

function textSprite(text, { size = 64, color = INK, halo = '#FBFCF5', height = .5 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const font = `800 ${size}px "Baloo 2","Nunito","Segoe UI",sans-serif`;
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 24; c.height = size * 1.4;
  g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round';
  if (halo) { g.strokeStyle = halo; g.lineWidth = 14; g.strokeText(text, c.width / 2, c.height / 2); }
  g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  s.scale.set(height * c.width / c.height, height, 1);
  return s;
}
function clear(group) {
  group.traverse(o => { if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
  group.clear();
}

/* ---------- Mặt đất và đường đua ---------- */
function groundTexture() {
  const c = document.createElement('canvas'); c.width = 3072; c.height = 2304;
  const g = c.getContext('2d'), k = 2.5;
  g.fillStyle = '#8CBF6A'; g.fillRect(0, 0, c.width, c.height);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) {
    g.fillStyle = rnd() < .5 ? 'rgba(92,148,70,.35)' : 'rgba(176,214,132,.35)';
    g.fillRect(rnd() * c.width, rnd() * c.height, 3, 5 + rnd() * 7);
  }
  g.translate(c.width / 2, c.height / 2); g.scale(k, k); g.translate(-CX, -CY);
  const p = new Path2D(PATH); g.lineJoin = 'round';
  [['#5E8F45', 76], ['#F3E3BF', 71], ['#D9A566', 62]].forEach(([s, w]) => { g.strokeStyle = s; g.lineWidth = w; g.stroke(p); });
  g.save(); g.lineWidth = 62; g.strokeStyle = 'rgba(150,98,46,.28)'; g.setLineDash([2, 9]); g.stroke(p); g.restore();
  for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x + y) % 2 ? '#fff' : INK; g.fillRect(488.4 + x * 7.75, 154 + y * 7.75, 7.75, 7.75); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, w: c.width / k / UNIT, h: c.height / k / UNIT };
}

function buildPark() {
  const base = new THREE.Mesh(new THREE.CircleGeometry(110, 48), new THREE.MeshLambertMaterial({ color: '#8CBF6A' }));
  base.rotation.x = -Math.PI / 2; base.position.y = -.03; base.receiveShadow = true;
  const { t, w, h } = groundTexture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(base, ground);

  buildStones();

  /* Hàng rào, cây, bụi: mỗi loại một InstancedMesh thay vì vài chục vật thể rời. */
  const lots = {}, put = (name, x, z, size, rot = 0) => {
    (lots[name] ||= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(size, size, size)));
  };
  const X = 12.6, Z = 7.7;
  for (let x = -X + 1.4; x < X; x += 2.8) put('fence', x, -Z, 2.8);
  for (let z = -Z + 1.42; z < 5.5; z += 2.84) { put('fence', -X, z, 2.84, Math.PI / 2); put('fence', X, z, 2.84, Math.PI / 2); }
  [[-15.5, -12.5], [-12.4, -15], [12.8, -12.8], [16.2, -11], [-17, -6.5], [17, -5.5], [-17.5, 5], [17.5, 6]].forEach(([x, z], i) => put('pine', x, z, 4.8 + i % 3, i * 1.3));
  [[-11.6, -6.6], [11.6, -6.6], [-11.7, 6], [11.7, 6], [7.8, 0], [-8, 0]].forEach(([x, z], i) => put('bush', x, z, .9 + i % 3 * .2, i));
  Object.entries(lots).forEach(([name, list]) => {
    props[name].updateMatrixWorld(true);
    props[name].traverse(m => {
      if (!m.isMesh) return;
      const all = new THREE.InstancedMesh(m.geometry, m.material, list.length);
      list.forEach((w, i) => all.setMatrixAt(i, w.clone().multiply(m.matrixWorld)));
      all.castShadow = all.receiveShadow = true; all.computeBoundingSphere(); scene.add(all);
    });
  });
}
/* 24 viên đá là hai InstancedMesh; mọi con số nằm chung một ảnh nên chỉ tốn một lệnh vẽ. */
function buildStones() {
  const spaces = Array.from({ length: TRACK }, (_, i) => i + 1), COLS = 6, CELL = 128, ROWS = Math.ceil(TRACK / COLS);
  [[spaces.filter(i => !EVENT_SPACES.includes(i)), .62, .68, '#F0D3A2'], [EVENT_SPACES, .72, .78, '#1F8A8C']].forEach(([list, top, foot, color]) => {
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(top, foot, .09, 28), mat(color), list.length);
    list.forEach((i, k) => { const p = at(uOf(i)); m.setMatrixAt(k, new THREE.Matrix4().setPosition(p.x, .045, p.z)); });
    m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  });
  const c = document.createElement('canvas'); c.width = COLS * CELL; c.height = ROWS * CELL;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  const pos = [], uv = [], idx = [];
  spaces.forEach((i, k) => {
    const lucky = EVENT_SPACES.includes(i), col = k % COLS, row = Math.floor(k / COLS), x = col * CELL + CELL / 2, y = row * CELL, p = at(uOf(i)), s = lucky ? .65 : .5;
    g.fillStyle = lucky ? '#fff' : '#7A4C1B'; g.font = `800 ${lucky ? 46 : 74}px "Baloo 2","Segoe UI",sans-serif`; g.fillText(i, x, y + (lucky ? 98 : 70));
    if (lucky) { g.font = '900 78px "Baloo 2","Segoe UI",sans-serif'; g.fillStyle = '#FFD75E'; g.fillText('?', x, y + 44); }
    const u0 = col / COLS, u1 = (col + 1) / COLS, v1 = 1 - row / ROWS, v0 = 1 - (row + 1) / ROWS;
    pos.push(p.x - s, .1, p.z - s, p.x + s, .1, p.z - s, p.x + s, .1, p.z + s, p.x - s, .1, p.z + s);
    uv.push(u0, v1, u1, v1, u1, v0, u0, v0); idx.push(k * 4, k * 4 + 2, k * 4 + 1, k * 4, k * 4 + 3, k * 4 + 2);
  });
  const geo = new THREE.BufferGeometry(); geo.setIndex(idx);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true })));
}

/* ---------- Chó ---------- */
function fit(o, size, axis) {
  const box = new THREE.Box3().setFromObject(o, true), s = box.getSize(new THREE.Vector3());
  const k = size / (axis ? s[axis] : Math.max(s.x, s.y, s.z)), c = box.getCenter(new THREE.Vector3());
  const wrapper = new THREE.Group(); o.scale.multiplyScalar(k);
  o.position.set(o.position.x - c.x * k, o.position.y - box.min.y * k, o.position.z - c.z * k);
  wrapper.add(o); return wrapper;
}

/* Mô hình chia mỗi màu một mảnh; gộp thành một lưới tô màu theo đỉnh để mỗi con chó chỉ tốn một lệnh vẽ. */
function mergeSkins(model) {
  const parts = []; model.traverse(m => { if (m.isSkinnedMesh && !m.material.map) parts.push(m); });
  if (parts.length < 2 || parts.some(m => m.skeleton !== parts[0].skeleton || m.parent !== parts[0].parent)) return;
  const keep = ['position', 'normal', 'skinIndex', 'skinWeight'];
  const geos = parts.map(m => {
    const g = new THREE.BufferGeometry(), n = m.geometry.attributes.position.count, c = m.material.color;
    keep.forEach(k => g.setAttribute(k, m.geometry.attributes[k])); g.setIndex(m.geometry.index);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  });
  const g = mergeGeometries(geos); if (!g) return; // thuộc tính lệch nhau thì giữ nguyên mô hình
  const one = new THREE.SkinnedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })), first = parts[0];
  one.position.copy(first.position); one.quaternion.copy(first.quaternion); one.scale.copy(first.scale); one.frustumCulled = false;
  first.parent.add(one); one.bind(first.skeleton, first.bindMatrix); parts.forEach(m => m.removeFromParent());
}

async function makeDog(id) {
  const spec = CAST[id], gltf = await load(spec.file), model = gltf.scene;
  model.traverse(m => {
    if (!m.isMesh) return;
    m.frustumCulled = false; m.material = m.material.clone();
    if (spec.paint && spec.paint[m.material.name]) m.material.color.set(spec.paint[m.material.name]);
  });
  mergeSkins(model);
  const mixer = new THREE.AnimationMixer(model);
  const clip = re => gltf.animations.find(a => re.test(a.name));
  const idle = mixer.clipAction(clip(/(^|\|)Idle$/)), run = mixer.clipAction(clip(/(^|\|)(Gallop|Run)$/) || clip(/Jump$/));
  const low = clip(/(^|\|)Idle_2_HeadLow$/) ? mixer.clipAction(clip(/(^|\|)Idle_2_HeadLow$/)) : idle;
  idle.play(); mixer.update(.01); model.updateMatrixWorld(true);
  const body = fit(model, 1.7, 'z'); body.updateMatrixWorld(true);

  const meshes = []; model.traverse(m => { if (m.isSkinnedMesh) { m.computeBoundingSphere(); m.computeBoundingBox(); meshes.push(m); } });
  const hit = (from, dir) => { const h = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir)).intersectObjects(meshes, false)[0]; return h && h.point; };
  const top = hit([0, 9, 0], [0, -1, 0]);
  body.scale.setScalar(spec.tall / (top ? top.y : .8)); body.updateMatrixWorld(true);
  const back = spec.tall, gut = hit([0, -9, 0], [0, 1, 0]);
  // Tia từ dưới có thể trúng bàn chân hoặc lọt qua khe lưới: khi đó dùng tỉ lệ chung.
  const belly = gut && gut.y > back * .3 && gut.y < back * .65 ? gut.y : back * .48;
  const v = new THREE.Vector3(); let half = .15;
  meshes.forEach(m => { for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (Math.abs(v.z) < .28 && v.y > belly && v.y < back) half = Math.max(half, Math.abs(v.x)); } });

  // Đặt gốc ở giữa bốn chân để con trên đứng cân trên lưng con dưới.
  let zMin = 9, zMax = -9;
  meshes.forEach(m => { for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); if (v.y < .1) { zMin = Math.min(zMin, v.z); zMax = Math.max(zMax, v.z); } } });
  const footing = (zMin + zMax) / 2;

  if (!spec.rogue) {
    // Áo đua màu: đai bầu dục ôm trọn thân, gắn vào xương gần nhất để chạy theo thân.
    const tallR = (back - belly) / 2;
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .5, 24, 1, true), mat(spec.color, { side: THREE.DoubleSide, roughness: .7 }));
    vest.rotation.x = -Math.PI / 2; vest.position.set(0, (back + belly) / 2, 0); vest.scale.set(half * 1.1 * (spec.pad || 1), 1, tallR * 1.16 * (spec.pad || 1));
    vest.updateMatrixWorld(true); // toạ độ sân, chưa có cha
    let best = null, d = 1e9; const p = new THREE.Vector3(), q = new THREE.Vector3(0, back * .85, 0);
    model.traverse(b => { if (b.isBone) { const e = b.getWorldPosition(p).distanceTo(q); if (e < d) { d = e; best = b; } } });
    if (best) { // đổi từ toạ độ sân sang toạ độ xương
      vest.matrixAutoUpdate = false; vest.matrix.copy(best.matrixWorld).invert().multiply(vest.matrixWorld); best.add(vest);
    }
    dogs[id] = { vest };
  }
  body.position.z -= footing;
  // Đệm yên: chỉ hiện khi đang cõng, nâng con trên qua khỏi gốc cổ.
  const step = back + PAD, pad = new THREE.Mesh(new RoundedBoxGeometry(.56, PAD + .1, 1.04, 4, .07), mat(spec.color || '#A9ABA6', { roughness: .7 }));
  pad.position.set(0, step - (PAD + .1) / 2, -.04); pad.visible = false;
  const root = new THREE.Group(); root.add(body, pad); shadow(root);
  dogs[id] = { ...dogs[id], id, root, mixer, zzz: null, idle, low, run, mode: idle, meshes, pad, back, step, u: 0, y: 0, tween: null, carrying: false, rogue: !!spec.rogue };
}

function setMode(d, next) {
  if (d.mode === next) return;
  next.reset().fadeIn(.15).play(); d.mode.fadeOut(.15); d.mode = next;
}
/* Đang cõng thì cúi đầu để không đụng chân con ở trên. */
const rest = d => { d.pad.visible = d.carrying; setMode(d, d.carrying ? d.low : d.idle); };
function pose(d) {
  const p = at(d.u); d.root.position.set(p.x, .09 + d.y, p.z);
  d.root.rotation.y = headingAt(d.u) + (d.rogue ? Math.PI : 0);
}

/* moving = {group, space, base}: nhóm đang nhảy, đứng cao hơn `base` con ở ô đó. */
function place(track, moving, ms = 0) {
  const go = (id, space, y, carrying, lead) => {
    const d = dogs[id]; d.carrying = carrying;
    const u = uOf(space);
    let du = u - wrap(d.u); if (du > .5) du -= 1; if (du < -.5) du += 1;
    if (Math.abs(du) < 1e-6 && Math.abs(y - (d.tween ? d.tween.y1 : d.y)) < 1e-6) { if (!d.tween) rest(d); return; }
    if (!ms) { d.u = u; d.y = y; d.tween = null; rest(d); pose(d); return; }
    d.tween = { t0: performance.now(), ms, u0: d.u, du, y0: d.y, y1: y, jump: Math.abs(du) > 1e-6 ? .55 : 0 };
    if (d.tween.jump && lead && !d.carrying) setMode(d, d.run); else rest(d);
  };
  const present = new Set([...Object.values(track).flat(), ...(moving ? moving.group : [])]);
  Object.values(dogs).forEach(d => { d.root.visible = present.has(d.id); });
  const heights = ids => ids.reduce((s, id) => s + dogs[id].step, 0);
  Object.entries(track).forEach(([s, pile]) => pile.forEach((id, i) => go(id, +s, heights(pile.slice(0, i)), i < pile.length - 1 || !!moving && moving.space === +s && !moving.under)));
  if (moving) {
    const under = heights(track[moving.space].slice(0, moving.base));
    moving.group.forEach((id, i) => go(id, moving.space, under + heights(moving.group.slice(0, i)), i < moving.group.length - 1, i === 0));
  }
}

/* Đặt một con ở vạch xuất phát để nó chạy vào ô của mình. */
function enter(id) { const d = dogs[id]; d.u = 0; d.y = 0; d.tween = null; d.carrying = false; rest(d); pose(d); }

/* Số bánh bật lên ngay chỗ vừa kiếm được. */
function popup(text, space) {
  const s = textSprite(text, { height: 1.15, color: '#1E7A3C' }), p = at(uOf(space));
  s.material.depthTest = false; s.renderOrder = 9; s.position.set(p.x, 1.6, p.z); s.userData.t0 = performance.now(); popG.add(s);
}

/* Chữ "zzz" trên đầu các con đang ngủ. */
function sleepers(ids) {
  Object.values(dogs).forEach(d => {
    if (!ids.includes(d.id)) { if (d.zzz) d.zzz.visible = false; return; }
    if (!d.zzz) { d.zzz = textSprite('z z z', { height: .5, color: '#1F5F8C' }); d.root.add(d.zzz); }
    d.zzz.visible = true;
  });
}

/* ---------- Tấm, ô chọn, bóng ---------- */
function makeTile(side) {
  const treat = side === 'treat', g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.6, .62, .1, 28), mat(treat ? '#F2B134' : '#C79A72'));
  disc.position.y = .1; g.add(disc);
  if (treat) { const b = props.bone.clone(); b.position.y = .2; b.rotation.y = .6; b.scale.multiplyScalar(.95); g.add(b); }
  else [[0, 0, .42], [.24, .14, .24], [-.26, -.1, .26]].forEach(([x, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10), mat('#6B452D', { roughness: .35 })); m.scale.y = .22; m.position.set(x, .16, z); g.add(m); });
  return g;
}
function tiles(players) {
  clear(tilesG);
  players.filter(p => p.tile).forEach(p => {
    const g = makeTile(p.tile.side), l = textSprite(`${p.name} ${p.tile.side === 'treat' ? '+1' : '−1'}`, { height: .42 });
    l.position.y = .85; g.add(l); g.position.copy(at(uOf(p.tile.space))); tilesG.add(shadow(g));
  });
}
function spots(spaces) {
  clear(spotsG);
  spaces.forEach(s => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.68, .68, .16, 28), new THREE.MeshLambertMaterial({ color: '#FFE27A', emissive: '#F2B134', emissiveIntensity: .5, transparent: true, opacity: .75 }));
    m.position.copy(at(uOf(s))); m.position.y = .13; m.userData.space = s; spotsG.add(m);
  });
}
function makeBall(id, value, radius) {
  const g = new THREE.Group(), dark = !['bap', 'bong', 'grey'].includes(id);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat(BALL[id])));
  const seam = new THREE.Mesh(new THREE.TorusGeometry(radius * .99, radius * .055, 8, 40), mat('#FBFCF5')); seam.rotation.set(.5, .9, 0); g.add(seam);
  if (value) { const n = textSprite(String(value), { height: radius * 1.5, color: dark ? '#fff' : INK, halo: null }); n.material.depthTest = false; n.renderOrder = 5; g.add(n); }
  return shadow(g);
}
const faceOf = r => (r.die === 'grey' ? r.face : r.die);
/* Bóng đã ra trong chặng, xếp trên kệ sau bát. */
function balls(rolled) {
  if (rolled.length === ballCount && rolled.length) return;
  ballCount = rolled.length; clear(ballsG);
  rolled.forEach((r, i) => { const b = makeBall(faceOf(r), r.value, .36); b.position.set(.5 + (i - 2) * .88, .46, -1.15); ballsG.add(b); });
}

/* ---------- Khung hình ---------- */
function frameCamera() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (touched) return;
  const dir = new THREE.Vector3(0, 1, .74).normalize(), pts = [];
  for (let i = 0; i < 40; i++) { const p = at(i / 40); pts.push(p.clone().setY(1.6), p); }
  pts.push(new THREE.Vector3(-10.9, 0, 10.7), new THREE.Vector3(10.9, 0, 10.7), new THREE.Vector3(-6, 2.6, -7.2), new THREE.Vector3(6, 2.6, -7.2));
  controls.target.set(0, 0, 1.4);
  for (let d = 10; d < 90; d += .5) {
    camera.position.copy(dir).multiplyScalar(d); camera.position.z += 1.4; camera.lookAt(controls.target); camera.updateMatrixWorld();
    if (pts.every(p => { const v = p.clone().project(camera); return Math.abs(v.x) < .985 && Math.abs(v.y) < .985; })) break;
  }
  controls.update();
}
/* Mức đồ họa. shadowEvery: mấy khung mới vẽ lại bóng (0 = tắt bóng); crowdEvery: mấy khung mới động khán giả (0 = ngồi yên). */
const QUALITY = {
  high: { ratio: 2, shadow: 2048, shadowEvery: 1, crowdEvery: 1, crowd: 1, fps: 0 },
  medium: { ratio: 1, shadow: 1024, shadowEvery: 3, crowdEvery: 4, crowd: 1, fps: 0 },
  low: { ratio: .75, shadow: 0, shadowEvery: 0, crowdEvery: 0, crowd: .5, fps: 30 }
};
const ORDER = ['high', 'medium', 'low'];
let sun, quality = 'high', auto = true, onQuality = null, frame = 0, slow = { n: 0, ms: 0 };
function applyQuality(name) {
  quality = name; const q = QUALITY[name]; slow = { n: 0, ms: 0 };
  renderer.setPixelRatio(Math.min(q.ratio, devicePixelRatio * Math.min(1, q.ratio)));
  sun.castShadow = q.shadowEvery > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  crowd.show(q.crowd); renderer.shadowMap.needsUpdate = true; frameCamera();
  if (onQuality) onQuality(name, auto);
}
/* choice: 'auto' hoặc tên một mức; start: mức khởi đầu khi tự động. */
function setQuality(choice, start = 'high') { auto = choice === 'auto'; applyQuality(auto ? start : choice); }
/* Tự động: đo khoảng 2 giây một lần, dưới 42 hình/giây thì hạ một mức. Khung cách nhau quá xa là do tab bị ẩn, không tính. */
function watchSpeed(gap) {
  if (!auto || quality === 'low' || gap > 250 || document.hidden) return;
  slow.n++; slow.ms += gap;
  if (slow.ms < 2000) return;
  const fps = slow.n * 1000 / slow.ms; slow = { n: 0, ms: 0 };
  if (fps < 42) applyQuality(ORDER[ORDER.indexOf(quality) + 1]);
}

let last = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (!host.clientWidth || document.hidden) { last = now; return; }
  const q = QUALITY[quality];
  if (q.fps && now - last < 1000 / q.fps - 4) return;
  watchSpeed(now - last); frame++;
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  Object.values(dogs).forEach(d => {
    d.mixer.update(dt * (d.mode === d.run ? 1.6 : 1));
    const t = d.tween; if (!t) return;
    const k = Math.min(1, (performance.now() - t.t0) / t.ms);
    d.u = t.u0 + t.du * k; d.y = t.y0 + (t.y1 - t.y0) * k + Math.sin(Math.PI * k) * t.jump;
    if (k === 1) { d.tween = null; d.u = wrap(d.u); d.y = t.y1; }
    pose(d);
    if (k === 1) setTimeout(() => { if (!d.tween) rest(d); }, 90);
  });
  Object.values(dogs).forEach(d => { if (d.zzz && d.zzz.visible) d.zzz.position.set(0, d.back + .75 + Math.sin(now / 500) * .08, .5); });
  [...popG.children].forEach(s => {
    const k = (performance.now() - s.userData.t0) / 1300; s.position.y = 1.6 + k * 1.8; s.material.opacity = Math.min(1, 2.4 * (1 - k));
    if (k >= 1) { popG.remove(s); s.material.map.dispose(); s.material.dispose(); }
  });
  if (q.crowdEvery ? frame % q.crowdEvery === 0 : frame === 1) crowd.update(now, dt * Math.max(1, q.crowdEvery));
  table.update(now, dt);
  spotsG.children.forEach(s => { s.position.y = .13 + Math.sin(now / 220) * .03; });
  if (q.shadowEvery && frame % q.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
  controls.update(); renderer.render(scene, camera);
}

/* Chụp ảnh nền trong từ chính mô hình để dùng trên vé và hộp thoại. */
function shoot(list, w, h, from, look, fov = 28) {
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight('#fff', '#9BB07C', 2.4));
  const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(3, 5, 4); s.add(l); list.forEach(o => s.add(o));
  const c = new THREE.PerspectiveCamera(fov, w / h, .1, 100); c.position.set(...from); c.lookAt(...look);
  renderer.setSize(w, h, false); renderer.render(s, c);
  return renderer.domElement.toDataURL('image/png');
}
function shootPortraits() {
  Object.values(dogs).forEach(d => {
    d.root.position.set(0, 0, 0); d.root.rotation.y = Math.PI / 2 - .55;
    portraits[d.id] = shoot([d.root], 240, 190, [0, 1.2, 4.5], [0, d.back * .8, 0], 24);
  });
  const b = props.bone.clone(); b.rotation.set(.5, .5, 0); portraits.treat = shoot([b], 120, 120, [0, 1.2, 2.4], [0, 0, 0]);
  const mud = new THREE.Group(); [[0, 0, .6], [.4, .2, .34], [-.4, -.1, .36]].forEach(([x, z, r]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), mat('#6B452D', { roughness: .35 })); m.scale.y = .3; m.position.set(x, 0, z); mud.add(m); });
  portraits.mud = shoot([mud], 120, 120, [0, 1.6, 3], [0, 0, 0]);
  let y = 0;
  const pile = ['than', 'bong', 'man', 'reu', 'song', 'mochi', 'bap'].map((id, i) => { const d = dogs[id]; d.root.position.set(0, y, 0); d.root.rotation.y = Math.PI / 2 - .5 + (i % 2 ? .12 : -.12); y += d.step; d.pad.visible = i < 6; d.idle.stop(); (i < 6 ? d.low : d.idle).reset().play(); d.mixer.setTime(i < 6 ? 2 : .01); return d.root; });
  portraits.pile = shoot(pile, 760, 1100, [0, y * .55 + .6, 22], [0, y * .5 + .1, 0], 24);
  Object.values(dogs).forEach(d => { d.low.stop(); d.idle.reset().play(); d.mode = d.idle; d.pad.visible = false; });
}

/* antialias chỉ chọn được lúc mở trang, nên mức nhẹ tắt nó từ lần mở kế tiếp. */
async function init(el, handlers, { antialias = true } = {}) {
  host = el;
  renderer = new THREE.WebGLRenderer({ antialias, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color('#CFE8EE'); scene.fog = new THREE.Fog('#CFE8EE', 62, 135);
  camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8FB070', 1.9));
  sun = new THREE.DirectionalLight('#FFF3D6', 2.6); sun.position.set(-11, 26, 11); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 21, bottom: -19, near: 1, far: 70 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  scene.add(sun);

  await Promise.all([
    ...Object.keys(CAST).map(makeDog),
    ...Object.entries({ fence, pine, bush, bone }).map(async ([k, f]) => { const o = (await load(f)).scene; props[k] = fit(o, 1); }),
    ...Object.entries({ bucket: [bucket, 1.6, 'y'], bowl: [bowl, 2.1, 'x'] }).map(async ([k, [f, size, axis]]) => { const o = (await load(f)).scene; o.traverse(m => { if (m.isMesh) { m.material.side = THREE.DoubleSide; } }); props[k] = fit(o, size, axis); }),
    ...Object.entries({ stand, woman, cat, dogyellow, dogblack }).map(async ([k, f]) => { raw[k] = await load(f); })
  ]);
  shootPortraits();
  buildPark(); renderer.shadowMap.autoUpdate = false;
  [tilesG, spotsG, ballsG, popG] = [0, 0, 0, 0].map(() => { const g = new THREE.Group(); scene.add(g); return g; });
  crowd = makeCrowd({ scene, props, raw, fit, shadow });
  Object.values(dogs).forEach(d => { d.root.position.set(0, 0, 0); scene.add(d.root); });

  host.append(renderer.domElement);
  controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 7, maxDistance: 70, minPolarAngle: .15, maxPolarAngle: 1.35 });
  controls.addEventListener('start', () => { touched = true; });
  table = makeTable({
    scene, camera, canvas: renderer.domElement, host, controls, props, portraits, mat, shadow, textSprite, clearGroup: clear, makeTile, makeBall, spotsG, on: handlers,
    ids: Object.keys(CAST).filter(id => !CAST[id].rogue), colors: BALL
  });
  new ResizeObserver(frameCamera).observe(host);
  requestAnimationFrame(tick);
}

window.BarkyField = {
  init, setQuality, onQuality(fn) { onQuality = fn; }, place, enter, sleepers, popup, tiles, spots, balls, portraits,
  table: s => table.sync(s), release: () => table && table.release(), pour: (r, speed) => table.pour({ id: faceOf(r), value: r.value }, speed), takeCard: (id, ms) => table.takeCard(id, ms), cheer: x => crowd.cheer(x),
  resetView() { touched = false; frameCamera(); },
  _debug: () => ({ dogs, scene, camera, renderer, table, crowd, quality, auto, tick })
};
