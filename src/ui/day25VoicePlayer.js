/**
 * ============================================================================
 * LECTEUR VOCAL & OSCILLATEUR OR & NOIR DU 25 DÉCEMBRE (STYLE GEMINI LIVE)
 * ============================================================================
 * - Affiche le message du 25 décembre, un petit oscillateur vocal fluide
 *   aux couleurs Nuit & Or Champagne, et le bouton « Lancer l'audio ».
 * - Prêt pour un vrai fichier MP3 via Web Audio API (AnalyserNode) dès que
 *   `item.audioSrc` est renseigné ; en attendant, anime l'oscillateur avec
 *   une cadence vocale naturelle réaliste (syllabes + tonalités + pauses).
 */

import {
    DAY25_VOICE_BAR_COUNT,
    computeIdleVoiceTargets,
    computeSimulatedVoiceTargets,
    computeAudioVoiceTargets,
    smoothVoiceBars
} from '../logic/day25VoiceLogic.js';

const SIMULATED_VOICE_DURATION_SEC = 16;

const PLAY_ICON_SVG = `
    <svg class="day25-voice-btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M8 5.6v12.8c0 .9.98 1.45 1.75.98l10.2-6.4a1.15 1.15 0 0 0 0-1.96L9.75 4.62A1.14 1.14 0 0 0 8 5.6Z" fill="currentColor"/>
    </svg>
`;

const PAUSE_ICON_SVG = `
    <svg class="day25-voice-btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="6.5" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/>
        <rect x="13.3" y="5" width="4.2" height="14" rx="1.6" fill="currentColor"/>
    </svg>
`;

let activeCleanup = null;

/**
 * Arrête immédiatement l'oscillateur et toute lecture audio active
 * (appelé à la fermeture de la modale ou avant ouverture d'une autre case).
 */
export function stopDay25VoicePlayer() {
    if (typeof activeCleanup === 'function') {
        const cleanup = activeCleanup;
        activeCleanup = null;
        cleanup();
    }
}

