// --- Web Audio API Context Helper for White Noise ---
class NoiseGenerator {
    constructor(ctx) {
        this.ctx = ctx;
        this.node = null;
        this.gainNode = ctx.createGain();
        this.gainNode.connect(ctx.destination);
    }

    start(targetVol = null, fadeDuration = 0) {
        if (this.node) this.node.stop();

        // Handle optional fade-in initialization
        if (targetVol !== null && fadeDuration > 0) {
            this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
            this.gainNode.gain.setValueAtTime(0, this.ctx.currentTime);
        }

        const bufferSize = 2 * this.ctx.sampleRate;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            let white = Math.random() * 2 - 1;
            output[i] = (white * 0.5);
        }

        this.node = this.ctx.createBufferSource();
        this.node.buffer = buffer;
        this.node.loop = true;
        this.node.connect(this.gainNode);
        this.node.start();

        // Apply fade ramp
        if (targetVol !== null && fadeDuration > 0) {
            this.gainNode.gain.linearRampToValueAtTime(targetVol, this.ctx.currentTime + fadeDuration);
        }
    }

    stop() {
        if (this.node) {
            this.node.stop();
            this.node = null;
        }
    }

    setVolume(val) {
        // Cancel scheduled ramps so manual adjustments override fade effects
        this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
        // simple linear ramp to avoid popping
        this.gainNode.gain.setTargetAtTime(val, this.ctx.currentTime, 0.1);
    }
}

// --- State Management ---
const state = {
    masterVolume: 0.8,
    isMasterMuted: false,
    audioCtx: null,
    noiseGen: null,
    sounds: [
        { id: 'white-noise', name: 'White Noise', image: '', src: '', icon: 'volume-2', color: 'linear-gradient(90deg, #e2e8f0, #cbd5e1)', isActive: false, volume: 0.5, isNoise: true },
        { id: 'tavern', name: 'Tavern Bustle', image: '', src: 'sounds/Medieval Fantasy Tavern.mp3', icon: 'coffee', color: 'linear-gradient(90deg, #f59e0b, #ea580c)', isActive: false, volume: 0.6, isNoise: false },
        { id: 'rain', name: 'Heavy Rain', image: '', src: 'sounds/30 MINUTES Gentle Rain at Night.mp3', icon: 'cloud-rain', color: 'linear-gradient(90deg, #2563eb, #06b6d4)', isActive: false, volume: 0.4, isNoise: false },
        { id: 'thunder', name: 'Distant Thunder', image: '', src: '', icon: 'cloud-lightning', color: 'linear-gradient(90deg, #7c3aed, #4f46e5)', isActive: false, volume: 0.3, isNoise: false },
        { id: 'wind', name: 'Howling Wind', image: '', src: '', icon: 'wind', color: 'linear-gradient(90deg, #64748b, #475569)', isActive: false, volume: 0.4, isNoise: false },
        { id: 'fire', name: 'Hearth Fire', image: '', src: '', icon: 'flame', color: 'linear-gradient(90deg, #ef4444, #f97316)', isActive: false, volume: 0.5, isNoise: false },
        { id: 'lute', name: 'Bardic Lute', image: '', src: 'sounds/Medieval Lute Music.mp3', icon: 'music', color: 'linear-gradient(90deg, #10b981, #14b8a6)', isActive: false, volume: 0.3, isNoise: false },
        { id: 'dragon', name: 'Dragons Breath', image: '', src: '', icon: 'flame', color: 'linear-gradient(90deg, #991b1b, #c2410c)', isActive: false, volume: 0.5, isNoise: false },
    ]
};

// --- Audio Init ---
function initAudio() {
    if (!state.audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        state.audioCtx = new AudioContext();
        state.noiseGen = new NoiseGenerator(state.audioCtx);
    }
    if (state.audioCtx.state === 'suspended') {
        state.audioCtx.resume();
    }
}

// --- DOM Generators ---

