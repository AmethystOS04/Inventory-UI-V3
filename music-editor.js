(() => {
    const databaseName = "inventoryMusicLibraryV1";
    const storeName = "tracks";
    const fileInput = document.getElementById("songFile");
    const nameInput = document.getElementById("songName");
    const lyricsInput = document.getElementById("lyricsText");
    const lyricsFileInput = document.getElementById("lyricsFile");
    const status = document.getElementById("status");
    const list = document.getElementById("trackList");
    const channel = "BroadcastChannel" in window ? new BroadcastChannel("inventoryMusicLibraryV1") : null;
    let databasePromise;

    function openDatabase() {
        if (databasePromise) return databasePromise;
        databasePromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(databaseName, 1);
            request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "id" });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error("could not open local song storage"));
        });
        return databasePromise;
    }

    async function withStore(mode, action) {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, mode);
            const request = action(transaction.objectStore(storeName));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error("local song storage failed"));
        });
    }

    function isMp4(file) {
        return file.type === "video/mp4" || /\.mp4$/i.test(file.name);
    }

    function isSupported(file) {
        return file.type.startsWith("audio/") || isMp4(file) || /\.(mp3|ogg|wav|m4a|flac|aac|webm)$/i.test(file.name);
    }

    async function renderTracks() {
        try {
            const records = await withStore("readonly", store => store.getAll());
            list.replaceChildren();
            if (!records.length) {
                const empty = document.createElement("p");
                empty.className = "empty";
                empty.textContent = "no custom songs saved in this browser";
                list.append(empty);
                return;
            }
            for (const record of records) {
                const row = document.createElement("div");
                row.className = "track";
                const details = document.createElement("div");
                details.className = "track-name";
                details.textContent = record.name || "untitled song";
                const kind = document.createElement("small");
                kind.textContent = record.isVideo ? "mp4 video" : "audio";
                details.append(kind);
                const remove = document.createElement("button");
                remove.type = "button";
                remove.textContent = "delete";
                remove.addEventListener("click", async () => {
                    await withStore("readwrite", store => store.delete(record.id));
                    channel?.postMessage({ type: "library-changed" });
                    status.textContent = `${record.name} removed from this browser`;
                    renderTracks();
                });
                row.append(details, remove);
                list.append(row);
            }
        } catch (error) {
            status.textContent = error.message || "could not read saved songs";
        }
    }

    lyricsFileInput.addEventListener("change", () => {
        const file = lyricsFileInput.files?.[0];
        if (file && !/\.(txt|md|markdown)$/i.test(file.name)) {
            lyricsFileInput.value = "";
            status.textContent = "lyrics files must end in txt, md, or markdown";
        }
    });

    document.getElementById("saveSong").addEventListener("click", async () => {
        const file = fileInput.files?.[0];
        const lyricsFile = lyricsFileInput.files?.[0];
        if (!file) { status.textContent = "choose a song file first"; return; }
        if (!isSupported(file)) { status.textContent = "choose an audio file or an mp4 video"; return; }
        if (lyricsFile && !/\.(txt|md|markdown)$/i.test(lyricsFile.name)) { status.textContent = "lyrics files must end in txt, md, or markdown"; return; }
        try {
            const typedLyrics = lyricsInput.value;
            const lyrics = typedLyrics.trim() ? typedLyrics : lyricsFile ? await lyricsFile.text() : "";
            const name = nameInput.value.trim() || file.name.replace(/\.[^.]+$/, "");
            const id = `custom:${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
            await withStore("readwrite", store => store.put({
                id,
                name,
                blob: file,
                lyrics,
                hasCustomLyrics: Boolean(typedLyrics.trim() || lyricsFile),
                isVideo: isMp4(file)
            }));
            channel?.postMessage({ type: "library-changed" });
            status.textContent = `${name} saved in this browser`;
            fileInput.value = "";
            lyricsFileInput.value = "";
            lyricsInput.value = "";
            nameInput.value = "";
            await renderTracks();
        } catch (error) {
            status.textContent = error.message || "could not save this song";
        }
    });

    renderTracks();
})();
