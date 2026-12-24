(() => {
    const fallback = {
        schemaVersion: 1,
        maintenance: {
            v3: { enabled: true, message: "v3 is down currently, check back later" },
            wiki: { enabled: true, message: "the wiki is down currently, check back later" }
        },
        features: { snow: true, inventory: true, portal: true, balances: true, openWorld: true, riftArena: true, quests: true, music: true, itemEffects: true, stardustImbuing: true },
        realities: { default: true }
    };

    function showUnavailable(message, pageName) {
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#100b18;color:#f5eafa;font:16px system-ui,sans-serif;text-align:center";
        const main = document.createElement("main");
        main.style.cssText = "max-width:680px;padding:36px;border:1px solid #81358e;border-radius:18px;background:#171020;box-shadow:0 0 40px #bd21d333";
        const title = document.createElement("h1");
        title.textContent = `${pageName} is unavailable`;
        title.style.cssText = "margin:0 0 12px;color:#ed8be9;font-size:clamp(28px,6vw,48px)";
        const copy = document.createElement("p");
        copy.textContent = message;
        copy.style.cssText = "margin:0;color:#d9c6e2;line-height:1.6";
        main.append(title, copy);
        document.body.append(main);
    }

    function apply(settings) {
        window.SITE_CONTROL_SETTINGS = settings;
        const isWiki = /(?:^|\/)wiki\.html$/i.test(location.pathname);
        const page = isWiki ? "wiki" : "v3";
        if (settings.maintenance?.[page]?.enabled === false) {
            showUnavailable(settings.maintenance[page].message, isWiki ? "the wiki" : "v3");
            return;
        }
        if (isWiki) return;

        document.documentElement.dataset.siteSnow = settings.features?.snow === false ? "off" : "on";
        document.querySelectorAll(".v3-snowfall, .v3-snow-decor").forEach(element => {
            element.hidden = settings.features?.snow === false;
        });
        const featureElements = {
            inventory: [".items", ".info-panel"],
            portal: [".portal-panel"],
            balances: [".balance-container"],
            openWorld: ["#openWorldButton", "#openWorldDialog"],
            riftArena: ["#weeklyChallenge", "#playWeeklyChallenge", "#openArenaShop", "#refreshWeeklyChallenge", "#weeklyGameDialog", "#arenaShopDialog", '[data-mission="arena"]'],
            quests: ["#dailyMissions"],
            music: ["#musicControls"],
            itemEffects: ["#itemEffectsPanel"],
            stardustImbuing: ["#itemImbuePanel"]
        };
        const enforcedRules = [];
        Object.entries(featureElements).forEach(([feature, selectors]) => {
            if (settings.features?.[feature] !== false) return;
            if (feature === "music") document.querySelectorAll("audio, video").forEach(media => media.pause());
            enforcedRules.push(`${selectors.join(",")} { display: none !important; }`);
            selectors.forEach(selector => document.querySelectorAll(selector).forEach(element => {
                element.hidden = true;
                element.style.setProperty("display", "none", "important");
            }));
        });
        if (enforcedRules.length) {
            const style = document.createElement("style");
            style.dataset.siteControl = "feature-gates";
            style.textContent = enforcedRules.join("\n");
            document.head.append(style);
        }

        const selector = document.getElementById("realitySelect");
        if (!selector) return;
        Array.from(selector.options).forEach(option => {
            const enabled = option.value === "default" || settings.realities?.[option.value] === true;
            option.disabled = !enabled;
            const label = option.textContent.replace(/^🔒\s*/, "");
            option.textContent = enabled ? label : `🔒 ${label}`;
        });
        if (selector.value !== "default" && settings.realities?.[selector.value] !== true) {
            selector.value = "default";
            window.setReality?.("default");
        }
    }

    fetch(`site-control.json?updated=${Date.now()}`, { cache: "no-store" })
        .then(response => response.ok ? response.json() : fallback)
        .then(value => apply(value?.schemaVersion === 1 ? value : fallback))
        .catch(() => apply(fallback));
})();
