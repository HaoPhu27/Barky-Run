/* Các vật thể cầm nắm được: xô bóng, bát, thẻ vé, tấm đặt đường, phiếu dự đoán. Không biết luật: chỉ báo ý định qua `on`. */
import * as THREE from 'three';

const INK = '#2B2A33', FONT = '"Baloo 2","Nunito","Segoe UI",sans-serif';
const S = 1.15; // cỡ các món ở hàng trước, cho dễ cầm trên sân rộng
const HOME = new THREE.Vector3(-4, 0, .35), BOWL = new THREE.Vector3(.5, 0, .35), POUR = new THREE.Vector3(-1.15, 1.35, .35);
const BINS = { winner: new THREE.Vector3(6.1, .1, 7.9), loser: new THREE.Vector3(9.1, .1, 7.9) };
const TILE_HOME = { treat: new THREE.Vector3(-9.8, .1, 8.6), mud: new THREE.Vector3(-7.7, .1, 8.6) };
const wood = '#B97B45';

export function makeTable({ scene, camera, canvas, host, controls, props, ids, colors, portraits, mat, shadow, textSprite, clearGroup, makeTile, makeBall, spotsG, on }) {
  const tweens = new Set(), pickables = [];
  /* Chạy theo khung hình, nhưng luôn kết thúc đúng giờ kể cả khi tab bị ẩn. */
  const tween = (ms, fn) => new Promise(done => {
    const t = { t0: performance.now(), ms: Math.max(1, ms), fn }; tweens.add(t);
    setTimeout(() => { if (tweens.delete(t)) fn(1); done(); }, ms);
  });
  const ease = k => k * k * (3 - 2 * k);
  const pickable = (o, kind, id) => { o.userData.pick = { kind, id, o }; pickables.push(o); return o; };
  const plank = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .1, d), mat(wood)); m.position.set(x, .05, z); scene.add(shadow(m)); };
  plank(-8.75, 8.85, 4.4, 3); plank(-1.1, 8.85, 10.3, 3.2); plank(7.6, 8.85, 6.5, 3.8); plank(.5, -1.15, 4.6, .9);
  const label = (text, x, y, z, height = .42) => { const s = textSprite(text, { height }); s.position.set(x, y, z); scene.add(s); return s; };

  /* ---- Xô và bát ---- */
  const bucket = new THREE.Group(), inside = new THREE.Group();
  bucket.add(shadow(props.bucket.clone()), inside); bucket.position.copy(HOME); scene.add(bucket); pickable(bucket, 'roll');
  const bowl = shadow(props.bowl.clone()); bowl.position.copy(BOWL); scene.add(bowl);
  let tilt = 0, held = false, primed = false, sway = 0;
  const setTilt = k => { tilt = k; bucket.rotation.set(0, 0, -2.05 * ease(k) + sway); };
  let diceKey = '';
  function fillBucket(dice) {
    const key = dice.join(); if (key === diceKey) return; diceKey = key;
    clearGroup(inside);
    dice.forEach((id, i) => { const b = makeBall(id, null, .23), a = i / 6 * 6.283; b.position.set(i === 5 ? 0 : Math.cos(a) * .3, .86 + (i === 5 ? .16 : 0), i === 5 ? 0 : Math.sin(a) * .3); inside.add(b); });
  }
  async function moveBucket(to, tiltTo, ms) {
    const p0 = bucket.position.clone(), k0 = tilt;
    await tween(ms, k => { bucket.position.lerpVectors(p0, to, ease(k)); if (tiltTo) bucket.position.y += Math.sin(Math.PI * k) * .5; sway *= .8; setTilt(k0 + (tiltTo - k0) * k); });
    sway = 0; setTilt(tiltTo);
  }
  /* Diễn một lần đổ: người chơi đã nghiêng xô thì đổ luôn, nếu không xô tự bay tới. */
  async function pour(roll, speed) {
    held = false;
    if (!primed) await moveBucket(POUR, 1, 520 / speed);
    primed = false;
    const b = makeBall(roll.id, roll.value, .34); scene.add(b);
    const from = new THREE.Vector3(POUR.x + .85, POUR.y + .15, POUR.z), to = new THREE.Vector3(BOWL.x + .1, .5, BOWL.z);
    await tween(900 / speed, k => {
      const f = Math.min(1, k / .35); b.position.lerpVectors(from, to, f);
      if (k < .35) b.position.y += Math.sin(Math.PI * f) * .45;
      else { const q = (k - .35) / .65; b.position.y += Math.abs(Math.sin(q * Math.PI * 3)) * .9 * (1 - q) ** 1.6; b.position.x += Math.sin(q * 9) * .3 * (1 - q); b.position.z += Math.cos(q * 7) * .3 * (1 - q); }
    });
    moveBucket(HOME, 0, 420 / speed);
    await tween(420 / speed, () => {});
    clearGroup(b); scene.remove(b);
  }

  /* Người chơi đã nghiêng xô nhưng nước đi bị từ chối: trả xô về chỗ. */
  function release() { if (primed || (tilt > 0 && !held)) { primed = false; moveBucket(HOME, 0, 260); } }

  /* ---- Thẻ vé ---- */
  const cards = {}, images = {};
  ids.forEach((id, i) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 344;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const g = new THREE.Group(), side = mat('#F3E9CF');
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 2.02), [side, side, mat('#fff', { map }), side, side, side]);
    // Mặt trên một nhóm, năm mặt còn lại gộp quanh nó: 3 lệnh vẽ thay vì 6.
    deck.geometry.clearGroups(); deck.geometry.addGroup(0, 12, 0); deck.geometry.addGroup(12, 6, 2); deck.geometry.addGroup(18, 18, 0);
    g.add(deck); g.position.set(-5.06 + i * 1.98, .12, 8.85); g.scale.setScalar(S); g.rotation.x = .16; scene.add(shadow(g)); pickable(g, 'ticket', id);
    images[id] = new Image(); images[id].onload = () => { cards[id].key = ''; if (last) sync(last); }; 
    cards[id] = { g, deck, c, map, key: '', lift: 0 };
    images[id].src = portraits[id];
  });
  function drawCard(id, t) {
    const k = cards[id], key = [t.value, t.left, t.name, t.line, images[id].complete].join('|'); if (k.key === key) return; k.key = key;
    const x = k.c.getContext('2d'); x.fillStyle = '#FBFCF5'; x.fillRect(0, 0, 256, 344); x.fillStyle = colors[id]; x.fillRect(0, 0, 256, 58);
    x.textAlign = 'center'; x.fillStyle = id === 'bap' ? INK : '#fff'; x.font = `800 38px ${FONT}`; x.fillText(t.name, 128, 43);
    x.globalAlpha = t.left ? 1 : .35; if (images[id].complete && images[id].naturalWidth) x.drawImage(images[id], 28, 60, 200, 158); x.globalAlpha = 1;
    x.fillStyle = INK; x.font = `900 ${t.left ? 88 : 44}px ${FONT}`; x.fillText(t.left ? t.value : 'Hết vé', 128, 288); x.font = `700 28px ${FONT}`; x.fillText(t.line, 128, 330);
    x.strokeStyle = INK; x.lineWidth = 6; x.strokeRect(3, 3, 250, 338); k.map.needsUpdate = true;
    const h = Math.max(.04, t.left * .075); k.deck.scale.y = h; k.deck.position.y = h / 2;
  }
  function takeCard(id, ms) {
    const src = cards[id].deck, m = new THREE.Mesh(src.geometry, src.material); m.scale.y = .05; scene.add(m);
    const p = cards[id].g.position;
    tween(ms, k => { m.position.set(p.x, .4 + k * 3.2, p.z - k * .6); m.rotation.x = .16 + k * .7; m.scale.set(S * (1 - k * .7), .05, S * (1 - k * .7)); }).then(() => scene.remove(m));
  }

  /* ---- Tấm đặt đường ---- */
  const tokens = {};
  ['treat', 'mud'].forEach(side => { const g = makeTile(side); g.position.copy(TILE_HOME[side]); g.scale.setScalar(S); scene.add(shadow(g)); tokens[side] = pickable(g, 'tile', side); });
  label('Tiến 1 ô', -9.8, .35, 9.9, .5); label('Lùi 1 ô', -7.7, .35, 9.9, .5);

  /* ---- Phiếu dự đoán ---- */
  const bins = {}, binLabels = new THREE.Group(); scene.add(binLabels);
  [['winner', '#F2B134'], ['loser', '#8C93A3']].forEach(([k, color]) => {
    const g = props.bucket.clone(); g.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); if (/^02/.test(m.material.name)) m.material.color.set(color); } });
    g.position.copy(BINS[k]); scene.add(shadow(g)); bins[k] = pickable(g, 'bin', k);
  });
  const chips = {};
  ids.forEach((id, i) => {
    const map = new THREE.TextureLoader().load(portraits[id]); map.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(), base = new THREE.Mesh(new THREE.CylinderGeometry(.44, .44, .12, 28), mat(colors[id])); base.position.y = .06;
    const inner = new THREE.Mesh(new THREE.CircleGeometry(.36, 28), mat('#FBFCF5')); inner.rotation.x = -Math.PI / 2; inner.position.y = .125;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.7, .55), new THREE.MeshBasicMaterial({ map, transparent: true })); face.rotation.x = -Math.PI / 2; face.position.y = .13;
    g.add(base, inner, face); g.userData.home = new THREE.Vector3(5.2 + i * 1.18, .1, 10.05); g.position.copy(g.userData.home); g.scale.setScalar(S); scene.add(shadow(g)); chips[id] = pickable(g, 'bet', id);
  });

  /* ---- Đồng bộ ---- */
  let last = null, can = {}, chosen = null;
  function sync(s) {
    last = s; can = s.can; ids.forEach(id => drawCard(id, s.tickets[id])); if (!primed) fillBucket(s.dice);
    ids.forEach(id => { chips[id].visible = s.hand.includes(id); if (!drag || drag.o !== chips[id]) chips[id].position.copy(chips[id].userData.home); });
    if (!can.bet) chosen = null;
    clearGroup(binLabels);
    [['winner', 'Về nhất'], ['loser', 'Về bét']].forEach(([k, t]) => { const l = textSprite(`${t}: ${s.bets[k]}`, { height: .52 }); l.position.copy(BINS[k]).setY(2); binLabels.add(l); });
  }
  const allowed = p => p.kind === 'roll' ? can.roll : p.kind === 'ticket' ? can.tickets && can.tickets.includes(p.id) : p.kind === 'tile' ? can.tile : p.kind === 'bet' ? can.bet && chips[p.id].visible : p.kind === 'bin' ? !!chosen : true;

  /* ---- Con trỏ ---- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  const aim = e => { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, camera); };
  const onPlane = (e, y) => { aim(e); plane.constant = -y; return ray.ray.intersectPlane(plane, hitP); };
  function pick(e) {
    aim(e);
    const h = ray.intersectObjects([...pickables.filter(o => o.visible), ...spotsG.children], true).find(x => !x.object.isSprite); if (!h) return null;
    let o = h.object; while (o && !o.userData.pick && o.userData.space === undefined) o = o.parent;
    const p = o && (o.userData.pick || { kind: 'spot', id: o.userData.space, o }); return p && allowed(p) ? p : null;
  }
  let drag = null, hover = null;
  const overBowl = p => Math.hypot(p.x - BOWL.x, p.z - BOWL.z) < 1.9;
  const nearest = (p, limit) => { let best = null, d = limit; spotsG.children.forEach(s => { const q = Math.hypot(s.position.x - p.x, s.position.z - p.z); if (q < d) { d = q; best = s.userData.space; } }); return best; };
  const nearBin = p => Object.keys(BINS).find(k => Math.hypot(BINS[k].x - p.x, BINS[k].z - p.z) < 1.55);

  host.addEventListener('pointerdown', e => {
    if (e.target !== canvas || e.button) return;
    const p = pick(e); if (!p) return;
    controls.enabled = false; canvas.setPointerCapture(e.pointerId);
    drag = { ...p, x: e.clientX, y: e.clientY, moved: false, at: new THREE.Vector3().copy(p.o.position) };
    if (p.kind === 'tile') on.tileStart(p.id);
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (!drag) { hover = pick(e); canvas.style.cursor = hover ? (['roll', 'tile', 'bet'].includes(hover.kind) ? 'grab' : 'pointer') : ''; return; }
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
    drag.moved = true; canvas.style.cursor = 'grabbing';
    if (drag.kind === 'roll') {
      const p = onPlane(e, 1.1); if (!p || primed) return; held = true;
      const x = THREE.MathUtils.clamp(p.x, -8, 4), z = THREE.MathUtils.clamp(p.z, -3, 3.5); sway = THREE.MathUtils.clamp(sway + (x - drag.at.x) * -.35, -.5, .5); drag.at.set(x, .8, z);
    } else if (drag.kind === 'tile' || drag.kind === 'bet') { const p = onPlane(e, .6); if (p) { drag.at.set(p.x, .6, p.z); drag.o.position.copy(drag.at); } }
  });
  const drop = cancelled => {
    if (!drag) return; const d = drag; drag = null; controls.enabled = true; canvas.style.cursor = '';
    if (d.kind === 'roll') { held = false; if (primed) return; if (!cancelled && (!d.moved || overBowl(d.at)) && on.roll()) return; moveBucket(HOME, 0, 260); return; }
    if (d.kind === 'tile') {
      const s = d.moved && !cancelled ? nearest(d.at, 1.15) : null; d.o.position.copy(TILE_HOME[d.id]);
      if (s) on.tileDrop(s, d.id); else if (d.moved || cancelled) on.tileCancel(); return;
    }
    if (d.kind === 'bet') {
      const b = d.moved && !cancelled ? nearBin(d.at) : null; d.o.position.copy(d.o.userData.home);
      if (b) { chosen = null; on.bet(b, d.id); } else chosen = d.moved ? null : d.id; return;
    }
    if (cancelled || d.moved) return;
    if (d.kind === 'ticket') on.ticket(d.id);
    if (d.kind === 'spot') on.tileDrop(d.id);
    if (d.kind === 'bin' && chosen) { const id = chosen; chosen = null; on.bet(d.id, id); }
  };
  canvas.addEventListener('pointerup', () => drop(false)); canvas.addEventListener('pointercancel', () => drop(true));

  function update(now, dt) {
    tweens.forEach(t => { const k = Math.min(1, (performance.now() - t.t0) / t.ms); if (k < 1) t.fn(k); });
    if (held && !primed) {
      const near = overBowl(drag.at);
      bucket.position.lerp(near ? POUR : drag.at, Math.min(1, dt * 14)); sway *= .9; setTilt(THREE.MathUtils.clamp(tilt + (near ? 2.4 : -4) * dt, 0, 1));
      inside.children.forEach((b, i) => { b.rotation.x += sway * .3 * (i + 1); });
      if (tilt >= 1) { held = false; primed = true; if (!on.roll()) { primed = false; moveBucket(HOME, 0, 260); } }
    }
    ids.forEach(id => { const k = cards[id], up = hover && hover.o === k.g && can.tickets && can.tickets.includes(id) ? .28 : 0; k.lift += (up - k.lift) * Math.min(1, dt * 12); k.g.position.y = .12 + k.lift; if (chosen === id && !drag) chips[id].position.y = .35 + Math.sin(now / 180) * .08; });
    Object.values(bins).forEach(b => { const s = chosen || (drag && drag.kind === 'bet') ? 1 + Math.sin(now / 160) * .05 : 1; b.scale.setScalar(s * S); });
    if (!held && !primed && tilt === 0) bucket.scale.setScalar(can.roll ? 1 + Math.sin(now / 300) * .02 : 1);
  }
  return { sync, update, pour, release, takeCard, _where: { HOME, BOWL, BINS, TILE_HOME, cards, chips } };
}
