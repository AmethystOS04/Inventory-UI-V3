const songs = [

    {
        file: "inv-music001.mp3",
        name: "Inventory Music 1 - MCD I soundtrack"
    },

    {
        file: "inv-music002.mp3",
        name: "Inventory Music 2 - MCD I soundtrack"
    },

    {
        file: "inv-music003.mp3",
        name: "Inventory Music 3 - MCD I soundtrack"
    },

     {
        file: "inv-music004.mp3",
        name: "Inventory Music 4 - MCD I soundtrack"
    },
    {
        file: "fromthestart.mp3",
        name: "From the Start - Good Kid"
    },
    {
        file: "wall.mp3",
        name: "Wall - Good Kid"
    },
    {
        file: "notimetoexplain.mp3",
        name: "No Time to Explain - Good Kid"
    },
    {
        file: "tellmeyouknow.mp3",
        name: "Tell Me You Know - Good Kid"
    },
    {
        file: "quietplease.mp3",
        name: "Quiet Please! - Dan Bull"
    },
    {
        file: "everlastingfun.mp3",
        name: "Everlasting Fun (KinitoPET Song) - LongestSoloEver"
    },
    {
        file: "coffee.mp3",
        name: "Coffee - Good Kid"
    },
    {
        file: "cicada.mp3",
        name: "Cicada - Good Kid"
    }


];

const bgm = document.getElementById("bgm");
const slider = document.getElementById("volumeSlider");
const volumePercent = document.getElementById("volumePercent");
const volumeStorageKey = "inventoryMusicVolumeV1";
let currentSong = -1;
let hasStartedPlayback = false;
let songPool = null;
let shuffleBag = [];
let shufflePoolSignature = "";
const storedVolume = localStorage.getItem(volumeStorageKey);
let savedVolume = storedVolume === null ? 50 : Number(storedVolume);
if (!Number.isFinite(savedVolume) || savedVolume < 0 || savedVolume > 100) savedVolume = 50;
slider.value = String(savedVolume);
bgm.volume = savedVolume / 100;
volumePercent.textContent = `${savedVolume}%`;

function saveMusicVolume() {
    const volume = Number(slider.value);
    if (!Number.isFinite(volume)) return;
    bgm.volume = volume / 100;
    volumePercent.textContent = `${volume}%`;
    localStorage.setItem(volumeStorageKey, String(volume));
}

slider.addEventListener("input", saveMusicVolume);
slider.addEventListener("change", saveMusicVolume);

const playButton = document.getElementById("toggleMusicPlayback");
const loopButton = document.getElementById("toggleSongLoop");
const pickerDialog = document.getElementById("songPickerDialog");
const pickerOptions = document.getElementById("songPickerOptions");
const loopStorageKey = "inventoryMusicLoopV1";
const initialLoop = localStorage.getItem(loopStorageKey) === "true";
loopButton.setAttribute("aria-pressed", String(initialLoop));
loopButton.textContent = initialLoop ? "loop: on" : "loop: off";
bgm.loop = initialLoop;

function updatePlaybackButton() {
    const isPlaying = !bgm.paused;
    playButton.textContent = isPlaying ? "pause" : "play";
    playButton.setAttribute("aria-label", isPlaying ? "pause music" : "play music");
}

function publishSong(index) {
    const songNameEl =
        document.getElementById("songName");

    if(songNameEl){
        songNameEl.textContent = songs[index].name;
    }

    window.inventoryCurrentSong = {
        file: songs[index].file,
        name: songs[index].name,
        coverUrl: songs[index].coverUrl || "",
        lyrics: songs[index].lyrics || "",
        hasCustomLyrics: songs[index].hasCustomLyrics === true,
        isVideo: songs[index].isVideo === true
    };
    window.dispatchEvent(new CustomEvent("inventory-song-change", {
        detail: window.inventoryCurrentSong
    }));
}

function startSong(index) {
    if (!Number.isInteger(index) || index < 0 || index >= songs.length) return;
    currentSong = index;
    hasStartedPlayback = true;
    bgm.pause();
    bgm.currentTime = 0;
    bgm.src = songs[index].file;
    bgm.loop = loopButton.getAttribute("aria-pressed") === "true";
    publishSong(index);
    const playback = bgm.play();
    if (playback && typeof playback.catch === "function") playback.catch(() => {});
    updatePlaybackButton();
}

