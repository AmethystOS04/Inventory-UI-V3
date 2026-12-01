(() => {
  const key = "riftArenaContentV1";
  const blank = () => ({ version: 1, settings: { waveLength: 15, spawnInterval: 1.45, enemyLimit: 80, bossHealthScale: 1 }, enemies: [], boosts: [], waves: [], upgrades: [] });
  const status = document.getElementById("status");
  const byId = id => document.getElementById(id);
  let data = blank();
  let selectedWave = 1;
  let placements = [];
  const iconCache = new Map();

  function normalize(value) {
    if (!value || typeof value !== "object") throw new Error("that file is not arena content");
    return {
      version: 1,
      settings: { ...blank().settings, ...(value.settings || {}) },
      enemies: Array.isArray(value.enemies) ? value.enemies.map(item => ({ ...item, hp: Number(item.hp ?? item.health) || 3, damage: Number(item.damage ?? item.contactDamage) || 1 })) : [],
      boosts: Array.isArray(value.boosts) ? value.boosts.map(item => ({ ...item, effect: item.effect || item.type || "heal" })) : [],
      waves: Array.isArray(value.waves) ? value.waves.map((item, index) => {
        const rawPlacements = Array.isArray(item.placements) ? item.placements : Array.isArray(item.spawns) ? item.spawns : [];
        const placements = rawPlacements.map(place => ({
          ...place,
          kind: place.kind === "boost" ? "boost" : "enemy",
          id: place.id || place.enemyId || place.boostId || "",
          name: place.name || place.enemyName || place.boostName || "arena spawn",
          wave: Math.max(1, Number(place.wave ?? item.round ?? item.wave) || Number(item.round ?? item.wave) || index + 1),
          x: Number(place.x) > 1 ? Number(place.x) / 900 : Number(place.x) || .5,
          y: Number(place.y) > 1 ? Number(place.y) / 500 : Number(place.y) || .5
        }));
        return { ...item, round: Number(item.round ?? item.wave ?? item.number ?? item.roundNumber ?? item.waveNumber) || index + 1,
          extraEnemies: Math.max(0, Number(item.extraEnemies ?? item.spawnCount) || 0), hpScale: Number(item.hpScale ?? item.hpMultiplier ?? item.healthScale ?? item.healthMultiplier) || 1,
          speedScale: Number(item.speedScale ?? item.speedMultiplier) || 1, placements };
      }) : [],
      upgrades: Array.isArray(value.upgrades) ? value.upgrades : []
    };
  }
  function readLocal() {
    try { return normalize(JSON.parse(localStorage.getItem(key) || "{}")); }
    catch { return blank(); }
  }
  async function load() {
    data = readLocal();
    if (!localStorage.getItem(key)) {
      try {
        const response = await fetch("rift-arena-content.json", { cache: "no-store" });
        if (response.ok) data = normalize(await response.json());
      } catch {}
    }
    renderAll();
  }
  function save(message = "arena content saved in this browser") {
    localStorage.setItem(key, JSON.stringify(data));
    renderAll();
    status.textContent = message;
  }
  function idFor(name) { return `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "arena-content"}-${Date.now().toString(36)}`; }
  function row(container, label, edit, remove, icon = "") {
    const item = document.createElement("div"); item.className = "list-row";
    const main = document.createElement("div"); main.className = "list-row-main";
    if (icon) { const image = document.createElement("img"); image.className = "list-row-icon"; image.src = icon; image.alt = ""; main.append(image); }
    const text = document.createElement("span"); text.textContent = label; main.append(text);
    const actions = document.createElement("div");
    const editButton = document.createElement("button"); editButton.type = "button"; editButton.textContent = "edit"; editButton.addEventListener("click", edit);
    const removeButton = document.createElement("button"); removeButton.type = "button"; removeButton.className = "remove"; removeButton.textContent = "remove"; removeButton.addEventListener("click", remove);
    actions.append(editButton, removeButton); item.append(main, actions); container.append(item);
  }
  function renderList(id, list, label, fill, clear, iconFor = () => "") {
    const container = byId(id); container.replaceChildren();
    if (!list.length) { container.textContent = "nothing saved yet"; container.className = "hint"; return; }
    container.className = "";
    list.forEach(item => row(container, label(item), () => fill(item), () => {
      if (!confirm(`remove ${label(item)}?`)) return;
      clear(item); save();
    }, iconFor(item)));
  }
  const number = (id, fallback) => Number(byId(id).value) || fallback;
  function clearEnemy() { byId("enemyForm").reset(); byId("enemyId").value = ""; byId("enemyHp").value = 3; byId("enemySpeed").value = 55; byId("enemySize").value = 14; byId("enemyDamage").value = 1; byId("enemyColor").value = "#56b8d5"; }
  function clearBoost() { byId("boostForm").reset(); byId("boostId").value = ""; byId("boostStrength").value = 1; byId("boostDuration").value = 8; byId("boostColor").value = "#bc62ff"; }
  function clearUpgrade() { byId("upgradeForm").reset(); byId("upgradeId").value = ""; byId("upgradeMaxPerRun").value = 0; byId("upgradeEffects").replaceChildren(); }
  function clearWave() { byId("waveForm").reset(); byId("waveNumber").value = selectedWave; byId("waveHpScale").value = 1; byId("waveSpeedScale").value = 1; byId("waveExtraEnemies").value = 0; byId("waveLength").value = 0; byId("waveSpawnInterval").value = 0; byId("waveEnemyLimit").value = 0; placements = []; renderPlacements(); }
  function renderAll() {
    renderList("enemyRows", data.enemies, item => `${item.name} · ${item.hp} hp · ${item.speed} speed`, item => { byId("enemyId").value = item.id; byId("enemyName").value = item.name; byId("enemyHp").value = item.hp; byId("enemySpeed").value = item.speed; byId("enemySize").value = item.size; byId("enemyDamage").value = item.damage; byId("enemyColor").value = item.color; }, item => { data.enemies = data.enemies.filter(value => value.id !== item.id); }, item => item.icon || item.texture || "");
    renderList("boostRows", data.boosts, item => `${item.name} · ${item.effect} · ${item.duration}s`, item => { byId("boostId").value = item.id; byId("boostName").value = item.name; byId("boostEffect").value = item.effect; byId("boostStrength").value = item.strength; byId("boostDuration").value = item.duration; byId("boostColor").value = item.color; }, item => { data.boosts = data.boosts.filter(value => value.id !== item.id); }, item => item.icon || "");
    renderList("waveRows", data.waves, item => `wave ${item.round} · hp ×${item.hpScale} · speed ×${item.speedScale} · +${item.extraEnemies} enemies · ${placementsForWave(item.round).length} placements`, item => { selectedWave = item.round; byId("waveNumber").value = item.round; byId("waveHpScale").value = item.hpScale; byId("waveSpeedScale").value = item.speedScale; byId("waveExtraEnemies").value = item.extraEnemies || 0; byId("waveLength").value = item.waveLength || 0; byId("waveSpawnInterval").value = item.spawnInterval || 0; byId("waveEnemyLimit").value = item.enemyLimit || 0; placements = placementsForWave(item.round); renderPlacements(); }, item => { data.waves = data.waves.filter(value => value.round !== item.round); });
    renderList("upgradeRows", data.upgrades, item => `${item.name} · ${item.description || "no description"}`, item => { byId("upgradeId").value = item.id; byId("upgradeName").value = item.name; byId("upgradeDescription").value = item.description || ""; byId("upgradeMaxPerRun").value = item.maxPerRun ?? 0; byId("upgradeMode").value = item.mode || "guided"; byId("upgradeCode").value = item.code || ""; byId("upgradeEffects").replaceChildren(); (item.effects || []).forEach(effect => addUpgradeEffectRow(effect)); updateUpgradeMode(); }, item => { data.upgrades = data.upgrades.filter(value => value.id !== item.id); });
    refreshSpawnChoice();
  }
  async function storeImage(file) {
    const bytes = new Uint8Array(await file.arrayBuffer()); let binary = ""; for (let index=0; index<bytes.length; index+=0x8000) binary += String.fromCharCode(...bytes.subarray(index,index+0x8000));
    const response = await fetch("/api/upload-image", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({filename:file.name,data:btoa(binary)}) });
    if (!response.ok) throw new Error("image upload needs the project editor server");
    const result = await response.json(); return result.filename;
  }
  byId("enemyForm").addEventListener("submit", async event => {
    event.preventDefault(); const name = byId("enemyName").value.trim(); const oldId = byId("enemyId").value;
    const item = { id: oldId || idFor(name), name, hp: number("enemyHp", 3), speed: number("enemySpeed", 55), size: number("enemySize", 14), damage: number("enemyDamage", 1), color: byId("enemyColor").value };
    const file = byId("enemyTextureFile").files?.[0];
    if (file) { try { item.texture = await storeImage(file); } catch { const reader = new FileReader(); reader.onload = () => { item.texture = reader.result; upsert(data.enemies, item); save("enemy saved; its image is embedded in the local draft"); clearEnemy(); }; reader.readAsDataURL(file); return; } }
    const previous = data.enemies.find(value => value.id === oldId); if (previous?.texture) item.texture = previous.texture;
    upsert(data.enemies, item); save(); clearEnemy();
  });
  byId("boostForm").addEventListener("submit", event => { event.preventDefault(); const name = byId("boostName").value.trim(); upsert(data.boosts, { id: byId("boostId").value || idFor(name), name, effect: byId("boostEffect").value, strength: number("boostStrength", 1), duration: number("boostDuration", 8), color: byId("boostColor").value }); save(); clearBoost(); });
  byId("waveForm").addEventListener("submit", event => { event.preventDefault(); const round = number("waveNumber", 1); selectedWave = round; const old=data.waves.find(item=>item.round===round); const item={...(old||{}),round,hpScale:number("waveHpScale",1),speedScale:number("waveSpeedScale",1),extraEnemies:number("waveExtraEnemies",0),waveLength:number("waveLength",0),spawnInterval:number("waveSpawnInterval",0),enemyLimit:number("waveEnemyLimit",0)}; if(old)Object.assign(old,item);else data.waves.push({...item,placements:[]}); data.waves.sort((a,b)=>a.round-b.round); save(); });
  byId("upgradeForm").addEventListener("submit", event => { event.preventDefault(); const name = byId("upgradeName").value.trim(); upsert(data.upgrades, { id: byId("upgradeId").value || idFor(name), name, description: byId("upgradeDescription").value.trim(), maxPerRun: number("upgradeMaxPerRun", 0), mode: byId("upgradeMode").value, effects: Array.from(byId("upgradeEffects").querySelectorAll(".upgrade-effect-row"), row => ({ type: row.querySelector("select").value, value: Number(row.querySelector("input").value) || 1 })), code: byId("upgradeCode").value }); save("upgrade saved; guided effects are offered between rounds in public arena runs"); clearUpgrade(); });
  function upsert(list, item) { const index = list.findIndex(value => value.id === item.id); if (index < 0) list.push(item); else list[index] = item; }
  function addUpgradeEffectRow(effect={type:"damage",value:1}) { const row=document.createElement("div");row.className="upgrade-effect-row";row.style.cssText="display:flex;gap:8px;margin:8px 0";const select=document.createElement("select");[["damage","weapon damage"],["health","starting health"],["resistance","damage resistance"],["speed","movement speed"],["rapid","attack speed"]].forEach(([value,label])=>select.add(new Option(label,value)));select.value=effect.type||"damage";const amount=document.createElement("input");amount.type="number";amount.min="1";amount.max="10";amount.value=effect.value||1;amount.setAttribute("aria-label","effect strength");const remove=document.createElement("button");remove.type="button";remove.textContent="remove";remove.addEventListener("click",()=>row.remove());row.append(select,amount,remove);byId("upgradeEffects").append(row); }
  function updateUpgradeMode() { const custom=byId("upgradeMode").value==="custom";byId("guidedUpgradePanel").hidden=custom;byId("customUpgradePanel").hidden=!custom; }
  byId("addUpgradeEffect").addEventListener("click",()=>addUpgradeEffectRow());byId("upgradeMode").addEventListener("change",updateUpgradeMode);updateUpgradeMode();
  byId("clearEnemy").addEventListener("click", clearEnemy); byId("clearBoost").addEventListener("click", clearBoost); byId("clearUpgrade").addEventListener("click", clearUpgrade); byId("clearWaves").addEventListener("click", () => { if (!confirm("reset all arena rounds?")) return; data.waves = []; clearWave(); save(); });
  byId("waveNumber").addEventListener("change", () => { selectedWave = number("waveNumber", 1); placements = placementsForWave(selectedWave); renderPlacements(); });
  function placementsForWave(round) {
    return data.waves.flatMap(wave => (wave.placements || []).map(value => ({ ...value, wave: Math.max(1, Number(value.wave) || Number(wave.round) || 1) })))
      .filter(value => Number(value.wave) === Number(round));
  }
  function placementIcon(item) {
    if (item.icon) return item.icon;
    const list = item.kind === "boost" ? data.boosts : data.enemies;
    const source = list.find(value => value.id === item.id);
    return source?.icon || source?.texture || "";
  }
  function refreshSpawnPreview() {
    const kind = byId("spawnKind").value;
    const item = data[kind === "enemy" ? "enemies" : "boosts"].find(value => value.id === byId("spawnChoice").value);
    const preview = byId("spawnChoicePreview");
    preview.replaceChildren();
    const source = item?.icon || item?.texture || "";
    if (source) { const image = document.createElement("img"); image.src = source; image.alt = `${item.name} icon`; preview.append(image); }
    const name = document.createElement("span"); name.textContent = item?.name || "no custom items saved yet"; preview.append(name);
  }
  function refreshSpawnChoice() {
    const kind = byId("spawnKind").value;
    const values = data[kind === "enemy" ? "enemies" : "boosts"];
    const select = byId("spawnChoice");
    select.replaceChildren(...values.map(item => new Option(item.name, item.id)));
    refreshSpawnPreview();
  }
  function renderPlacements() {
    const canvas = byId("roundPlacementBoard"); const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#0a101a"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.strokeStyle = "#243a4d";
    for (let x=0;x<canvas.width;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,canvas.height);ctx.stroke()}
    for(let y=0;y<canvas.height;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(canvas.width,y);ctx.stroke()}
    placements.forEach((item,index)=>{
      const x=item.x*canvas.width, y=item.y*canvas.height, source=placementIcon(item);
      ctx.beginPath();ctx.fillStyle=item.color||"#56b8d5";ctx.arc(x,y,17,0,Math.PI*2);ctx.fill();
      if(source){let image=iconCache.get(source);if(!image){image=new Image();iconCache.set(source,image);image.onload=renderPlacements;image.src=source;}if(image.complete&&image.naturalWidth){ctx.imageSmoothingEnabled=false;ctx.drawImage(image,x-13,y-13,26,26);}}
      ctx.fillStyle="#fff";ctx.font="12px sans-serif";ctx.textAlign="left";ctx.fillText(`${index+1} ${item.name} · wave ${Number(item.wave)||selectedWave}`,x+22,y+4);
    });
    byId("roundSpawnSummary").textContent = `${placements.length} placement${placements.length===1?"":"s"} assigned to wave ${selectedWave}`;
    const rows=byId("roundSpawnRows");rows.replaceChildren();
    if(!placements.length){rows.textContent="nothing placed yet";return;}
    placements.forEach((item,index)=>{const line=document.createElement("div");line.className="placement-row";const source=placementIcon(item);if(source){const image=document.createElement("img");image.className="placement-icon";image.src=source;image.alt="";line.append(image);}const name=document.createElement("span");name.textContent=`${index+1}: ${item.name} (${item.kind})`;line.append(name);const wave=document.createElement("span");wave.className="hint";wave.textContent=`wave ${Number(item.wave)||selectedWave}`;line.append(wave);rows.append(line);});
  }
  byId("spawnKind").addEventListener("change", refreshSpawnChoice);
  byId("openRoundSpawns").addEventListener("click", () => { selectedWave=number("waveNumber",1); byId("spawnWave").value=String(selectedWave); placements=placementsForWave(selectedWave); renderPlacements(); byId("roundSpawnDialog").hidden=false; });
  byId("closeRoundSpawns").addEventListener("click", () => { byId("roundSpawnDialog").hidden=true; });
  byId("spawnChoice").addEventListener("change", refreshSpawnPreview);
  byId("roundPlacementBoard").addEventListener("click", event => { const id=byId("spawnChoice").value; const kind=byId("spawnKind").value; const item=data[kind==="enemy"?"enemies":"boosts"].find(value=>value.id===id);if(!item)return;const rect=event.currentTarget.getBoundingClientRect();const wave=Math.max(1,Math.min(100,Math.floor(Number(byId("spawnWave").value)||selectedWave)));placements.push({kind,id,name:item.name,color:item.color||"#bc62ff",icon:item.icon||item.texture||"",wave,x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))});renderPlacements(); });
  byId("removeRoundPlacement").addEventListener("click",()=>{placements.pop();renderPlacements()}); byId("clearRoundSpawns").addEventListener("click",()=>{placements=[];renderPlacements()}); byId("saveRoundSpawns").addEventListener("click",()=>{const round=number("waveNumber",selectedWave);data.waves.forEach(wave=>{wave.placements=(wave.placements||[]).filter(value=>(Number(value.wave)||Number(wave.round))!==round)});const grouped=new Map();placements.forEach(value=>{const target=Math.max(1,Math.floor(Number(value.wave)||round));if(!grouped.has(target))grouped.set(target,[]);grouped.get(target).push({...value,wave:target})});grouped.forEach((values,target)=>{let wave=data.waves.find(item=>Number(item.round)===target);if(!wave){wave={round:target,hpScale:1,speedScale:1,extraEnemies:0,waveLength:0,spawnInterval:0,enemyLimit:0,placements:[]};data.waves.push(wave)}wave.placements.push(...values)});const current=data.waves.find(item=>Number(item.round)===round);if(!current)data.waves.push({round,hpScale:number("waveHpScale",1),speedScale:number("waveSpeedScale",1),extraEnemies:number("waveExtraEnemies",0),waveLength:number("waveLength",0),spawnInterval:number("waveSpawnInterval",0),enemyLimit:number("waveEnemyLimit",0),placements:[]});data.waves.sort((a,b)=>a.round-b.round);byId("roundSpawnDialog").hidden=true;save(`spawns saved for their assigned waves`)});

  const spriteCanvas = byId("spriteCanvas"); const spriteContext = spriteCanvas.getContext("2d");
  let painting = false; let erasing = false; let lastPixel = null;
  function paintAt(event) {
    const rect=spriteCanvas.getBoundingClientRect(); const x=Math.max(0,Math.min(31,Math.floor((event.clientX-rect.left)*32/rect.width))); const y=Math.max(0,Math.min(31,Math.floor((event.clientY-rect.top)*32/rect.height)));
    const size=Number(byId("brushSize").value)||1; const color=erasing?"#00000000":byId("spriteColor").value; spriteContext.fillStyle=color;
    if(byId("brushType").value==="line"&&lastPixel){spriteContext.strokeStyle=color;spriteContext.lineWidth=size;spriteContext.beginPath();spriteContext.moveTo(lastPixel.x+.5,lastPixel.y+.5);spriteContext.lineTo(x+.5,y+.5);spriteContext.stroke()}
    else if(byId("brushType").value==="circle"){spriteContext.beginPath();spriteContext.fillStyle=color;spriteContext.arc(x,y,Math.max(1,size/2),0,Math.PI*2);spriteContext.fill()}
    else if(erasing)spriteContext.clearRect(x-Math.floor(size/2),y-Math.floor(size/2),size,size);else spriteContext.fillRect(x-Math.floor(size/2),y-Math.floor(size/2),size,size);
    lastPixel={x,y};
  }
  spriteCanvas.addEventListener("pointerdown",event=>{painting=true;lastPixel=null;spriteCanvas.setPointerCapture(event.pointerId);paintAt(event)});
  spriteCanvas.addEventListener("pointermove",event=>{if(painting)paintAt(event)});
  spriteCanvas.addEventListener("pointerup",()=>{painting=false;lastPixel=null}); spriteCanvas.addEventListener("pointercancel",()=>{painting=false;lastPixel=null});
  byId("spriteEraser").addEventListener("click",()=>{erasing=!erasing;byId("spriteEraser").textContent=erasing?"paint":"eraser"});
  byId("spriteClear").addEventListener("click",()=>spriteContext.clearRect(0,0,32,32));
  byId("spriteUpload").addEventListener("change",event=>{const file=event.target.files?.[0];if(!file)return;const image=new Image();image.onload=()=>{spriteContext.clearRect(0,0,32,32);spriteContext.imageSmoothingEnabled=false;const scale=Math.min(32/image.width,32/image.height);const width=image.width*scale,height=image.height*scale;spriteContext.drawImage(image,(32-width)/2,(32-height)/2,width,height)};image.src=URL.createObjectURL(file);event.target.value=""});
  byId("spriteAttach").addEventListener("click",async()=>{const name=byId("spriteName").value.trim().toLowerCase();const target=byId("spriteTarget").value;const list=target==="enemy"?data.enemies:data.boosts;const item=list.find(value=>value.name.toLowerCase()===name);if(!item){status.textContent=`save a ${target} with that name first`;return}const property=target==="enemy"?"texture":"icon";item[property]=spriteCanvas.toDataURL("image/png");save(`${target} sprite saved locally · uploading image`);try{const blob=await new Promise((resolve,reject)=>spriteCanvas.toBlob(value=>value?resolve(value):reject(new Error("could not create the sprite image")),"image/png"));const file=new File([blob],`${item.id}-${Date.now()}.png`,{type:"image/png"});item[property]=await storeImage(file);save(`${target} sprite saved locally and uploaded`)}catch(error){save(`${target} sprite saved locally · upload needs the project editor server`)} });
  const settingsFields = { waveLength:"arenaWaveLength", spawnInterval:"arenaSpawnInterval", enemyLimit:"arenaEnemyLimit", bossHealthScale:"arenaBossHealthScale" };
  function fillSettings() { Object.entries(settingsFields).forEach(([key,id])=>{ const input=byId(id); if(input)input.value=data.settings[key] ?? blank().settings[key]; }); }
  Object.entries(settingsFields).forEach(([key,id])=>byId(id).addEventListener("change",()=>{const value=Number(byId(id).value);if(Number.isFinite(value))data.settings[key]=value;save("arena rules saved in this browser")}));
  const priorRenderAll = renderAll;
  renderAll = function(){priorRenderAll();fillSettings()};
  byId("saveArenaContent").addEventListener("click",()=>save());
  byId("downloadArenaContent").addEventListener("click",()=>{const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));link.download="rift-arena-content.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);status.textContent="public arena file downloaded · add it to the site and publish the update"});
  byId("importArenaContent").addEventListener("click",()=>byId("arenaImportFile").click());
  byId("arenaImportFile").addEventListener("change",async event=>{const file=event.target.files?.[0];if(!file)return;try{data=normalize(JSON.parse(await file.text()));save("arena file imported and saved in this browser")}catch(error){status.textContent=error.message}event.target.value=""});
  byId("arenaTab").addEventListener("click",()=>{byId("arenaPanel").classList.remove("hidden");byId("dailyPanel").classList.add("hidden");byId("weeklyPanel").classList.add("hidden");byId("arenaTab").classList.add("active");byId("dailyTab").classList.remove("active");byId("weeklyTab").classList.remove("active")});
  byId("dailyTab").addEventListener("click",()=>{byId("arenaPanel").classList.add("hidden");byId("weeklyPanel").classList.add("hidden");byId("dailyPanel").classList.remove("hidden");byId("dailyTab").classList.add("active");byId("weeklyTab").classList.remove("active");byId("arenaTab").classList.remove("active")}); byId("weeklyTab").addEventListener("click",()=>{byId("arenaPanel").classList.add("hidden");byId("dailyPanel").classList.add("hidden");byId("weeklyPanel").classList.remove("hidden");byId("weeklyTab").classList.add("active");byId("dailyTab").classList.remove("active");byId("arenaTab").classList.remove("active")});
  window.addEventListener("storage",event=>{if(event.key===key){data=readLocal();renderAll()}});
  load();
})();
