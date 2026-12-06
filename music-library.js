(() => {
    const music = window.InventoryMusic;
    const dialog = document.getElementById("songPickerDialog");
    const options = document.getElementById("songPickerOptions");
    if (!music || !dialog || !options) return;

    const playlistKey = "inventoryMusicPlaylistsV1";
    const selectedPlaylistKey = "inventoryMusicSelectedPlaylistV1";
    const databaseName = "inventoryMusicLibraryV1";
    const storeName = "tracks";
    music.songs.forEach((song, index) => {
        song.libraryId = `builtin:${index}`;
    });
    let databasePromise;
    let status;

    function openDatabase() {
        if (databasePromise) return databasePromise;
        databasePromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(databaseName, 1);
            request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "id" });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error("could not open local music storage"));
        });
        return databasePromise;
    }

    async function readTracks() {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const request = database.transaction(storeName).objectStore(storeName).getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error || new Error("could not read saved songs"));
        });
    }

    async function saveTrack(track) {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const request = database.transaction(storeName, "readwrite").objectStore(storeName).put(track);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error || new Error("could not save that song"));
        });
    }

    function readPlaylists() {
        try {
            const value = JSON.parse(localStorage.getItem(playlistKey) || "[]");
            return Array.isArray(value) ? value.filter(list => list && typeof list.name === "string" && Array.isArray(list.trackIds)) : [];
        } catch { return []; }
    }

    function savePlaylists(value) {
        localStorage.setItem(playlistKey, JSON.stringify(value));
    }

    const style = document.createElement("style");
    style.textContent = `
        #musicLibraryTools{display:grid;gap:9px;padding:11px;border:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 30%,transparent);border-radius:10px;background:rgba(0,0,0,.18)}
        #musicLibraryTools .music-library-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
        #musicLibraryTools input,#musicLibraryTools select,#musicLibraryTools textarea{min-width:0;padding:8px;border:1px solid #49385b;border-radius:7px;color:inherit;background:#0d0a13;font:inherit}
        #musicLibraryTools input[type=file]{max-width:100%}
        #musicLibraryTools textarea{width:100%;min-height:72px;resize:vertical}
        #musicLibraryTools .music-library-row>*{flex:1 1 130px}
        #musicLibraryTools button{padding:8px 10px;border:1px solid var(--reality-border,#00f7ff);border-radius:8px;color:var(--reality-accent-2,#70eaff);background:var(--reality-panel,#15121d);font:inherit;cursor:pointer}
        #musicLibraryStatus{min-height:16px;margin:0;color:var(--reality-accent-2,#70eaff);font-size:12px}
    `;
    document.head.append(style);

    const tools = document.createElement("section");
    tools.id = "musicLibraryTools";
    tools.innerHTML = `
        <div class="music-library-row"><label>playlist <select id="musicPlaylistSelect" aria-label="choose a playlist"></select></label><input id="musicPlaylistName" maxlength="40" placeholder="new playlist name"><button id="createMusicPlaylist" type="button">create playlist</button><button id="deleteMusicPlaylist" type="button">delete playlist</button></div>
        <div class="music-library-row"><button id="addCurrentSongToPlaylist" type="button">add current song to playlist</button></div>
        <div class="music-library-row"><label>upload song <input id="customMusicFile" type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.flac,.aac,.webm"></label><input id="customMusicName" maxlength="100" placeholder="song name, optional"></div>
        <label>lyrics, optional<textarea id="customMusicLyrics" placeholder="type lyrics or markdown here"></textarea></label>
        <div class="music-library-row"><label>or choose lyrics file <input id="customMusicLyricsFile" type="file" accept=".txt,.md,.markdown,text/plain,text/markdown"></label><button id="uploadCustomMusic" type="button">save song to library</button></div>
        <p id="musicLibraryStatus" role="status" aria-live="polite"></p>`;
    dialog.querySelector(".song-picker-heading").after(tools);

    const playlistSelect = tools.querySelector("#musicPlaylistSelect");
    const playlistName = tools.querySelector("#musicPlaylistName");
    const musicFile = tools.querySelector("#customMusicFile");
    const lyricsFile = tools.querySelector("#customMusicLyricsFile");
    const lyricsText = tools.querySelector("#customMusicLyrics");
    const trackName = tools.querySelector("#customMusicName");
    status = tools.querySelector("#musicLibraryStatus");

    function getSelectedPlaylist() { return playlistSelect.value; }
    function trackIdsForPlaylist() {
        if (!getSelectedPlaylist()) return music.songs.map(song => song.libraryId);
        return readPlaylists().find(list => list.name === getSelectedPlaylist())?.trackIds || [];
    }

    function renderPicker() {
        const playlists = readPlaylists();
        const previous = localStorage.getItem(selectedPlaylistKey) || "";
        playlistSelect.replaceChildren(new Option("all songs", ""), ...playlists.map(list => new Option(list.name, list.name)));
        playlistSelect.value = playlists.some(list => list.name === previous) ? previous : "";
        localStorage.setItem(selectedPlaylistKey, playlistSelect.value);
        const ids = new Set(trackIdsForPlaylist());
        const indexes = music.songs.map((song, index) => ids.has(song.libraryId) ? index : -1).filter(index => index >= 0);
        music.setSongPool(indexes);
        music.refreshPicker(indexes);
        if (!indexes.length) {
            const empty = document.createElement("p");
            empty.textContent = "this playlist is empty — add a song from all songs or upload one";
            empty.style.cssText = "margin:4px;color:var(--reality-muted,#aaa);font-size:13px";
            options.append(empty);
        }
    }

    playlistSelect.addEventListener("change", () => {
        localStorage.setItem(selectedPlaylistKey, playlistSelect.value);
        renderPicker();
    });

    tools.querySelector("#createMusicPlaylist").addEventListener("click", () => {
        const name = playlistName.value.trim();
        if (!name) { status.textContent = "enter a playlist name first"; return; }
        const playlists = readPlaylists();
        if (playlists.some(list => list.name.toLowerCase() === name.toLowerCase())) { status.textContent = "a playlist with that name already exists"; return; }
        playlists.push({ name, trackIds: [] });
        savePlaylists(playlists);
        localStorage.setItem(selectedPlaylistKey, name);
        playlistName.value = "";
        renderPicker();
        status.textContent = `playlist ${name} created`;
    });

    tools.querySelector("#deleteMusicPlaylist").addEventListener("click", () => {
        const name = getSelectedPlaylist();
        if (!name) { status.textContent = "choose a custom playlist to delete"; return; }
        savePlaylists(readPlaylists().filter(list => list.name !== name));
        localStorage.setItem(selectedPlaylistKey, "");
        renderPicker();
        status.textContent = `playlist ${name} deleted`;
    });

    tools.querySelector("#addCurrentSongToPlaylist").addEventListener("click", () => {
        const name = getSelectedPlaylist();
        if (!name) { status.textContent = "choose or create a playlist first"; return; }
        const song = music.songs[music.getCurrentSong()];
        if (!song) { status.textContent = "choose a song first"; return; }
        const playlists = readPlaylists();
        const list = playlists.find(entry => entry.name === name);
        if (!list.trackIds.includes(song.libraryId)) list.trackIds.push(song.libraryId);
        savePlaylists(playlists);
        renderPicker();
        status.textContent = `${song.name} added to ${name}`;
    });

    lyricsFile.addEventListener("change", () => {
        const file = lyricsFile.files?.[0];
        if (file && !/\.(txt|md|markdown)$/i.test(file.name)) {
            lyricsFile.value = "";
            status.textContent = "lyrics files must end in .txt, .md, or .markdown";
        }
    });

    tools.querySelector("#uploadCustomMusic").addEventListener("click", async () => {
        const file = musicFile.files?.[0];
        const lyricDocument = lyricsFile.files?.[0];
        if (!file) { status.textContent = "choose an audio file first"; return; }
        if (!file.type.startsWith("audio/") && !/\.(mp3|ogg|wav|m4a|flac|aac|webm)$/i.test(file.name)) {
            status.textContent = "choose a supported audio file";
            return;
        }
        if (lyricDocument && !/\.(txt|md|markdown)$/i.test(lyricDocument.name)) {
            status.textContent = "lyrics files must end in .txt, .md, or .markdown";
            return;
        }
        try {
            const typedLyrics = lyricsText.value;
            const lyrics = typedLyrics.trim() ? typedLyrics : lyricDocument ? await lyricDocument.text() : "";
            const id = `custom:${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
            const name = trackName.value.trim() || file.name.replace(/\.[^.]+$/, "");
            const record = { id, name, blob: file, lyrics, hasCustomLyrics: Boolean(typedLyrics.trim() || lyricDocument) };
            await saveTrack(record);
            const song = { libraryId: id, file: URL.createObjectURL(file), name, lyrics, hasCustomLyrics: record.hasCustomLyrics };
            music.songs.push(song);
            const selected = getSelectedPlaylist();
            if (selected) {
                const lists = readPlaylists();
                const list = lists.find(entry => entry.name === selected);
                if (list && !list.trackIds.includes(id)) list.trackIds.push(id);
                savePlaylists(lists);
            }
            renderPicker();
            music.play(music.songs.length - 1);
            musicFile.value = "";
            lyricsFile.value = "";
            lyricsText.value = "";
            trackName.value = "";
            status.textContent = `song ${name} saved to this browser and started`;
        } catch (error) {
            status.textContent = error.message || "could not add that song";
        }
    });

    (async () => {
        try {
            for (const record of await readTracks()) {
                if (music.songs.some(song => song.libraryId === record.id) || !(record.blob instanceof Blob)) continue;
                music.songs.push({ libraryId: record.id, file: URL.createObjectURL(record.blob), name: record.name, lyrics: record.lyrics || "", hasCustomLyrics: record.hasCustomLyrics === true });
            }
            renderPicker();
        } catch (error) {
            status.textContent = error.message || "local music storage is unavailable";
        }
    })();
    renderPicker();
})();
