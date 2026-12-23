(() => {
  const localHosts = ['localhost', '127.0.0.1', '::1'];
  const editor = document.getElementById('editor');
  if (!localHosts.includes(location.hostname)) { document.getElementById('accessDenied').classList.remove('hidden'); return; }
  editor.classList.remove('hidden');
  const key = 'inventoryOpenWorldCustomMobsV1';
  const $ = id => document.getElementById(id);
  const canvas = $('preview');
  const ctx = canvas.getContext('2d');
  const state = { mobs: readMobs(), active: 0, element: 0, attack: 0, images: new Map(), started: performance.now(), sceneTest: null, dragging: '' };
  const status = message => { $('status').textContent = message; };
  const num = (id, fallback) => Number($(id).value) || fallback;
  function readMobs() { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } }
  function current() { return state.mobs[state.active]; }
  function makeMob() { return { id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: 'new creature', realm: 'any', health: 60, speed: 35, damage: 8, size: 22, elements: [], attacks: [], combatScene: { player: { x: .76, y: .64 }, mob: { x: .27, y: .5 } } }; }
  function renderMobOptions() { const select = $('mobSelect'); select.replaceChildren(...state.mobs.map((mob, i) => new Option(mob.name || `mob ${i + 1}`, String(i)))); if (!state.mobs.length) select.add(new Option('no saved mobs', '')); select.value = String(state.active); }
  function setMobForm() { const mob = current(); state.sceneTest = null; renderMobOptions(); for (const [id, value] of [['mobName', mob?.name], ['mobRealm', mob?.realm], ['mobHealth', mob?.health], ['mobSpeed', mob?.speed], ['mobDamage', mob?.damage], ['mobSize', mob?.size]]) $(id).value = value ?? ''; if (mob) { mob.attacks = Array.isArray(mob.attacks) ? mob.attacks : []; mob.combatScene ||= {}; mob.combatScene.player ||= { x: .76, y: .64 }; mob.combatScene.mob ||= { x: .27, y: .5 }; } state.element = Math.min(state.element, Math.max(0, (mob?.elements.length || 1) - 1)); state.attack = Math.min(state.attack, Math.max(0, (mob?.attacks.length || 1) - 1)); renderElements(); renderAttacks(); drawPreview(); drawAttackScene(); }
  function saveToStorage(message = 'saved locally') { try { localStorage.setItem(key, JSON.stringify(state.mobs)); status(message); renderMobOptions(); } catch { status('could not save, an uploaded image may be too large for browser storage'); } }
  function readMobForm() { const mob = current(); if (!mob) return; mob.name = $('mobName').value.trim() || 'unnamed creature'; mob.realm = $('mobRealm').value; mob.health = Math.max(1, num('mobHealth', 60)); mob.speed = Math.max(1, num('mobSpeed', 35)); mob.damage = Math.max(0, num('mobDamage', 8)); mob.size = Math.max(8, num('mobSize', 22)); }
  function renderElements() {
    const list = $('elementList'); list.replaceChildren(); const mob = current();
    if (!mob) { $('elementFields').classList.add('hidden'); return; }
    mob.elements.forEach((el, i) => { const button = document.createElement('button'); button.textContent = `${i + 1} · ${el.name || el.type}`; button.classList.toggle('selected', i === state.element); button.onclick = () => { state.element = i; renderElements(); }; list.append(button); });
    const el = mob.elements[state.element]; $('elementFields').classList.toggle('hidden', !el); if (!el) return;
    const anim = el.animation || (el.animation = { state: 'idle', motion: 'keyframe', fromRotation: 0, toRotation: 0, fromY: 0, toY: 0, fromScale: 1, toScale: 1, duration: 1, loop: true, orbitRadius: 42, orbitSpeed: 1.5 });
    for (const [id, value] of [['elName', el.name], ['elType', el.type], ['elX', el.x], ['elY', el.y], ['elW', el.width], ['elH', el.height], ['elRotation', el.rotation], ['elColor', el.color], ['animMotion', anim.motion || 'keyframe'], ['orbitRadius', anim.orbitRadius ?? 42], ['orbitSpeed', anim.orbitSpeed ?? 1.5], ['orbitSpin', String(anim.orbitSpin !== false)], ['animState', anim.state], ['animFromRot', anim.fromRotation], ['animToRot', anim.toRotation], ['animFromY', anim.fromY], ['animToY', anim.toY], ['animFromScale', anim.fromScale], ['animToScale', anim.toScale], ['animDuration', anim.duration], ['animLoop', String(anim.loop !== false)]]) $(id).value = value ?? '';
  }
  function updateElement() {
    const el = current()?.elements[state.element]; if (!el) return;
    Object.assign(el, { name: $('elName').value, type: $('elType').value, x: num('elX', 0), y: num('elY', 0), width: num('elW', 32), height: num('elH', 32), rotation: num('elRotation', 0), color: $('elColor').value });
    el.animation = { state: $('animState').value, motion: $('animMotion').value, orbitRadius: num('orbitRadius', 42), orbitSpeed: num('orbitSpeed', 1.5), orbitSpin: $('orbitSpin').value === 'true', fromRotation: num('animFromRot', 0), toRotation: num('animToRot', 0), fromY: num('animFromY', 0), toY: num('animToY', 0), fromScale: num('animFromScale', 1), toScale: num('animToScale', 1), duration: Math.max(.1, num('animDuration', 1)), loop: $('animLoop').value === 'true' };
    renderElements(); drawPreview();
  }
  function addElement(type, src = '') { const mob = current(); if (!mob) return; mob.elements.push({ id: `part-${Date.now()}`, name: type === 'image' ? 'image part' : `${type} part`, type, src, x: 0, y: 0, width: type === 'circle' ? 30 : 38, height: 38, rotation: 0, color: '#46d8df', animation: { state: 'idle', motion: 'keyframe', fromRotation: -4, toRotation: 4, fromY: 0, toY: -3, fromScale: 1, toScale: 1.08, duration: 1, loop: true, orbitRadius: 42, orbitSpeed: 1.5 } }); state.element = mob.elements.length - 1; renderElements(); drawPreview(); }
  function drawShape(el, width, height) {
    const w = width, h = height;
    if (el.type === 'circle' || el.type === 'ellipse') { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (el.type === 'triangle' || el.type === 'diamond' || el.type === 'hexagon' || el.type === 'star') {
      const points = el.type === 'triangle' ? 3 : el.type === 'diamond' ? 4 : el.type === 'hexagon' ? 6 : 10;
      ctx.beginPath();
      for (let i = 0; i < points; i += 1) { const angle = -Math.PI / 2 + i * Math.PI * 2 / points; const radius = el.type === 'star' && i % 2 ? .42 : 1; const px = Math.cos(angle) * w / 2 * radius, py = Math.sin(angle) * h / 2 * radius; if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill();
    } else if (el.type === 'ring') { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.lineWidth = Math.max(2, Math.min(w, h) * .14); ctx.strokeStyle = el.color || '#46d8df'; ctx.stroke(); }
    else if (el.type === 'line') { ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.lineWidth = Math.max(2, h * .16); ctx.lineCap = 'round'; ctx.strokeStyle = el.color || '#46d8df'; ctx.stroke(); }
    else if (el.type === 'cross') { ctx.fillRect(-w * .16, -h / 2, w * .32, h); ctx.fillRect(-w / 2, -h * .16, w, h * .32); }
    else ctx.fillRect(-w / 2, -h / 2, w, h);
  }
  function drawElement(el, x, y, phase, time) {
    const anim = el.animation || {}; const elapsed = time / 1000; const duration = Math.max(.1, Number(anim.duration) || 1); const progress = anim.loop === false ? Math.min(1, elapsed / duration) : (elapsed / duration) % 1; const wave = (1 - Math.cos(progress * Math.PI * 2)) / 2; const activePhase = anim.state === phase || anim.state === 'idle' && phase === 'idle'; const orbit = anim.motion === 'orbit'; const angle = elapsed * (Number(anim.orbitSpeed) || 1.5) + (Number(el.rotation) || 0) * Math.PI / 180; const radius = Math.max(0, Number(anim.orbitRadius) || 0); const orbitX = orbit ? Math.cos(angle) * radius : 0; const orbitY = orbit ? Math.sin(angle) * radius : 0; const orbitRotation = orbit && anim.orbitSpin !== false ? angle * 180 / Math.PI : 0; const rotation = (Number(el.rotation) || 0) + orbitRotation + (activePhase ? ((Number(anim.fromRotation) || 0) + ((Number(anim.toRotation) || 0) - (Number(anim.fromRotation) || 0)) * wave) : 0); const offsetY = orbitY + (activePhase ? (Number(anim.fromY) || 0) + ((Number(anim.toY) || 0) - (Number(anim.fromY) || 0)) * wave : 0); const scale = activePhase ? (Number(anim.fromScale) || 1) + ((Number(anim.toScale) || 1) - (Number(anim.fromScale) || 1)) * wave : 1; ctx.save(); ctx.translate(x + (Number(el.x) || 0) + orbitX, y + (Number(el.y) || 0) + offsetY); ctx.rotate(rotation * Math.PI / 180); ctx.scale(scale, scale); const w = Number(el.width) || 32, h = Number(el.height) || 32; ctx.fillStyle = el.color || '#46d8df'; if (el.type === 'image' && el.src) { let image = state.images.get(el.src); if (!image) { image = new Image(); image.onload = drawPreview; image.src = el.src; state.images.set(el.src, image); } if (image.complete && image.naturalWidth) ctx.drawImage(image, -w / 2, -h / 2, w, h); } else drawShape(el, w, h); ctx.restore();
  }
  function drawPreview() { if (!ctx) return; ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#0d121b'; ctx.fillRect(0, 0, canvas.width, canvas.height); const mob = current(); if (!mob) return; ctx.fillStyle = '#03050a99'; ctx.beginPath(); ctx.ellipse(220, 224, 78, 22, 0, 0, Math.PI * 2); ctx.fill(); if (!mob.elements.length) { ctx.fillStyle = '#43cad0'; ctx.beginPath(); ctx.arc(220, 180, Number(mob.size) || 22, 0, Math.PI * 2); ctx.fill(); } const phase = $('animState')?.value || 'idle'; mob.elements.forEach(el => drawElement(el, 220, 180, phase, performance.now() - state.started)); }

  const sceneCanvas = $('attackScene');
  const sceneCtx = sceneCanvas.getContext('2d');
  function currentAttack() { return current()?.attacks?.[state.attack]; }
  function renderAttacks() {
    const mob = current(); const list = $('attackList'); list.replaceChildren();
    if (!mob) return;
    mob.attacks ||= [];
    mob.attacks.forEach((attack, index) => { const button = document.createElement('button'); button.textContent = `${index + 1} · ${attack.name || attack.type}`; button.classList.toggle('selected', index === state.attack); button.onclick = () => { readAttackForm(); state.attack = index; renderAttacks(); drawAttackScene(); }; list.append(button); });
    const attack = currentAttack(); $('attackFields').classList.toggle('hidden', !attack);
    if (attack) {
      for (const [id, value] of [['attackName', attack.name], ['attackType', attack.type], ['attackCooldown', attack.cooldown], ['attackDamage', attack.damage], ['attackRange', attack.range], ['attackRadius', attack.impactRadius ?? 112], ['attackSpeed', attack.speed], ['attackRepeats', attack.repeats]]) $(id).value = value ?? '';
      renderAttackElements(attack);
    } else $('attackElements').replaceChildren();
  }
  function renderAttackElements(attack) {
    const holder = $('attackElements'); holder.replaceChildren();
    const orbiting = current()?.elements.filter(element => element.animation?.motion === 'orbit') || [];
    if (!orbiting.length) { holder.textContent = 'add an orbiting image or shape part to use the returning throw attack'; return; }
    const chosen = Array.isArray(attack.elementIds) ? attack.elementIds : orbiting.map(element => element.id);
    orbiting.forEach(element => { const label = document.createElement('label'); const input = document.createElement('input'); input.type = 'checkbox'; input.value = element.id; input.checked = chosen.includes(element.id); input.onchange = readAttackForm; label.append(input, document.createTextNode(element.name || element.type)); holder.append(label); });
  }
  function readAttackForm() {
    const attack = currentAttack(); if (!attack) return;
    attack.name = $('attackName').value.trim() || 'mob attack'; attack.type = $('attackType').value;
    attack.cooldown = Math.max(.2, Number($('attackCooldown').value) || 3); attack.damage = Math.max(0, Number($('attackDamage').value) || 0);
    attack.range = Math.max(40, Number($('attackRange').value) || 350); attack.impactRadius = Math.max(20, Number($('attackRadius').value) || 112); attack.speed = Math.max(20, Number($('attackSpeed').value) || 280);
    attack.repeats = Math.max(1, Math.min(12, Math.floor(Number($('attackRepeats').value) || 1)));
    attack.elementIds = Array.from($('attackElements').querySelectorAll('input:checked'), input => input.value);
    renderAttacks(); drawAttackScene();
  }
  function scenePosition(actor) { const mob = current(); mob.combatScene ||= { player: { x: .76, y: .64 }, mob: { x: .27, y: .5 } }; return mob.combatScene[actor]; }
  function drawSceneActor(actor, name, color, size) {
    const pos = scenePosition(actor); const x = 30 + pos.x * (sceneCanvas.width - 60), y = 28 + pos.y * (sceneCanvas.height - 56);
    sceneCtx.fillStyle = `${color}44`; sceneCtx.beginPath(); sceneCtx.arc(x, y, size + 8, 0, Math.PI * 2); sceneCtx.fill();
    sceneCtx.fillStyle = color; sceneCtx.beginPath(); sceneCtx.arc(x, y, size, 0, Math.PI * 2); sceneCtx.fill();
    if (actor === 'mob') drawSceneMobParts(x, y);
    sceneCtx.fillStyle = '#f4fbff'; sceneCtx.font = 'bold 12px system-ui'; sceneCtx.textAlign = 'center'; sceneCtx.fillText(name, x, y + size + 18);
    return { x, y };
  }
  function drawSceneMobParts(x, y) {
    const mob = current(); if (!mob?.elements.length) return;
    const elapsed = (performance.now() - state.started) / 1000;
    mob.elements.forEach(element => {
      const animation = element.animation || {}; const orbit = animation.motion === 'orbit'; const angle = elapsed * (Number(animation.orbitSpeed) || 1.5); const radius = Math.max(0, Number(animation.orbitRadius) || 0);
      const px = x + (Number(element.x) || 0) + (orbit ? Math.cos(angle) * radius : 0); const py = y + (Number(element.y) || 0) + (orbit ? Math.sin(angle) * radius : 0);
      const width = Math.max(4, Math.min(80, Number(element.width) || 24)); const height = Math.max(4, Math.min(80, Number(element.height) || 24));
      sceneCtx.save(); sceneCtx.translate(px, py); sceneCtx.rotate(((Number(element.rotation) || 0) + (orbit && animation.orbitSpin !== false ? angle * 180 / Math.PI : 0)) * Math.PI / 180); sceneCtx.fillStyle = element.color || '#62d9df';
      if (element.type === 'image' && element.src) { let image = state.images.get(element.src); if (!image) { image = new Image(); image.onload = drawAttackScene; image.src = element.src; state.images.set(element.src, image); } if (image.complete && image.naturalWidth) sceneCtx.drawImage(image, -width / 2, -height / 2, width, height); }
      else if (element.type === 'circle' || element.type === 'ellipse' || element.type === 'ring') { sceneCtx.beginPath(); sceneCtx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2); if (element.type === 'ring') { sceneCtx.strokeStyle = element.color; sceneCtx.lineWidth = 3; sceneCtx.stroke(); } else sceneCtx.fill(); }
      else if (['triangle', 'diamond', 'star', 'hexagon'].includes(element.type)) { const points = element.type === 'triangle' ? 3 : element.type === 'diamond' ? 4 : element.type === 'hexagon' ? 6 : 10; sceneCtx.beginPath(); for (let i = 0; i < points; i += 1) { const a = -Math.PI / 2 + i * Math.PI * 2 / points, scale = element.type === 'star' && i % 2 ? .42 : 1; const xx = Math.cos(a) * width / 2 * scale, yy = Math.sin(a) * height / 2 * scale; if (!i) sceneCtx.moveTo(xx, yy); else sceneCtx.lineTo(xx, yy); } sceneCtx.closePath(); sceneCtx.fill(); }
      else if (element.type === 'line') { sceneCtx.beginPath(); sceneCtx.moveTo(-width / 2, 0); sceneCtx.lineTo(width / 2, 0); sceneCtx.lineWidth = 3; sceneCtx.strokeStyle = element.color; sceneCtx.stroke(); }
      else sceneCtx.fillRect(-width / 2, -height / 2, width, height);
      sceneCtx.restore();
    });
  }
  function drawAttackScene() {
    if (!sceneCtx) return;
    const mob = current(); sceneCtx.clearRect(0, 0, sceneCanvas.width, sceneCanvas.height); sceneCtx.fillStyle = '#0a1119'; sceneCtx.fillRect(0, 0, sceneCanvas.width, sceneCanvas.height);
    sceneCtx.strokeStyle = '#223140'; sceneCtx.lineWidth = 1; for (let x = 20; x < sceneCanvas.width; x += 28) { sceneCtx.beginPath(); sceneCtx.moveTo(x, 0); sceneCtx.lineTo(x, sceneCanvas.height); sceneCtx.stroke(); } for (let y = 20; y < sceneCanvas.height; y += 28) { sceneCtx.beginPath(); sceneCtx.moveTo(0, y); sceneCtx.lineTo(sceneCanvas.width, y); sceneCtx.stroke(); }
    if (!mob) return;
    const player = drawSceneActor('player', 'player', '#78d8ff', 13);
    let enemy = drawSceneActor('mob', mob.name || 'mob', '#c17aff', 18);
    const attack = state.sceneTest?.attack || currentAttack();
    if (state.sceneTest && attack) {
      const elapsed = (performance.now() - state.sceneTest.started) / 1000;
      const dist = Math.hypot(player.x - enemy.x, player.y - enemy.y) || 1;
      const travel = dist / Math.max(60, Number(attack.speed) || 280);
      const total = Math.max(.4, travel * 2 + .25);
      const cycle = elapsed % total; const repeat = Math.floor(elapsed / total);
      if (repeat >= Math.max(1, Number(attack.repeats) || 1)) state.sceneTest = null;
      else if (attack.type === 'charge') {
        const outward = cycle < travel ? cycle / travel : Math.max(0, 1 - (cycle - travel) / travel);
        enemy = { x: enemy.x + (player.x - enemy.x) * outward, y: enemy.y + (player.y - enemy.y) * outward };
        drawSceneActorAt('mob', mob.name || 'mob', '#c17aff', 18, enemy.x, enemy.y);
      } else if (attack.type === 'pulse') {
        const radius = Math.min(130, (cycle / total) * 130);
        sceneCtx.strokeStyle = '#d68aff'; sceneCtx.lineWidth = 4; sceneCtx.beginPath(); sceneCtx.arc(enemy.x, enemy.y, radius, 0, Math.PI * 2); sceneCtx.stroke();
      } else {
        const selected = attack.type === 'orbit-throw' ? (mob.elements || []).filter(element => element.animation?.motion === 'orbit' && (!Array.isArray(attack.elementIds) || attack.elementIds.includes(element.id))) : [{ color: '#7ef4ff', width: 16, height: 16 }];
        selected.forEach((element, index) => {
          const phase = Math.max(0, Math.min(1, cycle / Math.max(.2, travel * 2)));
          const outward = phase < .5 ? phase * 2 : (1 - phase) * 2;
          const orbitAngle = elapsed * (Number(element.animation?.orbitSpeed) || 1.5) + index * Math.PI * 2 / Math.max(1, selected.length);
          const start = attack.type === 'orbit-throw' ? { x: enemy.x + Math.cos(orbitAngle) * (Number(element.animation?.orbitRadius) || 36), y: enemy.y + Math.sin(orbitAngle) * (Number(element.animation?.orbitRadius) || 36) } : enemy;
          const x = start.x + (player.x - start.x) * outward, y = start.y + (player.y - start.y) * outward;
          sceneCtx.fillStyle = element.color || '#7ef4ff'; sceneCtx.shadowColor = sceneCtx.fillStyle; sceneCtx.shadowBlur = 14; sceneCtx.beginPath(); sceneCtx.arc(x, y, Math.max(5, Math.min(12, Number(element.width) / 3 || 7)), 0, Math.PI * 2); sceneCtx.fill(); sceneCtx.shadowBlur = 0;
        });
      }
      sceneCtx.fillStyle = '#d6c8e1'; sceneCtx.font = '11px system-ui'; sceneCtx.textAlign = 'center'; sceneCtx.fillText(`${attack.name} · ${repeat + 1}/${attack.repeats || 1}`, sceneCanvas.width / 2, 16);
    }
  }
  function drawSceneActorAt(actor, name, color, size, x, y) {
    sceneCtx.fillStyle = `${color}44`; sceneCtx.beginPath(); sceneCtx.arc(x, y, size + 8, 0, Math.PI * 2); sceneCtx.fill(); sceneCtx.fillStyle = color; sceneCtx.beginPath(); sceneCtx.arc(x, y, size, 0, Math.PI * 2); sceneCtx.fill(); sceneCtx.fillStyle = '#f4fbff'; sceneCtx.font = 'bold 12px system-ui'; sceneCtx.textAlign = 'center'; sceneCtx.fillText(name, x, y + size + 18);
  }
  function scenePoint(event) { const rect = sceneCanvas.getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width * sceneCanvas.width / sceneCanvas.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height * sceneCanvas.height / sceneCanvas.height)) }; }
  function addAttack() {
    const mob = current(); if (!mob) return; readAttackForm();
    mob.attacks.push({ id: `attack-${Date.now()}`, name: 'returning orbit throw', type: 'orbit-throw', cooldown: 3, damage: 12, range: 420, impactRadius: 112, speed: 320, repeats: 1, elementIds: mob.elements.filter(element => element.animation?.motion === 'orbit').map(element => element.id) });
    state.attack = mob.attacks.length - 1; renderAttacks(); drawAttackScene();
  }
  function moveSceneActor(event) { const mob = current(); if (!mob || !state.dragging) return; const point = scenePoint(event); mob.combatScene[state.dragging] = { x: point.x, y: point.y }; drawAttackScene(); }
  sceneCanvas.addEventListener('pointerdown', event => {
    const mob = current(); if (!mob) return; const rect = sceneCanvas.getBoundingClientRect(); const x = (event.clientX - rect.left) / rect.width * sceneCanvas.width, y = (event.clientY - rect.top) / rect.height * sceneCanvas.height;
    const playerPos = scenePosition('player'), mobPos = scenePosition('mob'); const actorX = actor => 30 + actor.x * (sceneCanvas.width - 60), actorY = actor => 28 + actor.y * (sceneCanvas.height - 56);
    const playerDistance = Math.hypot(x - actorX(playerPos), y - actorY(playerPos)), mobDistance = Math.hypot(x - actorX(mobPos), y - actorY(mobPos));
    state.dragging = Math.min(playerDistance, mobDistance) < 48 ? (playerDistance < mobDistance ? 'player' : 'mob') : (x < sceneCanvas.width / 2 ? 'mob' : 'player');
    sceneCanvas.setPointerCapture(event.pointerId); moveSceneActor(event);
  });
  sceneCanvas.addEventListener('pointermove', event => { if (state.dragging) moveSceneActor(event); });
  sceneCanvas.addEventListener('pointerup', () => { state.dragging = ''; });
  $('addAttack').onclick = addAttack;
  $('removeAttack').onclick = () => { const mob = current(); if (!mob?.attacks.length) return; mob.attacks.splice(state.attack, 1); state.attack = Math.max(0, state.attack - 1); renderAttacks(); drawAttackScene(); };
  $('playAttack').onclick = () => { readAttackForm(); const attack = currentAttack(); if (!attack) { status('add an attack to preview the scene'); return; } state.sceneTest = { attack: JSON.parse(JSON.stringify(attack)), started: performance.now() }; drawAttackScene(); };
  for (const id of ['attackName', 'attackType', 'attackCooldown', 'attackDamage', 'attackRange', 'attackRadius', 'attackSpeed', 'attackRepeats']) $(id).addEventListener('input', readAttackForm);
  for (const id of ['mobName', 'mobRealm', 'mobHealth', 'mobSpeed', 'mobDamage', 'mobSize']) $(id).addEventListener('input', () => { readMobForm(); drawPreview(); });
  $('mobSelect').addEventListener('change', event => { readMobForm(); state.active = Number(event.target.value) || 0; state.element = 0; setMobForm(); });
  $('newMob').onclick = () => { readMobForm(); state.mobs.push(makeMob()); state.active = state.mobs.length - 1; state.element = 0; setMobForm(); status('new mob ready to edit'); };
  $('saveMob').onclick = () => { readMobForm(); saveToStorage(); };
  $('deleteMob').onclick = () => { if (!current()) return; state.mobs.splice(state.active, 1); state.active = Math.max(0, state.active - 1); state.element = 0; setMobForm(); saveToStorage('mob removed'); };
  $('addShape').onclick = () => addElement('rect'); $('addImage').onclick = () => $('elementFile').click(); $('deleteElement').onclick = () => { const mob = current(); if (!mob?.elements.length) return; mob.elements.splice(state.element, 1); state.element = Math.max(0, state.element - 1); renderElements(); drawPreview(); };
  $('elementFile').onchange = event => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { addElement('image', String(reader.result)); status('image added, save the mob to keep it'); }; reader.readAsDataURL(file); event.target.value = ''; };
  for (const id of ['elName', 'elType', 'elX', 'elY', 'elW', 'elH', 'elRotation', 'elColor', 'animMotion', 'orbitRadius', 'orbitSpeed', 'orbitSpin', 'animState', 'animFromRot', 'animToRot', 'animFromY', 'animToY', 'animFromScale', 'animToScale', 'animDuration', 'animLoop']) $(id).addEventListener('input', updateElement);
  $('exportMob').onclick = () => { readMobForm(); const blob = new Blob([JSON.stringify(current(), null, 2)], { type: 'application/json' }); const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${(current()?.name || 'custom-mob').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()}.json` }); link.click(); URL.revokeObjectURL(link.href); };
  $('importMob').onclick = () => $('importFile').click();
  $('importFile').onchange = async event => { const file = event.target.files?.[0]; if (!file) return; try { const imported = JSON.parse(await file.text()); const mobs = Array.isArray(imported) ? imported : [imported]; for (const mob of mobs) { if (!mob || typeof mob.name !== 'string' || !Array.isArray(mob.elements)) throw new Error('file is not a mob definition'); mob.id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; mob.realm = String(mob.realm ?? 'any'); mob.elements = mob.elements.slice(0, 40); state.mobs.push(mob); } state.active = state.mobs.length - 1; state.element = 0; setMobForm(); saveToStorage('mob imported'); } catch { status('could not import that json mob file'); } event.target.value = ''; };
  window.addEventListener('beforeunload', () => readMobForm());
  if (!state.mobs.length) state.mobs.push(makeMob()); setMobForm();
  (function animate() { drawPreview(); drawAttackScene(); requestAnimationFrame(animate); })();
})();
