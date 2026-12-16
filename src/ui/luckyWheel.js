/**
 * ============================================================================
 * ROUE DE LA CHANCE HAUTE FIDÉLITÉ (JOUR 9)
 * - Esthétique éditoriale sapin / ivoire / bordeaux / or brossé dans la DA du site
 * - 3 tours affichés au-dessus de la roue (« Il te reste X tour(s) »)
 * - Déroulement dirigé sur les 4 premiers lancers puis hasard cryptographique
 *   réel entre les 2 cases rouges au dernier tour
 * - Animation plein écran : la couleur de la case gagnante envahit tout l'écran
 *   avant la révélation du texte du lot
 * - Physique réaliste des clous dorés qui percutent le clapet supérieur + audio
 * ============================================================================
 */

import { DEFAULT_WHEEL_SEGMENTS } from '../data/calendarData.js';
import {
    POINTER_TOP_ANGLE,
    WHEEL_AUDIO_CONFIG,
    createWheelSessionState,
    resolveNextSpinOutcome,
    computeTargetSpinTrajectory,
    sampleSpinCurve,
    formatRemainingTurnsText,
    getRevealKickerText,
    getRevealStatusText
} from '../logic/luckyWheelLogic.js';
import {
    getCryptoRandomFloat,
    clamp,
    createOrResumeAudioContext,
    closeAudioContextSafely,
    releaseCanvasMemory
} from '../utils/helpers.js';
import { stopActiveGame, markGameWon, saveAndSyncQuizAnswer } from '../logic/state.js';
import {
    fsWheelOverlay,
    fsWheelCloseBtn,
    wheelCanvas,
    wheelSpinBtn,
    wheelTurnsCounter,
    wheelSummary,
    wheelRevealOverlay,
    wheelRevealParticles,
    wheelRevealKicker,
    wheelRevealTitle,
    wheelRevealSubtext,
    wheelRevealBtn
} from './dom.js';

const WHEEL_SPARKLE_PALETTE = ['#C59B5F', '#FAF0D4', '#9E2A2B', '#1E352B', '#E8D5B5'];
const WHITE_CHIME_NOTES = [523.25, 659.25, 783.99];
const GREEN_CHIME_NOTES = [523.25, 659.25, 783.99, 1046.5];
const RED_FANFARE_NOTES = [440.0, 554.37, 659.25, 880.0, 1108.73, 1318.51];
const CLAPPER_SPRING_K = 260;
const CLAPPER_DAMPING = 18;
const REVEAL_FLOOD_DELAY_MS = 520;
const REVEAL_TEXT_DELAY_MS = 460;

let activeWheelCleanup = null;

export function closeFullscreenLuckyWheel() {
    if (activeWheelCleanup) {
        activeWheelCleanup();
        activeWheelCleanup = null;
    }
    if (fsWheelOverlay) {
        fsWheelOverlay.classList.remove('active');
        fsWheelOverlay.setAttribute('aria-hidden', 'true');
        delete fsWheelOverlay.dataset.wheelStep;
        delete fsWheelOverlay.dataset.turnsRemaining;
        delete fsWheelOverlay.dataset.wheelState;
        delete fsWheelOverlay.dataset.lastPrizeId;
        delete fsWheelOverlay.dataset.lastPrizeColor;
    }
}

export function initLuckyWheelListeners() {
    if (fsWheelCloseBtn) {
        fsWheelCloseBtn.addEventListener('click', closeFullscreenLuckyWheel);
    }
}

