(() => {
    const dialog = document.getElementById("openWorldDialog");
    const canvas = document.getElementById("openWorldCanvas");
    const openButton = document.getElementById("openWorldButton");
    if (!dialog || !canvas || !openButton) return;

    const ctx = canvas.getContext("2d");
    const weaponPicker = document.getElementById("openWorldWeapon");
    const artifactPicker = document.getElementById("openWorldArtifact");
    const characterImagePicker = document.getElementById("openWorldCharacterImage");
    const areaLabel = document.getElementById("openWorldArea");
    const healthLabel = document.getElementById("openWorldHealth");
    const defeatedLabel = document.getElementById("openWorldDefeated");
    const soulsLabel = document.getElementById("openWorldSouls");
    const noticeLabel = document.getElementById("openWorldNotice");
    const characterLabel = document.getElementById("openWorldCharacter");
    const areaNames = ["amethyst grove", "crystal hollow", "rift ruins", "nether", "the end", "the deep dark", "the sift"];
    const dungeonNames = ["spider cave", "frost hollow", "ancient crypt", "nether fortress", "end stronghold", "echo vault", "sift heart"];
    const surfaceRegionCount = 5;
    const deepDarkIndex = 5;
    const siftIndex = 6;
    const regionWidth = canvas.width;
    const worldWidth = canvas.width * 12;
    const worldHeight = canvas.height * 10;
    const areaCenters = [
        { x: worldWidth * .18, y: worldHeight * .5 },
        { x: worldWidth * .38, y: worldHeight * .2 },
        { x: worldWidth * .56, y: worldHeight * .5 },
        { x: worldWidth * .39, y: worldHeight * .8 },
        { x: worldWidth * .19, y: worldHeight * .2 },
        { x: worldWidth * .78, y: worldHeight * .2 },
        { x: worldWidth * .8, y: worldHeight * .8 }
    ];
    const player = { x: areaCenters[0].x, y: areaCenters[0].y, radius: 22, health: 100, maxHealth: 100, speed: 230, facing: 0 };
    const keys = new Set();
    const images = new Map();
    let selectedcharacterimage = null;
    const sculkerClawSprites = ["SculkerClaw1.png", "SculkerClaw2.png"].map(src => {
        const image = new Image();
        image.src = src;
        return image;
    });
    const decor = [];
    const generatedChunks = new Set();
    const enemies = [];
    const projectiles = [];
    const mobProjectiles = [];
    const hitFlashes = [];
    const respawnDelay = Array(areaNames.length).fill(0);
    const regions = [
        { ground: "#18372e", path: "#837254", accent: "#a88bff", detail: "#55735a", edge: "#263a32" },
        { ground: "#27333d", path: "#77716a", accent: "#82efff", detail: "#4a626b", edge: "#2b3941" },
        { ground: "#332b38", path: "#78614f", accent: "#ff82df", detail: "#66505a", edge: "#3a2d38" },
        { ground: "#472522", path: "#a84b35", accent: "#ff7855", detail: "#8f382b", edge: "#562c29" },
        { ground: "#242238", path: "#695f8d", accent: "#d7bdff", detail: "#5d4b83", edge: "#302a48" },
        { ground: "#11141a", path: "#313d47", accent: "#70dce8", detail: "#29333c", edge: "#1b222a" },
        { ground: "#423920", path: "#94814b", accent: "#f3d76b", detail: "#9a7939", edge: "#50462a" }
    ];
    const mapIconSources = {
        player: "MiniMap Icons/T_UI_Icon_PlayerSelf_WithArrow_Map.png",
        coreQuest: "QuestIcons/T_UI_Icon_CoreQuest_icon.png",
        sideQuest: "QuestIcons/T_UI_Icon_SideQuest_icon.png",
        liveQuest: "QuestIcons/T_UI_Icon_LiveEventQuest_icon.png",
        coreGiver: "MiniMap Icons/T_UI_Icon_CoreQuestGiver_Minimap.png",
        sideGiver: "MiniMap Icons/T_UI_Icon_SideQuestGiver_Minimap.png",
        dungeon: "MiniMap Icons/T_UI_Icon_Dungeon_LV2.png",
        village: "MiniMap Icons/T_UI_Icon_VillageMerchant.png",
        deepEntrance: "MiniMap Icons/T_UI_Icon_DeepDarkEntrance.png",
        deepPortal: "MiniMap Icons/T_UI_Icon_DeepDark_Portal.png",
        siftPortal: "MiniMap Icons/T_UI_Icon_DeepDark_End_Portal.png"
    };
    const mapIcons = new Map(Object.entries(mapIconSources).map(([key, src]) => {
        const image = new Image(); image.src = src; return [key, image];
    }));
    const questIcon = document.getElementById("openWorldQuestIcon");
    const questTitle = document.getElementById("openWorldQuestTitle");
    const questDescription = document.getElementById("openWorldQuestDescription");
    const questProgress = document.getElementById("openWorldQuestProgress");
    const travelPanel = document.getElementById("openWorldTravel");
    const travelSelect = document.getElementById("openWorldTravelDestination");
    const travelStatus = document.getElementById("openWorldTravelStatus");
    const worldProgressKey = "inventoryOpenWorldProgressV2";
    const worldProgress = readWorldProgress();
    let locations = [];
    let dungeonRun = null;
    let liveEvent = null;
    let liveEventClock = 0;
    let lastQuestHud = "";
    let active = false;
    let frame = 0;
    let lastTime = 0;
    let defeated = 0;
    let attackCooldown = 0;
    let artifactCooldown = 0;
    let souls = 100;
    let beaconHeld = false;
    let cloakTime = 0;
    let quiverShots = 0;
    let quiverType = "";
    let noticeTimer = 0;
    let pointer = { x: canvas.width / 2, y: canvas.height / 2 };
    let selectedWeapon = null;
    let selectedArtifact = null;
    let playtimeCredit = 0;
    let worldSeed = 0;
    const trackBadgeAction = (key, amount = 1) => window.triggerBadgeAction?.(`open-world-${key}`, amount);

    function readWorldProgress() {
        const empty = { unlockedAreas: [0], coreKills: {}, coreComplete: {}, sideComplete: {}, bosses: {}, noteBlocks: { green: false, blue: false }, eventWins: 0, stations: [] };
        try {
            const saved = JSON.parse(localStorage.getItem("inventoryOpenWorldProgressV2") || "null");
            if (!saved || typeof saved !== "object") return empty;
            return { ...empty, ...saved, unlockedAreas: Array.isArray(saved.unlockedAreas) ? saved.unlockedAreas : [0], coreKills: saved.coreKills || {}, coreComplete: saved.coreComplete || {}, sideComplete: saved.sideComplete || {}, bosses: saved.bosses || {}, noteBlocks: { ...empty.noteBlocks, ...saved.noteBlocks }, stations: Array.isArray(saved.stations) ? saved.stations : [] };
        } catch { return empty; }
    }

    function saveWorldProgress() {
        localStorage.setItem(worldProgressKey, JSON.stringify(worldProgress));
    }

    function areaUnlocked(index) {
        if (index === deepDarkIndex) return Boolean(worldProgress.coreComplete[2]);
        if (index === siftIndex) return worldProgress.noteBlocks.green && worldProgress.noteBlocks.blue;
        return worldProgress.unlockedAreas.includes(index);
    }

    function unlockArea(index) {
        if (!worldProgress.unlockedAreas.includes(index)) {
            worldProgress.unlockedAreas.push(index);
            setNotice(`new region discovered · ${areaNames[index]}`);
        }
        saveWorldProgress();
    }

    function discoverArea(index) {
        if (index >= 0 && index < surfaceRegionCount && !worldProgress.unlockedAreas.includes(index)) unlockArea(index);
    }

    function noteBlockCount() {
        return Number(worldProgress.noteBlocks.green) + Number(worldProgress.noteBlocks.blue);
    }

    function cardData(card) {
        const name = card.dataset.itemName || "";
        const img = card.querySelector("img");
        const damageText = card.dataset.damage || "0";
        const rawDamage = damageText === "∞" ? Infinity : Number(damageText) || 0;
        const artifactPower = Number(card.dataset.artifactPower) || 0;
        const classifiedType = window.InventoryItemEffects?.classify(name).type || "unknown";
        return {
            name,
            icon: img?.currentSrc || img?.src || "",
            damage: rawDamage,
            artifactPower,
            resilience: Number(card.dataset.resilience ?? card.dataset.protection) || 0,
            rarity: card.dataset.rarity || "common",
            perk: window.InventoryItemEffects?.getPerk(name, card.dataset.rarity || "common") || null,
            type: classifiedType === "unknown" && artifactPower > 0 ? "artifact" : classifiedType
        };
    }

    function readGear() {
        const cards = Array.from(document.querySelectorAll(".items .item[data-item-name]"));
        const owned = cards.filter(card => window.isItemUnlocked?.(card.dataset.itemName));
        const items = owned.map(cardData);
        const weapons = items.filter(item => item.type !== "artifact");
        const artifacts = items.filter(item => item.type === "artifact");
        const previousWeapon = weaponPicker.value;
        const previousArtifact = artifactPicker.value;
        weaponPicker.replaceChildren(...weapons.map(item => new Option(item.name, item.name)));
        artifactPicker.replaceChildren(new Option("no artifact", ""), ...artifacts.map(item => new Option(item.name, item.name)));
        if (weapons.some(item => item.name === previousWeapon)) weaponPicker.value = previousWeapon;
        else if (weapons.length) weaponPicker.selectedIndex = 0;
        if (artifacts.some(item => item.name === previousArtifact)) artifactPicker.value = previousArtifact;
        selectedWeapon = weapons.find(item => item.name === weaponPicker.value) || null;
        selectedArtifact = artifacts.find(item => item.name === artifactPicker.value) || null;
        window.dispatchEvent(new Event("inventory-open-world-gear-ready"));
    }

    function itemList() {
        return Array.from(document.querySelectorAll(".items .item[data-item-name]"))
            .filter(card => window.isItemUnlocked?.(card.dataset.itemName))
            .map(cardData);
    }

    function setNotice(text, seconds = 2.4) {
        noticeLabel.textContent = text;
        noticeTimer = seconds;
    }

    function addFlash(effect) {
        hitFlashes.push({ ...effect, duration: effect.life });
    }

    function areaFor(x, y = player.y) {
        let nearest = 0;
        let distance = Infinity;
        const availableAreas = surfaceRegionCount + Number(areaUnlocked(deepDarkIndex)) + Number(areaUnlocked(siftIndex));
        for (let index = 0; index < availableAreas; index += 1) {
            const center = areaCenters[index];
            const next = Math.hypot((x - center.x) * 1.1, y - center.y);
            if (next < distance) { nearest = index; distance = next; }
        }
        return nearest;
    }

    function hash(value) {
        let result = value | 0;
        result = Math.imul(result ^ result >>> 16, 2246822507);
        result = Math.imul(result ^ result >>> 13, 3266489909);
        return (result ^ result >>> 16) >>> 0;
    }

    function randomFor(seed) {
        let current = seed >>> 0;
        return () => {
            current = (current + 0x6d2b79f5) >>> 0;
            let value = current;
            value = Math.imul(value ^ value >>> 15, value | 1);
            value ^= value + Math.imul(value ^ value >>> 7, value | 61);
            return ((value ^ value >>> 14) >>> 0) / 4294967296;
        };
    }

    function buildWorld() {
        worldSeed = Number(localStorage.getItem("openWorldMapSeedV1"));
        if (!Number.isFinite(worldSeed) || worldSeed < 1) {
            worldSeed = Math.floor(Math.random() * 2147483646) + 1;
            localStorage.setItem("openWorldMapSeedV1", String(worldSeed));
        }
        const random = randomFor(worldSeed);
        buildLocations();
        ensureWorldChunks();
    }

    function buildLocations() {
        locations = [];
        const regionRand = randomFor(worldSeed ^ 0x5f3759df);
        for (let region = 0; region < surfaceRegionCount; region += 1) {
            const center = areaCenters[region];
            locations.push({ id: `village-${region}`, type: "village", region, x: center.x - 260 + regionRand() * 120, y: center.y + 270 });
            locations.push({ id: `station-${region}`, type: "station", name: `${areaNames[region]} station`, region, x: center.x - 190, y: center.y + 330 });
            locations.push({ id: `core-giver-${region}`, type: "core-giver", region, x: center.x - 80, y: center.y - 120 });
            locations.push({ id: `side-giver-${region}`, type: "side-giver", region, x: center.x + 90, y: center.y + 110 });
            locations.push({ id: `dungeon-${region}`, type: "dungeon", region, dungeon: "regional", x: center.x + 340 + regionRand() * 120, y: center.y - 240, cleared: Boolean(worldProgress.sideComplete[region]) });
        }
        const deep = areaCenters[deepDarkIndex];
        const sift = areaCenters[siftIndex];
        locations.push({ id: "deep-entrance", type: "deep-entrance", region: 2, x: areaCenters[2].x + 520, y: areaCenters[2].y + 120 });
        locations.push({ id: "deep-return", type: "deep-return", region: deepDarkIndex, x: deep.x - 560, y: deep.y + 500 });
        locations.push({ id: "station-5", type: "station", name: "deep dark station", region: deepDarkIndex, x: deep.x - 480, y: deep.y + 500 });
        locations.push({ id: "deep-core-giver", type: "core-giver", region: deepDarkIndex, x: deep.x, y: deep.y });
        locations.push({ id: "deep-side-giver", type: "side-giver", region: deepDarkIndex, x: deep.x + 320, y: deep.y + 180 });
        locations.push({ id: "deep-side-dungeon", type: "dungeon", dungeon: "regional", region: deepDarkIndex, x: deep.x + 420, y: deep.y - 260, cleared: Boolean(worldProgress.sideComplete[deepDarkIndex]) });
        locations.push({ id: "copper-dungeon", type: "dungeon", dungeon: "copper", region: deepDarkIndex, x: deep.x - 380, y: deep.y - 220, cleared: Boolean(worldProgress.bosses.copper) });
        locations.push({ id: "enchanter-dungeon", type: "dungeon", dungeon: "enchanter", region: deepDarkIndex, x: deep.x + 120, y: deep.y + 420, cleared: Boolean(worldProgress.bosses.enchanter) });
        locations.push({ id: "sift-portal", type: "sift-portal", region: deepDarkIndex, x: deep.x + 560, y: deep.y + 40 });
        locations.push({ id: "sift-return", type: "sift-return", region: siftIndex, x: sift.x - 560, y: sift.y + 500 });
        locations.push({ id: "station-6", type: "station", name: "sift station", region: siftIndex, x: sift.x - 480, y: sift.y + 500 });
        locations.push({ id: "sift-core-giver", type: "core-giver", region: siftIndex, x: sift.x, y: sift.y });
        locations.push({ id: "sift-side-giver", type: "side-giver", region: siftIndex, x: sift.x + 320, y: sift.y + 180 });
        locations.push({ id: "sift-heart", type: "dungeon", dungeon: "sift-heart", region: siftIndex, x: sift.x + 400, y: sift.y - 220, cleared: false });
    }

    function ensureWorldChunks() {
        const chunkSize = regionWidth * 2;
        const chunkX = Math.floor(player.x / chunkSize);
        const chunkY = Math.floor(player.y / chunkSize);
        const biomeProps = [["tree", "tree", "crystal", "rock"], ["crystal", "crystal", "rock", "pillar"], ["pillar", "rock", "crystal", "bone"], ["rock", "rock", "cactus", "ember"], ["crystal", "rock", "pillar", "crystal"], ["sculk", "sculk", "rock", "bone"], ["amber", "amber", "crystal", "mushroom"]];
        for (let cx = chunkX - 2; cx <= chunkX + 2; cx += 1) {
            for (let cy = chunkY - 2; cy <= chunkY + 2; cy += 1) {
                const key = `${cx},${cy}`;
                if (generatedChunks.has(key)) continue;
                generatedChunks.add(key);
                const random = randomFor(hash(worldSeed ^ Math.imul(cx + 32768, 73856093) ^ Math.imul(cy + 32768, 19349663)));
                for (let index = 0; index < 36; index += 1) {
                    const x = (cx + random()) * chunkSize;
                    const y = (cy + random()) * chunkSize;
                    const region = areaFor(x, y);
                    if (locations.some(place => Math.hypot(place.x - x, place.y - y) < 150)) continue;
                    const palette = biomeProps[region] || biomeProps[0];
                    const kind = palette[Math.floor(random() * palette.length)];
                    decor.push({ x, y, kind, size: 18 + random() * (region >= deepDarkIndex ? 38 : 30), tone: random(), solid: !["crystal", "ember"].includes(kind) && random() > .16, seed: random() });
                }
            }
        }
    }

    function regenerateWorld() {
        worldSeed = Math.floor(Math.random() * 2147483646) + 1;
        localStorage.setItem("openWorldMapSeedV1", String(worldSeed));
        decor.length = 0;
        enemies.length = 0;
        projectiles.length = 0;
        hitFlashes.length = 0;
        dungeonRun = null;
        respawnDelay.fill(0);
        player.x = areaCenters[0].x;
        player.y = areaCenters[0].y;
        generatedChunks.clear();
        buildWorld();
        setNotice("a new world map has been generated");
    }

    function circleHitsDecor(x, y, radius) {
        return decor.some(piece => piece.solid && Math.abs(piece.x - x) < radius + piece.size * .55 && Math.abs(piece.y - y) < radius + piece.size * .55 && Math.hypot(piece.x - x, piece.y - y) < radius + piece.size * .55);
    }

    function tryMove(x, y) {
        if (dungeonRun) {
            const bounds = dungeonRun.bounds;
            const nextX = Math.max(bounds.left + player.radius, Math.min(bounds.right - player.radius, x));
            const nextY = Math.max(bounds.top + player.radius, Math.min(bounds.bottom - player.radius, y));
            const blocked = dungeonRun.obstacles.some(rect => nextX + player.radius > rect.x && nextX - player.radius < rect.x + rect.w && nextY + player.radius > rect.y && nextY - player.radius < rect.y + rect.h);
            if (!blocked) { player.x = nextX; player.y = nextY; }
            return;
        }
        const nextX = x;
        const nextY = y;
        if (!circleHitsDecor(nextX, player.y, player.radius)) player.x = nextX;
        if (!circleHitsDecor(player.x, nextY, player.radius)) player.y = nextY;
    }

    function spawnEnemy(x, y, region) {
        let customMobs = [];
        try {
            const storedMobs = JSON.parse(localStorage.getItem("inventoryOpenWorldCustomMobsV1") || "[]");
            if (Array.isArray(storedMobs)) customMobs = storedMobs.filter(mob => mob && Array.isArray(mob.elements) && (mob.realm === "any" || Number(mob.realm) === region));
        } catch { customMobs = []; }
        if (customMobs.length && Math.random() < .28) {
            const mob = customMobs[Math.floor(Math.random() * customMobs.length)];
            const health = Math.max(1, Number(mob.health) || 60);
            const size = Math.max(8, Math.min(120, Number(mob.size) || 22));
            const density = Math.max(3, Math.min(18, Math.floor(Number(localStorage.getItem("openWorldEnemyDensityV1")) || 9)));
            enemies.push({ x, y, name: String(mob.name || "custom creature"), radius: size, hp: health, maxHp: health, speed: Math.max(1, Number(mob.speed) || 35), damage: Math.max(0, Number(mob.damage) || 0), color: "#66d9df", region, density, cooldown: 0, wobble: Math.random() * 6.28, burnTime: 0, burnTick: 0, burnDamage: 0, voidTime: 0, voidTick: 0, voidDamage: 0, frozen: 0, customMobId: mob.id, customElements: mob.elements.slice(0, 40).map(element => ({ ...element, animation: element.animation ? { ...element.animation } : null })), customAttacks: Array.isArray(mob.attacks) ? mob.attacks.map(attack => ({ ...attack, elementIds: Array.isArray(attack.elementIds) ? [...attack.elementIds] : [] })) : [], customAttackCooldown: 1.2, customAttackIndex: 0, thrownElements: new Set(), animationClock: Math.random() * 4, moving: false, attackTime: 0 });
            return;
        }
        const regionNames = [
            ["riftling", "hollow crawler", "rift brute"],
            ["crystal mite", "shard crawler", "crystal guardian"],
            ["ruin wisp", "rift stalker", "ruin brute"],
            ["emberling", "magma crawler", "ash brute"],
            ["enderling", "void watcher", "end sentinel"],
            ["deep lurker", "sculk stalker", "echo brute"],
            ["siftling", "sift crawler", "sift brute"]
        ];
        const names = regionNames[region] || regionNames[0];
        const roll = Math.random();
        const tier = roll > .88 ? 2 : roll > .48 ? 1 : 0;
        const sprite = tier === 2 ? "#8d4358" : tier === 1 ? "#624b8b" : "#4a7772";
        const dimensionScale = [1, 1.08, 1.15, 1.3, 1.25, 1.55, 1.3][region] || 1;
        const hp = Math.round([34, 58, 125][tier] * dimensionScale);
        const speedScale = [1, .95, 1.08, 1.18, 1.12, .88, 1.22][region] || 1;
        const damageScale = [1, 1.05, 1.1, 1.2, 1.16, 1.45, 1.1][region] || 1;
        const density = Math.max(3, Math.min(18, Math.floor(Number(localStorage.getItem("openWorldEnemyDensityV1")) || 9)));
        enemies.push({ x, y, radius: [15, 18, 25][tier], hp, maxHp: hp, speed: Math.round([43, 35, 26][tier] * speedScale), damage: Math.round([7, 10, 17][tier] * damageScale), color: region >= 3 ? regions[region].accent : sprite, name: names[tier], region, density, cooldown: 0, wobble: Math.random() * 6.28, burnTime: 0, burnTick: 0, burnDamage: 0, voidTime: 0, voidTick: 0, voidDamage: 0, frozen: 0 });
    }

    function spawnDungeonBoss(id, x, y, region) {
        const bosses = {
            copper: { name: "copper monstrosity", hp: 1800, radius: 48, color: "#9b6e3d", damage: 28 },
            enchanter: { name: "prime enchanter", hp: 1450, radius: 42, color: "#52a9ef", damage: 24 },
            siftHeart: { name: "sift heart", hp: 2100, radius: 52, color: "#e1c45c", damage: 32 }
        };
        const boss = bosses[id];
        if (!boss) return;
        enemies.push({ ...boss, x, y, maxHp: boss.hp, speed: 38, region, density: 0, cooldown: 0, wobble: 0, bossId: id, burnTime: 0, burnDamage: 0, voidTime: 0, voidDamage: 0, frozen: 0 });
    }

    function enterDungeon(place) {
        if (place.dungeon === "copper" && worldProgress.bosses.copper) { setNotice("the copper monstrosity has already fallen · its green note block is secured"); return; }
        if (place.dungeon === "enchanter" && worldProgress.bosses.enchanter) { setNotice("the prime enchanter has already fallen · its blue note block is secured"); return; }
        const region = place.region;
        const centerX = place.x;
        const centerY = place.y;
        const pattern = (region + Array.from(place.id).reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 4;
        const obstaclePatterns = [
            [{ x: -250, y: -78, w: 120, h: 42 }, { x: 130, y: 38, w: 120, h: 42 }],
            [{ x: -270, y: -112, w: 110, h: 54 }, { x: 160, y: -12, w: 105, h: 50 }, { x: -90, y: 34, w: 92, h: 42 }],
            [{ x: -210, y: -24, w: 84, h: 84 }, { x: 126, y: -106, w: 84, h: 84 }, { x: 40, y: 82, w: 120, h: 38 }],
            [{ x: -298, y: -38, w: 92, h: 42 }, { x: 208, y: -118, w: 76, h: 76 }, { x: -72, y: -118, w: 76, h: 76 }, { x: 88, y: 54, w: 112, h: 40 }]
        ];
        dungeonRun = {
            id: place.id,
            kind: place.dungeon,
            region,
            returnX: player.x,
            returnY: player.y,
            centerX,
            centerY,
            bounds: { left: centerX - 360, right: centerX + 360, top: centerY - 232, bottom: centerY + 232 },
            obstacles: obstaclePatterns[pattern].map(rect => ({ ...rect, x: rect.x + centerX, y: rect.y + centerY })),
            kills: 0,
            requiredKills: place.dungeon === "regional" ? 6 : 0,
            cleared: false,
            sideQuest: place.id === `dungeon-${region}` || place.id === "deep-side-dungeon" || place.id === "sift-heart",
            bossId: place.dungeon === "copper" ? "copper" : place.dungeon === "enchanter" ? "enchanter" : place.dungeon === "sift-heart" ? "siftHeart" : ""
        };
        liveEvent = null;
        enemies.length = 0;
        const exitButton = document.getElementById("leaveOpenWorldDungeon");
        if (exitButton) exitButton.hidden = false;
        player.x = centerX;
        player.y = centerY + 168;
        if (dungeonRun.bossId) {
            spawnDungeonBoss(dungeonRun.bossId, centerX, centerY - 112, region);
            setNotice(`dungeon entered · defeat the ${dungeonRun.bossId === "copper" ? "copper monstrosity" : dungeonRun.bossId === "enchanter" ? "prime enchanter" : "sift heart"}`);
        } else {
            for (let index = 0; index < dungeonRun.requiredKills; index += 1) {
                const angle = index * Math.PI * 2 / dungeonRun.requiredKills;
                spawnEnemy(centerX + Math.cos(angle) * 210, centerY + Math.sin(angle) * 116, region);
            }
            setNotice("dungeon entered · clear the chamber, then return to the doorway");
        }
        focusWorld();
    }

    function leaveDungeon() {
        if (!dungeonRun) return;
        const region = dungeonRun.region;
        const cleared = dungeonRun.cleared;
        const sideQuest = dungeonRun.sideQuest;
        const dungeonId = dungeonRun.id;
        const returnX = dungeonRun.returnX;
        const returnY = dungeonRun.returnY;
        enemies.length = 0;
        dungeonRun = null;
        const exitButton = document.getElementById("leaveOpenWorldDungeon");
        if (exitButton) exitButton.hidden = true;
        player.x = returnX;
        player.y = returnY;
        if (cleared && sideQuest && !worldProgress.sideComplete[region]) {
            worldProgress.sideComplete[region] = true;
            const place = locations.find(entry => entry.id === dungeonId);
            if (place) place.cleared = true;
            saveWorldProgress();
            setNotice("side quest complete · your core quest is active again");
        } else setNotice("you left the dungeon");
    }

    function interact() {
        if (dungeonRun) {
            const exitX = dungeonRun.centerX;
            const exitY = dungeonRun.centerY + 202;
            if (Math.hypot(player.x - exitX, player.y - exitY) < 118) leaveDungeon();
            else setNotice(dungeonRun.cleared ? "return to the doorway and press f to leave" : "the dungeon exit is behind you · finish the chamber or retreat to the doorway");
            return;
        }
        const region = areaFor(player.x);
        const place = locations.filter(entry => entry.region === region).sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
        if (!place || Math.hypot(place.x - player.x, place.y - player.y) > 105) { setNotice("explore nearby and press f at a structure"); return; }
        if (place.type === "station") {
            if (!worldProgress.stations.includes(place.id)) {
                worldProgress.stations.push(place.id);
                saveWorldProgress();
                setNotice(`${place.name} discovered · return here to travel between known stations`);
            } else openStationTravel(place);
            return;
        }
        if (place.type === "village") { setNotice("village hub · rest, check the map, and choose your next route"); return; }
        if (place.type === "core-giver") { const quest = currentQuest(); setNotice(`${quest.title} · ${quest.progress}`); return; }
        if (place.type === "side-giver") { setNotice(worldProgress.sideComplete[region] ? "side quest complete · your core quest is active" : "side quest · clear the marked local dungeon to resume the core quest"); return; }
        if (place.type === "deep-entrance") {
            if (!areaUnlocked(deepDarkIndex)) { setNotice("the deep dark entrance is sealed · finish the rift ruins core quest"); return; }
            player.x = areaCenters[deepDarkIndex].x - 560; player.y = areaCenters[deepDarkIndex].y + 500; unlockArea(deepDarkIndex);
            setNotice("entered the deep dark · find both boss dungeons and the portal at the far end"); return;
        }
        if (place.type === "deep-return") { player.x = areaCenters[2].x + 420; player.y = areaCenters[2].y + 120; setNotice("returned to the rift ruins"); return; }
        if (place.type === "sift-portal") {
            if (!worldProgress.noteBlocks.green || !worldProgress.noteBlocks.blue) {
                const missing = [!worldProgress.noteBlocks.green && "green note block from the copper monstrosity", !worldProgress.noteBlocks.blue && "blue note block from the prime enchanter"].filter(Boolean).join(" and ");
                setNotice(`portal incomplete · obtain the ${missing}`); return;
            }
            unlockArea(siftIndex); player.x = areaCenters[siftIndex].x - 560; player.y = areaCenters[siftIndex].y + 500;
            setNotice("the sift portal is complete · entered the sift"); return;
        }
        if (place.type === "sift-return") { player.x = areaCenters[deepDarkIndex].x + 420; player.y = areaCenters[deepDarkIndex].y + 40; setNotice("returned to the deep dark"); return; }
        if (place.type === "dungeon") enterDungeon(place);
    }

    function openStationTravel(origin) {
        const destinations = locations.filter(place => place.type === "station" && worldProgress.stations.includes(place.id) && areaUnlocked(place.region) && place.id !== origin.id);
        travelSelect.replaceChildren(...destinations.map(place => new Option(place.name, place.id)));
        travelStatus.textContent = destinations.length ? "choose a discovered station" : "no other stations discovered yet · explore new regions and find their stations";
        travelPanel.hidden = false;
    }

    function travelToStation() {
        const destination = locations.find(place => place.id === travelSelect.value && place.type === "station" && worldProgress.stations.includes(place.id) && areaUnlocked(place.region));
        if (!destination) { travelStatus.textContent = "discover another station before traveling"; return; }
        player.x = destination.x;
        player.y = destination.y;
        travelPanel.hidden = true;
        setNotice(`traveled to ${destination.name}`);
        focusWorld();
    }

    function currentQuest() {
        const region = areaFor(player.x);
        if (liveEvent?.region === region) {
            return { type: "liveQuest", title: "live event · rift surge", description: `defeat the event guardian in ${areaNames[region]} before it escapes`, progress: liveEvent.remaining > 0 ? `${liveEvent.remaining.toFixed(0)} seconds remaining` : "event ended" };
        }
        if (!worldProgress.sideComplete[region]) {
            const questName = `clear the ${dungeonNames[region]}`;
            return { type: "sideQuest", title: `side quest · ${questName}`, description: "this side quest temporarily replaces your core quest · find the dungeon icon and press f at its entrance", progress: "dungeon not cleared" };
        }
        if (region < surfaceRegionCount) {
            const kills = Number(worldProgress.coreKills[region]) || 0;
            if (worldProgress.coreComplete[region]) return { type: "coreQuest", title: "core quest · region secured", description: region === 2 ? "the deep dark entrance has been revealed somewhere in the rift ruins" : "the region is secured · keep exploring to uncover the next part of the world", progress: "complete" };
            return { type: "coreQuest", title: "core quest · clear the route", description: `defeat creatures across ${areaNames[region]} while you explore`, progress: `${Math.min(5, kills)} / 5 creatures defeated` };
        }
        if (region === deepDarkIndex) {
            const notes = noteBlockCount();
            return { type: "coreQuest", title: "core quest · complete the sift portal", description: "defeat the copper monstrosity for the green note block and the prime enchanter for the blue one", progress: `${notes} / 2 note blocks · ${worldProgress.noteBlocks.green ? "green ✓" : "green missing"} · ${worldProgress.noteBlocks.blue ? "blue ✓" : "blue missing"}` };
        }
        if (worldProgress.coreComplete[siftIndex]) return { type: "coreQuest", title: "core quest · the sift is mapped", description: "the sift route is fully charted · the open world remains yours to explore", progress: "complete" };
        const siftKills = Number(worldProgress.coreKills[siftIndex]) || 0;
        return { type: "coreQuest", title: "core quest · chart the sift", description: "defeat creatures in the sift and map its strange terrain", progress: `${Math.min(8, siftKills)} / 8 creatures defeated` };
    }

    function updateQuestHud() {
        if (!questIcon || !questTitle || !questDescription || !questProgress) return;
        const quest = currentQuest();
        const eventLine = liveEvent && liveEvent.region !== areaFor(player.x) ? `live event active in ${areaNames[liveEvent.region]} · ${liveEvent.remaining.toFixed(0)} seconds` : "";
        const description = eventLine ? `${quest.description} · ${eventLine}` : quest.description;
        const next = JSON.stringify([quest.type, quest.title, description, quest.progress]);
        if (next === lastQuestHud) return;
        lastQuestHud = next;
        questIcon.src = mapIconSources[quest.type];
        questIcon.alt = quest.type === "coreQuest" ? "core quest" : quest.type === "sideQuest" ? "side quest" : "live event quest";
        questTitle.textContent = quest.title;
        questDescription.textContent = description;
        questProgress.textContent = quest.progress;
    }

    function completeEnemy(enemy) {
        const region = enemy.region;
        if (enemy.bossId === "copper") {
            worldProgress.bosses.copper = true;
            worldProgress.noteBlocks.green = true;
            if (dungeonRun) dungeonRun.cleared = true;
            saveWorldProgress();
            setNotice("copper monstrosity defeated · obtained the green note block");
        } else if (enemy.bossId === "enchanter") {
            worldProgress.bosses.enchanter = true;
            worldProgress.noteBlocks.blue = true;
            if (dungeonRun) dungeonRun.cleared = true;
            saveWorldProgress();
            setNotice("prime enchanter defeated · obtained the blue note block");
        } else if (enemy.bossId === "siftHeart") {
            worldProgress.bosses.siftHeart = true;
            saveWorldProgress();
            if (dungeonRun) dungeonRun.cleared = true;
            setNotice("the sift heart is quiet · dungeon cleared");
        } else if (enemy.liveEvent && liveEvent) {
            liveEvent = null;
            worldProgress.eventWins += 1;
            saveWorldProgress();
            souls = Math.min(100, souls + 25);
            setNotice("live event complete · rift surge repelled · +25 souls");
        } else if (dungeonRun) {
            dungeonRun.kills += 1;
            if (dungeonRun.kills >= dungeonRun.requiredKills) {
                dungeonRun.cleared = true;
                if (dungeonRun.sideQuest && !worldProgress.sideComplete[region]) {
                    worldProgress.sideComplete[region] = true;
                    const place = locations.find(entry => entry.id === dungeonRun.id);
                    if (place) place.cleared = true;
                    saveWorldProgress();
                    setNotice("dungeon cleared · side quest complete · core quest resumed");
                } else setNotice("dungeon chamber cleared · press f at the exit to leave");
            }
        } else if (region < surfaceRegionCount && worldProgress.sideComplete[region] && !worldProgress.coreComplete[region]) {
            worldProgress.coreKills[region] = (Number(worldProgress.coreKills[region]) || 0) + 1;
            if (worldProgress.coreKills[region] >= 5) {
                worldProgress.coreComplete[region] = true;
                setNotice(region === 2 ? "rift ruins secured · the deep dark entrance is now open" : `core quest complete · ${areaNames[region]} secured`);
            }
            saveWorldProgress();
        } else if (region === siftIndex && worldProgress.sideComplete[region] && !worldProgress.coreComplete[region]) {
            worldProgress.coreKills[region] = (Number(worldProgress.coreKills[region]) || 0) + 1;
            if (worldProgress.coreKills[region] >= 8) {
                worldProgress.coreComplete[region] = true;
                setNotice("sift core quest complete · its routes are mapped");
            }
            saveWorldProgress();
        }
    }

    function ensureEnemies() {
        const region = areaFor(player.x);
        if (!areaUnlocked(region) || dungeonRun) return;
        ensureWorldChunks();
        const nearby = enemies.filter(enemy => enemy.region === region).length;
        const density = Math.max(3, Math.min(18, Math.floor(Number(localStorage.getItem("openWorldEnemyDensityV1")) || 9)));
        if (nearby >= density || respawnDelay[region] > 0) return;
        for (let index = nearby; index < Math.min(density, nearby + 2); index += 1) {
            let x = player.x + (Math.random() - .5) * 1500;
            let y = player.y + (Math.random() - .5) * 1100;
            for (let tries = 0; tries < 12 && Math.hypot(x - player.x, y - player.y) < 360; tries += 1) {
                x = player.x + (Math.random() - .5) * 1500;
                y = player.y + (Math.random() - .5) * 1100;
            }
            const spawnRegion = areaFor(x, y);
            if (areaUnlocked(spawnRegion) && !circleHitsDecor(x, y, 24)) spawnEnemy(x, y, spawnRegion);
        }
        respawnDelay[region] = nearby < density ? 2.8 : 0;
    }

    function imageFor(item) {
        if (!item?.icon) return null;
        if (!images.has(item.icon)) {
            const image = new Image();
            image.src = item.icon;
            images.set(item.icon, image);
        }
        const image = images.get(item.icon);
        return image.complete && image.naturalWidth ? image : null;
    }

    function drawGround(cameraX, cameraY) {
        const tileSize = 72;
        const startX = Math.floor(cameraX / tileSize) * tileSize;
        const startY = Math.floor(cameraY / tileSize) * tileSize;
        for (let worldY = startY; worldY < cameraY + canvas.height + tileSize; worldY += tileSize) {
            for (let worldX = startX; worldX < cameraX + canvas.width + tileSize; worldX += tileSize) {
                const region = areaFor(worldX + tileSize / 2, worldY + tileSize / 2);
                const colors = regions[region];
                const grain = hash(worldX * 31 + worldY * 17 + region) % 100;
                ctx.fillStyle = colors.ground;
                ctx.fillRect(worldX - cameraX, worldY - cameraY, tileSize + 1, tileSize + 1);
                if (grain > 32) {
                    ctx.fillStyle = grain > 82 ? `${colors.detail}55` : `${colors.detail}25`;
                    const pad = 8 + grain % 18;
                    ctx.beginPath();
                    ctx.ellipse(worldX - cameraX + pad, worldY - cameraY + tileSize - pad, 11 + grain % 15, 5 + grain % 7, grain * .02, 0, Math.PI * 2);
                    ctx.fill();
                }
                if (grain < 14) {
                    ctx.fillStyle = `${colors.accent}35`;
                    ctx.beginPath();
                    ctx.ellipse(worldX - cameraX + 52, worldY - cameraY + 20, 12, 5, -.4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
    }

    function worldLocationIcon(place) {
        if (place.type === "station") return "station";
        if (place.type === "village") return "village";
        if (place.type === "core-giver") return "coreGiver";
        if (place.type === "side-giver") return "sideGiver";
        if (place.type === "deep-entrance") return "deepEntrance";
        if (place.type === "deep-return") return "deepPortal";
        if (place.type === "sift-portal") return "siftPortal";
        if (place.type === "sift-return") return "deepPortal";
        return "dungeon";
    }

    function drawMinecartStation(x, y, color, size = 20) {
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, size * .12);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-size, size * .55); ctx.lineTo(size, size * .55);
        ctx.moveTo(-size * .72, size * .82); ctx.lineTo(size * .72, size * .82);
        ctx.stroke();
        ctx.fillStyle = "#101923";
        ctx.strokeStyle = "#e8fbff";
        ctx.lineWidth = Math.max(2, size * .1);
        ctx.beginPath();
        ctx.roundRect(-size * .58, -size * .42, size * 1.16, size * .82, size * .16);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = color;
        ctx.fillRect(-size * .37, -size * .27, size * .74, size * .22);
        ctx.fillStyle = "#e8fbff";
        for (const wheelX of [-size * .34, size * .34]) {
            ctx.beginPath(); ctx.arc(wheelX, size * .49, size * .13, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    function drawWorldLocations(cameraX, cameraY) {
        for (const place of locations) {
            if (place.type === "core-giver" || place.type === "side-giver") continue;
            if (place.region !== areaFor(player.x)) continue;
            const x = place.x - cameraX;
            const y = place.y - cameraY;
            if (x < -70 || y < -70 || x > canvas.width + 70 || y > canvas.height + 70) continue;
            const icon = mapIcons.get(worldLocationIcon(place));
            const locked = !areaUnlocked(place.region) || (place.type === "sift-portal" && noteBlockCount() < 2);
            ctx.save();
            ctx.globalAlpha = locked ? .38 : 1;
            ctx.shadowColor = locked ? "#77818c" : regions[place.region].accent;
            ctx.shadowBlur = 18;
            if (place.type === "station") {
                drawMinecartStation(x, y, regions[place.region].accent, 20);
            } else if (icon?.complete && icon.naturalWidth) {
                ctx.imageSmoothingEnabled = false;
                const scale = Math.min(52 / icon.naturalWidth, 52 / icon.naturalHeight);
                const width = icon.naturalWidth * scale;
                const height = icon.naturalHeight * scale;
                ctx.drawImage(icon, x - width / 2, y - height / 2, width, height);
            } else {
                ctx.fillStyle = regions[place.region].accent;
                ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;
            const label = place.type === "station" ? "minecart station" : place.type === "village" ? "village" : place.type === "core-giver" ? "core quest" : place.type === "side-giver" ? "side quest" : place.type === "deep-entrance" ? "deep dark" : place.type === "sift-portal" ? "sift portal" : place.dungeon === "copper" ? "copper vault" : place.dungeon === "enchanter" ? "enchanter vault" : place.dungeon === "sift-heart" ? "sift heart" : place.type.includes("return") ? "return portal" : dungeonNames[place.region];
            ctx.font = "bold 11px sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#071018";
            ctx.strokeText(label, x, y + 38);
            ctx.fillStyle = "#f4fbff";
            ctx.fillText(label, x, y + 38);
            if (Math.hypot(place.x - player.x, place.y - player.y) < 108) {
                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 12px sans-serif";
                ctx.fillText("press f", x, y - 42);
            }
            ctx.restore();
        }
    }

    function drawDungeon(cameraX, cameraY) {
        const run = dungeonRun;
        const left = run.bounds.left - cameraX;
        const top = run.bounds.top - cameraY;
        ctx.fillStyle = "#111821";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = run.kind === "copper" ? "#35251d" : run.kind === "enchanter" ? "#1e2b3d" : run.kind === "sift-heart" ? "#34301c" : run.region === deepDarkIndex ? "#182128" : "#27252b";
        ctx.fillRect(left, top, run.bounds.right - run.bounds.left, run.bounds.bottom - run.bounds.top);
        ctx.save();
        ctx.beginPath(); ctx.rect(left, top, run.bounds.right - run.bounds.left, run.bounds.bottom - run.bounds.top); ctx.clip();
        const tile = 48;
        for (let y = Math.floor(run.bounds.top / tile) * tile; y < run.bounds.bottom; y += tile) {
            for (let x = Math.floor(run.bounds.left / tile) * tile; x < run.bounds.right; x += tile) {
                const shade = hash(x * 19 + y * 31 + run.region) % 5;
                ctx.fillStyle = shade % 2 ? "#ffffff08" : "#00000013";
                ctx.fillRect(x - cameraX + 1, y - cameraY + 1, tile - 2, tile - 2);
            }
        }
        ctx.restore();
        ctx.fillStyle = "#070b10";
        ctx.fillRect(left, top, run.bounds.right - run.bounds.left, 18);
        ctx.fillRect(left, top, 18, run.bounds.bottom - run.bounds.top);
        ctx.fillRect(left, run.bounds.bottom - cameraY - 18, run.bounds.right - run.bounds.left, 18);
        ctx.fillRect(run.bounds.right - cameraX - 18, top, 18, run.bounds.bottom - run.bounds.top);
        for (const rect of run.obstacles) {
            ctx.fillStyle = run.region === deepDarkIndex ? "#34434b" : "#494248";
            ctx.fillRect(rect.x - cameraX, rect.y - cameraY, rect.w, rect.h);
            ctx.fillStyle = "#ffffff16";
            ctx.fillRect(rect.x - cameraX + 5, rect.y - cameraY + 5, rect.w - 10, 5);
        }
        ctx.fillStyle = "#d8edf4";
        ctx.font = "bold 18px sans-serif";
        ctx.textAlign = "center";
        const title = run.kind === "copper" ? "copper monstrosity vault" : run.kind === "enchanter" ? "prime enchanter vault" : run.kind === "sift-heart" ? "the sift heart" : dungeonNames[run.region];
        ctx.fillText(title, canvas.width / 2, 31);
        ctx.font = "12px sans-serif";
        ctx.fillStyle = "#b9ccd4";
        ctx.fillText(run.bossId ? "defeat the boss and claim its note block" : `${Math.min(run.kills, run.requiredKills)} / ${run.requiredKills} creatures cleared`, canvas.width / 2, 50);
        const exitIcon = mapIcons.get("deepPortal");
        const exitX = run.centerX - cameraX;
        const exitY = run.centerY + 202 - cameraY;
        if (exitIcon?.complete && exitIcon.naturalWidth) ctx.drawImage(exitIcon, exitX - 19, exitY - 22, 38, 38);
        ctx.fillStyle = "#effaff";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText("exit · press f", exitX, exitY - 28);
    }

    function drawDecor(cameraX, cameraY) {
        for (const piece of decor) {
            const x = piece.x - cameraX;
            const y = piece.y - cameraY;
            if (x < -45 || y < -45 || x > canvas.width + 45 || y > canvas.height + 45) continue;
            const region = regions[areaFor(piece.x, piece.y)];
            ctx.fillStyle = "#080d1090";
            ctx.beginPath(); ctx.ellipse(x + 5, y + piece.size * .42, piece.size * .68, piece.size * .27, 0, 0, Math.PI * 2); ctx.fill();
            if (piece.kind === "tree") {
                const block = (bx, by, size, rise, top, left, right) => {
                    ctx.fillStyle = left; ctx.beginPath(); ctx.moveTo(bx - size / 2, by); ctx.lineTo(bx, by + size * .25); ctx.lineTo(bx, by + size * .25 + rise); ctx.lineTo(bx - size / 2, by + rise); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = right; ctx.beginPath(); ctx.moveTo(bx + size / 2, by); ctx.lineTo(bx, by + size * .25); ctx.lineTo(bx, by + size * .25 + rise); ctx.lineTo(bx + size / 2, by + rise); ctx.closePath(); ctx.fill();
                    ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(bx, by - size * .25); ctx.lineTo(bx + size / 2, by); ctx.lineTo(bx, by + size * .25); ctx.lineTo(bx - size / 2, by); ctx.closePath(); ctx.fill();
                };
                const trunk = piece.size * .2;
                ctx.fillStyle = "#4c3525"; ctx.fillRect(x - trunk / 2, y - piece.size * .12, trunk, piece.size * .76);
                block(x, y - piece.size * .42, piece.size * .8, piece.size * .36, "#6f8a5b", "#304b3a", "#456847");
                block(x - piece.size * .2, y - piece.size * .66, piece.size * .56, piece.size * .31, "#819d68", "#3d5943", "#54764d");
                block(x + piece.size * .18, y - piece.size * .83, piece.size * .46, piece.size * .27, "#90a96c", "#496344", "#5b7c50");
            } else if (piece.kind === "crystal") {
                ctx.fillStyle = region.accent; ctx.shadowColor = region.accent; ctx.shadowBlur = 13;
                ctx.beginPath(); ctx.moveTo(x, y - piece.size * .68); ctx.lineTo(x + piece.size * .27, y - piece.size * .03); ctx.lineTo(x + piece.size * .09, y + piece.size * .42); ctx.lineTo(x - piece.size * .2, y + piece.size * .3); ctx.lineTo(x - piece.size * .28, y - piece.size * .08); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
            } else if (piece.kind === "pillar" || piece.kind === "bone") {
                ctx.fillStyle = piece.kind === "bone" ? "#c5b9a0" : "#565665";
                ctx.fillRect(x - piece.size * .25, y - piece.size * .75, piece.size * .5, piece.size * .95);
                ctx.fillStyle = piece.kind === "bone" ? "#ece1c9" : region.accent;
                ctx.fillRect(x - piece.size * .38, y - piece.size * .8, piece.size * .76, piece.size * .2);
                ctx.fillRect(x - piece.size * .34, y + piece.size * .13, piece.size * .68, piece.size * .18);
            } else if (piece.kind === "sculk") {
                ctx.fillStyle = "#172d35"; ctx.shadowColor = "#69e9e8"; ctx.shadowBlur = 12;
                ctx.beginPath(); ctx.arc(x, y, piece.size * .4, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = "#82e9e5"; ctx.fillRect(x - 2, y - piece.size * .36, 4, piece.size * .55); ctx.shadowBlur = 0;
            } else if (piece.kind === "cactus") {
                ctx.fillStyle = "#617b45"; ctx.fillRect(x - 5, y - piece.size * .4, 10, piece.size * .8);
                ctx.fillRect(x - 16, y - 4, 11, 5); ctx.fillRect(x - 16, y - 16, 5, 16);
                ctx.fillRect(x + 5, y + 5, 12, 5); ctx.fillRect(x + 12, y - 7, 5, 12);
            } else if (piece.kind === "amber" || piece.kind === "ember") {
                ctx.fillStyle = piece.kind === "ember" ? "#ff7045" : "#d7ac49";
                ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = piece.kind === "ember" ? 15 : 8;
                ctx.beginPath(); ctx.moveTo(x, y - piece.size * .6); ctx.lineTo(x + piece.size * .32, y); ctx.lineTo(x, y + piece.size * .48); ctx.lineTo(x - piece.size * .32, y); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
            } else if (piece.kind === "mushroom") {
                ctx.fillStyle = "#cfb98a"; ctx.fillRect(x - 4, y - 2, 8, piece.size * .4);
                ctx.fillStyle = "#ab6bba"; ctx.beginPath(); ctx.ellipse(x, y - 5, piece.size * .38, piece.size * .24, 0, Math.PI, Math.PI * 2); ctx.fill();
            } else {
                ctx.fillStyle = piece.tone > .5 ? "#737b7c" : "#51595c";
                ctx.beginPath(); ctx.moveTo(x - piece.size * .58, y + piece.size * .25); ctx.lineTo(x - piece.size * .4, y - piece.size * .24); ctx.lineTo(x + piece.size * .06, y - piece.size * .48); ctx.lineTo(x + piece.size * .52, y - piece.size * .12); ctx.lineTo(x + piece.size * .43, y + piece.size * .3); ctx.closePath(); ctx.fill();
                ctx.fillStyle = region.accent; ctx.globalAlpha = .55; ctx.fillRect(x - piece.size * .08, y - piece.size * .27, 3, piece.size * .4); ctx.globalAlpha = 1;
            }
        }
    }

    const customMobImages = new Map();

    function drawEnemyHealth(enemy, x, y) {
        ctx.fillStyle = "#10151d";
        ctx.fillRect(x - enemy.radius, y - enemy.radius - 9, enemy.radius * 2, 4);
        ctx.fillStyle = "#ff5379";
        ctx.fillRect(x - enemy.radius, y - enemy.radius - 9, enemy.radius * 2 * Math.max(0, enemy.hp / enemy.maxHp), 4);
    }

    function drawCustomMob(enemy, x, y) {
        const phase = enemy.attackTime > 0 ? "attack" : enemy.moving ? "walk" : "idle";
        for (const element of enemy.customElements || []) {
            if (enemy.thrownElements?.has(element.id)) continue;
            const animation = element.animation || {};
            const duration = Math.max(.1, Number(animation.duration) || 1);
            const progress = animation.loop === false ? Math.min(1, enemy.animationClock / duration) : (enemy.animationClock / duration) % 1;
            const wave = (1 - Math.cos(progress * Math.PI * 2)) / 2;
            const animates = animation.state === phase;
            const orbit = animation.motion === "orbit";
            const angle = enemy.animationClock * (Number(animation.orbitSpeed) || 1.5) + (Number(element.rotation) || 0) * Math.PI / 180;
            const orbitRadius = Math.max(0, Number(animation.orbitRadius) || 0);
            const orbitX = orbit ? Math.cos(angle) * orbitRadius : 0;
            const orbitY = orbit ? Math.sin(angle) * orbitRadius : 0;
            const orbitRotation = orbit && animation.orbitSpin !== false ? angle * 180 / Math.PI : 0;
            const fromRotation = Number(animation.fromRotation) || 0;
            const toRotation = Number(animation.toRotation) || 0;
            const rotation = (Number(element.rotation) || 0) + orbitRotation + (animates ? fromRotation + (toRotation - fromRotation) * wave : 0);
            const fromY = Number(animation.fromY) || 0;
            const toY = Number(animation.toY) || 0;
            const offsetY = orbitY + (animates ? fromY + (toY - fromY) * wave : 0);
            const fromScale = Number(animation.fromScale) || 1;
            const toScale = Number(animation.toScale) || 1;
            const scale = animates ? fromScale + (toScale - fromScale) * wave : 1;
            const width = Math.max(2, Math.min(240, Number(element.width) || 32));
            const height = Math.max(2, Math.min(240, Number(element.height) || 32));
            ctx.save();
            ctx.translate(x + (Number(element.x) || 0) + orbitX, y + (Number(element.y) || 0) + offsetY);
            ctx.rotate(rotation * Math.PI / 180);
            ctx.scale(scale, scale);
            ctx.fillStyle = element.color || "#62d9df";
            if (element.type === "image" && element.src) {
                let image = customMobImages.get(element.src);
                if (!image) { image = new Image(); image.src = element.src; customMobImages.set(element.src, image); }
                if (image.complete && image.naturalWidth) ctx.drawImage(image, -width / 2, -height / 2, width, height);
            } else if (element.type === "circle" || element.type === "ellipse") {
                ctx.beginPath(); ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2); ctx.fill();
            } else if (["triangle", "diamond", "star", "hexagon"].includes(element.type)) {
                const points = element.type === "triangle" ? 3 : element.type === "diamond" ? 4 : element.type === "hexagon" ? 6 : 10;
                ctx.beginPath();
                for (let index = 0; index < points; index += 1) {
                    const angle = -Math.PI / 2 + index * Math.PI * 2 / points;
                    const pointScale = element.type === "star" && index % 2 ? .42 : 1;
                    const pointX = Math.cos(angle) * width / 2 * pointScale;
                    const pointY = Math.sin(angle) * height / 2 * pointScale;
                    if (!index) ctx.moveTo(pointX, pointY); else ctx.lineTo(pointX, pointY);
                }
                ctx.closePath(); ctx.fill();
            } else if (element.type === "ring") {
                ctx.beginPath(); ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2); ctx.lineWidth = Math.max(2, Math.min(width, height) * .14); ctx.strokeStyle = element.color || "#62d9df"; ctx.stroke();
            } else if (element.type === "line") {
                ctx.beginPath(); ctx.moveTo(-width / 2, 0); ctx.lineTo(width / 2, 0); ctx.lineWidth = Math.max(2, height * .16); ctx.lineCap = "round"; ctx.strokeStyle = element.color || "#62d9df"; ctx.stroke();
            } else if (element.type === "cross") {
                ctx.fillRect(-width * .16, -height / 2, width * .32, height); ctx.fillRect(-width / 2, -height * .16, width, height * .32);
            } else ctx.fillRect(-width / 2, -height / 2, width, height);
            ctx.restore();
        }
    }

    function drawEnemy(enemy, cameraX, cameraY) {
        const x = enemy.x - cameraX;
        const y = enemy.y - cameraY;
        if (x < -45 || y < -45 || x > canvas.width + 45 || y > canvas.height + 45) return;
        ctx.fillStyle = "#05070b88";
        ctx.beginPath();
        ctx.ellipse(x, y + enemy.radius * .55, enemy.radius * .92, enemy.radius * .42, 0, 0, Math.PI * 2);
        ctx.fill();
        if (enemy.customMobId) {
            drawCustomMob(enemy, x, y);
            drawEnemyHealth(enemy, x, y);
            return;
        }
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.moveTo(x - enemy.radius * .7, y + enemy.radius * .52);
        ctx.lineTo(x - enemy.radius * .54, y - enemy.radius * .25);
        ctx.lineTo(x - enemy.radius * .2, y - enemy.radius * .65);
        ctx.lineTo(x + enemy.radius * .15, y - enemy.radius * .46);
        ctx.lineTo(x + enemy.radius * .5, y - enemy.radius * .58);
        ctx.lineTo(x + enemy.radius * .72, y + enemy.radius * .12);
        ctx.lineTo(x + enemy.radius * .4, y + enemy.radius * .55);
        ctx.closePath(); ctx.fill();
        if (enemy.region === 3) {
            ctx.fillStyle = "#ff9b43";
            ctx.beginPath();
            ctx.moveTo(x - enemy.radius * .45, y - enemy.radius * .35); ctx.lineTo(x - enemy.radius * .58, y - enemy.radius * .9); ctx.lineTo(x - enemy.radius * .12, y - enemy.radius * .58);
            ctx.moveTo(x + enemy.radius * .3, y - enemy.radius * .36); ctx.lineTo(x + enemy.radius * .58, y - enemy.radius * .88); ctx.lineTo(x + enemy.radius * .62, y - enemy.radius * .24);
            ctx.fill();
        } else if (enemy.region === 4) {
            ctx.strokeStyle = "#d7bdffb0"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(x, y, enemy.radius * 1.12, enemy.radius * .45, -.45, 0, Math.PI * 2); ctx.stroke();
        } else if (enemy.region === deepDarkIndex) {
            ctx.strokeStyle = "#79bdc66e"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(x, y, enemy.radius * 1.2, enemy.radius * .55, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (enemy.region === siftIndex) {
            ctx.fillStyle = "#f3d76b";
            for (let mote = 0; mote < 3; mote += 1) {
                const angle = enemy.wobble + mote * Math.PI * 2 / 3;
                ctx.fillRect(x + Math.cos(angle) * enemy.radius * .9 - 2, y + Math.sin(angle) * enemy.radius * .7 - 2, 4, 4);
            }
        }
        ctx.fillStyle = regions[enemy.region].accent; ctx.globalAlpha = .92;
        ctx.fillRect(x - enemy.radius * .35, y - enemy.radius * .18, 4, 3);
        ctx.fillRect(x + enemy.radius * .12, y - enemy.radius * .18, 4, 3); ctx.globalAlpha = 1;
        drawEnemyHealth(enemy, x, y);
        if (enemy.bossId) {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 12px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(enemy.name, x, y - enemy.radius - 17);
        }
    }

    function drawPlayer(cameraX, cameraY) {
        const x = player.x - cameraX;
        const y = player.y - cameraY;
        ctx.fillStyle = "#05070b99";
        ctx.beginPath();
        ctx.ellipse(x, y + 13, 21, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = cloakTime > 0 ? .42 : 1;
        if (selectedcharacterimage?.complete && selectedcharacterimage.naturalWidth) {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(selectedcharacterimage, x - 21, y - 27, 42, 52);
            ctx.restore();
        } else {
            ctx.fillStyle = "#253b50"; ctx.beginPath(); ctx.moveTo(x - 13, y - 9); ctx.lineTo(x + 13, y - 9); ctx.lineTo(x + 15, y + 12); ctx.lineTo(x, y + 20); ctx.lineTo(x - 15, y + 12); ctx.closePath(); ctx.fill();
            ctx.fillStyle = "#47b9cb"; ctx.fillRect(x - 11, y - 7, 22, 15);
            ctx.fillStyle = "#d8b58d"; ctx.beginPath(); ctx.arc(x, y - 13, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#32243a"; ctx.fillRect(x - 9, y - 18, 18, 6);
        }
        const weaponImage = imageFor(selectedWeapon);
        if (selectedWeapon?.name.trim().toLowerCase() === "sculker claws") {
            sculkerClawSprites.forEach((image, index) => {
                if (!image.complete || !image.naturalWidth) return;
                const side = index === 0 ? -1 : 1;
                const clawX = x + side * 24;
                const clawY = y + 1;
                const height = 44;
                const width = height * image.naturalWidth / image.naturalHeight;
                ctx.save();
                ctx.globalAlpha = cloakTime > 0 ? .55 : 1;
                ctx.imageSmoothingEnabled = false;
                ctx.shadowColor = regions[areaFor(player.x)].accent;
                ctx.shadowBlur = 9;
                ctx.drawImage(image, clawX - width / 2, clawY - height / 2, width, height);
                ctx.restore();
            });
        } else if (weaponImage) {
            ctx.save();
            const aspect = weaponImage.naturalWidth / weaponImage.naturalHeight || 1;
            const height = 82;
            const width = Math.max(44, Math.min(112, height * aspect));
            const handX = x + Math.cos(player.facing) * 31;
            const handY = y + Math.sin(player.facing) * 31 - 2;
            ctx.strokeStyle = "#d8b58d"; ctx.lineWidth = 7; ctx.lineCap = "round";
            ctx.beginPath(); ctx.moveTo(x + Math.cos(player.facing) * 8, y + Math.sin(player.facing) * 8); ctx.lineTo(handX, handY); ctx.stroke();
            ctx.imageSmoothingEnabled = false;
            ctx.shadowColor = "#091018"; ctx.shadowBlur = 7;
            ctx.drawImage(weaponImage, handX - width * .28, handY - height * .7, width, height);
            ctx.restore();
        } else {
            ctx.strokeStyle = "#f6d37b";
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(x + Math.cos(player.facing) * 11, y + Math.sin(player.facing) * 11);
            ctx.lineTo(x + Math.cos(player.facing) * 55, y + Math.sin(player.facing) * 55);
            ctx.stroke();
        }
        if (selectedArtifact) {
            const artifactImage = imageFor(selectedArtifact);
            if (artifactImage) {
                const size = 42;
                ctx.save();
                ctx.globalAlpha = cloakTime > 0 ? .42 : .96;
                ctx.translate(x - Math.cos(player.facing) * 23, y - Math.sin(player.facing) * 23 - 25);
                ctx.imageSmoothingEnabled = false;
                ctx.shadowColor = regions[areaFor(player.x)].accent; ctx.shadowBlur = 10;
                ctx.drawImage(artifactImage, -size / 2, -size / 2, size, size);
                ctx.restore();
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawEffects(cameraX, cameraY) {
        for (const bolt of projectiles) {
            const screenX = bolt.x - cameraX;
            const screenY = bolt.y - cameraY;
            if (bolt.kind === "stormlander-throw") {
                const image = imageFor(bolt.weaponItem || selectedWeapon);
                if (image) {
                    const size = 52;
                    ctx.save(); ctx.translate(screenX, screenY); ctx.rotate(Math.atan2(bolt.vy, bolt.vx));
                    ctx.imageSmoothingEnabled = false; ctx.shadowColor = "#63edff"; ctx.shadowBlur = 16;
                    ctx.drawImage(image, -size / 2, -size / 2, size, size); ctx.restore();
                }
                continue;
            }
            const boltImage = bolt.kind === "firework" ? imageFor(selectedArtifact) : null;
            if (boltImage) {
                ctx.save(); ctx.imageSmoothingEnabled = false; ctx.shadowColor = bolt.color; ctx.shadowBlur = 14;
                ctx.drawImage(boltImage, screenX - 22, screenY - 22, 44, 44); ctx.restore();
            } else {
                ctx.fillStyle = bolt.color; ctx.shadowColor = bolt.color; ctx.shadowBlur = 14;
                ctx.beginPath(); ctx.arc(screenX, screenY, bolt.radius, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
            }
        }
        for (const effect of hitFlashes) {
            const duration = effect.duration || .34;
            const progress = Math.max(0, Math.min(1, 1 - effect.life / duration));
            ctx.globalAlpha = Math.max(0, effect.life / duration);
            ctx.strokeStyle = effect.color;
            ctx.lineWidth = effect.explosion ? 8 - progress * 5 : effect.lightning ? 5 : 3;
            ctx.beginPath();
            ctx.arc(effect.x - cameraX, effect.y - cameraY, (effect.explosion ? 22 : effect.wind ? 18 : 7) + progress * (effect.explosion ? 142 : effect.wind ? 172 : 34), 0, Math.PI * 2);
            ctx.stroke();
            if (effect.lightning) {
                ctx.beginPath(); ctx.lineWidth = 6; ctx.moveTo(effect.x - cameraX, effect.y - cameraY - 180);
                ctx.lineTo(effect.x - cameraX - 8, effect.y - cameraY - 110); ctx.lineTo(effect.x - cameraX + 8, effect.y - cameraY - 64); ctx.lineTo(effect.x - cameraX, effect.y - cameraY); ctx.stroke();
            }
            if (effect.beamFromX !== undefined) {
                ctx.beginPath(); ctx.lineWidth = 12 * Math.max(.1, effect.life / .65); ctx.moveTo(effect.beamFromX - cameraX, effect.beamFromY - cameraY); ctx.lineTo(effect.x - cameraX, effect.y - cameraY); ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }
        if (beaconHeld && souls > 0) {
            const end = beamEndpoint();
            ctx.save();
            ctx.lineCap = "round";
            ctx.strokeStyle = "rgba(185,45,255,.28)";
            ctx.lineWidth = 26;
            ctx.shadowColor = "#a300ff";
            ctx.shadowBlur = 30;
            ctx.beginPath(); ctx.moveTo(player.x - cameraX, player.y - cameraY); ctx.lineTo(end.x - cameraX, end.y - cameraY); ctx.stroke();
            ctx.strokeStyle = "#e1a5ff";
            ctx.lineWidth = 7;
            ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.moveTo(player.x - cameraX, player.y - cameraY); ctx.lineTo(end.x - cameraX, end.y - cameraY); ctx.stroke();
            ctx.restore();
        }
        for (const enemy of enemies) {
            if (enemy.burnTime > 0) {
                ctx.fillStyle = "#ff9b43"; ctx.globalAlpha = .85;
                ctx.beginPath(); ctx.arc(enemy.x - cameraX, enemy.y - cameraY - enemy.radius, 4, 0, Math.PI * 2); ctx.fill();
                ctx.globalAlpha = 1;
            }
        }
    }

    function drawMap() {
        if (localStorage.getItem("inventoryOpenWorldMinimapV1") === "false") return;
        const width = Math.min(360, canvas.width - 32);
        const height = Math.min(252, canvas.height * .36);
        const x = canvas.width - width - 16;
        const y = 144;
        const inset = 12;
        const mapX = x + inset;
        const mapY = y + 34;
        const mapWidth = width - inset * 2;
        const mapHeight = height - 46;
        const viewWidth = 1260;
        const viewHeight = viewWidth * mapHeight / mapWidth;
        const worldLeft = player.x - viewWidth / 2;
        const worldTop = player.y - viewHeight / 2;
        const pointOnMap = (worldX, worldY) => ({
            x: mapX + (worldX - worldLeft) / viewWidth * mapWidth,
            y: mapY + (worldY - worldTop) / viewHeight * mapHeight
        });
        ctx.save();
        ctx.fillStyle = "#071018f5";
        ctx.strokeStyle = "#9beaff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, 14);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#72dff533";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x + 5, y + 5, width - 10, height - 10, 10);
        ctx.stroke();
        ctx.fillStyle = "#d8edf4";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${areaNames[areaFor(player.x)]}${dungeonRun ? " · dungeon" : ""}`, x + 14, y + 23, width - 28);
        ctx.save();
        ctx.beginPath(); ctx.rect(mapX, mapY, mapWidth, mapHeight); ctx.clip();
        const cell = 10;
        for (let wx = Math.floor(worldLeft / cell) * cell; wx < worldLeft + viewWidth; wx += cell) {
        for (let wy = Math.floor(worldTop / cell) * cell; wy < worldTop + viewHeight; wy += cell) {
                const region = areaFor(wx, wy);
                const p = pointOnMap(wx, wy);
                ctx.fillStyle = areaUnlocked(region) ? regions[region].ground : "#080d13";
                ctx.fillRect(p.x, p.y, mapWidth * cell / viewWidth + .25, mapHeight * cell / viewHeight + .25);
            }
        }
        for (const piece of decor) {
            if (piece.x < worldLeft || piece.x > worldLeft + viewWidth || piece.y < worldTop || piece.y > worldTop + viewHeight) continue;
            const p = pointOnMap(piece.x, piece.y);
            ctx.fillStyle = regions[areaFor(piece.x, piece.y)].accent;
            ctx.globalAlpha = piece.kind === "crystal" ? .9 : .45;
            ctx.fillRect(p.x, p.y, piece.kind === "tree" ? 4 : 3, piece.kind === "tree" ? 4 : 3);
        }
        ctx.globalAlpha = 1;
        const drawMapIcon = (key, px, py, maxSize = 13) => {
            const icon = mapIcons.get(key);
            if (!icon?.complete || !icon.naturalWidth) return;
            const scale = Math.min(maxSize / icon.naturalWidth, maxSize / icon.naturalHeight);
            const iconWidth = icon.naturalWidth * scale;
            const iconHeight = icon.naturalHeight * scale;
            ctx.save(); ctx.imageSmoothingEnabled = false;
            ctx.drawImage(icon, px - iconWidth / 2, py - iconHeight / 2, iconWidth, iconHeight); ctx.restore();
        };
        for (const place of locations) {
            if (place.type === "core-giver" || place.type === "side-giver") continue;
            if (!areaUnlocked(place.region)) continue;
            if (place.x < worldLeft || place.x > worldLeft + viewWidth || place.y < worldTop || place.y > worldTop + viewHeight) continue;
            const p = pointOnMap(place.x, place.y);
            if (place.type === "station") drawMinecartStation(p.x, p.y, regions[place.region].accent, 7);
            else drawMapIcon(worldLocationIcon(place), p.x, p.y, 20);
        }
        const playerPoint = pointOnMap(player.x, player.y);
        drawMapIcon("player", playerPoint.x, playerPoint.y, 24);
        ctx.strokeStyle = "#e4fbff88";
        ctx.lineWidth = 1;
        ctx.strokeRect(mapX, mapY, mapWidth, mapHeight);
        ctx.restore();
        ctx.restore();
    }

    function draw() {
        const cameraX = player.x - canvas.width / 2;
        const cameraY = player.y - canvas.height / 2;
        if (dungeonRun) drawDungeon(cameraX, cameraY);
        else {
            drawGround(cameraX, cameraY);
            drawWorldLocations(cameraX, cameraY);
            drawDecor(cameraX, cameraY);
        }
        enemies.forEach(enemy => drawEnemy(enemy, cameraX, cameraY));
        drawMobProjectiles(cameraX, cameraY);
        drawEffects(cameraX, cameraY);
        drawPlayer(cameraX, cameraY);
        drawMap();
        const areaText = areaNames[areaFor(player.x)];
        const healthText = `health ${Math.ceil(player.health)} / ${player.maxHealth}`;
        const defeatedText = `creatures cleared ${defeated}`;
        const soulsText = `souls ${Math.floor(souls)}`;
        if (areaLabel.textContent !== areaText) areaLabel.textContent = areaText;
        if (healthLabel.textContent !== healthText) healthLabel.textContent = healthText;
        if (defeatedLabel.textContent !== defeatedText) defeatedLabel.textContent = defeatedText;
        if (soulsLabel && soulsLabel.textContent !== soulsText) soulsLabel.textContent = soulsText;
        updateQuestHud();
    }

    function weaponDamage() {
        if (!selectedWeapon) return 8;
        if (!Number.isFinite(selectedWeapon.damage)) return Infinity;
        const base = Math.max(1, selectedWeapon.damage);
        const bonus = window.getItemImbueDamageBonus?.(selectedWeapon.name, base) || 0;
        const rarity = window.InventoryItemEffects?.getRarityEffect(selectedWeapon.rarity) || { multiplier: 1 };
        const perk = selectedWeapon.perk || window.InventoryItemEffects?.getPerk(selectedWeapon.name, selectedWeapon.rarity);
        const impact = perk?.id === "impact" ? 1 + perk.value / 100 : 1;
        const customMultiplier = window.InventoryItemEffects?.getCustomDamageMultiplier(selectedWeapon.name, selectedWeapon.rarity) || 1;
        return (base + bonus) * (rarity.multiplier || 1) * impact * customMultiplier;
    }

    function artifactDamage() {
        if (!selectedArtifact) return 0;
        const base = selectedArtifact.artifactPower > 0 ? selectedArtifact.artifactPower : selectedArtifact.damage;
        if (!Number.isFinite(base)) return Infinity;
        const bonus = window.getItemImbueDamageBonus?.(selectedArtifact.name, base) || 0;
        const perk = selectedArtifact.perk || window.InventoryItemEffects?.getPerk(selectedArtifact.name, selectedArtifact.rarity);
        const multiplier = perk?.id === "artifact-damage" ? 1 + perk.value / 100 : 1;
        const customMultiplier = window.InventoryItemEffects?.getCustomDamageMultiplier(selectedArtifact.name, selectedArtifact.rarity) || 1;
        return Math.max(1, (base + bonus) * multiplier * customMultiplier);
    }

    function setArtifactCooldown(seconds) {
        const level = window.getItemImbueLevel?.(selectedArtifact?.name) || 0;
        const perk = selectedArtifact?.perk || window.InventoryItemEffects?.getPerk(selectedArtifact?.name, selectedArtifact?.rarity);
        const cooldownFactor = perk?.id === "cooldown" ? 1 - perk.value / 100 : 1;
        artifactCooldown = Math.max(2, seconds * (1 - level * .03) * cooldownFactor);
    }

    function applyWeaponRarity(enemy, damage, secondary = false) {
        if (!enemy) return;
        const effects = [window.InventoryItemEffects?.getRarityEffect(selectedWeapon?.rarity), ...(window.InventoryItemEffects?.getCustomEffects(selectedWeapon?.name, selectedWeapon?.rarity) || [])];
        for (const effect of effects) {
            if (effect?.behavior === "burn") {
                enemy.burnTime = Math.max(enemy.burnTime || 0, effect.duration || 3);
                enemy.burnDamage = Math.max(enemy.burnDamage || 0, damage * (effect.damageRate || .12));
            } else if (effect?.behavior === "void") {
                enemy.voidTime = Math.max(enemy.voidTime || 0, effect.duration || 3);
                enemy.voidDamage = Math.max(enemy.voidDamage || 0, damage * (effect.damageRate || .18));
            } else if (effect?.behavior === "frozen") {
                enemy.frozen = Math.max(enemy.frozen || 0, effect.duration || 4);
            } else if (effect?.behavior === "shadow") {
                cloakTime = Math.max(cloakTime, effect.duration || 3.5);
            } else if (effect?.behavior === "gravity") {
                enemies.slice().forEach(other => {
                    if (other === enemy) return;
                    const dx = enemy.x - other.x;
                    const dy = enemy.y - other.y;
                    const distance = Math.hypot(dx, dy) || 1;
                    if (distance < 210) {
                        other.x += dx / distance * Math.min(52, distance * .35);
                        other.y += dy / distance * Math.min(52, distance * .35);
                    }
                });
            } else if (effect?.behavior === "electric" && !secondary) {
                const chained = enemies.filter(other => other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 145).slice(0, 4);
                chained.forEach(other => {
                    hitEnemy(other, damage * .35, "#65eaff");
                    addFlash({ x: other.x, y: other.y, color: "#65eaff", life: .28, lightning: true });
                });
                addFlash({ x: enemy.x, y: enemy.y, color: "#65eaff", life: .3, lightning: true });
            } else if (effect?.behavior === "dominance" && !secondary) {
                enemies.slice().filter(other => other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 220)
                    .forEach(other => hitEnemy(other, damage * 2, "#ff5ce4"));
            }
        }
    }

    function hitWeaponEnemy(enemy, damage, color, force = 0, secondary = false) {
        if (!enemy || !enemies.includes(enemy)) return;
        const perk = selectedWeapon?.perk || window.InventoryItemEffects?.getPerk(selectedWeapon?.name, selectedWeapon?.rarity);
        let amount = damage;
        if (!secondary && perk?.id === "bounty" && enemy.hp < enemy.maxHp) amount *= 1 + perk.value / 100;
        if (!secondary && (perk?.id === "critical" || perk?.id === "aim") && Math.random() < perk.value / 100) {
            amount *= 2;
            addFlash({ x: enemy.x, y: enemy.y, color: "#fff18a", life: .4 });
        }
        hitEnemy(enemy, amount, color, !secondary && perk?.id === "knockback" ? force + 14 + perk.value : force);
        applyWeaponRarity(enemy, amount, secondary);
    }

    function pointerWorld() {
        return {
            x: pointer.x + player.x - canvas.width / 2,
            y: pointer.y + player.y - canvas.height / 2
        };
    }

    function beamEndpoint() {
        const target = pointerWorld();
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const distance = Math.hypot(dx, dy) || 1;
        const reach = Math.min(520, distance);
        return { x: player.x + dx / distance * reach, y: player.y + dy / distance * reach };
    }

    function spendSouls(amount) {
        if (souls < amount) {
            setNotice(`not enough souls · need ${amount}`);
            return false;
        }
        souls -= amount;
        return true;
    }

    function startBeaconBeam() {
        if (localStorage.getItem("riftArenaStormlanderThrowModeV1") === "true" && selectedWeapon?.name.toLowerCase() === "stormlander v2") {
            const target = pointerWorld();
            const angle = Math.atan2(target.y - player.y, target.x - player.x);
            player.facing = angle;
            const configuredBounces = Number(localStorage.getItem("riftArenaStormlanderBounceCountV1"));
            const bounces = Number.isFinite(configuredBounces) && configuredBounces >= 0 ? Math.min(100, Math.floor(configuredBounces)) : 2;
            projectiles.push({ x: player.x + Math.cos(angle) * 26, y: player.y + Math.sin(angle) * 26, originX: player.x, originY: player.y, vx: Math.cos(angle) * 560, vy: Math.sin(angle) * 560, damage: weaponDamage(), color: "#63edff", radius: 18, kind: "stormlander-throw", bouncesRemaining: bounces, returning: false, weaponItem: selectedWeapon });
            artifactCooldown = 3.5;
            setNotice("stormlander v2 thrown · it can rebound off solid terrain and returns to you");
            return;
        }
        if (!selectedArtifact?.name.toLowerCase().includes("corrupted beacon")) {
            useArtifact();
            return;
        }
        if (souls <= 0) {
            setNotice("no souls left for the corrupted beacon");
            return;
        }
        beaconHeld = true;
        setNotice("corrupted beacon · hold right click to channel · 20 souls per second");
    }

    function hitEnemy(enemy, damage, color, force = 0) {
        if (!enemy || !enemies.includes(enemy)) return;
        enemy.hp -= damage;
        if (force) {
            const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y) || 1;
            enemy.x += (enemy.x - player.x) / distance * force;
            enemy.y += (enemy.y - player.y) / distance * force;
        }
        addFlash({ x: enemy.x, y: enemy.y, color, life: .34 });
        if (enemy.hp <= 0) {
            enemies.splice(enemies.indexOf(enemy), 1);
            defeated += 1;
            trackBadgeAction("enemies-defeated");
            souls = Math.min(100, souls + 10);
            completeEnemy(enemy);
            if (!enemy.bossId && !enemy.liveEvent && !dungeonRun) setNotice(`${enemy.name} defeated`);
        }
    }

    function attack(targetX, targetY) {
        if (attackCooldown > 0) return;
        const worldX = targetX + player.x - canvas.width / 2;
        const worldY = targetY + player.y - canvas.height / 2;
        player.facing = Math.atan2(worldY - player.y, worldX - player.x);
        const weaponType = selectedWeapon?.type || "melee";
        const range = ["bow", "projectile"].includes(weaponType) ? 520 : 132;
        const target = enemies.filter(enemy => Math.hypot(enemy.x - worldX, enemy.y - worldY) < Math.max(85, enemy.radius + 40))
            .sort((a, b) => Math.hypot(a.x - worldX, a.y - worldY) - Math.hypot(b.x - worldX, b.y - worldY))[0];
        const damage = weaponDamage();
        const perk = selectedWeapon?.perk || window.InventoryItemEffects?.getPerk(selectedWeapon?.name, selectedWeapon?.rarity);
        const speed = (["bow", "projectile"].includes(weaponType) ? .38 : .28) * (perk?.id === "reload" ? 1 - perk.value / 100 : 1);
        attackCooldown = speed;
        if (weaponType === "melee") {
            if (target && Math.hypot(target.x - player.x, target.y - player.y) <= range) {
                hitWeaponEnemy(target, damage, "#f4d277", 42);
                if (selectedWeapon?.name.toLowerCase() === "whirlwind (mcd i)" && (selectedWeapon.whirlwindHits = (selectedWeapon.whirlwindHits || 0) + 1) % 3 === 0) {
                    const centerX = target.x;
                    const centerY = target.y;
                    enemies.slice().filter(enemy => Math.hypot(enemy.x - centerX, enemy.y - centerY) <= 126).forEach(enemy => {
                        const dx = enemy.x - centerX;
                        const dy = enemy.y - centerY;
                        const distance = Math.hypot(dx, dy) || 1;
                        enemy.x += dx / distance * 44;
                        enemy.y += dy / distance * 44;
                        hitWeaponEnemy(enemy, damage * 1.5, "#8cfaff", 0, true);
                    });
                    addFlash({ x: centerX, y: centerY, color: "#8cfaff", life: .5, wind: true });
                }
                const weaponName = selectedWeapon?.name.toLowerCase() || "";
                const impactRadius = weaponName === "hammer of gravity" ? 150 : weaponName === "stormlander" || weaponName === "stormlander v2" ? 95 : weaponName === "great hammer" ? 62 : weaponName === "cursed axe" ? 104 : weaponName === "awesomeaxe" || weaponName === "axe" ? 82 : weaponName === "frost slayer" || weaponName === "heartstealer" ? 84 : weaponName === "the starless night" || weaponName.includes("crucible") ? 96 : weaponName === "flame sword" ? 64 : 0;
                if (impactRadius > 0) {
                    enemies.slice().forEach(other => {
                        if (other === target || Math.hypot(other.x - target.x, other.y - target.y) > impactRadius) return;
                        if (weaponName === "hammer of gravity") {
                            const dx = player.x - other.x;
                            const dy = player.y - other.y;
                            const distance = Math.hypot(dx, dy) || 1;
                            other.x += dx / distance * Math.min(55, distance * .45);
                            other.y += dy / distance * Math.min(55, distance * .45);
                        }
                        hitWeaponEnemy(other, damage, "#d69cff", 0, true);
                    });
                    if (weaponName === "frost slayer" || weaponName === "heartstealer") {
                        enemies.forEach(other => { if (Math.hypot(other.x - target.x, other.y - target.y) <= impactRadius) other.frozen = Math.max(other.frozen || 0, 2.8); });
                    }
                }
                if (["stormlander", "stormlander v2", "electric hammer v2"].includes(weaponName)) {
                    const chained = enemies.filter(other => other !== target && Math.hypot(other.x - target.x, other.y - target.y) < 190).slice(0, 3);
                    chained.forEach(other => hitWeaponEnemy(other, damage, "#efff82", 0, true));
                    addFlash({ x: target.x, y: target.y, color: "#efff82", life: .36, lightning: true });
                }
                if (weaponName === "heartstealer") player.health = Math.min(player.maxHealth, player.health + Math.max(2, damage * .28));
            }
            else addFlash({ x: player.x + Math.cos(player.facing) * 64, y: player.y + Math.sin(player.facing) * 64, color: "#f4d277", life: .18 });
        } else if (target && Math.hypot(target.x - player.x, target.y - player.y) <= range) {
            const compatibleBow = weaponType === "bow" && ["bow", "winter's touch", "shivering bow"].includes(selectedWeapon?.name.toLowerCase());
            const selectedQuiver = compatibleBow && (selectedArtifact?.name.toLowerCase().includes("flaming quiver") || selectedArtifact?.name.toLowerCase().includes("thundering quiver"));
            const empowered = ["bow", "projectile"].includes(weaponType) && (quiverShots > 0 || selectedQuiver);
            const activeQuiverType = selectedQuiver ? (selectedArtifact.name.toLowerCase().includes("flaming") ? "fire" : "electric") : quiverType;
            const shotColor = empowered ? (activeQuiverType === "fire" ? "#ff9b43" : "#82efff") : regions[areaFor(player.x)].accent;
            const weaponName = selectedWeapon?.name.toLowerCase() || "";
            const projectileKind = weaponName === "orb of dominance" ? "dominance" : weaponName === "staff of terror" ? "terror" : "arrow";
            const quiverPower = selectedQuiver ? (selectedArtifact?.artifactPower || 0) : 0;
            const quiverBonus = empowered ? (quiverPower + (window.getItemImbueDamageBonus?.(selectedArtifact.name, quiverPower) || 0)) * ((selectedArtifact.perk?.id === "artifact-damage") ? 1 + selectedArtifact.perk.value / 100 : 1) : 0;
            const quiverLevel = selectedQuiver ? (window.getItemImbueLevel?.(selectedArtifact.name) || 0) : 0;
            const volleyCount = selectedQuiver && quiverLevel ? Math.max(1, Math.ceil(quiverLevel / 2)) : 1;
            const volleyTargets = enemies.slice().sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y));
            for (let index = 0; index < volleyCount; index += 1) {
                projectiles.push({ x: player.x, y: player.y, target: volleyTargets[index % volleyTargets.length] || target, speed: 760, damage: damage + quiverBonus, color: shotColor, radius: empowered ? 9 : 6, quiver: empowered ? activeQuiverType : "", weaponKind: projectileKind });
            }
            if (empowered && !selectedQuiver) { quiverShots -= 1; if (!quiverShots) quiverType = ""; }
        }
    }

    function useArtifact() {
        if (!selectedArtifact) {
            setNotice("choose an artifact from your unlocked collection");
            return;
        }
        if (artifactCooldown > 0) return;
        trackBadgeAction("artifacts-used");
        const name = selectedArtifact.name.toLowerCase();
        const targetX = pointer.x + player.x - canvas.width / 2;
        const targetY = pointer.y + player.y - canvas.height / 2;
        const damage = artifactDamage();
        const imbueLevel = window.getItemImbueLevel?.(selectedArtifact.name) || 0;
        if (name.includes("corrupted beacon")) {
            trackBadgeAction("artifacts-used");
            setNotice("hold right click to channel the corrupted beacon");
            return;
        }
        if (name.includes("ghost cloak")) {
            cloakTime = 4 + imbueLevel * .5;
            setArtifactCooldown(8);
            setNotice("ghost cloak · enemies lose sight of you");
            return;
        }
        if (name.includes("flaming quiver") || name.includes("thundering quiver")) {
            quiverShots = 5;
            quiverType = name.includes("flaming") ? "fire" : "electric";
            setArtifactCooldown(7);
            setNotice(`${selectedArtifact.name} · next five ranged shots are empowered`);
            return;
        }
        if (name.includes("void stabilizer")) {
            setNotice("void stabilizer · passive resilience artifact");
            setArtifactCooldown(1);
            return;
        }
        if (name.includes("firework")) {
            if (name.replace(/[^a-z0-9]/g, "").includes("mcdii") && !spendSouls(10)) return;
            const count = name.replace(/[^a-z0-9]/g, "").includes("mcdii") && imbueLevel ? Math.max(1, Math.ceil(imbueLevel / 2)) : 1;
            for (let index = 0; index < count; index += 1) {
                const spread = count > 1 ? (index - (count - 1) / 2) * 22 : 0;
                projectiles.push({ x: player.x, y: player.y, impactX: targetX + spread, impactY: targetY + Math.abs(spread) * .35, speed: 620, damage, color: "#ff9b43", radius: 11, kind: "firework" });
            }
            setArtifactCooldown(6);
            setNotice(`firework arrow launched${count > 1 ? ` · ${count} arrows` : ""}`);
            return;
        }
        if (name.includes("lightning rod")) {
            if (!spendSouls(10)) return;
            const configured = Math.max(1, Math.min(10, Math.floor(Number(localStorage.getItem("riftArenaLightningStrikeCountV1")) || 6)));
            const count = imbueLevel ? Math.max(1, Math.ceil(imbueLevel * .3)) : configured;
            const offsets = [[0, 0], [-54, -54], [54, -54], [-54, 54], [54, 54], [0, -76], [76, 0], [0, 76], [-76, 0]];
            let struck = 0;
            for (let index = 0; index < count; index += 1) {
                const [offsetX, offsetY] = offsets[index % offsets.length];
                const strikeX = targetX + offsetX;
                const strikeY = targetY + offsetY;
                const close = enemies.filter(enemy => Math.hypot(enemy.x - strikeX, enemy.y - strikeY) <= 55);
                struck += close.length;
                close.forEach(enemy => hitEnemy(enemy, damage, "#82efff", 10));
                addFlash({ x: strikeX, y: strikeY, color: "#82efff", life: .55, lightning: true });
            }
            setArtifactCooldown(6);
            setNotice(`lightning rod · ${count} strikes hit ${struck} creature${struck === 1 ? "" : "s"}`);
            return;
        }
        if (name.includes("updraft tome")) {
            const liftRange = 190 + imbueLevel * 15;
            const liftForce = 96 + imbueLevel * 4;
            const close = enemies.filter(enemy => Math.hypot(enemy.x - targetX, enemy.y - targetY) <= liftRange);
            close.forEach(enemy => {
                const distance = Math.hypot(enemy.x - targetX, enemy.y - targetY) || 1;
                enemy.x += (enemy.x - targetX) / distance * liftForce;
                enemy.y += (enemy.y - targetY) / distance * liftForce;
                addFlash({ x: enemy.x, y: enemy.y, color: "#b9f5ff", life: .42 });
            });
            addFlash({ x: targetX, y: targetY, color: "#b9f5ff", life: .7, wind: true });
            setArtifactCooldown(5);
            setNotice(`updraft tome · lifted ${close.length} creature${close.length === 1 ? "" : "s"}`);
            return;
        }
        const close = enemies.filter(enemy => Math.hypot(enemy.x - targetX, enemy.y - targetY) <= 120);
        close.forEach(enemy => hitEnemy(enemy, damage, "#beaeff", 28));
        addFlash({ x: targetX, y: targetY, color: "#beaeff", life: .4 });
        setArtifactCooldown(5);
        setNotice(`${selectedArtifact.name} activated`);
    }

    function launchCustomMobAttack(enemy, attack) {
        if (!attack) return;
        enemy.attackTime = .45;
        const damage = Math.max(0, Number(attack.damage) || 0);
        const speed = Math.max(20, Number(attack.speed) || 280);
        const count = Math.max(1, Math.min(12, Math.floor(Number(attack.repeats) || 1)));
        if (attack.type === "charge") {
            enemy.chargeTime = .7;
            enemy.chargeDamage = damage;
            return;
        }
        if (attack.type === "pulse") {
            const radius = Math.max(40, Math.min(160, Number(attack.impactRadius) || 112));
            if (Math.hypot(player.x - enemy.x, player.y - enemy.y) <= radius + player.radius) {
                applyCustomMobDamage(damage);
            }
            addFlash({ x: enemy.x, y: enemy.y, color: "#d68aff", life: .5, explosion: true });
            return;
        }
        let parts = [];
        if (attack.type === "orbit-throw") {
            const ids = Array.isArray(attack.elementIds) ? attack.elementIds : [];
            parts = (enemy.customElements || []).filter(element => element.animation?.motion === "orbit" && (!Array.isArray(attack.elementIds) || ids.includes(element.id)) && !enemy.thrownElements.has(element.id));
            if (!parts.length) return;
        }
        const launches = attack.type === "orbit-throw" ? parts : Array.from({ length: count }, () => null);
        const launchWaves = attack.type === "orbit-throw" ? 1 : count;
        for (let repeat = 0; repeat < launchWaves; repeat += 1) {
            launches.forEach((element, index) => {
                if (element) enemy.thrownElements.add(element.id);
                const angle = enemy.animationClock * (Number(element?.animation?.orbitSpeed) || 1.5) + index * Math.PI * 2 / Math.max(1, launches.length);
                const orbitRadius = Math.max(0, Number(element?.animation?.orbitRadius) || 0);
                mobProjectiles.push({ owner: enemy, element, elementId: element?.id || "", x: enemy.x + (element ? (Number(element.x) || 0) + Math.cos(angle) * orbitRadius : 0), y: enemy.y + (element ? (Number(element.y) || 0) + Math.sin(angle) * orbitRadius : 0), targetX: player.x, targetY: player.y, speed, damage, phase: "out", hit: false, color: element?.color || "#7ef4ff", size: Math.max(7, Math.min(22, Number(element?.width) / 2 || 10)) });
            });
        }
    }

    function applyCustomMobDamage(damage) {
        if (cloakTime > 0) return;
        const resilience = selectedArtifact?.resilience || 0;
        const damageScale = Math.max(.1, Math.min(5, Number(localStorage.getItem("openWorldEnemyDamageScaleV1")) || 1));
        player.health -= Math.max(0, damage) * damageScale * Math.max(.1, 1 - resilience / 100);
        if (player.health > 0) return;
        player.health = player.maxHealth;
        mobProjectiles.length = 0;
        if (dungeonRun) {
            player.x = dungeonRun.returnX; player.y = dungeonRun.returnY; dungeonRun = null; enemies.length = 0;
            const exitButton = document.getElementById("leaveOpenWorldDungeon"); if (exitButton) exitButton.hidden = true;
            setNotice("a custom mob attack overwhelmed you · returned to the dungeon entrance");
        } else {
            player.x = areaCenters[0].x; player.y = areaCenters[0].y;
            setNotice("a custom mob attack overwhelmed you · returned to the grove");
        }
    }

    function updateMobProjectiles(dt) {
        for (let index = mobProjectiles.length - 1; index >= 0; index -= 1) {
            const shot = mobProjectiles[index];
            const targetX = shot.phase === "out" ? shot.targetX : shot.owner.x;
            const targetY = shot.phase === "out" ? shot.targetY : shot.owner.y;
            const dx = targetX - shot.x, dy = targetY - shot.y;
            const distance = Math.hypot(dx, dy) || 1;
            const step = Math.min(distance, shot.speed * dt);
            shot.x += dx / distance * step; shot.y += dy / distance * step;
            if (distance <= step + (shot.phase === "out" ? player.radius : shot.owner.radius)) {
                if (shot.phase === "out") {
                    if (!shot.hit && Math.hypot(player.x - shot.x, player.y - shot.y) <= player.radius + shot.size + 18 && cloakTime <= 0) {
                        applyCustomMobDamage(shot.damage);
                    }
                    shot.hit = true;
                    if (shot.element) shot.phase = "return";
                    else mobProjectiles.splice(index, 1);
                } else {
                    shot.owner.thrownElements?.delete(shot.elementId);
                    mobProjectiles.splice(index, 1);
                }
            }
        }
    }

    function drawMobProjectiles(cameraX, cameraY) {
        for (const shot of mobProjectiles) {
            const x = shot.x - cameraX, y = shot.y - cameraY;
            ctx.save(); ctx.fillStyle = shot.color; ctx.shadowColor = shot.color; ctx.shadowBlur = 18;
            if (shot.element?.type === "image" && shot.element.src) {
                let image = customMobImages.get(shot.element.src);
                if (!image) { image = new Image(); image.src = shot.element.src; customMobImages.set(shot.element.src, image); }
                if (image.complete && image.naturalWidth) ctx.drawImage(image, x - shot.size, y - shot.size, shot.size * 2, shot.size * 2);
                else { ctx.beginPath(); ctx.arc(x, y, shot.size * .7, 0, Math.PI * 2); ctx.fill(); }
            } else { ctx.beginPath(); ctx.arc(x, y, shot.size * .7, 0, Math.PI * 2); ctx.fill(); }
            ctx.restore();
        }
    }

    function update(dt) {
        frame += 1;
        if (liveEvent) {
            liveEvent.remaining -= dt;
            if (liveEvent.remaining <= 0) {
                const eventEnemy = enemies.findIndex(enemy => enemy.liveEvent);
                if (eventEnemy >= 0) enemies.splice(eventEnemy, 1);
                liveEvent = null;
                setNotice("the rift surge faded before it was defeated");
            }
        } else if (!dungeonRun && areaUnlocked(areaFor(player.x))) {
            liveEventClock += dt;
            if (liveEventClock >= 150) {
                liveEventClock = 0;
                const region = areaFor(player.x);
                const x = player.x + 230;
                const y = player.y - 120;
                spawnEnemy(x, y, region);
                const guardian = enemies[enemies.length - 1];
                Object.assign(guardian, { name: "rift surge guardian", radius: 34, hp: guardian.maxHp * 5, maxHp: guardian.maxHp * 5, speed: Math.round(guardian.speed * .75), damage: Math.round(guardian.damage * 1.4), color: "#ff54c8", liveEvent: true });
                liveEvent = { region, remaining: 90 };
                setNotice("live event · rift surge · defeat the nearby guardian before it escapes");
            }
        }
        playtimeCredit += dt;
        if (playtimeCredit >= 10) {
            const wholeSeconds = Math.floor(playtimeCredit);
            playtimeCredit -= wholeSeconds;
            trackBadgeAction("playtime", wholeSeconds);
        }
        for (let region = 0; region < respawnDelay.length; region += 1) respawnDelay[region] = Math.max(0, respawnDelay[region] - dt);
        attackCooldown = Math.max(0, attackCooldown - dt);
        artifactCooldown = Math.max(0, artifactCooldown - dt);
        if (beaconHeld) {
            if (!selectedArtifact?.name.toLowerCase().includes("corrupted beacon") || souls <= 0) beaconHeld = false;
            else {
                souls = Math.max(0, souls - 20 * dt);
                const end = beamEndpoint();
                enemies.slice().forEach(enemy => {
                    const dx = end.x - player.x;
                    const dy = end.y - player.y;
                    const lengthSq = dx * dx + dy * dy || 1;
                    const t = Math.max(0, Math.min(1, ((enemy.x - player.x) * dx + (enemy.y - player.y) * dy) / lengthSq));
                    if (Math.hypot(enemy.x - (player.x + t * dx), enemy.y - (player.y + t * dy)) < enemy.radius + 12) {
                        hitEnemy(enemy, artifactDamage() * dt, "#d26aff");
                    }
                });
                if (souls <= 0) { beaconHeld = false; setNotice("the corrupted beacon ran out of souls"); }
            }
        }
        cloakTime = Math.max(0, cloakTime - dt);
        noticeTimer = Math.max(0, noticeTimer - dt);
        let dx = 0;
        let dy = 0;
        if (keys.has("w") || keys.has("arrowup")) dy -= 1;
        if (keys.has("s") || keys.has("arrowdown")) dy += 1;
        if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
        if (keys.has("d") || keys.has("arrowright")) dx += 1;
        const length = Math.hypot(dx, dy) || 1;
        if (dx || dy) tryMove(player.x + dx / length * player.speed * dt, player.y + dy / length * player.speed * dt);

        const currentRegion = areaFor(player.x);
        discoverArea(currentRegion);
        ensureWorldChunks();
        for (const enemy of enemies) {
            if (enemy.region !== currentRegion) continue;
            const diffX = player.x - enemy.x;
            const diffY = player.y - enemy.y;
            const distance = Math.hypot(diffX, diffY) || 1;
            enemy.wobble += dt * 2;
            enemy.animationClock = (enemy.animationClock || 0) + dt;
            enemy.attackTime = Math.max(0, (enemy.attackTime || 0) - dt);
            enemy.moving = false;
            if (cloakTime > 0) continue;
            const customAttack = enemy.customAttacks?.length ? enemy.customAttacks[enemy.customAttackIndex % enemy.customAttacks.length] : null;
            const attackRange = Math.max(460, Number(customAttack?.range) || 0);
            enemy.customAttackCooldown = Math.max(0, (enemy.customAttackCooldown || 0) - dt);
            enemy.chargeTime = Math.max(0, (enemy.chargeTime || 0) - dt);
            if (distance < attackRange && distance > player.radius + enemy.radius && cloakTime <= 0) {
                const enemySpeed = enemy.speed * (enemy.frozen > 0 ? .35 : enemy.chargeTime > 0 ? 3 : 1);
                const nx = dungeonRun ? Math.max(dungeonRun.bounds.left + enemy.radius, Math.min(dungeonRun.bounds.right - enemy.radius, enemy.x + diffX / distance * enemySpeed * dt)) : enemy.x + diffX / distance * enemySpeed * dt;
                const ny = dungeonRun ? Math.max(dungeonRun.bounds.top + enemy.radius, Math.min(dungeonRun.bounds.bottom - enemy.radius, enemy.y + diffY / distance * enemySpeed * dt)) : enemy.y + diffY / distance * enemySpeed * dt;
                if (!circleHitsDecor(nx, ny, enemy.radius)) { enemy.x = nx; enemy.y = ny; enemy.moving = true; }
            }
            if (customAttack && distance <= (Number(customAttack.range) || 350) && enemy.customAttackCooldown <= 0 && cloakTime <= 0) {
                launchCustomMobAttack(enemy, customAttack);
                enemy.customAttackCooldown = Math.max(.2, Number(customAttack.cooldown) || 3);
                enemy.customAttackIndex = (enemy.customAttackIndex + 1) % enemy.customAttacks.length;
            }
            enemy.cooldown = Math.max(0, enemy.cooldown - dt);
            if (distance < player.radius + enemy.radius + 3 && enemy.cooldown <= 0) {
                const resilience = selectedArtifact?.resilience || 0;
                const damageScale = Math.max(.1, Math.min(5, Number(localStorage.getItem("openWorldEnemyDamageScaleV1")) || 1));
                const impactDamage = enemy.chargeDamage ?? enemy.damage;
                if (cloakTime <= 0) player.health -= impactDamage * damageScale * Math.max(.1, 1 - resilience / 100);
                enemy.chargeDamage = 0;
                enemy.cooldown = .9;
                enemy.attackTime = .32;
                if (player.health <= 0) {
                    player.health = player.maxHealth;
                    const dungeonKnockout = Boolean(dungeonRun);
                    if (dungeonRun) {
                        player.x = dungeonRun.returnX;
                        player.y = dungeonRun.returnY;
                        dungeonRun = null;
                        enemies.length = 0;
                        const exitButton = document.getElementById("leaveOpenWorldDungeon");
                        if (exitButton) exitButton.hidden = true;
                    } else {
                        player.x = areaCenters[0].x;
                        player.y = areaCenters[0].y;
                    }
                    setNotice(dungeonKnockout ? "you were overwhelmed and returned to the dungeon entrance" : "you were overwhelmed and returned to the grove");
                }
            }
        }
        updateMobProjectiles(dt);
        for (const bolt of projectiles) {
            if (bolt.kind === "stormlander-throw") {
                if (bolt.returning) {
                    const dx = player.x - bolt.x;
                    const dy = player.y - bolt.y;
                    const distance = Math.hypot(dx, dy) || 1;
                    const step = Math.min(distance, 720 * dt);
                    bolt.x += dx / distance * step;
                    bolt.y += dy / distance * step;
                    if (distance <= 22) bolt.done = true;
                    continue;
                }
                bolt.x += bolt.vx * dt;
                bolt.y += bolt.vy * dt;
                const hit = enemies.find(enemy => Math.hypot(enemy.x - bolt.x, enemy.y - bolt.y) < enemy.radius + 18);
                const obstacle = decor.find(piece => piece.solid && Math.hypot(piece.x - bolt.x, piece.y - bolt.y) < piece.size * .55 + bolt.radius);
                if (!hit && obstacle && bolt.bouncesRemaining > 0) {
                    const normalX = bolt.x - obstacle.x;
                    const normalY = bolt.y - obstacle.y;
                    const normalLength = Math.hypot(normalX, normalY) || 1;
                    const nx = normalX / normalLength;
                    const ny = normalY / normalLength;
                    const dot = bolt.vx * nx + bolt.vy * ny;
                    bolt.vx -= 2 * dot * nx;
                    bolt.vy -= 2 * dot * ny;
                    bolt.x = obstacle.x + nx * (obstacle.size * .55 + bolt.radius + 3);
                    bolt.y = obstacle.y + ny * (obstacle.size * .55 + bolt.radius + 3);
                    bolt.bouncesRemaining -= 1;
                    addFlash({ x: bolt.x, y: bolt.y, color: "#63edff", life: .4 });
                } else if (hit || obstacle || Math.hypot(bolt.x - bolt.originX, bolt.y - bolt.originY) > 1120) {
                    const strikeX = hit ? hit.x : bolt.x;
                    const strikeY = hit ? hit.y : bolt.y;
                    const strikeDamage = bolt.damage * 2;
                    enemies.slice().filter(enemy => Math.hypot(enemy.x - strikeX, enemy.y - strikeY) <= 150)
                        .forEach(enemy => hitWeaponEnemy(enemy, strikeDamage, "#63edff", 0, true));
                    addFlash({ x: strikeX, y: strikeY, color: "#63edff", life: .85, explosion: true, lightning: true });
                    bolt.x = strikeX;
                    bolt.y = strikeY;
                    bolt.returning = true;
                }
                continue;
            }
            if (bolt.kind === "firework") {
                const dx = bolt.impactX - bolt.x;
                const dy = bolt.impactY - bolt.y;
                const distance = Math.hypot(dx, dy) || 1;
                const step = bolt.speed * dt;
                if (distance <= step) {
                    bolt.x = bolt.impactX; bolt.y = bolt.impactY;
                    const targets = enemies.filter(enemy => Math.hypot(enemy.x - bolt.x, enemy.y - bolt.y) <= 150);
                    targets.forEach(enemy => hitEnemy(enemy, bolt.damage, "#ff9b43", 36));
                    addFlash({ x: bolt.x, y: bolt.y, color: "#ff9b43", life: .65, explosion: true });
                    bolt.done = true;
                } else { bolt.x += dx / distance * step; bolt.y += dy / distance * step; }
                continue;
            }
            if (!bolt.target || !enemies.includes(bolt.target)) { bolt.done = true; continue; }
            const diffX = bolt.target.x - bolt.x;
            const diffY = bolt.target.y - bolt.y;
            const distance = Math.hypot(diffX, diffY) || 1;
            const step = bolt.speed * dt;
            if (distance <= step + bolt.target.radius) {
                hitWeaponEnemy(bolt.target, bolt.damage, bolt.color, 32);
                const splashRadius = bolt.weaponKind === "dominance" ? 132 : bolt.weaponKind === "terror" ? 44 : 0;
                if (splashRadius) {
                    enemies.slice().filter(enemy => enemy !== bolt.target && Math.hypot(enemy.x - bolt.target.x, enemy.y - bolt.target.y) <= splashRadius)
                        .forEach(enemy => hitWeaponEnemy(enemy, bolt.damage, bolt.color, 0, true));
                    addFlash({ x: bolt.target.x, y: bolt.target.y, color: bolt.color, life: .45, explosion: true });
                }
                if (bolt.quiver === "fire") { bolt.target.burnTime = 3; bolt.target.burnDamage = Math.max(bolt.target.burnDamage || 0, bolt.damage * .08); }
                if (bolt.quiver === "electric") {
                    const chain = enemies.filter(enemy => enemy !== bolt.target && Math.hypot(enemy.x - bolt.target.x, enemy.y - bolt.target.y) < 145).slice(0, 2);
                    chain.forEach(enemy => hitWeaponEnemy(enemy, bolt.damage * .55, "#82efff", 18));
                }
                bolt.done = true;
            } else {
                bolt.x += diffX / distance * step;
                bolt.y += diffY / distance * step;
            }
        }
        for (const enemy of enemies.slice()) {
            if (!enemies.includes(enemy)) continue;
            if (enemy.burnTime > 0) {
                enemy.burnTime = Math.max(0, enemy.burnTime - dt);
                enemy.burnTick = (enemy.burnTick || 0) - dt;
                if (enemy.burnTick <= 0) { hitEnemy(enemy, Math.max(1, enemy.burnDamage || 1), "#ff9b43"); enemy.burnTick = .65; }
            }
            if (!enemies.includes(enemy)) continue;
            if (enemy.voidTime > 0) {
                enemy.voidTime = Math.max(0, enemy.voidTime - dt);
                enemy.voidTick = (enemy.voidTick || 0) - dt;
                if (enemy.voidTick <= 0) { hitEnemy(enemy, Math.max(1, enemy.voidDamage || 1), "#bd68ff"); enemy.voidTick = .5; }
            }
            enemy.frozen = Math.max(0, (enemy.frozen || 0) - dt);
        }
        for (const effect of hitFlashes) effect.life -= dt;
        for (let i = projectiles.length - 1; i >= 0; i -= 1) if (projectiles[i].done) projectiles.splice(i, 1);
        for (let i = hitFlashes.length - 1; i >= 0; i -= 1) if (hitFlashes[i].life <= 0) hitFlashes.splice(i, 1);
        ensureEnemies();
    }

    function loop(time) {
        if (!active) return;
        const dt = Math.min(.04, Math.max(0, (time - lastTime) / 1000 || .016));
        lastTime = time;
        update(dt);
        draw();
        requestAnimationFrame(loop);
    }

    function openWorld() {
        readGear();
        dialog.hidden = false;
        resizeWorldCanvas();
        active = true;
        trackBadgeAction("entries");
        lastTime = performance.now();
        focusWorld();
        requestAnimationFrame(loop);
    }

    function resizeWorldCanvas() {
        const bounds = canvas.getBoundingClientRect();
        const width = Math.max(1, Math.round(bounds.width));
        const height = Math.max(1, Math.round(bounds.height));
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        pointer = { x: canvas.width / 2, y: canvas.height / 2 };
    }

    function focusWorld() {
        requestAnimationFrame(() => {
            if (active && !dialog.hidden) canvas.focus({ preventScroll: true });
        });
    }

    function closeWorld() {
        active = false;
        dialog.hidden = true;
        travelPanel.hidden = true;
        keys.clear();
        openButton.focus();
    }

    function loadcharacterimage(src) {
        if (!src) return;
        const image = new Image();
        image.onload = () => { selectedcharacterimage = image; };
        image.onerror = () => setNotice("the character image could not be loaded");
        image.src = src;
    }

    loadcharacterimage(localStorage.getItem("openworldcharacterimagev1"));
    characterImagePicker?.addEventListener("change", () => {
        const file = characterImagePicker.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) {
            setNotice("choose an image file under 2 mb");
            characterImagePicker.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const src = String(reader.result || "");
            const image = new Image();
            image.onload = () => {
                selectedcharacterimage = image;
                try {
                    localStorage.setItem("openworldcharacterimagev1", src);
                    setNotice("character image saved");
                } catch {
                    setNotice("character image selected but could not be saved");
                }
            };
            image.onerror = () => setNotice("the selected image could not be loaded");
            image.src = src;
        };
        reader.onerror = () => setNotice("the selected image could not be read");
        reader.readAsDataURL(file);
    });

    openButton.addEventListener("click", openWorld);
    document.getElementById("closeOpenWorld").addEventListener("click", closeWorld);
    document.getElementById("leaveOpenWorldDungeon")?.addEventListener("click", leaveDungeon);
    document.getElementById("openWorldTravelGo")?.addEventListener("click", travelToStation);
    document.getElementById("openWorldTravelClose")?.addEventListener("click", () => { travelPanel.hidden = true; focusWorld(); });
    window.addEventListener("inventory-open-world-regenerate", regenerateWorld);
    window.addEventListener("resize", () => { if (active) resizeWorldCanvas(); });
    weaponPicker.addEventListener("change", () => { selectedWeapon = itemList().find(item => item.name === weaponPicker.value) || null; trackBadgeAction("items-switched"); focusWorld(); });
    artifactPicker.addEventListener("change", () => { beaconHeld = false; selectedArtifact = itemList().find(item => item.name === artifactPicker.value) || null; trackBadgeAction("items-switched"); focusWorld(); });
    document.addEventListener("keydown", event => {
        if (!active) return;
        const key = event.key.toLowerCase();
        if (!travelPanel.hidden) {
            if (key === "escape") travelPanel.hidden = true;
            return;
        }
        if (event.target.matches("input, select, textarea") && key !== "escape") return;
        if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
        if (key === "escape") { closeWorld(); return; }
        if (key === "f" && !event.repeat) { interact(); return; }
        if (key === "e" && !event.repeat) { useArtifact(); return; }
        keys.add(key);
    });
    document.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
    window.addEventListener("pointerup", event => { if (event.button === 2) beaconHeld = false; });
    window.addEventListener("blur", () => keys.clear());
    canvas.addEventListener("pointermove", event => {
        const rect = canvas.getBoundingClientRect();
        pointer = { x: (event.clientX - rect.left) / rect.width * canvas.width, y: (event.clientY - rect.top) / rect.height * canvas.height };
    });
    canvas.addEventListener("pointerdown", event => {
        event.preventDefault();
        canvas.focus({ preventScroll: true });
        if (event.button === 2) startBeaconBeam();
        else attack(pointer.x, pointer.y);
    });
    canvas.addEventListener("contextmenu", event => event.preventDefault());
    window.addEventListener("inventory-catalog-updated", () => { if (active) readGear(); });
    buildWorld();
    readGear();
})();
