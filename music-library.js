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

    function syncsafe(bytes, index) {
        return ((bytes[index] & 0x7f) << 21) | ((bytes[index + 1] & 0x7f) << 14) | ((bytes[index + 2] & 0x7f) << 7) | (bytes[index + 3] & 0x7f);
    }

    function readLatin(bytes, start, end) {
        return new TextDecoder("latin1").decode(bytes.subarray(start, end));
    }

    async function extractMp3Cover(blob) {
        if (!(blob instanceof Blob) || blob.size < 16) return null;
        const bytes = new Uint8Array(await blob.slice(0, Math.min(blob.size, 18_000_000)).arrayBuffer());
        if (readLatin(bytes, 0, 3) !== "ID3") return null;
        const version = bytes[3];
        if (version < 2 || version > 4) return null;
        const tagEnd = Math.min(bytes.length, 10 + syncsafe(bytes, 6));
        let offset = 10;
        if (bytes[5] & 0x40) {
            if (version === 3 && offset + 4 <= tagEnd) offset += 4 + ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]);
            else if (version === 4 && offset + 4 <= tagEnd) offset += syncsafe(bytes, offset);
        }
        while (offset < tagEnd) {
            const headerSize = version === 2 ? 6 : 10;
            if (offset + headerSize > tagEnd) break;
            const frameId = readLatin(bytes, offset, offset + (version === 2 ? 3 : 4));
            if (!frameId.trim() || /[^A-Z0-9]/.test(frameId)) break;
            const frameSize = version === 2
                ? (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5]
                : version === 4 ? syncsafe(bytes, offset + 4) : (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
            const dataStart = offset + headerSize;
            const frameEnd = Math.min(tagEnd, dataStart + frameSize);
            if ((frameId === "APIC" || frameId === "PIC") && frameEnd > dataStart + 5) {
                const encoding = bytes[dataStart];
                let cursor = dataStart + 1;
                let mime = "image/jpeg";
                if (frameId === "PIC") {
                    mime = readLatin(bytes, cursor, cursor + 3).toLowerCase() === "png" ? "image/png" : "image/jpeg";
                    cursor += 3;
                } else {
                    const mimeStart = cursor;
                    while (cursor < frameEnd && bytes[cursor] !== 0) cursor += 1;
                    mime = readLatin(bytes, mimeStart, cursor) || mime;
                    cursor += 1;
                }
                cursor += 1;
                if (encoding === 1 || encoding === 2) {
                    while (cursor + 1 < frameEnd && (bytes[cursor] !== 0 || bytes[cursor + 1] !== 0)) cursor += 2;
                    cursor += 2;
                } else {
                    while (cursor < frameEnd && bytes[cursor] !== 0) cursor += 1;
                    cursor += 1;
                }
                if (cursor < frameEnd) return new Blob([bytes.slice(cursor, frameEnd)], { type: mime });
            }
            if (!frameSize) break;
            offset = frameEnd;
        }
        return null;
    }

    function applySongCover(index, coverBlob) {
        if (coverBlob instanceof Blob && coverBlob.size) music.setSongCover(index, URL.createObjectURL(coverBlob));
    }

    async function scanBuiltinCovers() {
        await Promise.all(music.songs.map(async (song, index) => {
            if (!String(song.file || "").toLowerCase().endsWith(".mp3")) return;
            try {
                const response = await fetch(song.file, { headers: { Range: "bytes=0-18000000" }, cache: "force-cache" });
                if (!response.ok) return;
                applySongCover(index, await extractMp3Cover(await response.blob()));
            } catch {}
        }));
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
        #musicLibraryTools .music-library-row>*{flex:1 1 130px}
        #musicLibraryTools button{padding:8px 10px;border:1px solid var(--reality-border,#00f7ff);border-radius:8px;color:var(--reality-accent-2,#70eaff);background:var(--reality-panel,#15121d);font:inherit;cursor:pointer}
        #songPickerOptions .song-picker-option{display:flex;align-items:center;gap:10px;min-height:58px}
        #songPickerOptions .song-picker-cover-slot{display:grid;place-items:center;width:44px;height:44px;flex:none;overflow:hidden;border:1px solid color-mix(in srgb,var(--reality-border,#00f7ff) 25%,transparent);border-radius:6px;background:rgba(0,0,0,.2)}
        #songPickerOptions .song-picker-cover{display:block;width:100%;height:100%;object-fit:contain}
        #songPickerOptions .song-picker-cover[hidden]{display:none}
        #songPickerOptions .song-picker-label{min-width:0;overflow-wrap:anywhere}
        #musicLibraryStatus{min-height:16px;margin:0;color:var(--reality-accent-2,#70eaff);font-size:12px}
    `;
    document.head.append(style);

    const tools = document.createElement("section");
    tools.id = "musicLibraryTools";
    tools.innerHTML = `
        <div class="music-library-row"><label>playlist <select id="musicPlaylistSelect" aria-label="choose a playlist"></select></label><input id="musicPlaylistName" maxlength="40" placeholder="new playlist name"><button id="createMusicPlaylist" type="button">create playlist</button><button id="deleteMusicPlaylist" type="button">delete playlist</button></div>
        <div class="music-library-row"><button id="addCurrentSongToPlaylist" type="button">add current song to playlist</button></div>
        <p id="musicLibraryStatus" role="status" aria-live="polite"></p>`;
    dialog.querySelector(".song-picker-heading").after(tools);

    const playlistSelect = tools.querySelector("#musicPlaylistSelect");
    const playlistName = tools.querySelector("#musicPlaylistName");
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
            empty.textContent = "this playlist is empty — add a song from all songs";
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

    async function loadCustomTracks() {
        try {
            for (const record of await readTracks()) {
                if (music.songs.some(song => song.libraryId === record.id) || !(record.blob instanceof Blob)) continue;
                const cover = record.cover instanceof Blob ? record.cover : await extractMp3Cover(record.blob);
                if (cover && !(record.cover instanceof Blob)) {
                    record.cover = cover;
                    await saveTrack(record);
                }
                const index = music.songs.length;
                const isVideo = record.isVideo === true || record.blob.type === "video/mp4" || /\.mp4$/i.test(record.name || "");
                const song = { libraryId: record.id, file: URL.createObjectURL(record.blob), name: record.name, coverUrl: cover ? URL.createObjectURL(cover) : "", lyrics: record.lyrics || "", hasCustomLyrics: record.hasCustomLyrics === true, isVideo };
                music.songs.push(song);
                if (cover) music.setSongCover(index, song.coverUrl);
            }
            renderPicker();
        } catch (error) {
            status.textContent = error.message || "local music storage is unavailable";
        }
    }

    if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel("inventoryMusicLibraryV1");
        channel.addEventListener("message", event => {
            if (event.data?.type === "library-changed") loadCustomTracks();
        });
    }
    dialog.addEventListener("close", loadCustomTracks);
    loadCustomTracks();
    renderPicker();
    scanBuiltinCovers();
})();
