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
        #replayLyricsTutorial{display:inline-block;margin-left:6px;padding:8px 11px;border:1px solid var(--reality-border,#00f7ff);border-radius:8px;color:var(--reality-accent-2,#70eaff);background:var(--reality-panel,#15121d);font:inherit;cursor:pointer}
        #replayLyricsTutorial[hidden]{display:none}
        #lyricsPanel{width:min(940px,calc(100vw - 32px));height:min(82vh,760px);max-height:calc(100dvh - 32px);padding:0;overflow:hidden;border:1px solid var(--reality-border,#00f7ff);border-radius:14px;color:var(--reality-text,#fff);background:var(--reality-panel,#080c13);box-shadow:0 0 28px color-mix(in srgb,var(--reality-border,#00f7ff) 32%,transparent)}
        #lyricsPanel::backdrop{background:rgba(2,4,12,.78);backdrop-filter:blur(4px)}
        #lyricsPanel[open]{display:flex;flex-direction:column}
        #lyricsPanel .lyrics-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 30%,transparent)}
        #lyricsPanel h2{margin:0;color:var(--reality-accent,#ff00ff);font-size:18px}
        #lyricsPanel button{padding:7px 10px;border:1px solid var(--reality-border,#00f7ff);border-radius:8px;color:var(--reality-accent-2,#70eaff);background:var(--reality-panel,#15121d);font:inherit;cursor:pointer}
        #lyricsPanel .lyrics-heading-actions{display:flex;align-items:center;gap:8px}
        #lyricsPanel .lyrics-song-card{display:flex;align-items:center;gap:14px;margin:12px 18px 4px;min-height:0;flex:none;max-width:100%;overflow:hidden}
        #lyricsPanel .lyrics-cover-slot{display:grid;place-items:center;width:108px;height:108px;flex:none;overflow:hidden;border:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 25%,transparent);border-radius:8px;background:rgba(0,0,0,.2)}
        #lyricsPanel .lyrics-cover-slot img{display:block;width:100%;height:100%;object-fit:contain}
        #lyricsPanel .lyrics-song-card video{display:block;width:min(42vw,480px);height:auto;max-height:34vh;aspect-ratio:16/9;flex:0 1 480px;min-width:0;object-fit:contain;background:#000}
        #lyricsPanel .lyrics-song-card video[hidden]{display:none}
        #lyricsPanel .lyrics-song-meta{min-width:0}
        #lyricsSongTitle{margin:0 0 5px;color:var(--reality-accent-2,#70eaff);font-weight:700;overflow-wrap:anywhere}
        #lyricsMessage{margin:0;color:var(--reality-muted,#aaa);font-size:13px;line-height:1.5}
        #lyricsContent{display:block;box-sizing:border-box;width:calc(100% - 36px);min-height:0;flex:1 1 auto;margin:8px 18px 18px;padding:14px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 25%,transparent);border-radius:9px;background:rgba(0,0,0,.24);font:inherit;line-height:1.6}
        @media(max-width:620px){#lyricsPanel{height:min(88vh,calc(100dvh - 24px));max-height:calc(100dvh - 24px)}#lyricsPanel .lyrics-song-card{align-items:flex-start;flex-direction:column;overflow:auto;max-height:46%;min-height:0}#lyricsPanel .lyrics-cover-slot{width:80px;height:80px}#lyricsPanel .lyrics-song-card video{width:min(100%,480px);max-height:28vh}}
        #lyricsTutorialShade{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.78);cursor:pointer}
        #lyricsTutorialCard{position:fixed;z-index:10002;width:min(310px,calc(100vw - 32px));padding:14px 16px;border:1px solid var(--reality-border,#00f7ff);border-radius:11px;background:var(--reality-panel,#15121d);color:var(--reality-text,#fff);box-shadow:0 8px 30px #0009;line-height:1.45;cursor:pointer}
        #openLyricsPanel.lyrics-tutorial-target{position:fixed!important;z-index:10001!important;margin:0!important;box-shadow:0 0 0 4px var(--reality-panel,#15121d),0 0 0 7px var(--reality-accent,#ff00ff),0 0 28px var(--reality-accent,#ff00ff)}
    `;
    document.head.append(style);

    const dialog = document.createElement("dialog");
    dialog.id = "lyricsPanel";
    dialog.setAttribute("aria-labelledby", "lyricsPanelTitle");
    dialog.innerHTML = `
        <div class="lyrics-heading"><h2 id="lyricsPanelTitle">lyrics</h2><button type="button" data-close-lyrics>close</button></div>
        <div class="lyrics-song-card"><div class="lyrics-cover-slot"><img id="lyricsCover" alt="" hidden></div><video id="lyricsVideo" controls playsinline muted hidden></video><div class="lyrics-song-meta"><p id="lyricsSongTitle">nothing</p><p id="lyricsMessage" aria-live="polite"></p></div></div>
        <pre id="lyricsContent"></pre>
    `;
    document.body.append(dialog);

    const replayButton = document.createElement("button");
    replayButton.id = "replayLyricsTutorial";
    replayButton.type = "button";
    replayButton.textContent = "video tip";
    replayButton.hidden = localStorage.getItem("inventoryVideoLyricsTutorialSeenV1") !== "true";
    replayButton.setAttribute("aria-label", "show the video tutorial again");
    button.after(replayButton);

    const songTitle = dialog.querySelector("#lyricsSongTitle");
    const cover = dialog.querySelector("#lyricsCover");
    const video = dialog.querySelector("#lyricsVideo");
    const message = dialog.querySelector("#lyricsMessage");
    const content = dialog.querySelector("#lyricsContent");
    const missingMessage = "no file found, maybe it isnt added or the song has no lyrics";
    const emptyMessage = "lyric file found but has no content — that means the lyrics hasnt been added or its just a blank file for a song with no lyrics";
    let loadId = 0;
    const tutorialKey = "inventoryVideoLyricsTutorialSeenV1";
    let tutorialShade;
    let tutorialCard;
    let savedButtonStyle = null;

    function hideTutorial() {
        tutorialShade?.remove();
        tutorialCard?.remove();
        tutorialShade = null;
        tutorialCard = null;
        button.classList.remove("lyrics-tutorial-target");
        if (savedButtonStyle === null) button.removeAttribute("style");
        else button.setAttribute("style", savedButtonStyle);
        savedButtonStyle = null;
    }

    function showVideoTutorial(force = false) {
        if (!force && localStorage.getItem(tutorialKey) === "true") return;
        hideTutorial();
        localStorage.setItem(tutorialKey, "true");
        const bounds = button.getBoundingClientRect();
        savedButtonStyle = button.getAttribute("style");
        button.style.left = `${Math.max(8, bounds.left)}px`;
        button.style.top = `${Math.max(8, bounds.top)}px`;
        button.style.width = `${bounds.width}px`;
        button.style.height = `${bounds.height}px`;
        button.classList.add("lyrics-tutorial-target");

        tutorialShade = document.createElement("div");
        tutorialShade.id = "lyricsTutorialShade";
        tutorialShade.setAttribute("aria-hidden", "true");
        tutorialCard = document.createElement("div");
        tutorialCard.id = "lyricsTutorialCard";
        tutorialCard.setAttribute("role", "status");
        tutorialCard.textContent = "this song has a video — click the highlighted lyrics button to watch it beside the lyrics";
        const cardLeft = Math.max(16, Math.min(bounds.left, window.innerWidth - 326));
        const cardTop = Math.min(bounds.bottom + 14, window.innerHeight - 110);
        tutorialCard.style.left = `${cardLeft}px`;
        tutorialCard.style.top = `${Math.max(16, cardTop)}px`;
        tutorialShade.addEventListener("click", hideTutorial);
        tutorialCard.addEventListener("click", hideTutorial);
        document.body.append(tutorialShade, tutorialCard);
    }

    function syncVideo(song) {
        const showVideo = song?.isVideo === true && Boolean(song.file);
        video.muted = true;
        video.volume = 0;
        video.hidden = !showVideo;
        cover.hidden = showVideo || !song?.coverUrl;
        if (!showVideo) {
            video.pause();
            video.removeAttribute("src");
            video.load();
            return;
        }
        if (video.src !== new URL(song.file, location.href).href) video.src = song.file;
        const audio = document.getElementById("bgm");
        if (audio && Number.isFinite(audio.currentTime)) {
            try { video.currentTime = audio.currentTime; } catch {}
        }
        if (audio && !audio.paused) video.play().catch(() => {});
        else video.pause();
    }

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
        cover.hidden = !song?.coverUrl;
        cover.src = song?.coverUrl || "";
        cover.alt = song?.coverUrl ? `${song?.name || "song"} cover` : "";
        syncVideo(song);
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
        hideTutorial();
        dialog.showModal();
        button.setAttribute("aria-expanded", "true");
        loadLyrics(window.inventoryCurrentSong || null);
    });
    dialog.querySelector("[data-close-lyrics]").addEventListener("click", () => dialog.close());
    replayButton.addEventListener("click", () => showVideoTutorial(true));
    dialog.addEventListener("close", () => button.setAttribute("aria-expanded", "false"));
    window.addEventListener("inventory-song-change", event => {
        if (dialog.open) loadLyrics(event.detail);
    });
    const audio = document.getElementById("bgm");
    if (audio) {
        audio.addEventListener("play", () => {
            if (window.inventoryCurrentSong?.isVideo) showVideoTutorial();
        });
        audio.addEventListener("timeupdate", () => {
            if (dialog.open && !video.hidden && Math.abs(video.currentTime - audio.currentTime) > 0.8) video.currentTime = audio.currentTime;
        });
        audio.addEventListener("play", () => { if (dialog.open && !video.hidden) video.play().catch(() => {}); });
        audio.addEventListener("pause", () => video.pause());
        audio.addEventListener("ended", () => video.pause());
        video.addEventListener("seeked", () => { if (dialog.open && !video.hidden) audio.currentTime = video.currentTime; });
        video.addEventListener("play", () => { if (audio.paused) audio.play().catch(() => {}); });
        video.addEventListener("pause", () => { if (!audio.paused && dialog.open && !video.hidden) audio.pause(); });
    }
    window.addEventListener("inventory-song-cover", event => {
        const song = event.detail;
        if (!dialog.open || !song || song.file !== window.inventoryCurrentSong?.file) return;
        cover.hidden = !song.coverUrl;
        cover.src = song.coverUrl || "";
        cover.alt = song.coverUrl ? `${song.name || "song"} cover` : "";
        syncVideo(song);
    });
})();