export function launchFullscreenLuckyWheel(item) {
    stopActiveGame();
    if (activeWheelCleanup) {
        activeWheelCleanup();
        activeWheelCleanup = null;
    }

    fsWheelOverlay.classList.add('active');
    fsWheelOverlay.setAttribute('aria-hidden', 'false');

    const ctx = wheelCanvas.getContext('2d');
    const segments = Array.isArray(item.segments) && item.segments.length > 0
        ? item.segments
        : DEFAULT_WHEEL_SEGMENTS;

    const numSegments = segments.length;
    const sliceAngle = (Math.PI * 2) / numSegments;
    const numPegs = numSegments * 2; // 16 clous dorés autour de la jante
    const pegStepAngle = (Math.PI * 2) / numPegs;

    let size = 318;
    let cachedCanvasRect = null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Sprites pré-rendus hors-écran pour éviter de recréer 27 dégradés et 16 clous à chaque frame
    const staticBaseCanvas = document.createElement('canvas');
    const staticBaseCtx = staticBaseCanvas.getContext('2d');
    const discCanvas = document.createElement('canvas');
    const discCtx = discCanvas.getContext('2d');
    let discSpriteSize = 0;

    function rebuildWheelSprites() {
        const cx = size / 2;
        const cy = size / 2 + 8;
        const outerRadius = size * 0.43;
        const rimInnerRadius = outerRadius - 13;
        const hubRadius = outerRadius * 0.19;

        // A. Fond statique (ombre portée + couronne en or brossé)
        staticBaseCanvas.width = size * dpr;
        staticBaseCanvas.height = size * dpr;
        staticBaseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        staticBaseCtx.clearRect(0, 0, size, size);

        staticBaseCtx.fillStyle = 'rgba(26, 33, 30, 0.16)';
        staticBaseCtx.beginPath();
        staticBaseCtx.ellipse(cx, cy + 10, outerRadius * 0.96, outerRadius * 0.95, 0, 0, Math.PI * 2);
        staticBaseCtx.fill();

        const rimGrad = staticBaseCtx.createLinearGradient(cx - outerRadius, cy - outerRadius, cx + outerRadius, cy + outerRadius);
        rimGrad.addColorStop(0.0, '#A87D3E');
        rimGrad.addColorStop(0.22, '#E5CA93');
        rimGrad.addColorStop(0.42, '#FFF3D6');
        rimGrad.addColorStop(0.58, '#C59B5F');
        rimGrad.addColorStop(0.78, '#936A30');
        rimGrad.addColorStop(1.0, '#DFC086');

        staticBaseCtx.fillStyle = rimGrad;
        staticBaseCtx.beginPath();
        staticBaseCtx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
        staticBaseCtx.fill();

        staticBaseCtx.strokeStyle = 'rgba(110, 74, 24, 0.55)';
        staticBaseCtx.lineWidth = 1.5;
        staticBaseCtx.stroke();

        staticBaseCtx.strokeStyle = '#1E352B';
        staticBaseCtx.lineWidth = 2;
        staticBaseCtx.beginPath();
        staticBaseCtx.arc(cx, cy, rimInnerRadius, 0, Math.PI * 2);
        staticBaseCtx.stroke();

        // B. Disque tournant (segments, ombrage radial, étoiles filigranées et 16 clous dorés)
        discSpriteSize = Math.ceil((outerRadius + 10) * 2);
        const dHalf = discSpriteSize / 2;
        discCanvas.width = discSpriteSize * dpr;
        discCanvas.height = discSpriteSize * dpr;
        discCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        discCtx.clearRect(0, 0, discSpriteSize, discSpriteSize);

        discCtx.save();
        discCtx.translate(dHalf, dHalf);

        const sliceGrad = discCtx.createRadialGradient(0, 0, hubRadius, 0, 0, rimInnerRadius);
        sliceGrad.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
        sliceGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
        sliceGrad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');

        for (let i = 0; i < numSegments; i++) {
            const startA = i * sliceAngle;
            const endA = startA + sliceAngle;
            const midA = startA + sliceAngle / 2;
            const seg = segments[i];

            discCtx.beginPath();
            discCtx.moveTo(0, 0);
            discCtx.arc(0, 0, rimInnerRadius - 1, startA, endA);
            discCtx.closePath();

            discCtx.fillStyle = seg.color;
            discCtx.fill();

            discCtx.fillStyle = sliceGrad;
            discCtx.fill();

            discCtx.strokeStyle = '#C59B5F';
            discCtx.lineWidth = 1.5;
            discCtx.beginPath();
            discCtx.moveTo(0, 0);
            discCtx.lineTo(Math.cos(startA) * (rimInnerRadius - 1), Math.sin(startA) * (rimInnerRadius - 1));
            discCtx.stroke();

            discCtx.save();
            discCtx.rotate(midA);
            const isDarkSlice = seg.colorType === 'green' || seg.colorType === 'red';
            discCtx.fillStyle = isDarkSlice ? 'rgba(232, 213, 181, 0.78)' : 'rgba(197, 155, 95, 0.82)';
            discCtx.font = '11px Georgia, serif';
            discCtx.textAlign = 'center';
            discCtx.textBaseline = 'middle';
            discCtx.fillText('✦', rimInnerRadius - 20, 0);
            discCtx.restore();
        }

        discCtx.strokeStyle = 'rgba(197, 155, 95, 0.45)';
        discCtx.lineWidth = 1;
        discCtx.beginPath();
        discCtx.arc(0, 0, rimInnerRadius - 8, 0, Math.PI * 2);
        discCtx.stroke();

        const pegRadiusDist = outerRadius - 6.5;
        for (let p = 0; p < numPegs; p++) {
            const pa = p * pegStepAngle;
            const px = Math.cos(pa) * pegRadiusDist;
            const py = Math.sin(pa) * pegRadiusDist;

            discCtx.fillStyle = 'rgba(40, 26, 10, 0.45)';
            discCtx.beginPath();
            discCtx.arc(px + 0.8, py + 1.2, 3.5, 0, Math.PI * 2);
            discCtx.fill();

            const pegGrad = discCtx.createRadialGradient(px - 1, py - 1, 0.5, px, py, 3.5);
            pegGrad.addColorStop(0, '#FFFDF5');
            pegGrad.addColorStop(0.55, '#E5C687');
            pegGrad.addColorStop(1, '#8C6226');
            discCtx.fillStyle = pegGrad;
            discCtx.beginPath();
            discCtx.arc(px, py, 3.3, 0, Math.PI * 2);
            discCtx.fill();
        }

        discCtx.restore();
    }

    let isSceneReady = false;

    function resizeWheelCanvas() {
        cachedCanvasRect = wheelCanvas.getBoundingClientRect();
        const nextSize = Math.max(250, Math.round(Math.min(cachedCanvasRect.width || 318, cachedCanvasRect.height || 318)));
        if (nextSize === size && wheelCanvas.width === nextSize * dpr && discSpriteSize > 0) {
            return;
        }
        size = nextSize;
        wheelCanvas.width = size * dpr;
        wheelCanvas.height = size * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        rebuildWheelSprites();
        if (isSceneReady) {
            drawWheelScene();
        }
    }
    resizeWheelCanvas();
    window.addEventListener('resize', resizeWheelCanvas);

    // État de la partie (3 tours imposés puis hasard final rouge)
    let sessionState = createWheelSessionState();
    let activeSpin = null; // { outcome, startAngle, totalDelta, durationSec, elapsedSec }
    let wheelState = 'idle'; // 'idle' | 'spinning' | 'revealing' | 'finished'
    let lastSegment = null;

    // État physique de la roue et du clapet supérieur
    let wheelAngle = getCryptoRandomFloat() * Math.PI * 2;
    let wheelOmega = 0;
    let isDragging = false;
    let dragLastPointerAngle = 0;
    let dragLastTime = 0;
    let smoothedDragOmega = 0;

    // Physique du clapet (pointeur en haut à 12h = -PI/2)
    let clapperAngle = 0;
    let clapperOmega = 0;
    let lastPegIndex = Math.floor(((wheelAngle + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) / pegStepAngle);

    // Illumination du quartier gagnant et particules dorées à l'arrêt
    let winningSegmentIndex = -1;
    let winGlowPulse = 0;
    const sparkles = [];
    const pendingTimeouts = new Set();

    function scheduleTimeout(fn, ms) {
        const id = setTimeout(() => {
            pendingTimeouts.delete(id);
            fn();
        }, ms);
        pendingTimeouts.add(id);
        return id;
    }

    function clearPendingTimeouts() {
        pendingTimeouts.forEach((id) => clearTimeout(id));
        pendingTimeouts.clear();
    }

    function syncWheelDataAttributes() {
        fsWheelOverlay.dataset.wheelStep = String(sessionState.spinCount);
        fsWheelOverlay.dataset.turnsRemaining = String(sessionState.turnsRemaining);
        fsWheelOverlay.dataset.wheelState = wheelState;
        fsWheelOverlay.dataset.lastPrizeId = lastSegment ? lastSegment.id : '';
        fsWheelOverlay.dataset.lastPrizeColor = lastSegment ? lastSegment.colorType : '';
    }

    function updateTurnsCounterDisplay(animate = false, isBonus = false) {
        if (!wheelTurnsCounter) return;
        wheelTurnsCounter.textContent = formatRemainingTurnsText(sessionState.turnsRemaining);
        wheelTurnsCounter.classList.toggle('is-bonus', Boolean(isBonus && sessionState.turnsRemaining > 0));
        wheelTurnsCounter.classList.toggle('is-done', sessionState.turnsRemaining <= 0);
        if (animate) {
            wheelTurnsCounter.classList.remove('is-updated');
            void wheelTurnsCounter.offsetWidth;
            wheelTurnsCounter.classList.add('is-updated');
            scheduleTimeout(() => {
                wheelTurnsCounter.classList.remove('is-updated');
            }, 340);
        }
    }

    function renderFinishedSummary() {
        if (!wheelSummary) return;
        if (!sessionState.finished || sessionState.wonPrizes.length === 0) {
            wheelSummary.hidden = true;
            wheelSummary.innerHTML = '';
            return;
        }
        const itemsHtml = sessionState.wonPrizes
            .map((prize) => {
                const cls = prize.colorType === 'red'
                    ? 'wheel-summary-item wheel-summary-item--red'
                    : 'wheel-summary-item';
                return `<li class="${cls}">${prize.prizeText}</li>`;
            })
            .join('');
        wheelSummary.innerHTML = `
            <p class="wheel-summary-heading">Tes lots gagnés</p>
            <ul class="wheel-summary-list">${itemsHtml}</ul>
        `;
        wheelSummary.hidden = false;
    }

    function updateSpinControls() {
        const locked = wheelState !== 'idle' || sessionState.finished;
        wheelCanvas.classList.toggle('is-locked', locked);
        if (sessionState.finished) {
            wheelSpinBtn.disabled = false;
            wheelSpinBtn.textContent = 'Fermer';
        } else {
            wheelSpinBtn.disabled = wheelState !== 'idle';
            wheelSpinBtn.textContent = 'Tourner la roue ✨';
        }
    }

    function resetRevealOverlay() {
        if (!wheelRevealOverlay) return;
        wheelRevealOverlay.classList.remove('flooding', 'revealed');
        wheelRevealOverlay.setAttribute('aria-hidden', 'true');
        if (wheelRevealParticles) {
            wheelRevealParticles.innerHTML = '';
        }
    }

    function populateRevealParticles(colorType) {
        if (!wheelRevealParticles) return;
        wheelRevealParticles.innerHTML = '';
        const count = colorType === 'red' ? 12 : (colorType === 'green' ? 8 : 6);
        const colors = colorType === 'white'
            ? ['#C59B5F', '#D9B87A', '#9E2A2B']
            : ['#FAF0D4', '#F3D99B', '#FFFFFF'];

        for (let i = 0; i < count; i++) {
            const dot = document.createElement('span');
            dot.className = 'wheel-reveal-spark';
            const sizePx = colorType === 'red' ? (4 + Math.random() * 6) : (3 + Math.random() * 4);
            dot.style.width = `${sizePx.toFixed(1)}px`;
            dot.style.height = `${sizePx.toFixed(1)}px`;
            dot.style.left = `${(6 + Math.random() * 88).toFixed(1)}%`;
            const topBand = i % 2 === 0
                ? (12 + Math.random() * 20)
                : (70 + Math.random() * 22);
            dot.style.top = `${topBand.toFixed(1)}%`;
            dot.style.background = colors[i % colors.length];
            dot.style.setProperty('--spark-dur', `${(2.2 + Math.random() * 2.0).toFixed(2)}s`);
            dot.style.setProperty('--spark-delay', `${(Math.random() * 1.4).toFixed(2)}s`);
            dot.style.setProperty('--spark-dx', `${((Math.random() - 0.5) * 48).toFixed(0)}px`);
            wheelRevealParticles.appendChild(dot);
        }
    }

    // Initialisation propre de l'interface
    resetRevealOverlay();
    renderFinishedSummary();
    updateTurnsCounterDisplay(false, false);
    updateSpinControls();
    syncWheelDataAttributes();

    // Synthèse sonore Web Audio API : cliquetis horloger + carillon adapté à la couleur gagnante
    let audioCtx = null;

    function ensureWheelAudio() {
        audioCtx = createOrResumeAudioContext(audioCtx);
        return audioCtx;
    }

    function playPegClickSound(speedAbs) {
        const ac = ensureWheelAudio();
        if (!ac) return;
        try {
            const now = ac.currentTime;
            const normSpeed = Math.min(1, speedAbs / 20);

            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = 'sine';
            const baseFreq = 460 + normSpeed * 240 + (Math.random() - 0.5) * 20;
            osc.frequency.setValueAtTime(baseFreq, now);
            osc.frequency.exponentialRampToValueAtTime(140, now + 0.024);

            const vol = WHEEL_AUDIO_CONFIG.PEG_MIN_VOL + normSpeed * WHEEL_AUDIO_CONFIG.PEG_SPEED_VOL;
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start(now);
            osc.stop(now + 0.032);

            const ping = ac.createOscillator();
            const pingGain = ac.createGain();
            ping.type = 'sine';
            ping.frequency.setValueAtTime(1950 + normSpeed * 320, now);
            pingGain.gain.setValueAtTime(vol * WHEEL_AUDIO_CONFIG.PEG_PING_RATIO, now);
            pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

            ping.connect(pingGain);
            pingGain.connect(ac.destination);
            ping.start(now);
            ping.stop(now + 0.022);
        } catch {
            // Ignore si l'audio est bloqué
        }
    }

    function playWheelWinChime(colorType) {
        const ac = ensureWheelAudio();
        if (!ac) return;
        try {
            const notes = colorType === 'red'
                ? RED_FANFARE_NOTES
                : (colorType === 'green' ? GREEN_CHIME_NOTES : WHITE_CHIME_NOTES);
            const stepDelay = colorType === 'red' ? 0.085 : 0.075;
            const peakVol = colorType === 'red'
                ? WHEEL_AUDIO_CONFIG.RED_FANFARE_PEAK_VOL
                : WHEEL_AUDIO_CONFIG.CHIME_PEAK_VOL;
            const tailSec = colorType === 'red' ? 0.95 : 0.6;

            notes.forEach((freq, idx) => {
                const start = ac.currentTime + idx * stepDelay;
                const osc = ac.createOscillator();
                const gain = ac.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, start);

                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(peakVol, start + 0.025);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + tailSec);

                osc.connect(gain);
                gain.connect(ac.destination);
                osc.start(start);
                osc.stop(start + tailSec + 0.04);
            });
        } catch {
            // Ignore
        }
    }

    function spawnWinSparkles(cx, cy, r) {
        for (let i = 0; i < 38; i++) {
            const angle = POINTER_TOP_ANGLE + (Math.random() - 0.5) * 1.5;
            const dist = r * (0.25 + Math.random() * 0.65);
            const spd = 28 + Math.random() * 82;
            sparkles.push({
                x: cx + Math.cos(angle) * dist,
                y: cy + Math.sin(angle) * dist,
                vx: Math.cos(angle) * spd + (Math.random() - 0.5) * 35,
                vy: Math.sin(angle) * spd - 20,
                size: 2.2 + Math.random() * 3.2,
                color: WHEEL_SPARKLE_PALETTE[Math.floor(Math.random() * WHEEL_SPARKLE_PALETTE.length)],
                life: 0.9 + Math.random() * 0.5
            });
        }
    }

    function showFullScreenPrizeReveal(outcome) {
        const seg = outcome.segment;
        const turnsAfter = outcome.nextState.turnsRemaining;
        wheelState = 'revealing';
        syncWheelDataAttributes();

        const kickerText = getRevealKickerText(seg);
        const statusText = getRevealStatusText(seg, turnsAfter);
        const ornamentEl = wheelRevealOverlay.querySelector('.wheel-reveal-ornament');

        wheelRevealOverlay.dataset.theme = seg.colorType;
        wheelRevealKicker.textContent = kickerText;
        wheelRevealKicker.hidden = !kickerText;
        if (ornamentEl) {
            ornamentEl.hidden = !kickerText;
        }
        wheelRevealTitle.textContent = seg.prizeText;
        wheelRevealSubtext.textContent = statusText;
        wheelRevealSubtext.hidden = !statusText;
        wheelRevealBtn.textContent = outcome.nextState.finished
            ? 'Garder mon lot'
            : (seg.consumesTurn ? 'Retour à la roue' : 'Rejouer');

        populateRevealParticles(seg.colorType);
        wheelRevealOverlay.setAttribute('aria-hidden', 'false');

        // Phase 1 : la couleur de la case gagnante envahit tout l'écran
        requestAnimationFrame(() => {
            wheelRevealOverlay.classList.add('flooding');
        });

        // Phase 2 : une fois l'écran rempli de la couleur gagnante, le texte du lot apparaît
        scheduleTimeout(() => {
            wheelRevealOverlay.classList.add('revealed');
        }, REVEAL_TEXT_DELAY_MS);
    }

    wheelRevealBtn.onclick = () => {
        if (wheelState !== 'revealing') return;
        wheelRevealOverlay.classList.remove('revealed');
        wheelRevealOverlay.classList.remove('flooding');
        wheelRevealOverlay.setAttribute('aria-hidden', 'true');

        const wasBonus = lastSegment && !lastSegment.consumesTurn;
        wheelState = sessionState.finished ? 'finished' : 'idle';
        updateTurnsCounterDisplay(true, wasBonus);
        renderFinishedSummary();
        updateSpinControls();
        syncWheelDataAttributes();
        wakeWheelLoop();
    };

    // Lance un tour dirigé (grand lot Mystery date garanti au dernier tour) avec physique fluide
    function triggerControlledSpin(direction = 1, baseImpulse = 0) {
        if (wheelState !== 'idle' || sessionState.finished) return;

        const outcome = resolveNextSpinOutcome(sessionState, segments);
        if (!outcome) return;

        ensureWheelAudio();
        winningSegmentIndex = -1;
        winGlowPulse = 0;

        // Position naturelle variée à l'intérieur de la case cible (évite les clous de bordure)
        const offsetRatio = 0.25 + getCryptoRandomFloat() * 0.5;
        const extraRotations = Math.min(7, 5 + Math.floor(getCryptoRandomFloat() * 2) + (Math.abs(baseImpulse) > 8 ? 1 : 0));
        const trajectory = computeTargetSpinTrajectory(
            wheelAngle,
            outcome.segmentIndex,
            numSegments,
            direction,
            offsetRatio,
            extraRotations
        );
        const durationSec = 4.35 + getCryptoRandomFloat() * 0.65;

        activeSpin = {
            outcome,
            startAngle: trajectory.startAngle,
            totalDelta: trajectory.totalDelta,
            durationSec,
            startedAtMs: performance.now()
        };

        wheelState = 'spinning';
        updateSpinControls();
        syncWheelDataAttributes();
        wakeWheelLoop();
    }

    wheelSpinBtn.onclick = () => {
        if (sessionState.finished) {
            closeFullscreenLuckyWheel();
            return;
        }
        if (wheelState !== 'idle') return;
        triggerControlledSpin(1, 0);
    };

    // Interaction directe au doigt / souris sur la roue (glisser-lancer fluide)
    function getPointerAngleFromCenter(clientX, clientY) {
        const rect = cachedCanvasRect || wheelCanvas.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        return Math.atan2(clientY - cy, clientX - cx);
    }

    const onPointerDown = (clientX, clientY) => {
        if (wheelState !== 'idle' || sessionState.finished) return;
        cachedCanvasRect = wheelCanvas.getBoundingClientRect();
        ensureWheelAudio();
        isDragging = true;
        winningSegmentIndex = -1;
        wheelOmega = 0;
        smoothedDragOmega = 0;
        dragLastPointerAngle = getPointerAngleFromCenter(clientX, clientY);
        dragLastTime = performance.now();
        wakeWheelLoop();
    };

    const onPointerMove = (clientX, clientY) => {
        if (!isDragging || wheelState !== 'idle') return;
        const now = performance.now();
        const dt = Math.max(0.004, (now - dragLastTime) / 1000);
        const curAngle = getPointerAngleFromCenter(clientX, clientY);
        let delta = curAngle - dragLastPointerAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;

        wheelAngle += delta;
        const instOmega = delta / dt;
        smoothedDragOmega = smoothedDragOmega * 0.6 + instOmega * 0.4;

        dragLastPointerAngle = curAngle;
        dragLastTime = now;
        wakeWheelLoop();
    };

    const onPointerUp = () => {
        if (!isDragging) return;
        isDragging = false;
        if (wheelState === 'idle' && Math.abs(smoothedDragOmega) > 1.3) {
            const dir = smoothedDragOmega >= 0 ? 1 : -1;
            triggerControlledSpin(dir, smoothedDragOmega);
        }
    };

    const onTouchStart = (e) => {
        if (!e.touches || e.touches.length === 0) return;
        onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onTouchMove = (e) => {
        if (!isDragging || !e.touches || e.touches.length === 0) return;
        onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onTouchEnd = () => onPointerUp();

    const onMouseDown = (e) => onPointerDown(e.clientX, e.clientY);
    const onMouseMove = (e) => onPointerMove(e.clientX, e.clientY);
    const onMouseUp = () => onPointerUp();

    wheelCanvas.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    wheelCanvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    function drawWheelScene() {
        ctx.clearRect(0, 0, size, size);

        const cx = size / 2;
        const cy = size / 2 + 8;
        const outerRadius = size * 0.43;
        const rimInnerRadius = outerRadius - 13;
        const hubRadius = outerRadius * 0.19;

        // 1 & 2. Ombre portée + Couronne extérieure en Or Brossé (pré-rendus hors-écran)
        ctx.drawImage(staticBaseCanvas, 0, 0, size, size);

        // 3 & 4. Quartiers + étoiles + 16 clous dorés (disque pré-rendu estampillé en rotation)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(wheelAngle);
        const halfDisc = discSpriteSize / 2;
        ctx.drawImage(discCanvas, -halfDisc, -halfDisc, discSpriteSize, discSpriteSize);

        if (winningSegmentIndex >= 0) {
            const startA = winningSegmentIndex * sliceAngle;
            const endA = startA + sliceAngle;
            const highlightAlpha = 0.25 + 0.14 * Math.sin(winGlowPulse * 5.5);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, rimInnerRadius - 1, startA, endA);
            ctx.closePath();
            ctx.fillStyle = `rgba(255, 232, 175, ${highlightAlpha})`;
            ctx.fill();
        }
        ctx.restore();

        // 5. Médaillon central (Sceau bordeaux & couronne d'or)
        ctx.save();
        ctx.translate(cx, cy);

        ctx.fillStyle = 'rgba(20, 25, 22, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 3, hubRadius + 2, 0, Math.PI * 2);
        ctx.fill();

        const hubGoldGrad = ctx.createLinearGradient(-hubRadius, -hubRadius, hubRadius, hubRadius);
        hubGoldGrad.addColorStop(0, '#E8CF9C');
        hubGoldGrad.addColorStop(0.5, '#FFF2D2');
        hubGoldGrad.addColorStop(1, '#9E7336');
        ctx.fillStyle = hubGoldGrad;
        ctx.beginPath();
        ctx.arc(0, 0, hubRadius, 0, Math.PI * 2);
        ctx.fill();

        const sealGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, hubRadius - 4.5);
        sealGrad.addColorStop(0, '#B53839');
        sealGrad.addColorStop(0.7, '#9E2A2B');
        sealGrad.addColorStop(1, '#6E1B1C');
        ctx.fillStyle = sealGrad;
        ctx.beginPath();
        ctx.arc(0, 0, hubRadius - 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#E8D5B5';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, hubRadius - 7.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.rotate(wheelAngle * 0.5);
        ctx.fillStyle = '#FAF0D4';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const r = k % 2 === 0 ? hubRadius * 0.42 : hubRadius * 0.16;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 6. Clapet supérieur (Pointeur à 12h avec rebond physique sur les clous)
        ctx.save();
        const pivotX = cx;
        const pivotY = cy - outerRadius - 6;
        ctx.translate(pivotX, pivotY);
        ctx.rotate(clapperAngle);

        ctx.fillStyle = 'rgba(26, 33, 30, 0.25)';
        ctx.beginPath();
        ctx.moveTo(-9, -2);
        ctx.lineTo(9, -2);
        ctx.lineTo(0, 24);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#9E2A2B';
        ctx.strokeStyle = '#FAF0D4';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-8.5, -4);
        ctx.lineTo(8.5, -4);
        ctx.lineTo(0, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#C59B5F';
        ctx.beginPath();
        ctx.arc(0, -3, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF3D6';
        ctx.beginPath();
        ctx.arc(-1.2, -4.2, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 7. Particules d'or et d'étoiles à l'arrêt
        for (let i = sparkles.length - 1; i >= 0; i--) {
            const sp = sparkles[i];
            ctx.save();
            ctx.globalAlpha = clamp(sp.life, 0, 1);
            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    let animId = null;
    let lastFrameTime = performance.now();

    function needsAnimationFrame() {
        if (document.hidden || wheelState === 'revealing') return false;
        return Boolean(
            activeSpin ||
            isDragging ||
            sparkles.length > 0 ||
            winningSegmentIndex >= 0 ||
            Math.abs(clapperAngle) > 0.001 ||
            Math.abs(clapperOmega) > 0.001
        );
    }

    function wakeWheelLoop() {
        if (animId === null) {
            lastFrameTime = performance.now();
            animId = requestAnimationFrame(stepWheel);
        }
    }

    function stepWheel(now) {
        animId = null;
        const dt = clamp((now - lastFrameTime) / 1000, 0.001, 0.04);
        lastFrameTime = now;

        if (activeSpin && !isDragging) {
            const elapsedSec = Math.max(0, (now - activeSpin.startedAtMs) / 1000);
            const progress = clamp(elapsedSec / activeSpin.durationSec, 0, 1);
            const sample = sampleSpinCurve(
                activeSpin.startAngle,
                activeSpin.totalDelta,
                progress,
                activeSpin.durationSec
            );

            wheelAngle = sample.angle;
            wheelOmega = sample.omega;

            if (sample.done) {
                const finishedOutcome = activeSpin.outcome;
                activeSpin = null;
                wheelOmega = 0;

                winningSegmentIndex = finishedOutcome.segmentIndex;
                lastSegment = finishedOutcome.segment;
                sessionState = finishedOutcome.nextState;

                playWheelWinChime(lastSegment.colorType);
                spawnWinSparkles(size / 2, size / 2 + 8, size * 0.43);

                if (sessionState.finished) {
                    markGameWon(item.day);
                    saveAndSyncQuizAnswer(
                        `roue_chance_jour_${item.day}`,
                        `La Roue de la Chance (Jour ${item.day})`,
                        lastSegment.prizeText,
                        `Lots gagnés : ${sessionState.wonPrizes.map((p) => p.prizeText).join(' • ')}`
                    );
                }

                syncWheelDataAttributes();

                // Courte pause sur la case gagnante illuminée avant la vague de couleur plein écran
                scheduleTimeout(() => {
                    showFullScreenPrizeReveal(finishedOutcome);
                }, REVEAL_FLOOD_DELAY_MS);
            }
        }

        // Détection du passage des clous sous le clapet à 12h (-PI/2)
        const normalizedPegPos = (((POINTER_TOP_ANGLE - wheelAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const currentPegIndex = Math.floor(normalizedPegPos / pegStepAngle);

        if (currentPegIndex !== lastPegIndex) {
            const currentSpeed = isDragging ? Math.abs(smoothedDragOmega) : Math.abs(wheelOmega);
            const spinDir = (isDragging ? smoothedDragOmega : wheelOmega) >= 0 ? 1 : -1;
            const kickStrength = Math.min(0.62, 0.16 + (currentSpeed / 22) * 0.46);

            clapperAngle = -spinDir * kickStrength;
            clapperOmega = -spinDir * currentSpeed * 0.35;

            if (currentSpeed > 0.08) {
                playPegClickSound(currentSpeed);
            }
            if (navigator.vibrate && currentSpeed > 0.5) {
                navigator.vibrate(5);
            }
            lastPegIndex = currentPegIndex;
        }

        // Ressort de rappel du clapet supérieur
        const clapperAcc = -CLAPPER_SPRING_K * clapperAngle - CLAPPER_DAMPING * clapperOmega;
        clapperOmega += clapperAcc * dt;
        clapperAngle += clapperOmega * dt;

        if (winningSegmentIndex >= 0) {
            winGlowPulse += dt;
        }

        for (let i = sparkles.length - 1; i >= 0; i--) {
            const sp = sparkles[i];
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 90 * dt;
            sp.life -= dt * 0.9;
            if (sp.life <= 0) {
                sparkles.splice(i, 1);
            }
        }

        drawWheelScene();
        if (needsAnimationFrame()) {
            animId = requestAnimationFrame(stepWheel);
        }
    }

    isSceneReady = true;
    drawWheelScene();

    activeWheelCleanup = () => {
        clearPendingTimeouts();
        if (animId !== null) {
            cancelAnimationFrame(animId);
            animId = null;
        }
        closeAudioContextSafely(audioCtx);
        resetRevealOverlay();
        if (wheelSummary) {
            wheelSummary.hidden = true;
            wheelSummary.innerHTML = '';
        }
        wheelSpinBtn.onclick = null;
        if (wheelRevealBtn) {
            wheelRevealBtn.onclick = null;
        }
        window.removeEventListener('resize', resizeWheelCanvas);
        wheelCanvas.removeEventListener('touchstart', onTouchStart);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('touchcancel', onTouchEnd);
        wheelCanvas.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        releaseCanvasMemory(staticBaseCanvas);
        releaseCanvasMemory(discCanvas);
        releaseCanvasMemory(wheelCanvas);
    };
}
