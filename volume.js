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
    }


];

const bgm = document.getElementById("bgm");
const slider = document.getElementById("volumeSlider");
const volumePercent = document.getElementById("volumePercent");
const volumeStorageKey = "inventoryMusicVolumeV1";
let currentSong = -1;
let hasStartedPlayback = false;
let songPool = null;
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
        lyrics: songs[index].lyrics || "",
        hasCustomLyrics: songs[index].hasCustomLyrics === true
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
    let newSong;
    do {
        newSong = available[Math.floor(Math.random() * available.length)];
    } while (newSong === currentSong && available.length > 1);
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
        option.textContent = song.name;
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
    setSongPool: indexes => { songPool = Array.isArray(indexes) ? indexes.slice() : null; },
    getCurrentSong: () => currentSong
};
