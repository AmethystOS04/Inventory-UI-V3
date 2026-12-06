(() => {
    const wikiButton = document.getElementById("openInventoryWiki");
    if (!wikiButton || document.getElementById("openLyricsPanel")) return;

    const button = document.createElement("button");
    button.id = "openLyricsPanel";
    button.type = "button";
    button.textContent = "lyrics";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "lyricsPanel");
    wikiButton.after(button);

    const style = document.createElement("style");
    style.textContent = `
        #openLyricsPanel{display:inline-block;margin:0 0 0 6px;padding:8px 11px;border:1px solid var(--reality-border,#00f7ff);border-radius:8px;color:var(--reality-accent-2,#70eaff);background:var(--reality-panel,#15121d);font:inherit;cursor:pointer}
        #lyricsPanel{width:min(680px,calc(100vw - 32px));max-height:min(82vh,760px);padding:0;overflow:hidden;border:1px solid var(--reality-border,#00f7ff);border-radius:14px;color:var(--reality-text,#fff);background:var(--reality-panel,#080c13);box-shadow:0 0 28px color-mix(in srgb,var(--reality-border,#00f7ff) 32%,transparent)}
        #lyricsPanel::backdrop{background:rgba(2,4,12,.78);backdrop-filter:blur(4px)}
        #lyricsPanel[open]{display:flex;flex-direction:column}
        #lyricsPanel .lyrics-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 30%,transparent)}
        #lyricsPanel h2{margin:0;color:var(--reality-accent,#ff00ff);font-size:18px}
        #lyricsPanel button{padding:7px 10px;border:1px solid var(--reality-border,#00f7ff);border-radius:8px;color:var(--reality-accent-2,#70eaff);background:var(--reality-panel,#15121d);font:inherit;cursor:pointer}
        #lyricsSongTitle{margin:12px 18px 4px;color:var(--reality-accent-2,#70eaff);font-weight:700;overflow-wrap:anywhere}
        #lyricsMessage{margin:4px 18px;color:var(--reality-muted,#aaa);font-size:13px;line-height:1.5}
        #lyricsContent{min-height:100px;margin:8px 18px 18px;padding:14px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 25%,transparent);border-radius:9px;background:rgba(0,0,0,.24);font:inherit;line-height:1.6}
        @media(max-width:620px){#lyricsPanel{max-height:88vh}#lyricsContent{min-height:120px}}
    `;
    document.head.append(style);

    const dialog = document.createElement("dialog");
    dialog.id = "lyricsPanel";
    dialog.setAttribute("aria-labelledby", "lyricsPanelTitle");
    dialog.innerHTML = `
        <div class="lyrics-heading"><h2 id="lyricsPanelTitle">lyrics</h2><button type="button" data-close-lyrics>close</button></div>
        <p id="lyricsSongTitle">nothing</p>
        <p id="lyricsMessage" aria-live="polite"></p>
        <pre id="lyricsContent"></pre>
    `;
    document.body.append(dialog);

    const songTitle = dialog.querySelector("#lyricsSongTitle");
    const message = dialog.querySelector("#lyricsMessage");
    const content = dialog.querySelector("#lyricsContent");
    const missingMessage = "no file found, maybe it isnt added or the song has no lyrics";
    const emptyMessage = "lyric file found but has no content — that means the lyrics hasnt been added or its just a blank file for a song with no lyrics";
    let loadId = 0;

    function findArtistAndTitle(name) {
        const artists = [
            { folder: "dan bull", suffix: /\s*-\s*dan bull\s*$/i },
            { folder: "good kid", suffix: /\s*-\s*good kid\s*$/i },
            { folder: "longestsoloever", suffix: /\s*-\s*longest\s*solo\s*ever\s*$/i }
        ];
        const artist = artists.find(entry => entry.suffix.test(name));
        if (!artist) return null;
        const title = name.replace(artist.suffix, "").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
        const normalized = title.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
        const filenameStems = new Set([
            title.toLowerCase(),
            normalized,
            normalized.replace(/\s+/g, "_"),
            normalized.replace(/\s+/g, "")
        ]);
        return {
            folder: artist.folder,
            files: Array.from(filenameStems, stem => `${stem}.txt`)
        };
    }

    async function loadLyrics(song) {
        const requestId = ++loadId;
        content.textContent = "";
        songTitle.textContent = song?.name || "no song is playing yet";
        message.textContent = "";
        if (!song?.name) return;

        if (song.hasCustomLyrics) {
            if (!String(song.lyrics || "").trim()) {
                message.textContent = emptyMessage;
                return;
            }
            content.textContent = song.lyrics;
            return;
        }

        const match = findArtistAndTitle(song.name);
        if (!match) {
            message.textContent = missingMessage;
            return;
        }

        message.textContent = "loading lyrics…";
        for (const filename of match.files) {
            let response;
            try {
                response = await fetch(`lyrics/${match.folder}/${encodeURIComponent(filename)}`, { cache: "no-store" });
            } catch {
                continue;
            }
            if (!response.ok) continue;

            let lyrics;
            try {
                lyrics = await response.text();
            } catch {
                continue;
            }
            if (requestId !== loadId) return;
            if (!lyrics.trim()) {
                message.textContent = emptyMessage;
                return;
            }
            message.textContent = "";
            content.textContent = lyrics;
            return;
        }

        if (requestId === loadId) message.textContent = missingMessage;
    }

    button.addEventListener("click", () => {
        dialog.showModal();
        button.setAttribute("aria-expanded", "true");
        loadLyrics(window.inventoryCurrentSong || null);
    });
    dialog.querySelector("[data-close-lyrics]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => button.setAttribute("aria-expanded", "false"));
    window.addEventListener("inventory-song-change", event => {
        if (dialog.open) loadLyrics(event.detail);
    });
})();
