/* Khán đài và khán giả. Mỗi loại khán giả được "đóng băng" một tư thế thành một lưới màu rồi vẽ bằng InstancedMesh cho nhẹ. */
import * as THREE from 'three';

const srgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
function reader(map) {
  const im = map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  return (u, v) => { const x = Math.min(c.width - 1, Math.floor((u - Math.floor(u)) * c.width)), y = Math.min(c.height - 1, Math.floor((v - Math.floor(v)) * c.height)), i = (y * c.width + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
}

/* yaw xoay mô hình nhìn về +Z; anchor = phần chiều cao nằm dưới mặt ghế. */
function bake(model, { height, yaw = 0, anchor = 0, recolor }) {
  model.updateMatrixWorld(true);
  const pos = [], col = [], v = new THREE.Vector3();
  model.traverse(m => {
    if (!m.isMesh) return;
    const a = m.geometry.attributes, idx = m.geometry.index, n = idx ? idx.count : a.position.count;
    const read = m.material.map && a.uv ? reader(m.material.map) : null;
    for (let i = 0; i < n; i += 3) {
      const t = [0, 1, 2].map(k => (idx ? idx.getX(i + k) : i + k));
      let c = m.material.color.clone();
      if (read) c.multiply(srgb(...read((a.uv.getX(t[0]) + a.uv.getX(t[1]) + a.uv.getX(t[2])) / 3, (a.uv.getY(t[0]) + a.uv.getY(t[1]) + a.uv.getY(t[2])) / 3)));
      if (recolor) c = recolor(c) || c;
      t.forEach(k => { m.getVertexPosition(k, v).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); });
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.rotateY(yaw); g.computeBoundingBox();
  const b = g.boundingBox, k = height / (b.max.y - b.min.y);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); g.translate(0, -anchor * height, 0);
  g.computeVertexNormals();
  return g;
}

/* Tìm các hàng ghế bằng cách dò từ trên xuống phần có màu ghế. */
function seatsOf(stand, width) {
  stand.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), rows = {}, down = new THREE.Vector3(0, -1, 0);
  for (let z = -4; z <= 4; z += .06) {
    ray.set(new THREE.Vector3(.13, 20, z), down);
    const h = ray.intersectObject(stand, true).find(x => /Blue|Red/.test(x.object.material.name) && x.face.normal.y > .5);
    if (h) (rows[Math.round(h.point.y / .3)] ||= []).push(h.point);
  }
  const out = [];
  Object.values(rows).forEach(r => {
    const y = Math.max(...r.map(p => p.y)), z = r.reduce((s, p) => s + p.z, 0) / r.length;
    for (let x = -width / 2 + .95; x < width / 2 - .8; x += .82) out.push(new THREE.Vector3(x, y, z));
  });
  return out;
}

export function makeCrowd({ scene, props, raw, fit, shadow }) {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const W = 6, seats = [];
  const put = (name, x, z, rot) => {
    const o = fit(raw[name].scene.clone(), W, 'x'); // hướng gốc của khán đài là −Z
    const local = seatsOf(o, W);
    // Khán đài một màu xám nhạt để mắt dồn vào đường đua.
    o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(/Blue|Red/.test(m.material.name) ? '#9DAFB3' : '#DAD9D0'); } });
    o.position.set(x, 0, z); o.rotation.y = rot; o.updateMatrixWorld(true); scene.add(shadow(o));
    local.forEach(p => { if (rnd() < .62) seats.push({ p: p.applyMatrix4(o.matrixWorld), yaw: rot + Math.PI }); });
  };
  put('stand', -6.4, -10.2, Math.PI); put('stand', 0, -10.2, Math.PI); put('stand', 6.4, -10.2, Math.PI);

  const woman = raw.woman.scene, mix = new THREE.AnimationMixer(woman);
  mix.clipAction(raw.woman.animations.find(a => /SitIdle/.test(a.name))).play(); mix.setTime(.5);
  const hsl = {};
  /* Ít màu, nhạt: ba kiểu áo cho người, ba tông lông cho thú. */
  const outfit = shirt => c => {
    c.getHSL(hsl, THREE.SRGBColorSpace);
    if (hsl.s < .2) return null;
    if (hsl.h > .5 && hsl.h < .72) return new THREE.Color('#8D979B');
    if ((hsl.h < .03 || hsl.h > .93) && hsl.s > .4) return new THREE.Color(shirt);
    if (hsl.h > .12 && hsl.h < .2) return new THREE.Color('#8B7B6B');
    return null;
  };
  const fur = tone => c => new THREE.Color(tone).lerp(c, .12);
  const human = { height: 1.35, anchor: .4 };
  const cat = raw.cat.scene, dogY = raw.dogyellow.scene, dogB = raw.dogblack.scene;
  const kinds = [
    ...['#F1ECDD', '#BFD0D2', '#D9C9AE'].map(o => ({ g: bake(woman, { ...human, recolor: outfit(o) }), w: 3 })),
    { g: bake(cat, { height: .85, yaw: -Math.PI / 2, recolor: fur('#A9A49A') }), w: 1 },
    { g: bake(dogY, { height: .85, yaw: Math.PI / 2, recolor: fur('#D2BE9A') }), w: 1 }, { g: bake(dogB, { height: .9, yaw: -Math.PI / 2, recolor: fur('#8F8880') }), w: 1 }
  ];
  const bag = kinds.flatMap((k, i) => Array(k.w).fill(i)), groups = kinds.map(() => []);
  // Xáo chỗ ngồi để khi mức nhẹ chỉ hiện một nửa, khán giả vẫn rải đều các khán đài.
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
  seats.forEach(s => groups[bag[Math.floor(rnd() * bag.length)]].push({ ...s, phase: rnd() * 6.28, rate: .8 + rnd() * .5, turn: (rnd() - .5) * .5 }));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const meshes = groups.map((list, i) => { const m = new THREE.InstancedMesh(kinds[i].g, material, Math.max(1, list.length)); m.count = list.length; m.frustumCulled = false; /* khán giả ở xa, không cần đổ bóng */ scene.add(m); return m; });

  let energy = 0; const o = new THREE.Object3D(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const update = (now, dt) => {
    energy = Math.max(0, energy - dt * .28);
    const e = calm.matches ? 0 : Math.min(1, energy), t = now / 1000;
    groups.forEach((list, i) => {
      list.forEach((s, k) => {
        o.position.copy(s.p); o.position.y += Math.abs(Math.sin(t * 6 * s.rate + s.phase)) * .38 * e;
        o.rotation.set(0, s.yaw + s.turn + Math.sin(t * s.rate + s.phase) * .12 * (calm.matches ? 0 : 1), Math.sin(t * 5 * s.rate + s.phase) * .12 * e);
        o.updateMatrix(); meshes[i].setMatrixAt(k, o.matrix);
      });
      meshes[i].instanceMatrix.needsUpdate = true;
    });
  };
  update(0, 0);
  const show = part => meshes.forEach((m, i) => { m.count = Math.ceil(groups[i].length * part); });
  return { update, show, cheer: x => { energy = Math.max(energy, x); }, size: seats.length };
}
