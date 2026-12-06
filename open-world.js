(() => {
    const dialog = document.getElementById("openWorldDialog");
    const canvas = document.getElementById("openWorldCanvas");
    const openButton = document.getElementById("openWorldButton");
    if (!dialog || !canvas || !openButton) return;

    const ctx = canvas.getContext("2d");
    const weaponPicker = document.getElementById("openWorldWeapon");
    const artifactPicker = document.getElementById("openWorldArtifact");
    const characterimagepicker = document.getElementById("openworldcharacterimage");
    const areaLabel = document.getElementById("openWorldArea");
    const healthLabel = document.getElementById("openWorldHealth");
    const defeatedLabel = document.getElementById("openWorldDefeated");
    const soulsLabel = document.getElementById("openWorldSouls");
    const noticeLabel = document.getElementById("openWorldNotice");
    const characterLabel = document.getElementById("openWorldCharacter");
    const areaNames = ["amethyst grove", "crystal hollow", "rift ruins", "nether", "the end", "sift"];
    const regionWidth = canvas.width;
    const worldWidth = regionWidth * areaNames.length;
    const worldHeight = 1944;
    const player = { x: 560, y: worldHeight / 2, radius: 22, health: 100, maxHealth: 100, speed: 230, facing: 0 };
    const keys = new Set();
    const images = new Map();
    let selectedcharacterimage = null;
    const sculkerClawSprites = ["SculkerClaw1.png", "SculkerClaw2.png"].map(src => {
        const image = new Image();
        image.src = src;
        return image;
    });
    const decor = [];
    const enemies = [];
    const projectiles = [];
    const hitFlashes = [];
    const respawnDelay = Array(areaNames.length).fill(0);
    const regions = [
        { ground: "#18372e", path: "#837254", accent: "#a88bff", detail: "#55735a", edge: "#263a32" },
        { ground: "#27333d", path: "#77716a", accent: "#82efff", detail: "#4a626b", edge: "#2b3941" },
        { ground: "#332b38", path: "#78614f", accent: "#ff82df", detail: "#66505a", edge: "#3a2d38" },
        { ground: "#472522", path: "#a84b35", accent: "#ff7855", detail: "#8f382b", edge: "#562c29" },
        { ground: "#242238", path: "#695f8d", accent: "#d7bdff", detail: "#5d4b83", edge: "#302a48" },
        { ground: "#423920", path: "#94814b", accent: "#f3d76b", detail: "#9a7939", edge: "#50462a" }
    ];
    const gates = Array.from({ length: areaNames.length - 1 }, (_, index) => (index + 1) * regionWidth);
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

    function areaFor(x) {
        return Math.min(areaNames.length - 1, Math.max(0, Math.floor(x / regionWidth)));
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
        for (let region = 0; region < areaNames.length; region += 1) {
            for (let index = 0; index < 112; index += 1) {
                const x = region * regionWidth + 28 + random() * (regionWidth - 56);
                const y = 28 + random() * (worldHeight - 56);
                if (Math.abs(y - worldHeight / 2) < 95 && Math.abs(x - (gates[0] || 0)) < 110) continue;
                if (gates.some(gate => Math.abs(x - gate) < 98 && Math.abs(y - worldHeight / 2) < 156)) continue;
                const kind = random() > .58 ? "rock" : random() > .34 ? "crystal" : "tree";
                decor.push({ x, y, kind, size: 18 + random() * 24, tone: random(), solid: kind !== "crystal" && random() > .2, seed: random() });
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
        respawnDelay.fill(0);
        buildWorld();
        player.x = regionWidth / 2;
        player.y = worldHeight / 2;
        setNotice("a new world map has been generated");
    }

    function circleHitsDecor(x, y, radius) {
        return decor.some(piece => piece.solid && Math.hypot(piece.x - x, piece.y - y) < radius + piece.size * .55);
    }

    function tryMove(x, y) {
        const nextX = Math.max(player.radius, Math.min(worldWidth - player.radius, x));
        const nextY = Math.max(player.radius, Math.min(worldHeight - player.radius, y));
        const crossedGate = gates.some(gate => Math.abs(player.x - gate) < 20 && Math.abs(nextX - gate) < 24);
        for (const gate of gates) {
            if (!crossedGate && ((player.x < gate && nextX >= gate) || (player.x > gate && nextX <= gate)) && Math.abs(nextY - worldHeight / 2) > 148) {
                setNotice("find the glowing gate to travel between regions");
                return;
            }
        }
        if (!circleHitsDecor(nextX, player.y, player.radius)) player.x = nextX;
        if (!circleHitsDecor(player.x, nextY, player.radius)) player.y = nextY;
    }

    function spawnEnemy(x, y, region) {
    const regionNames = [
            ["riftling", "hollow crawler", "rift brute"],
            ["crystal mite", "shard crawler", "crystal guardian"],
            ["ruin wisp", "rift stalker", "ruin brute"],
            ["emberling", "magma crawler", "ash brute"],
            ["enderling", "void watcher", "end sentinel"],
            ["siftling", "sift crawler", "sift brute"]
        ];
        const names = regionNames[region] || regionNames[0];
        const roll = Math.random();
        const tier = roll > .88 ? 2 : roll > .48 ? 1 : 0;
        const sprite = tier === 2 ? "#8d4358" : tier === 1 ? "#624b8b" : "#4a7772";
        const dimensionScale = [1, 1.08, 1.15, 1.3, 1.25, 1.18][region] || 1;
        const hp = Math.round([34, 58, 125][tier] * dimensionScale);
        const speedScale = [1, .95, 1.08, 1.18, 1.12, 1.22][region] || 1;
        const damageScale = [1, 1.05, 1.1, 1.2, 1.16, 1.1][region] || 1;
        const density = Math.max(3, Math.min(18, Math.floor(Number(localStorage.getItem("openWorldEnemyDensityV1")) || 9)));
        enemies.push({ x, y, radius: [15, 18, 25][tier], hp, maxHp: hp, speed: Math.round([43, 35, 26][tier] * speedScale), damage: Math.round([7, 10, 17][tier] * damageScale), color: region >= 3 ? regions[region].accent : sprite, name: names[tier], region, density, cooldown: 0, wobble: Math.random() * 6.28, burnTime: 0, burnTick: 0, burnDamage: 0, voidTime: 0, voidTick: 0, voidDamage: 0, frozen: 0 });
    }

    function ensureEnemies() {
        const region = areaFor(player.x);
        const nearby = enemies.filter(enemy => enemy.region === region).length;
        const density = Math.max(3, Math.min(18, Math.floor(Number(localStorage.getItem("openWorldEnemyDensityV1")) || 9)));
        if (nearby >= density || respawnDelay[region] > 0) return;
        for (let index = nearby; index < Math.min(density, nearby + 2); index += 1) {
            let x = region * regionWidth + 70 + Math.random() * (regionWidth - 140);
            let y = 80 + Math.random() * (worldHeight - 160);
            for (let tries = 0; tries < 12 && Math.hypot(x - player.x, y - player.y) < 360; tries += 1) {
                x = region * regionWidth + 70 + Math.random() * (regionWidth - 140);
                y = 80 + Math.random() * (worldHeight - 160);
            }
            if (!circleHitsDecor(x, y, 24)) spawnEnemy(x, y, region);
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
        for (let region = 0; region < areaNames.length; region += 1) {
            const left = region * regionWidth - cameraX;
            const right = left + regionWidth;
            if (right < 0 || left > canvas.width) continue;
            const colors = regions[region];
            ctx.fillStyle = colors.ground;
            ctx.fillRect(left, -cameraY, regionWidth, worldHeight);
            const tileW = 96;
            const tileH = 48;
            const firstY = Math.floor(cameraY / tileH) * tileH;
            const firstX = region * regionWidth + Math.floor((cameraX - region * regionWidth) / tileW) * tileW - tileW;
            for (let tileY = firstY; tileY < cameraY + canvas.height + tileH; tileY += tileH) {
                const row = Math.floor(tileY / tileH);
                for (let tileX = firstX; tileX < region * regionWidth + regionWidth + tileW; tileX += tileW) {
                    const shiftX = row % 2 ? tileW / 2 : 0;
                    const centerX = tileX + shiftX - cameraX;
                    const centerY = tileY - cameraY;
                    const variant = hash(tileX * 31 + tileY * 17 + region) % 100;
                    if (variant < 27) continue;
                    const light = variant > 78;
                    ctx.fillStyle = light ? "#ffffff08" : "#0206090a";
                    ctx.beginPath(); ctx.moveTo(centerX, centerY - tileH / 2); ctx.lineTo(centerX + tileW / 2, centerY); ctx.lineTo(centerX, centerY + tileH / 2); ctx.lineTo(centerX - tileW / 2, centerY); ctx.closePath(); ctx.fill();
                    ctx.strokeStyle = "#d7e7d008"; ctx.lineWidth = 1; ctx.stroke();
                }
            }
            const pathX = region * regionWidth + regionWidth * .5;
            const bend = (hash(worldSeed + region * 883) % 181) - 90;
            const bendTwo = (hash(worldSeed + region * 1429) % 201) - 100;
            ctx.fillStyle = colors.path;
            ctx.globalAlpha = .5;
            ctx.beginPath();
            ctx.moveTo(pathX - 126 + bend * .35 - cameraX, -cameraY);
            ctx.bezierCurveTo(pathX - 96 + bend - cameraX, 430 - cameraY, pathX + 104 + bendTwo - cameraX, 630 - cameraY, pathX + 82 + bendTwo - cameraX, 970 - cameraY);
            ctx.bezierCurveTo(pathX + 60 + bendTwo - cameraX, 1280 - cameraY, pathX - 90 + bend - cameraX, 1510 - cameraY, pathX - 35 + bend - cameraX, worldHeight - cameraY);
            ctx.lineTo(pathX + 91 + bend - cameraX, worldHeight - cameraY);
            ctx.bezierCurveTo(pathX + 34 + bend - cameraX, 1510 - cameraY, pathX + 176 + bendTwo - cameraX, 1280 - cameraY, pathX + 198 + bendTwo - cameraX, 970 - cameraY);
            ctx.bezierCurveTo(pathX + 220 + bendTwo - cameraX, 630 - cameraY, pathX + 24 + bend - cameraX, 430 - cameraY, pathX + 2 + bend * .35 - cameraX, -cameraY);
            ctx.closePath(); ctx.fill();
            ctx.globalAlpha = .18;
            ctx.strokeStyle = colors.edge; ctx.lineWidth = 3;
            for (let y = Math.floor(cameraY / 118) * 118; y < cameraY + canvas.height + 118; y += 118) {
                for (let x = region * regionWidth + 22; x < (region + 1) * regionWidth; x += 124) {
                    const n = hash(x * 31 + y * 17 + region) % 24;
                    ctx.beginPath(); ctx.ellipse(x - cameraX, y - cameraY, 25 + n, 10 + n * .25, n * .03, 0, Math.PI * 2); ctx.stroke();
                }
            }
            ctx.globalAlpha = 1;
        }
    }

    function drawGate(gate, cameraX, cameraY) {
        const x = gate - cameraX;
        const y = worldHeight / 2 - cameraY;
        if (x < -100 || x > canvas.width + 100) return;
        const pulse = .82 + Math.sin(frame * .055) * .12;
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = "#9ef7ff";
        ctx.shadowBlur = 24 * pulse;
        ctx.strokeStyle = `rgba(158,247,255,${pulse})`;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.ellipse(0, 0, 31, 87, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#dcfbff22";
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 73, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawDecor(cameraX, cameraY) {
        for (const piece of decor) {
            const x = piece.x - cameraX;
            const y = piece.y - cameraY;
            if (x < -45 || y < -45 || x > canvas.width + 45 || y > canvas.height + 45) continue;
            const region = regions[areaFor(piece.x)];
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
            } else {
                ctx.fillStyle = piece.tone > .5 ? "#737b7c" : "#51595c";
                ctx.beginPath(); ctx.moveTo(x - piece.size * .58, y + piece.size * .25); ctx.lineTo(x - piece.size * .4, y - piece.size * .24); ctx.lineTo(x + piece.size * .06, y - piece.size * .48); ctx.lineTo(x + piece.size * .52, y - piece.size * .12); ctx.lineTo(x + piece.size * .43, y + piece.size * .3); ctx.closePath(); ctx.fill();
                ctx.fillStyle = region.accent; ctx.globalAlpha = .55; ctx.fillRect(x - piece.size * .08, y - piece.size * .27, 3, piece.size * .4); ctx.globalAlpha = 1;
            }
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
        } else if (enemy.region === 5) {
            ctx.fillStyle = "#f3d76b";
            for (let mote = 0; mote < 3; mote += 1) {
                const angle = enemy.wobble + mote * Math.PI * 2 / 3;
                ctx.fillRect(x + Math.cos(angle) * enemy.radius * .9 - 2, y + Math.sin(angle) * enemy.radius * .7 - 2, 4, 4);
            }
        }
        ctx.fillStyle = regions[enemy.region].accent; ctx.globalAlpha = .92;
        ctx.fillRect(x - enemy.radius * .35, y - enemy.radius * .18, 4, 3);
        ctx.fillRect(x + enemy.radius * .12, y - enemy.radius * .18, 4, 3); ctx.globalAlpha = 1;
        ctx.fillStyle = "#10151d";
        ctx.fillRect(x - enemy.radius, y - enemy.radius - 9, enemy.radius * 2, 4);
        ctx.fillStyle = "#ff5379";
        ctx.fillRect(x - enemy.radius, y - enemy.radius - 9, enemy.radius * 2 * Math.max(0, enemy.hp / enemy.maxHp), 4);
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
        const width = 270;
        const height = 148;
        const x = canvas.width - width - 16;
        const y = 16;
        const inset = 5;
        const mapX = x + inset;
        const mapY = y + 22;
        const mapWidth = width - inset * 2;
        const mapHeight = height - 28;
        const segment = mapWidth / areaNames.length;
        ctx.save();
        ctx.fillStyle = "#071018eF";
        ctx.strokeStyle = "#b9d8e4";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#d8edf4";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`world map · ${areaNames[areaFor(player.x)]}`, x + 10, y + 14, width - 20);
        for (let region = 0; region < areaNames.length; region += 1) {
            const left = mapX + region * segment;
            ctx.fillStyle = regions[region].ground;
            ctx.fillRect(left, mapY, segment, mapHeight);
            ctx.globalAlpha = .34;
            ctx.fillStyle = regions[region].detail;
            for (const piece of decor) {
                if (areaFor(piece.x) !== region) continue;
                const px = left + (piece.x - region * regionWidth) / regionWidth * segment;
                const py = mapY + piece.y / worldHeight * mapHeight;
                ctx.fillRect(px, py, 2, 2);
            }
            ctx.globalAlpha = 1;
            ctx.strokeStyle = regions[region].path;
            ctx.globalAlpha = .72;
            ctx.lineWidth = Math.max(2, segment * .12);
            ctx.beginPath();
            const bend = ((hash(worldSeed + region * 883) % 181) - 90) / regionWidth * segment;
            const bendTwo = ((hash(worldSeed + region * 1429) % 201) - 100) / regionWidth * segment;
            ctx.moveTo(left + segment * .45 + bend * .35, mapY);
            ctx.bezierCurveTo(left + segment * .38 + bend, mapY + mapHeight * .28, left + segment * .68 + bendTwo, mapY + mapHeight * .67, left + segment * .55 + bendTwo, mapY + mapHeight);
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.fillStyle = "#eefaff";
            ctx.font = "7px sans-serif";
            ctx.textAlign = "center";
            const shortNames = ["grove", "hollow", "ruins", "nether", "end", "sift"];
            ctx.fillText(shortNames[region], left + segment / 2, y + height - 7, segment - 2);
            if (region < areaNames.length - 1) {
                ctx.fillStyle = "#d8ffff";
                ctx.beginPath();
                ctx.arc(left + segment, mapY + mapHeight / 2, 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        for (const enemy of enemies) {
            const dotX = mapX + enemy.x / worldWidth * mapWidth;
            const dotY = mapY + enemy.y / worldHeight * mapHeight;
            ctx.fillStyle = "#ff727d";
            ctx.fillRect(dotX - 1, dotY - 1, 2, 2);
        }
        const playerX = mapX + player.x / worldWidth * mapWidth;
        const playerY = mapY + player.y / worldHeight * mapHeight;
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "#ffffff";
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(playerX, playerY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function draw() {
        const cameraX = Math.max(0, Math.min(worldWidth - canvas.width, player.x - canvas.width / 2));
        const cameraY = Math.max(0, Math.min(worldHeight - canvas.height, player.y - canvas.height / 2));
        drawGround(cameraX, cameraY);
        gates.forEach(gate => drawGate(gate, cameraX, cameraY));
        drawDecor(cameraX, cameraY);
        enemies.forEach(enemy => drawEnemy(enemy, cameraX, cameraY));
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
    }

    function weaponDamage() {
        if (!selectedWeapon) return 8;
        if (!Number.isFinite(selectedWeapon.damage)) return Infinity;
        const base = Math.max(1, selectedWeapon.damage);
        const bonus = window.getItemImbueDamageBonus?.(selectedWeapon.name, base) || 0;
        const rarity = window.InventoryItemEffects?.getRarityEffect(selectedWeapon.rarity) || { multiplier: 1 };
        const perk = selectedWeapon.perk || window.InventoryItemEffects?.getPerk(selectedWeapon.name, selectedWeapon.rarity);
        const impact = perk?.id === "impact" ? 1 + perk.value / 100 : 1;
        return (base + bonus) * (rarity.multiplier || 1) * impact;
    }

    function artifactDamage() {
        if (!selectedArtifact) return 0;
        const base = selectedArtifact.artifactPower > 0 ? selectedArtifact.artifactPower : selectedArtifact.damage;
        if (!Number.isFinite(base)) return Infinity;
        const bonus = window.getItemImbueDamageBonus?.(selectedArtifact.name, base) || 0;
        const perk = selectedArtifact.perk || window.InventoryItemEffects?.getPerk(selectedArtifact.name, selectedArtifact.rarity);
        const multiplier = perk?.id === "artifact-damage" ? 1 + perk.value / 100 : 1;
        return Math.max(1, (base + bonus) * multiplier);
    }

    function setArtifactCooldown(seconds) {
        const level = window.getItemImbueLevel?.(selectedArtifact?.name) || 0;
        const perk = selectedArtifact?.perk || window.InventoryItemEffects?.getPerk(selectedArtifact?.name, selectedArtifact?.rarity);
        const cooldownFactor = perk?.id === "cooldown" ? 1 - perk.value / 100 : 1;
        artifactCooldown = Math.max(2, seconds * (1 - level * .03) * cooldownFactor);
    }

    function applyWeaponRarity(enemy, damage, secondary = false) {
        if (!enemy) return;
        const effect = window.InventoryItemEffects?.getRarityEffect(selectedWeapon?.rarity) || {};
        if (effect.behavior === "burn") {
            enemy.burnTime = Math.max(enemy.burnTime || 0, effect.duration || 3);
            enemy.burnDamage = Math.max(enemy.burnDamage || 0, damage * (effect.damageRate || .12));
        } else if (effect.behavior === "void") {
            enemy.voidTime = Math.max(enemy.voidTime || 0, effect.duration || 3);
            enemy.voidDamage = Math.max(enemy.voidDamage || 0, damage * (effect.damageRate || .18));
        } else if (effect.behavior === "frozen") {
            enemy.frozen = Math.max(enemy.frozen || 0, effect.duration || 4);
        } else if (effect.behavior === "shadow") {
            cloakTime = Math.max(cloakTime, effect.duration || 3.5);
        } else if (effect.behavior === "gravity") {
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
        } else if (effect.behavior === "electric" && !secondary) {
            const chained = enemies.filter(other => other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 145).slice(0, 4);
            chained.forEach(other => {
                hitEnemy(other, damage * .35, "#65eaff");
                addFlash({ x: other.x, y: other.y, color: "#65eaff", life: .28, lightning: true });
            });
            addFlash({ x: enemy.x, y: enemy.y, color: "#65eaff", life: .3, lightning: true });
        } else if (effect.behavior === "dominance" && !secondary) {
            enemies.slice().filter(other => other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 220)
                .forEach(other => hitEnemy(other, damage * 2, "#ff5ce4"));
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
            x: pointer.x + Math.max(0, Math.min(worldWidth - canvas.width, player.x - canvas.width / 2)),
            y: pointer.y + Math.max(0, Math.min(worldHeight - canvas.height, player.y - canvas.height / 2))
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
            projectiles.push({ x: player.x + Math.cos(angle) * 26, y: player.y + Math.sin(angle) * 26, vx: Math.cos(angle) * 560, vy: Math.sin(angle) * 560, damage: weaponDamage(), color: "#63edff", radius: 18, kind: "stormlander-throw", bouncesRemaining: bounces, returning: false, weaponItem: selectedWeapon });
            artifactCooldown = 3.5;
            setNotice("stormlander v2 thrown · it bounces off the world edges and returns");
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
            setNotice(`${enemy.name} defeated`);
        }
    }

    function attack(targetX, targetY) {
        if (attackCooldown > 0) return;
        const worldX = targetX + Math.max(0, Math.min(worldWidth - canvas.width, player.x - canvas.width / 2));
        const worldY = targetY + Math.max(0, Math.min(worldHeight - canvas.height, player.y - canvas.height / 2));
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
        const targetX = pointer.x + Math.max(0, Math.min(worldWidth - canvas.width, player.x - canvas.width / 2));
        const targetY = pointer.y + Math.max(0, Math.min(worldHeight - canvas.height, player.y - canvas.height / 2));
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
                projectiles.push({ x: player.x, y: player.y, impactX: Math.max(0, Math.min(worldWidth, targetX + spread)), impactY: Math.max(0, Math.min(worldHeight, targetY + Math.abs(spread) * .35)), speed: 620, damage, color: "#ff9b43", radius: 11, kind: "firework" });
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
                const strikeX = Math.max(0, Math.min(worldWidth, targetX + offsetX));
                const strikeY = Math.max(0, Math.min(worldHeight, targetY + offsetY));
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

    function update(dt) {
        frame += 1;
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
        for (const enemy of enemies) {
            if (enemy.region !== currentRegion) continue;
            const diffX = player.x - enemy.x;
            const diffY = player.y - enemy.y;
            const distance = Math.hypot(diffX, diffY) || 1;
            enemy.wobble += dt * 2;
            if (cloakTime > 0) continue;
            if (distance < 460 && distance > player.radius + enemy.radius && cloakTime <= 0) {
                const enemySpeed = enemy.speed * (enemy.frozen > 0 ? .35 : 1);
                const nx = enemy.x + diffX / distance * enemySpeed * dt;
                const ny = enemy.y + diffY / distance * enemySpeed * dt;
                if (!circleHitsDecor(nx, ny, enemy.radius)) { enemy.x = nx; enemy.y = ny; }
            }
            enemy.cooldown = Math.max(0, enemy.cooldown - dt);
            if (distance < player.radius + enemy.radius + 3 && enemy.cooldown <= 0) {
                const resilience = selectedArtifact?.resilience || 0;
                const damageScale = Math.max(.1, Math.min(5, Number(localStorage.getItem("openWorldEnemyDamageScaleV1")) || 1));
                if (cloakTime <= 0) player.health -= enemy.damage * damageScale * Math.max(.1, 1 - resilience / 100);
                enemy.cooldown = .9;
                if (player.health <= 0) {
                    player.health = player.maxHealth;
                    player.x = regionWidth / 2;
                    player.y = worldHeight / 2;
                    setNotice("you were overwhelmed and returned to the grove");
                }
            }
        }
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
                const hitLeft = bolt.x <= 2;
                const hitRight = bolt.x >= worldWidth - 2;
                const hitTop = bolt.y <= 2;
                const hitBottom = bolt.y >= worldHeight - 2;
                const wallHit = hitLeft || hitRight || hitTop || hitBottom;
                if (!hit && wallHit && bolt.bouncesRemaining > 0) {
                    if (hitLeft || hitRight) bolt.vx *= -1;
                    if (hitTop || hitBottom) bolt.vy *= -1;
                    bolt.x = Math.max(3, Math.min(worldWidth - 3, bolt.x));
                    bolt.y = Math.max(3, Math.min(worldHeight - 3, bolt.y));
                    bolt.bouncesRemaining -= 1;
                    addFlash({ x: bolt.x, y: bolt.y, color: "#63edff", life: .4 });
                } else if (hit || wallHit) {
                    const strikeX = hit ? hit.x : Math.max(0, Math.min(worldWidth, bolt.x));
                    const strikeY = hit ? hit.y : Math.max(0, Math.min(worldHeight, bolt.y));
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
        active = true;
        trackBadgeAction("entries");
        lastTime = performance.now();
        focusWorld();
        requestAnimationFrame(loop);
    }

    function focusWorld() {
        requestAnimationFrame(() => {
            if (active && !dialog.hidden) canvas.focus({ preventScroll: true });
        });
    }

    function closeWorld() {
        active = false;
        dialog.hidden = true;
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
    characterimagepicker.addEventListener("change", () => {
        const file = characterimagepicker.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > 2 * 1024 * 1024) {
            setNotice("choose an image file under 2 mb");
            characterimagepicker.value = "";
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
    window.addEventListener("inventory-open-world-regenerate", regenerateWorld);
    weaponPicker.addEventListener("change", () => { selectedWeapon = itemList().find(item => item.name === weaponPicker.value) || null; trackBadgeAction("items-switched"); focusWorld(); });
    artifactPicker.addEventListener("change", () => { beaconHeld = false; selectedArtifact = itemList().find(item => item.name === artifactPicker.value) || null; trackBadgeAction("items-switched"); focusWorld(); });
    document.addEventListener("keydown", event => {
        if (!active) return;
        const key = event.key.toLowerCase();
        if (event.target.matches("input, select, textarea") && key !== "escape") return;
        if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
        if (key === "escape") { closeWorld(); return; }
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