function playRandomSong() {
    const available = songPool?.length ? songPool : songs.map((_, index) => index);
    const signature = available.join(",");
    if (signature !== shufflePoolSignature) {
        shufflePoolSignature = signature;
        shuffleBag = [];
    }
    if (!shuffleBag.length) shuffleBag = available.slice().sort(() => Math.random() - 0.5);
    if (shuffleBag.length > 1 && shuffleBag[shuffleBag.length - 1] === currentSong) {
        [shuffleBag[shuffleBag.length - 1], shuffleBag[0]] = [shuffleBag[0], shuffleBag[shuffleBag.length - 1]];
    }
    const newSong = shuffleBag.pop();
    startSong(newSong);
}

function buildSongPicker(songIndexes = null) {
    pickerOptions.replaceChildren();
    const indexes = Array.isArray(songIndexes) ? songIndexes : songs.map((_, index) => index);
    indexes.forEach(index => {
        const song = songs[index];
        if (!song) return;
        const option = document.createElement("button");
        option.type = "button";
        option.className = "song-picker-option";
        option.dataset.songIndex = String(index);
        const coverSlot = document.createElement("span");
        coverSlot.className = "song-picker-cover-slot";
        const cover = document.createElement("img");
        cover.className = "song-picker-cover";
        cover.alt = "";
        cover.hidden = !song.coverUrl;
        if (song.coverUrl) cover.src = song.coverUrl;
        coverSlot.append(cover);
        const label = document.createElement("span");
        label.className = "song-picker-label";
        label.textContent = song.name;
        option.append(coverSlot, label);
        option.addEventListener("click", () => {
            startSong(index);
            pickerDialog.close();
        });
        pickerOptions.append(option);
    });
}

buildSongPicker();
document.getElementById("chooseSongBtn").addEventListener("click", () => pickerDialog.showModal());
document.getElementById("closeSongPicker").addEventListener("click", () => pickerDialog.close());

playButton.addEventListener("click", () => {
    if (currentSong < 0) {
        playRandomSong();
    } else if (bgm.paused) {
        hasStartedPlayback = true;
        const playback = bgm.play();
        if (playback && typeof playback.catch === "function") playback.catch(() => {});
    } else {
        bgm.pause();
    }
    updatePlaybackButton();
});

loopButton.addEventListener("click", () => {
    const loopEnabled = loopButton.getAttribute("aria-pressed") !== "true";
    loopButton.setAttribute("aria-pressed", String(loopEnabled));
    loopButton.textContent = loopEnabled ? "loop: on" : "loop: off";
    bgm.loop = loopEnabled;
    localStorage.setItem(loopStorageKey, String(loopEnabled));
});

document.getElementById("skipSongBtn").addEventListener("click", playRandomSong);
bgm.addEventListener("play", updatePlaybackButton);
bgm.addEventListener("pause", updatePlaybackButton);
bgm.addEventListener("ended", () => {
    if (!bgm.loop) playRandomSong();
});

// Start a random song from the first ordinary page click for browsers that block autoplay
function startMusicFromPageClick(event) {
    if (hasStartedPlayback) {
        document.removeEventListener("click", startMusicFromPageClick);
        return;
    }
    if (event.target.closest("#musicControls, #songPickerDialog, #lyricsPanel")) return;
    document.removeEventListener("click", startMusicFromPageClick);
    playRandomSong();
}
document.addEventListener("click", startMusicFromPageClick);
updatePlaybackButton();
window.InventoryMusic = {
    songs,
    play: startSong,
    refreshPicker: buildSongPicker,
    setSongCover: (index, coverUrl) => {
        const song = songs[index];
        if (!song) return;
        song.coverUrl = coverUrl || "";
        const option = pickerOptions.querySelector(`[data-song-index="${index}"]`);
        const image = option?.querySelector(".song-picker-cover");
        if (image) {
            image.hidden = !song.coverUrl;
            image.src = song.coverUrl || "";
        }
        if (currentSong === index && window.inventoryCurrentSong) {
            window.inventoryCurrentSong.coverUrl = song.coverUrl;
            window.dispatchEvent(new CustomEvent("inventory-song-cover", { detail: window.inventoryCurrentSong }));
        }
    },
    setSongPool: indexes => {
        songPool = Array.isArray(indexes) ? indexes.slice() : null;
        shufflePoolSignature = "";
        shuffleBag = [];
    },
    getCurrentSong: () => currentSong
};
