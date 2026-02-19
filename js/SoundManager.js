export class SoundManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.bgmVolume = 0.3;
        this.seVolume = 0.4;
        this.isMuted = false;
        this.bgmOscillators = [];
        this.isPlayingBgm = false;
    }

    resume() {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setBgmVolume(val) {
        this.bgmVolume = val;
        // Apply to current BGM if needed (simple implementation might just check next note)
    }

    setSeVolume(val) {
        this.seVolume = val;
    }

    // --- Procedural Sound Generation Helper ---
    playTone(freq, type, duration, vol = 1.0, slideTo = null) {
        if (this.isMuted) return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if (slideTo) {
            o.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
        }

        g.gain.setValueAtTime(vol * this.seVolume, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        o.connect(g);
        g.connect(this.ctx.destination);
        o.start();
        o.stop(this.ctx.currentTime + duration);
    }

    playNoise(duration, vol = 1.0) {
        if (this.isMuted) return;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol * this.seVolume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        noise.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();
    }

    // --- SE Methods ---

    playSpawn() {
        // Rising pitch "Ping!"
        this.playTone(400, 'sine', 0.1, 0.5, 800);
    }

    playExplosion() {
        // Boom
        this.playNoise(0.3, 0.8);
        this.playTone(100, 'square', 0.2, 0.5, 10);
    }

    playHit() {
        this.playTone(800, 'square', 0.05, 0.3);
    }

    playAttack(type) {
        switch (type) {
            case '1': // Basic - fast swipe
                this.playTone(400, 'triangle', 0.1, 0.5, 100);
                break;
            case '2': // Tank - heavy thud
                this.playTone(150, 'square', 0.2, 0.6, 50);
                break;
            case '3': // Ranged - pew
                this.playTone(600, 'square', 0.15, 0.4, 200);
                break;
            case '4': // Titan - heavy smash
                this.playNoise(0.2, 0.6);
                this.playTone(50, 'sawtooth', 0.4, 0.7);
                break;
            case '5': // Wizard - magic
                this.playTone(800, 'sine', 0.3, 0.5, 1200);
                break;
            case '6': // Ninja - shuriken/fast
                this.playTone(1000, 'sine', 0.05, 0.4, 300); // High zip
                break;
            case '7': // Sniper - bang
                this.playNoise(0.1, 0.7);
                this.playTone(1200, 'sawtooth', 0.1, 0.5, 100);
                break;
            case '8': // Freezer - crystal
                this.playTone(1500, 'sine', 0.2, 0.5); // ding
                break;
            default:
                this.playTone(200, 'square', 0.1, 0.5);
        }
    }

    // --- BGM Methods (Procedural Loop) ---
    startBgm() {
        if (this.isPlayingBgm) return;
        this.isPlayingBgm = true;
        this.scheduleNote(0);
    }

    stopBgm() {
        this.isPlayingBgm = false;
        this.bgmOscillators.forEach(o => o.stop());
        this.bgmOscillators = [];
        if (this.nextNoteTimer) clearTimeout(this.nextNoteTimer);
    }

    scheduleNote(beatIndex) {
        if (!this.isPlayingBgm) return;

        // Simple bass line loop pattern: C, C, F, G
        // 120 BPM = 0.5s per quarter note. Eights = 0.25s
        const tempo = 0.25;
        const time = this.ctx.currentTime;

        // Bass
        const bassFreqs = [130.8, 130.8, 174.6, 196.0]; // C3, F3, G3
        const freq = bassFreqs[Math.floor(beatIndex / 4) % 4];

        // Rhythm: Play on every beat
        if (beatIndex % 2 === 0) {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'square';
            o.frequency.value = freq / 2; // Octave down
            g.gain.setValueAtTime(0.1 * this.bgmVolume, time);
            g.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
            o.connect(g);
            g.connect(this.ctx.destination);
            o.start();
            o.stop(time + 0.2);
            this.bgmOscillators.push(o);
        }

        // Melody: Random-ish arpeggio
        if (Math.random() > 0.3) {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            // Pentatonic scale degrees approx
            const pentatonic = [261.6, 293.6, 329.6, 392.0, 440.0, 523.2];
            const note = pentatonic[Math.floor(Math.random() * pentatonic.length)];

            o.frequency.value = note;
            g.gain.setValueAtTime(0.1 * this.bgmVolume, time);
            g.gain.exponentialRampToValueAtTime(0.01, time + 0.3);
            o.connect(g);
            g.connect(this.ctx.destination);
            o.start();
            o.stop(time + 0.3);
            this.bgmOscillators.push(o);
        }

        // Cleanup osc logic could be better, but for now simple
        // Schedule next
        this.nextNoteTimer = setTimeout(() => {
            this.scheduleNote(beatIndex + 1);
        }, tempo * 1000);
    }
}
