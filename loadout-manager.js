(() => {
    const storageKey = "inventorySavedLoadoutsV1";
    const read = () => {
        try {
            const value = JSON.parse(localStorage.getItem(storageKey) || "[]");
            return Array.isArray(value) ? value.filter(entry => entry && entry.name) : [];
        } catch { return []; }
    };
    const write = value => localStorage.setItem(storageKey, JSON.stringify(value));
    const groups = [
        { id: "arena", container: document.querySelector(".arena-loadout"), weapon: "arenaWeaponPicker", artifact: "arenaArtifactPicker" },
        { id: "world", container: document.querySelector(".open-world-loadout"), weapon: "openWorldWeapon", artifact: "openWorldArtifact" }
    ];
    const style = document.createElement("style");
    style.textContent = `
        .saved-loadout-tools{display:flex;align-items:center;gap:7px;flex-wrap:wrap;width:100%;grid-column:1/-1;padding-top:8px;border-top:1px solid #ffffff20}
        .saved-loadout-tools select{flex:1 1 150px;min-width:0}
        .saved-loadout-tools button{cursor:pointer}
        .open-world-box .saved-loadout-tools{border-color:#285566}
        .arena-loadout .saved-loadout-tools{grid-column:1/-1}
    `;
    document.head.append(style);

    function refresh(select) {
        const previous = select.value;
        select.replaceChildren(new Option("choose saved loadout", ""), ...read().map(entry => new Option(entry.name, entry.name)));
        if (read().some(entry => entry.name === previous)) select.value = previous;
    }

    for (const group of groups) {
        if (!group.container) continue;
        const controls = document.createElement("div");
        controls.className = "saved-loadout-tools";
        const picker = document.createElement("select");
        picker.setAttribute("aria-label", `${group.id} saved loadouts`);
        const save = document.createElement("button");
        save.type = "button";
        save.textContent = "save loadout";
        const use = document.createElement("button");
        use.type = "button";
        use.textContent = "use loadout";
        controls.append(picker, save, use);
        group.container.append(controls);
        refresh(picker);

        save.addEventListener("click", () => {
            const weapon = document.getElementById(group.weapon);
            const artifact = document.getElementById(group.artifact);
            if (!weapon?.value) return;
            const name = window.prompt("name this loadout");
            if (!name?.trim()) return;
            const entries = read();
            const record = { name: name.trim(), weapon: weapon.value, artifact: artifact?.value || "", updatedAt: Date.now() };
            const index = entries.findIndex(entry => entry.name.toLowerCase() === record.name.toLowerCase());
            if (index < 0) entries.push(record);
            else entries[index] = record;
            write(entries);
            refresh(picker);
            picker.value = record.name;
        });

        use.addEventListener("click", () => {
            const record = read().find(entry => entry.name === picker.value);
            if (!record) return;
            const apply = () => {
                const weapon = document.getElementById(group.weapon);
                const artifact = document.getElementById(group.artifact);
                if (!weapon || !Array.from(weapon.options).some(option => option.value === record.weapon)) return false;
                weapon.value = record.weapon;
                weapon.dispatchEvent(new Event("change", { bubbles: true }));
                if (artifact && Array.from(artifact.options).some(option => option.value === record.artifact)) {
                    artifact.value = record.artifact;
                    artifact.dispatchEvent(new Event("change", { bubbles: true }));
                }
                return true;
            };
            if (!apply() && group.id === "world") {
                window.addEventListener("inventory-open-world-gear-ready", apply, { once: true });
                document.getElementById("openWorldButton")?.click();
            }
        });
    }
})();
