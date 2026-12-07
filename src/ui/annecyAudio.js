/**
 * ============================================================================
 * MUSIQUE « EVERGREEN » & AMBIANCE DOUCE — VIEIL ANNECY (WEB AUDIO)
 * ============================================================================
 * - Joue la piste MP3 fournie (Richy Mitch & The Coal Miners - Evergreen)
 *   via Web Audio AudioBufferSourceNode -> Lowpass -> GainNode (garantit un
 *   contrôle de volume & un fondu de 5s 100 % fonctionnels même sur iOS Safari,
 *   où HTMLAudioElement.volume est en lecture seule).
 * - Début discret à l'intérieur, puis montée douce de la musique et entrée
 *   progressive des oiseaux & de l'eau du canal quand la porte est quasi
 *   entièrement ouverte.
 * - Long fondu de 5 secondes en fin d'animation jusqu'au silence total.
 */

import { ASSET_PATHS } from '../data/calendarData.js';
import { computeAnnecyAudioEnvelope } from '../logic/annecyWalkLogic.js';

let cachedMusicArrayBuffer = null;

function createPinkNoiseBuffer(audioCtx, seconds = 3) {
    const length = Math.floor(audioCtx.sampleRate * seconds);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
    }
    return buffer;
}

export function createAnnecySoundscape() {
    let ctx = null;
    let masterGain = null;
    let musicGain = null;
    let musicFilter = null;
    let musicSource = null;
    let musicFallbackEl = null;
    let waterGain = null;
    let waterSource = null;
    let birdTimerId = null;

    let isStarted = false;
    let isDisposed = false;
    let isMuted = false;
    let isQuickFading = false;
    let doorCreakPlayed = false;
    let lastStepIdx = -1;
    let musicReady = false;
    let musicStartElapsed = 0;
    let lastEnvelope = computeAnnecyAudioEnvelope(0, 0);

    const MASTER_VOLUME = 0.44;

    function applyMasterTarget(timeConstant = 0.08) {
        if (!ctx || !masterGain || isQuickFading) return;
        const target = isMuted ? 0 : MASTER_VOLUME;
        masterGain.gain.setTargetAtTime(target, ctx.currentTime, timeConstant);
    }

    function applyEnvelopeToNodes(env, immediate = false) {
        lastEnvelope = env;
        if (isDisposed || !ctx) return;

        const now = ctx.currentTime;
        const tcMusic = immediate ? 0.02 : 0.22;
        const tcAmb = immediate ? 0.02 : 0.35;

        if (musicGain) {
            if (env.endFade <= 0.001) {
                musicGain.gain.setTargetAtTime(0, now, 0.05);
            } else {
                musicGain.gain.setTargetAtTime(env.musicGain, now, tcMusic);
            }
        }
        if (musicFilter) {
            musicFilter.frequency.setTargetAtTime(env.musicLowpassHz, now, 0.26);
        }
        if (waterGain) {
            waterGain.gain.setTargetAtTime(env.waterGain, now, tcAmb);
        }
        if (musicFallbackEl) {
            musicFallbackEl.muted = isMuted;
            try {
                musicFallbackEl.volume = Math.max(0, Math.min(1, env.musicGain * MASTER_VOLUME));
            } catch {
                // Ignore read-only volume on iOS Safari fallback
            }
        }
    }

    function startFallbackHtmlAudio() {
        if (isDisposed || musicFallbackEl || musicReady) return;
        try {
            const el = new Audio(ASSET_PATHS.ANNECY_MUSIC);
            el.preload = 'auto';
            el.crossOrigin = 'anonymous';
            el.muted = isMuted;
            try {
                el.volume = Math.max(0, Math.min(1, lastEnvelope.musicGain * MASTER_VOLUME));
            } catch {
                // Ignore
            }
            if (musicStartElapsed > 0.25) {
                el.currentTime = musicStartElapsed;
            }
            musicFallbackEl = el;
            el.play().catch(() => {});
        } catch {
            // Ignore
        }
    }

    async function loadAndPlayMusicTrack(externalBufferPromise = null) {
        if (isDisposed || !ctx || !musicFilter) return;

        try {
            let arrayBuf = cachedMusicArrayBuffer;
            if (!arrayBuf && externalBufferPromise) {
                arrayBuf = await externalBufferPromise;
                if (arrayBuf) cachedMusicArrayBuffer = arrayBuf;
            }
            if (!arrayBuf) {
                const res = await fetch(ASSET_PATHS.ANNECY_MUSIC);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                arrayBuf = await res.arrayBuffer();
                cachedMusicArrayBuffer = arrayBuf;
            }
            if (isDisposed || !ctx) return;

            // Copie sûre car decodeAudioData détache l'ArrayBuffer fourni
            const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
            if (isDisposed || !ctx || !musicFilter) return;

            const source = ctx.createBufferSource();
            source.buffer = decoded;
            source.loop = false;
            source.connect(musicFilter);

            const offsetSec = Math.min(
                Math.max(0, musicStartElapsed),
                Math.max(0, decoded.duration - 0.5)
            );
            source.start(0, offsetSec);
            musicSource = source;
            musicReady = true;
            applyEnvelopeToNodes(lastEnvelope, false);
        } catch {
            startFallbackHtmlAudio();
        }
    }

    function scheduleBirdChirp() {
        if (isDisposed || !isStarted || !ctx || !masterGain || isMuted || isQuickFading) return;
        if (!lastEnvelope.birdsEnabled || lastEnvelope.birdsGain <= 0.001) return;

        const now = ctx.currentTime;
        const notes = 2 + Math.floor(Math.random() * 3);
        const baseFreq = 2250 + Math.random() * 850;
        const peakAmp = lastEnvelope.birdsGain;

        for (let i = 0; i < notes; i++) {
            const t0 = now + i * 0.13 + Math.random() * 0.035;
            const dur = 0.065 + Math.random() * 0.055;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            const f1 = baseFreq + (Math.random() - 0.3) * 420;
            const f2 = f1 + (Math.random() > 0.42 ? 360 : -240);
            osc.frequency.setValueAtTime(f1, t0);
            osc.frequency.exponentialRampToValueAtTime(Math.max(950, f2), t0 + dur);

            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakAmp), t0 + dur * 0.25);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

            osc.connect(gain);
            gain.connect(masterGain);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
        }
    }

    function scheduleNextBird() {
        if (isDisposed) return;
        const delayMs = 2400 + Math.random() * 3200;
        birdTimerId = window.setTimeout(() => {
            scheduleBirdChirp();
            scheduleNextBird();
        }, delayMs);
    }

    function playDoorCreak() {
        if (isDisposed || !ctx || !masterGain || isMuted || isQuickFading) return;
        const now = ctx.currentTime;

        const latchOsc = ctx.createOscillator();
        const latchGain = ctx.createGain();
        latchOsc.type = 'triangle';
        latchOsc.frequency.setValueAtTime(390, now);
        latchOsc.frequency.exponentialRampToValueAtTime(155, now + 0.05);
        latchGain.gain.setValueAtTime(0.028, now);
        latchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        latchOsc.connect(latchGain);
        latchGain.connect(masterGain);
        latchOsc.start(now);
        latchOsc.stop(now + 0.07);

        const creakOsc = ctx.createOscillator();
        const creakFilter = ctx.createBiquadFilter();
        const creakGain = ctx.createGain();

        creakOsc.type = 'sawtooth';
        creakOsc.frequency.setValueAtTime(128, now + 0.06);
        creakOsc.frequency.linearRampToValueAtTime(106, now + 0.62);
        creakOsc.frequency.linearRampToValueAtTime(138, now + 1.10);

        creakFilter.type = 'bandpass';
        creakFilter.frequency.setValueAtTime(480, now + 0.06);
        creakFilter.Q.value = 5.5;

        creakGain.gain.setValueAtTime(0.0001, now + 0.06);
        creakGain.gain.linearRampToValueAtTime(0.022, now + 0.24);
        creakGain.gain.linearRampToValueAtTime(0.014, now + 0.82);
        creakGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.22);

        creakOsc.connect(creakFilter);
        creakFilter.connect(creakGain);
        creakGain.connect(masterGain);
        creakOsc.start(now + 0.06);
        creakOsc.stop(now + 1.26);
    }

    function playCobbleStep() {
        if (isDisposed || !ctx || !masterGain || isMuted || isQuickFading) return;
        if (lastEnvelope.outdoorAmbience < 0.25) return;
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const base = 90 + Math.random() * 16;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.05);

        const stepAmp = 0.014 * lastEnvelope.outdoorAmbience;
        gain.gain.setValueAtTime(Math.max(0.0002, stepAmp), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.07);
    }

    function startImmediate(preUnlockedCtx = null, musicBufferPromise = null) {
        if (isDisposed) return false;
        if (isStarted) {
            if (ctx && ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            return true;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!preUnlockedCtx && !AudioCtx) {
            isStarted = true;
            startFallbackHtmlAudio();
            return true;
        }

        try {
            ctx = preUnlockedCtx || new AudioCtx();
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }

            const limiter = ctx.createDynamicsCompressor();
            limiter.threshold.setValueAtTime(-2.5, ctx.currentTime);
            limiter.knee.setValueAtTime(6, ctx.currentTime);
            limiter.ratio.setValueAtTime(8, ctx.currentTime);
            limiter.attack.setValueAtTime(0.004, ctx.currentTime);
            limiter.release.setValueAtTime(0.16, ctx.currentTime);

            masterGain = ctx.createGain();
            masterGain.gain.setValueAtTime(isMuted ? 0 : MASTER_VOLUME, ctx.currentTime);
            masterGain.connect(limiter);
            limiter.connect(ctx.destination);

            // Bus musique MP3 : filtre passe-bas doux à l'intérieur -> s'ouvre à la sortie
            musicFilter = ctx.createBiquadFilter();
            musicFilter.type = 'lowpass';
            musicFilter.frequency.setValueAtTime(lastEnvelope.musicLowpassHz, ctx.currentTime);
            musicFilter.Q.value = 0.5;

            musicGain = ctx.createGain();
            musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
            musicFilter.connect(musicGain);
            musicGain.connect(masterGain);

            // Murmure doux de l'eau du canal du Thiou (silencieux à l'intérieur, démarre à l'ouverture)
            const noiseBuffer = createPinkNoiseBuffer(ctx, 3.0);
            waterSource = ctx.createBufferSource();
            waterSource.buffer = noiseBuffer;
            waterSource.loop = true;

            const waterBandpass = ctx.createBiquadFilter();
            waterBandpass.type = 'bandpass';
            waterBandpass.frequency.setValueAtTime(460, ctx.currentTime);
            waterBandpass.Q.value = 0.85;

            waterGain = ctx.createGain();
            waterGain.gain.setValueAtTime(0, ctx.currentTime);

            waterSource.connect(waterBandpass);
            waterBandpass.connect(waterGain);
            waterGain.connect(masterGain);
            waterSource.start();

            isStarted = true;
            loadAndPlayMusicTrack(musicBufferPromise);
            scheduleNextBird();
            return true;
        } catch {
            isStarted = true;
            startFallbackHtmlAudio();
            return false;
        }
    }

    function resumeIfNeeded() {
        if (isDisposed) return;
        if (!isStarted) {
            startImmediate(null);
            return;
        }
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        if (musicFallbackEl && musicFallbackEl.paused && !isMuted) {
            musicFallbackEl.play().catch(() => {});
        }
    }

    function updateWithFrame(frame) {
        if (isDisposed || !isStarted) return;

        musicStartElapsed = frame.elapsed;
        const env = frame.audioEnvelope || computeAnnecyAudioEnvelope(frame.elapsed, frame.doorOpenProgress);
        if (!isQuickFading) {
            applyEnvelopeToNodes(env, false);
        }

        if (!doorCreakPlayed && frame.elapsed >= 1.2 && frame.elapsed <= 3.6) {
            doorCreakPlayed = true;
            playDoorCreak();
        }

        if (frame.stepIndex >= 0 && frame.stepIndex !== lastStepIdx) {
            lastStepIdx = frame.stepIndex;
            playCobbleStep();
        }
    }

    function fadeOutQuick(durationSec = 0.38) {
        if (isDisposed || isQuickFading) return;
        isQuickFading = true;
        if (ctx && masterGain) {
            const now = ctx.currentTime;
            masterGain.gain.cancelScheduledValues(now);
            masterGain.gain.setValueAtTime(masterGain.gain.value, now);
            masterGain.gain.linearRampToValueAtTime(0, now + Math.max(0.05, durationSec));
        }
        if (musicFallbackEl) {
            try {
                musicFallbackEl.volume = 0;
            } catch {
                // Ignore
            }
        }
    }

    function setMuted(muted) {
        isMuted = Boolean(muted);
        if (!isStarted && !isMuted) {
            startImmediate(null);
        }
        applyMasterTarget(0.08);
        if (musicFallbackEl) {
            musicFallbackEl.muted = isMuted;
        }
    }

    function toggleMuted() {
        setMuted(!isMuted);
        return isMuted;
    }

    function getState() {
        if (isMuted) return 'muted';
        if (!isStarted) return 'idle';
        if (ctx) {
            return ctx.state === 'running' ? 'running' : 'started';
        }
        return musicFallbackEl ? 'running' : 'started';
    }

    function dispose() {
        if (isDisposed) return;
        isDisposed = true;
        if (birdTimerId !== null) {
            clearTimeout(birdTimerId);
            birdTimerId = null;
        }
        try {
            if (musicSource) musicSource.stop();
        } catch {
            // Ignore
        }
        try {
            if (waterSource) waterSource.stop();
        } catch {
            // Ignore
        }
        if (musicFallbackEl) {
            try {
                musicFallbackEl.pause();
                musicFallbackEl.src = '';
            } catch {
                // Ignore
            }
            musicFallbackEl = null;
        }
        if (ctx) {
            ctx.close().catch(() => {});
            ctx = null;
        }
    }

    return {
        startImmediate,
        startOnUserGesture: resumeIfNeeded,
        resumeIfNeeded,
        updateWithFrame,
        fadeOutQuick,
        setMuted,
        toggleMuted,
        isMuted: () => isMuted,
        getState,
        dispose
    };
}