function drawRoundedBar(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

/**
 * Monte la section vocale du 25 décembre dans le corps de la modale.
 */
export function mountDay25VoiceSection(containerEl, item) {
    stopDay25VoicePlayer();
    if (!containerEl || !item) return;

    const audioSrc = typeof item.audioSrc === 'string' && item.audioSrc.trim() ? item.audioSrc.trim() : null;
    const defaultLabel = item.ctaLabel || "Lancer l'audio";
    const reducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    const section = document.createElement('div');
    section.className = 'day25-voice-wrap';

    const messageEl = document.createElement('p');
    messageEl.className = 'modal-physical-message day25-voice-message';
    messageEl.textContent = item.content || '';
    section.appendChild(messageEl);

    const stage = document.createElement('div');
    stage.className = 'day25-voice-stage';
    stage.dataset.testid = 'day25-voice-stage';
    stage.setAttribute('aria-hidden', 'true');

    const canvas = document.createElement('canvas');
    canvas.className = 'day25-voice-canvas';
    stage.appendChild(canvas);
    section.appendChild(stage);

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'day25-voice-btn';
    actionBtn.dataset.testid = 'day25-voice-btn';
    actionBtn.setAttribute('aria-pressed', 'false');

    const iconSlot = document.createElement('span');
    iconSlot.className = 'day25-voice-btn-icon-slot';
    iconSlot.innerHTML = PLAY_ICON_SVG;

    const labelEl = document.createElement('span');
    labelEl.className = 'day25-voice-btn-label';
    labelEl.textContent = defaultLabel;

    actionBtn.appendChild(iconSlot);
    actionBtn.appendChild(labelEl);
    section.appendChild(actionBtn);
    containerEl.appendChild(section);

    // État du lecteur & de l'oscillateur
    let state = 'idle'; // 'idle' | 'playing' | 'paused' | 'ended'
    let bars = computeIdleVoiceTargets(0, DAY25_VOICE_BAR_COUNT);
    let rafId = 0;
    let disposed = false;
    let lastFrameMs = 0;
    let idleElapsedSec = 0;
    let simElapsedSec = 0;

    // Ressources Web Audio (créées à la demande au premier clic si `audioSrc` est présent)
    let audioEl = null;
    let audioCtx = null;
    let analyser = null;
    let freqData = null;

    let cssWidth = 280;
    let cssHeight = 84;
    const ctx2d = canvas.getContext('2d');

    function syncCanvasSize() {
        if (!canvas || !ctx2d) return;
        const rect = stage.getBoundingClientRect();
        cssWidth = Math.max(180, Math.round(rect.width || 280));
        cssHeight = Math.max(68, Math.round(rect.height || 84));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(cssWidth * dpr);
        canvas.height = Math.round(cssHeight * dpr);
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function updateButtonVisuals() {
        const isPlaying = state === 'playing';
        stage.classList.toggle('is-playing', isPlaying);
        actionBtn.classList.toggle('is-playing', isPlaying);
        actionBtn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');

        if (isPlaying) {
            iconSlot.innerHTML = PAUSE_ICON_SVG;
            labelEl.textContent = 'Mettre en pause';
        } else if (state === 'paused') {
            iconSlot.innerHTML = PLAY_ICON_SVG;
            labelEl.textContent = 'Reprendre';
        } else if (state === 'ended') {
            iconSlot.innerHTML = PLAY_ICON_SVG;
            labelEl.textContent = "Réécouter l'audio";
        } else {
            iconSlot.innerHTML = PLAY_ICON_SVG;
            labelEl.textContent = defaultLabel;
        }
    }

    function ensureAudioGraph() {
        if (!audioSrc) return null;
        if (!audioEl) {
            audioEl = new Audio(audioSrc);
            audioEl.preload = 'auto';
            audioEl.playsInline = true;
            audioEl.crossOrigin = 'anonymous';
            audioEl.addEventListener('ended', () => {
                if (disposed) return;
                state = 'ended';
                updateButtonVisuals();
            });
            audioEl.addEventListener('error', () => {
                if (disposed) return;
                // Repli gracieux sur l'animation simulée si l'audio ne peut pas être lu
                audioEl = null;
                analyser = null;
                freqData = null;
            });
        }

        if (!audioCtx && audioEl) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                try {
                    audioCtx = new AudioCtx();
                    const source = audioCtx.createMediaElementSource(audioEl);
                    analyser = audioCtx.createAnalyser();
                    analyser.fftSize = 256;
                    analyser.smoothingTimeConstant = 0.72;
                    source.connect(analyser);
                    analyser.connect(audioCtx.destination);
                    freqData = new Uint8Array(analyser.frequencyBinCount);
                } catch {
                    analyser = null;
                    freqData = null;
                }
            }
        }
        return audioEl;
    }

    function renderVisualizer() {
        if (!ctx2d) return;
        const w = cssWidth;
        const h = cssHeight;
        const cy = h / 2;

        ctx2d.clearRect(0, 0, w, h);

        // Énergie moyenne pour moduler le halo doré et la ligne d'horizon
        let energySum = 0;
        for (let i = 0; i < bars.length; i++) {
            energySum += bars[i];
        }
        const avgEnergy = energySum / bars.length;
        const activeBoost = state === 'playing' ? 1 : 0.35;

        // Halo doré radial doux au centre de l'oscillateur
        const auraRadius = Math.max(w * 0.34, h * (0.65 + avgEnergy * 0.55));
        const auraGrad = ctx2d.createRadialGradient(w / 2, cy, 4, w / 2, cy, auraRadius);
        auraGrad.addColorStop(0, `rgba(236, 204, 138, ${(0.08 + avgEnergy * 0.22) * activeBoost})`);
        auraGrad.addColorStop(0.52, `rgba(196, 150, 75, ${(0.03 + avgEnergy * 0.08) * activeBoost})`);
        auraGrad.addColorStop(1, 'rgba(26, 20, 14, 0)');
        ctx2d.fillStyle = auraGrad;
        ctx2d.fillRect(0, 0, w, h);

        // Fine ligne d'horizon dorée façon onde vocale Gemini
        const lineGrad = ctx2d.createLinearGradient(22, cy, w - 22, cy);
        const lineAlpha = state === 'playing' ? 0.34 + avgEnergy * 0.24 : 0.16;
        lineGrad.addColorStop(0, 'rgba(216, 180, 108, 0)');
        lineGrad.addColorStop(0.25, `rgba(232, 201, 138, ${lineAlpha})`);
        lineGrad.addColorStop(0.5, `rgba(255, 246, 224, ${lineAlpha * 1.25})`);
        lineGrad.addColorStop(0.75, `rgba(232, 201, 138, ${lineAlpha})`);
        lineGrad.addColorStop(1, 'rgba(216, 180, 108, 0)');
        ctx2d.strokeStyle = lineGrad;
        ctx2d.lineWidth = 1;
        ctx2d.beginPath();
        ctx2d.moveTo(22, cy);
        ctx2d.lineTo(w - 22, cy);
        ctx2d.stroke();

        // 7 capsules dorées symétriques réactives aux tonalités (sans shadowBlur coûteux)
        const barCount = bars.length;
        const barWidth = Math.max(6.5, Math.min(9.5, w * 0.029));
        const barGap = Math.max(10, Math.min(16, w * 0.048));
        const totalWidth = barCount * barWidth + (barCount - 1) * barGap;
        const startX = (w - totalWidth) / 2;
        const maxBarHeight = h - 16;
        const minBarHeight = barWidth;

        for (let i = 0; i < barCount; i++) {
            const rawLevel = bars[i];
            // Courbe expressive façon Gemini Live : calme au repos, ample et fluide sur les intonations
            const shapedLevel =
                state === 'playing'
                    ? Math.min(1, Math.max(0.06, Math.pow(rawLevel, 1.18) * 1.06))
                    : rawLevel * 0.65;
            const barH = Math.max(minBarHeight, minBarHeight + (maxBarHeight - minBarHeight) * shapedLevel);
            const x = startX + i * (barWidth + barGap);
            const y = cy - barH / 2;

            // Halo doré léger autour de la capsule active (beaucoup plus fluide que shadowBlur sur mobile)
            if (state === 'playing' && shapedLevel > 0.14) {
                const padX = 2.6;
                const padY = 3.2;
                ctx2d.fillStyle = `rgba(236, 204, 138, ${0.09 + shapedLevel * 0.14})`;
                drawRoundedBar(
                    ctx2d,
                    x - padX,
                    y - padY,
                    barWidth + padX * 2,
                    barH + padY * 2,
                    (barWidth + padX * 2) / 2
                );
                ctx2d.fill();
            }

            // Gradient or champagne lumineux au cœur, or antique aux extrémités
            const barGrad = ctx2d.createLinearGradient(x, y, x, y + barH);
            if (state === 'playing') {
                barGrad.addColorStop(0, '#B98A3E');
                barGrad.addColorStop(0.26, '#E8C784');
                barGrad.addColorStop(0.5, '#FFF9EC');
                barGrad.addColorStop(0.74, '#E8C784');
                barGrad.addColorStop(1, '#AE7F36');
            } else {
                barGrad.addColorStop(0, 'rgba(196, 149, 72, 0.72)');
                barGrad.addColorStop(0.5, 'rgba(240, 217, 176, 0.92)');
                barGrad.addColorStop(1, 'rgba(184, 137, 61, 0.72)');
            }

            ctx2d.fillStyle = barGrad;
            drawRoundedBar(ctx2d, x, y, barWidth, barH, barWidth / 2);
            ctx2d.fill();
        }
    }

    function step(nowMs) {
        if (disposed) return;

        const dtSec = lastFrameMs > 0 ? Math.min(0.05, (nowMs - lastFrameMs) / 1000) : 1 / 60;
        lastFrameMs = nowMs;

        let targets;
        if (state === 'playing') {
            if (audioEl && analyser && freqData && !audioEl.paused) {
                analyser.getByteFrequencyData(freqData);
                targets = computeAudioVoiceTargets(
                    freqData,
                    audioCtx ? audioCtx.sampleRate : 44100,
                    analyser.fftSize,
                    DAY25_VOICE_BAR_COUNT
                );
            } else if (audioEl && !audioEl.paused) {
                // Audio en cours sans AnalyserNode disponible : suit le temps réel de la piste
                targets = computeSimulatedVoiceTargets(audioEl.currentTime, DAY25_VOICE_BAR_COUNT);
            } else {
                // Mode aperçu avant branchement du MP3
                simElapsedSec += dtSec;
                if (simElapsedSec >= SIMULATED_VOICE_DURATION_SEC) {
                    simElapsedSec = 0;
                    state = 'ended';
                    updateButtonVisuals();
                    targets = computeIdleVoiceTargets(idleElapsedSec, DAY25_VOICE_BAR_COUNT);
                } else {
                    targets = computeSimulatedVoiceTargets(simElapsedSec, DAY25_VOICE_BAR_COUNT);
                }
            }
        } else {
            idleElapsedSec += reducedMotion ? 0 : dtSec;
            targets = computeIdleVoiceTargets(idleElapsedSec, DAY25_VOICE_BAR_COUNT);
        }

        bars = smoothVoiceBars(bars, targets, dtSec);
        renderVisualizer();
        rafId = requestAnimationFrame(step);
    }

    function handleTogglePlayback() {
        if (state === 'playing') {
            state = 'paused';
            if (audioEl && !audioEl.paused) {
                audioEl.pause();
            }
            updateButtonVisuals();
            return;
        }

        if (state === 'ended') {
            simElapsedSec = 0;
            if (audioEl) {
                audioEl.currentTime = 0;
            }
        }

        state = 'playing';
        updateButtonVisuals();

        if (audioSrc) {
            const media = ensureAudioGraph();
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
            if (media) {
                const playPromise = media.play();
                if (playPromise && typeof playPromise.catch === 'function') {
                    playPromise.catch(() => {
                        // Si la lecture est bloquée ou le fichier absent, on garde l'oscillateur actif en aperçu
                    });
                }
            }
        }
    }

    actionBtn.addEventListener('click', handleTogglePlayback);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
            if (!disposed) {
                syncCanvasSize();
                renderVisualizer();
            }
        });
        resizeObserver.observe(stage);
    }
    const onWindowResize = () => {
        if (!disposed) {
            syncCanvasSize();
            renderVisualizer();
        }
    };
    window.addEventListener('resize', onWindowResize);

    // Dimensionnement initial après montage dans le DOM
    syncCanvasSize();
    updateButtonVisuals();
    renderVisualizer();
    rafId = requestAnimationFrame(step);

    activeCleanup = () => {
        disposed = true;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
        actionBtn.removeEventListener('click', handleTogglePlayback);
        window.removeEventListener('resize', onWindowResize);
        if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
        }
        if (audioEl) {
            try {
                audioEl.pause();
                audioEl.currentTime = 0;
            } catch {
                // ignore
            }
            audioEl = null;
        }
        if (audioCtx && audioCtx.state !== 'closed') {
            audioCtx.close().catch(() => {});
        }
        audioCtx = null;
        analyser = null;
        freqData = null;
    };
}