function createCardHTML(sound) {
    const activeClass = sound.isActive ? ' active' : '';
    const playIcon = sound.isActive ? 'pause' : 'play';
    const statusText = sound.isActive ? 'Playing' : 'Paused';

    return `
        <div id="card-${sound.id}" class="sound-card${activeClass}">
            <div class="color-strip" style="background: ${sound.color};"></div>

            <div class="card-content">
                <div class="card-header">
                    <div class="icon-wrap">
                        <i data-lucide="${sound.icon}"></i>
                    </div>
                    <button onclick="toggleSound('${sound.id}')" class="play-btn" aria-label="${sound.isActive ? 'Pause' : 'Play'} ${sound.name}">
                        <i data-lucide="${playIcon}"></i>
                    </button>
                </div>

                <div class="card-info">
                    <h3 class="sound-name">${sound.name}</h3>
                    <p class="sound-status">${statusText}</p>

                    <div class="volume-row">
                        <i data-lucide="volume-2" class="vol-icon"></i>
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.01"
                            value="${sound.volume}"
                            oninput="updateVolume('${sound.id}', this.value)"
                            ${!sound.isActive ? 'disabled' : ''}
                        />
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderGrid() {
    const grid = document.getElementById('sound-grid');
    grid.innerHTML = state.sounds.map(s => createCardHTML(s)).join('');
    lucide.createIcons();
}

// --- Logic Handlers ---

window.toggleSound = (id) => {
    initAudio();
    const sound = state.sounds.find(s => s.id === id);
    sound.isActive = !sound.isActive;

    const effectiveVol = sound.volume * (state.isMasterMuted ? 0 : state.masterVolume);

    // Handle White Noise Audio
    if (sound.isNoise) {
        if (sound.isActive) {
            // Start with a 2.5 second fade-in
            state.noiseGen.start(effectiveVol, 2.5);
        } else {
            state.noiseGen.stop();
        }
    } else if (sound.src) {
        // Handle File Audio
        if (sound.isActive) {
            if (!sound.audio) {
                sound.audio = new Audio(sound.src);
                sound.audio.loop = true;
            }
            // Start at 0 volume and fade in
            sound.audio.volume = 0;
            sound.audio.play().catch(e => console.error("Audio playback failed:", e));

            // Simple Fade In
            let vol = 0;
            const steps = 20;
            const intervalTime = 2500 / steps; // 2.5s fade in
            const stepSize = effectiveVol / steps;

            if (sound.fadeInterval) clearInterval(sound.fadeInterval);

            sound.fadeInterval = setInterval(() => {
                vol += stepSize;
                if (vol >= effectiveVol) {
                    vol = effectiveVol;
                    clearInterval(sound.fadeInterval);
                }
                if (sound.audio) sound.audio.volume = vol;
            }, intervalTime);

        } else {
            if (sound.audio) {
                if (sound.fadeInterval) clearInterval(sound.fadeInterval);
                sound.audio.pause();
                sound.audio.currentTime = 0;
                sound.audio = null;
            }
        }
    }

    renderGrid(); // Re-render to update UI
};

window.updateVolume = (id, val) => {
    const sound = state.sounds.find(s => s.id === id);
    sound.volume = parseFloat(val);

    // Live update audio if active
    const effectiveVol = sound.volume * (state.isMasterMuted ? 0 : state.masterVolume);

    if (sound.isNoise && sound.isActive && state.noiseGen) {
        state.noiseGen.setVolume(effectiveVol);
    } else if (!sound.isNoise && sound.isActive && sound.audio) {
        // Cancel any ongoing fade for responsiveness
        if (sound.fadeInterval) clearInterval(sound.fadeInterval);
        sound.audio.volume = effectiveVol;
    }
};

// Master Volume Logic
const mobileMuteBtn = document.getElementById('mobile-mute-btn');
const mobileMuteIcon = document.getElementById('mobile-mute-icon');
const mobileSlider = document.getElementById('mobile-master-slider');

function updateMasterAudio() {
    const noise = state.sounds.find(s => s.id === 'white-noise');
    // Update Noise
    if (noise && noise.isActive && state.noiseGen) {
        const effectiveVol = noise.volume * (state.isMasterMuted ? 0 : state.masterVolume);
        state.noiseGen.setVolume(effectiveVol);
    }

    // Update All File Sounds
    state.sounds.forEach(sound => {
        if (!sound.isNoise && sound.isActive && sound.audio) {
            // Cancel any ongoing fade to responsiveness
            if (sound.fadeInterval) clearInterval(sound.fadeInterval);
            const effectiveVol = sound.volume * (state.isMasterMuted ? 0 : state.masterVolume);
            sound.audio.volume = effectiveVol;
        }
    });
}

mobileMuteBtn.addEventListener('click', () => {
    state.isMasterMuted = !state.isMasterMuted;
    // Update Icon
    const iconName = (state.isMasterMuted || state.masterVolume === 0) ? 'volume-x' : 'volume-2';
    mobileMuteBtn.innerHTML = `<i data-lucide="${iconName}" class="w-6 h-6"></i>`;
    lucide.createIcons();

    updateMasterAudio();
});

mobileSlider.addEventListener('input', (e) => {
    state.masterVolume = parseFloat(e.target.value);
    updateMasterAudio();
});

// --- Initialization ---
renderGrid();
lucide.createIcons();
