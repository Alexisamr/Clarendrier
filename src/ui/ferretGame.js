/**
 * ============================================================================
 * MINI-JEU PLEIN ÉCRAN HAUTE DÉFINITION : LE SUNSET DU CAP FERRET (JOUR 4)
 * - Piste sinueuse (virages serrés dans la dune + ralentissement hors-piste)
 * - Obstacle spécial : Mamie à vélo qui se retourne et tangue là où elle regarde
 * - Superpouvoir : Le Vélo Blanc (difficile à attraper, Clara monte dessus, vitesse x2.2 + invincibilité)
 * ============================================================================
 */

import { UI_TEXTS } from '../data/calendarData.js';
import { lerpColor, clamp, setThemeColor, resetThemeColor, releaseCanvasMemory } from '../utils/helpers.js';
import {
    stopActiveGame,
    setActiveGameCleanup,
    markGameWon
} from '../logic/state.js';
import {
    FERRET_PHASES,
    FERRET_DIFFICULTIES,
    getDuneDifficultySettings,
    createInitialDuneState,
    computeSunsetState,
    computeDescentMotion,
    computeDuneGeometry,
    shouldSpawnDescentEntity,
    stepDunePhase
} from '../logic/ferretDuneLogic.js';
import {
    drawSeagulls,
    drawApproachingOcean,
    drawDownhillSandDetails,
    drawSandSlideBoost,
    drawSeashellPickup,
    drawDriftwoodLog,
    drawBeachCrab,
    drawWaterRipples,
    drawCrestBanner,
    playFerretSfx
} from './ferretDescentRenderer.js';
import {
    fsOverlay,
    fsCloseBtn,
    fsStatTitle,
    fsAltText,
    fsAltBar,
    fsTimer,
    fsHint,
    fsEndCard,
    fsEndBadge,
    fsEndTitle,
    fsEndDesc,
    fsEndBtn,
    ferretCanvas
} from './dom.js';
import { openModal } from './modal.js';

export function closeFullscreenGame() {
    stopActiveGame();
    fsOverlay.classList.remove('active');
    fsOverlay.setAttribute('aria-hidden', 'true');
    delete fsOverlay.dataset.difficulty;
    fsEndCard.classList.remove('visible');
    fsEndTitle.textContent = '';
    fsEndDesc.textContent = '';
    releaseCanvasMemory(ferretCanvas);
    resetThemeColor();
}

export function initFullscreenGameListeners() {
    if (fsCloseBtn) {
        fsCloseBtn.addEventListener('click', closeFullscreenGame);
    }
}

export function launchFullscreenFerretGame(item, difficulty = FERRET_DIFFICULTIES.NORMAL) {
    stopActiveGame();
    const diff = getDuneDifficultySettings(difficulty);
    const isHard = diff.difficulty === FERRET_DIFFICULTIES.HARD;

    fsOverlay.classList.add('active');
    fsOverlay.setAttribute('aria-hidden', 'false');
    fsOverlay.dataset.difficulty = diff.difficulty;
    setThemeColor(isHard ? '#5D2A3A' : '#4A7BA7');
    fsEndCard.classList.remove('visible');
    fsEndTitle.textContent = '';
    fsEndDesc.textContent = '';
    if (fsHint) {
        fsHint.textContent = isHard
            ? 'Mode Difficile : chemin étroit, obstacles rapides, 2 cœurs !'
            : 'Glisse ton doigt ou utilise ◀ ▶ pour éviter les pièges';
        fsHint.style.opacity = '1';
    }
    const fsStatsEl = document.querySelector('.fs-stats');
    if (fsStatsEl) fsStatsEl.style.display = '';
    if (fsTimer) fsTimer.style.display = '';
    if (fsStatTitle) {
        fsStatTitle.textContent = isHard
            ? `${UI_TEXTS.FERRET_GAME.HUD_TITLE} ${UI_TEXTS.FERRET_GAME.HARD_HUD_SUFFIX}`
            : UI_TEXTS.FERRET_GAME.HUD_TITLE;
    }
    if (fsAltBar) {
        fsAltBar.style.background = isHard
            ? 'linear-gradient(90deg, #D9534F 0%, #F6D365 100%)'
            : 'linear-gradient(90deg, #F6D365 0%, #FDA085 100%)';
    }

    const canvas = ferretCanvas;
    const ctx = canvas.getContext('2d');

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resizeCanvas() {
        const nextW = window.innerWidth;
        const nextH = window.innerHeight;
        if (nextW === width && nextH === height && canvas.width === nextW * dpr && canvas.height === nextH * dpr) {
            return;
        }
        width = nextW;
        height = nextH;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();

    let animId;
    let isRunning = false;
    const duneState = createInitialDuneState(diff.difficulty);
    fsOverlay.dataset.phase = 'countdown';
    fsOverlay.dataset.progress = '0';

    let countdownEl = fsOverlay.querySelector('.fs-countdown-overlay');
    if (!countdownEl) {
        countdownEl = document.createElement('div');
        countdownEl.className = 'fs-countdown-overlay';
        countdownEl.innerHTML = `<div class="fs-countdown-number" data-role="countdown-num">3</div>`;
        fsOverlay.appendChild(countdownEl);
    } else {
        countdownEl.innerHTML = `<div class="fs-countdown-number" data-role="countdown-num">3</div>`;
    }
    const countNumEl = countdownEl.querySelector('[data-role="countdown-num"]');
    countdownEl.classList.add('active');

    let countdownTimeouts = [];
    const steps = [
        { text: '3', delay: 0 },
        { text: '2', delay: 1000 },
        { text: '1', delay: 2000 },
        { text: 'Go !', delay: 3000 }
    ];

    steps.forEach((step) => {
        const tId = setTimeout(() => {
            if (!countdownEl.classList.contains('active')) return;
            countNumEl.textContent = step.text;
            countNumEl.style.animation = 'none';
            countNumEl.offsetHeight;
            countNumEl.style.animation = '';
        }, step.delay);
        countdownTimeouts.push(tId);
    });

    const startTimerId = setTimeout(() => {
        countdownEl.classList.remove('active');
        isRunning = true;
        fsOverlay.dataset.phase = duneState.phase;
        lastTime = performance.now();
    }, 3900);
    countdownTimeouts.push(startTimerId);
    let elapsed = 0;
    let lastTime = performance.now();

    let worldScroll = 0;
    let spawnTimer = isHard ? 0.15 : 0.25;
    let descentSpawnTimer = isHard ? 0.15 : 0.3;
    let grandmaTimer = isHard ? 0.9 : 1.4;
    let whiteBikeSpawnsRemaining = diff.whiteBikeCount;
    let nextWhiteBikeTime = diff.whiteBikeFirstTimeSec;
    let lastBarrierSide = 1;
    let lastDriftwoodSide = 1;
    let runCycle = 0;
    let screenShake = 0;
    let cameraBankTilt = 0;
    let offTrackPopupCooldown = 0;
    let splashPulseTimer = 0;
    let descentHintHideTimeout = null;

    // État du superpouvoir "Vélo Blanc"
    let bikeTimeLeft = 0;

    const player = {
        screenPos: 0,       // Position horizontale à l'écran (-0.95 à +0.95)
        targetScreenPos: 0,
        x: width / 2,
        y: height * 0.81
    };

    const obstacles = [];
    const popups = [];
    const particles = [];
    const waterRipples = [];

    // Décor : Pins maritimes qui défilent sur les côtés de la dune
    const pines = Array.from({ length: 10 }, (_, i) => ({
        side: i % 2 === 0 ? -1 : 1,
        progress: (i / 10),
        sizeVar: 0.85 + (i % 3) * 0.15
    }));

    // Calcule le décalage horizontal doux du chemin à une profondeur p (0 = haut, 1 = bas)
    // En descente (slopePitch -> 1), la grande face de dune s'ouvre en ligne douce vers la mer
    function getPathCurveOffset(p) {
        const flatten = 1 - duneState.slopePitch * 0.82;
        const maxSwing = Math.min(width * diff.curveAmpRatio, diff.curveMaxPx) * flatten;
        const wave1 = Math.sin(worldScroll * diff.curveFreq - p * (isHard ? 2.6 : 2.1));
        const wave2 = Math.cos(worldScroll * (diff.curveFreq * 0.65) - p * 1.4) * (isHard ? 0.45 : 0.35);
        const envelope = 0.20 + 0.80 * Math.pow(p, 1.15);
        return (wave1 + wave2) * maxSwing * envelope;
    }

    function updateTargetFromX(clientX) {
        fsHint.style.opacity = '0';
        const norm = (clientX / width) * 2 - 1;
        player.targetScreenPos = clamp(norm * 1.12, -0.92, 0.92);
    }

    const onTouchStart = (e) => {
        if (e.touches.length > 0) updateTargetFromX(e.touches[0].clientX);
    };
    const onTouchMove = (e) => {
        e.preventDefault();
        if (e.touches.length > 0) updateTargetFromX(e.touches[0].clientX);
    };
    const onMouseMove = (e) => {
        updateTargetFromX(e.clientX);
    };
    const onKeyDown = (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'q') {
            fsHint.style.opacity = '0';
            player.targetScreenPos = Math.max(-0.92, player.targetScreenPos - 0.28);
        } else if (e.key === 'ArrowRight' || e.key === 'd') {
            fsHint.style.opacity = '0';
            player.targetScreenPos = Math.min(0.92, player.targetScreenPos + 0.28);
        }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resizeCanvas);

    /* Apparition d'obstacles moins nombreux mais plus exigeants :
       principalement de vraies barrières en bois de 2 voies de large ! */
    function spawnObstacle() {
        const roll = Math.random();
        const caneleCutoff = isHard ? 0.95 : 0.91;
        const barrierCutoff = isHard ? 0.72 : 0.68;

        if (roll < barrierCutoff) {
            // VRAIE BARRIÈRE EN BOIS DE 2 DE LARGEUR (bloque 2/3 du chemin, laisse 1 passage étroit)
            lastBarrierSide = Math.random() < (isHard ? 0.85 : 0.75) ? -lastBarrierSide : lastBarrierSide;
            const innerReach = isHard ? 0.38 : 0.30;
            const laneStart = lastBarrierSide < 0 ? -0.96 : -innerReach;
            const laneEnd = lastBarrierSide < 0 ? innerReach : 0.96;

            const speedScale = (1 + (duneState.altitude / 100) * (isHard ? 0.32 : 0.26)) * diff.obstacleSpeedMult;
            obstacles.push({
                kind: 'wooden_barrier',
                laneStart,
                laneEnd,
                lane: (laneStart + laneEnd) / 2,
                progress: 0.02,
                speed: 0.50 * speedScale,
                penalty: isHard ? -15 : -10,
                bonus: false,
                label: 'Barrière en bois ! -1 ❤️'
            });

            // En mode difficile, une pomme de pin vient souvent piéger le couloir restant peu après
            if (isHard && Math.random() < 0.55) {
                const tightLane = lastBarrierSide < 0 ? 0.66 : -0.66;
                obstacles.push({
                    kind: 'standard',
                    lane: tightLane + (Math.random() * 0.14 - 0.07),
                    progress: -0.14,
                    emoji: '🌲',
                    label: 'Pomme de pin ! -1 ❤️',
                    penalty: -10,
                    speed: 0.50 * speedScale,
                    bonus: false,
                    color: '#8C5A3C'
                });
            }
        } else if (roll < caneleCutoff) {
            // Pomme de pin placée précisément dans le passage ouvert de la dernière barrière
            const speedScale = (1 + (duneState.altitude / 100) * (isHard ? 0.32 : 0.26)) * diff.obstacleSpeedMult;
            const targetOpenLane = lastBarrierSide < 0 ? 0.62 : -0.62;
            obstacles.push({
                kind: 'standard',
                lane: targetOpenLane + (Math.random() * 0.2 - 0.1),
                progress: 0.02,
                emoji: '🌲',
                label: 'Pomme de pin ! -1 ❤️',
                penalty: isHard ? -12 : -8,
                speed: 0.50 * speedScale,
                bonus: false,
                color: '#8C5A3C'
            });
        } else {
            // Petit bonus Canelé
            obstacles.push({
                kind: 'standard',
                lane: (Math.random() * 1.3) - 0.65,
                progress: 0.02,
                emoji: '🧁',
                label: isHard ? 'Canelé +4% ✨' : 'Canelé +5% ✨',
                penalty: isHard ? +4 : +5,
                speed: 0.50 * diff.obstacleSpeedMult,
                bonus: true,
                color: '#F4A261'
            });
        }
    }

    /* Apparition des éléments ludiques de la DESCENTE vers l'océan :
       glissades dorées, coquillages, bois flottés et crabes ! */
    function spawnDescentEntity() {
        const roll = Math.random();
        const speedScale = (0.82 + (duneState.descentProgress / 100) * (isHard ? 0.24 : 0.14)) * diff.descentSpeedMult;

        const slideCutoff = isHard ? 0.18 : 0.30;
        const shellCutoff = isHard ? 0.32 : 0.54;
        const woodCutoff = isHard ? 0.68 : 0.80;

        if (roll < slideCutoff) {
            // Bande de glissade dorée sur le sable
            obstacles.push({
                kind: 'sand_slide',
                lane: (Math.random() * 1.32) - 0.66,
                progress: 0.04,
                speed: 0.46 * speedScale,
                bonus: true,
                label: 'Glissade dorée ! ⚡'
            });
        } else if (roll < shellCutoff) {
            // Coquillage doré du Bassin
            obstacles.push({
                kind: 'seashell',
                lane: (Math.random() * 1.44) - 0.72,
                progress: 0.04,
                speed: 0.45 * speedScale,
                bonus: true,
                label: isHard ? 'Coquillage +4% 🐚' : 'Coquillage +6% 🐚'
            });
        } else if (roll < woodCutoff) {
            // Tronc de bois flotté blanchi par l'océan
            lastDriftwoodSide = Math.random() < (isHard ? 0.82 : 0.7) ? -lastDriftwoodSide : lastDriftwoodSide;
            const inner = isHard ? 0.18 : 0.08;
            const laneStart = lastDriftwoodSide < 0 ? -0.88 : -inner;
            const laneEnd = lastDriftwoodSide < 0 ? inner : 0.88;
            obstacles.push({
                kind: 'driftwood',
                laneStart,
                laneEnd,
                lane: (laneStart + laneEnd) / 2,
                progress: 0.04,
                speed: 0.44 * speedScale,
                bonus: false,
                label: 'Bois flotté ! -1 ❤️'
            });
        } else {
            // Crabe corail facétieux qui trottine sur le sable
            const startSide = Math.random() < 0.5 ? -1 : 1;
            obstacles.push({
                kind: 'crab',
                lane: startSide * (0.35 + Math.random() * 0.35),
                scuttleDir: -startSide,
                scuttlePhase: Math.random() * Math.PI * 2,
                progress: 0.04,
                speed: (isHard ? 0.46 : 0.40) * speedScale,
                bonus: false,
                label: 'Petit crabe ! -1 ❤️'
            });
        }
    }

    /* Apparition de Mamie à vélo devant nous qui se retourne et tangue ! */
    function spawnGrandmaBike() {
        const startSide = Math.random() < 0.5 ? -1 : 1;
        const startLane = startSide * (0.45 + Math.random() * 0.25);
        const lookDir = -startSide;

        obstacles.push({
            kind: 'grandma',
            lane: startLane,
            startLane,
            lookDir,
            hasTurnedHead: false,
            wobblePhase: Math.random() * Math.PI * 2,
            progress: 0.02,
            speed: diff.grandmaSpeed,
            penalty: isHard ? -15 : -12,
            bonus: false,
            label: 'Mamie a tangué sur toi ! -1 ❤️'
        });
    }

    /* Apparition du Vélo Blanc (Superpouvoir difficile à attraper) */
    function spawnWhiteBikePickup() {
        const side = Math.random() < 0.5 ? -1 : 1;
        const baseLane = side * 0.62;

        obstacles.push({
            kind: 'white_bike',
            baseLane,
            lane: baseLane,
            weavePhase: Math.random() * Math.PI * 2,
            progress: 0.02,
            speed: diff.whiteBikeSpeed,
            bonus: true,
            label: '🚲 VÉLO BLANC ACTIVÉ ! ⚡'
        });
    }

    function addParticles(x, y, color, count = 12, gravity = 0) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 40 + Math.random() * 110;
            particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 30,
                gravity,
                life: 1,
                decay: 1.4,
                color,
                size: 3 + Math.random() * 4
            });
        }
    }

    /* Génère des éclaboussures d'eau réalistes (gouttes en arc avec gravité + écume + ondes) */
    function addWaterSplash(x, y, dropletCount = 42, intensity = 1) {
        const splashColors = [
            'rgba(255, 254, 250, 0.96)',
            'rgba(186, 236, 240, 0.92)',
            'rgba(104, 198, 212, 0.88)',
            'rgba(255, 232, 178, 0.85)'
        ];
        for (let i = 0; i < dropletCount; i++) {
            const spreadAngle = -Math.PI * (0.14 + Math.random() * 0.72);
            const speed = (95 + Math.random() * 185) * intensity;
            particles.push({
                x: x + (Math.random() - 0.5) * 26,
                y: y + (Math.random() - 0.5) * 8,
                vx: Math.cos(spreadAngle) * speed * (0.85 + Math.random() * 0.5),
                vy: Math.sin(spreadAngle) * speed,
                gravity: 340 + Math.random() * 120,
                life: 0.9 + Math.random() * 0.45,
                decay: 0.92,
                color: splashColors[i % splashColors.length],
                size: (2.6 + Math.random() * 4.4) * Math.min(1.2, intensity)
            });
        }

        const rings = intensity >= 1 ? 3 : 1;
        for (let r = 0; r < rings; r++) {
            waterRipples.push({
                x,
                y: y + 4,
                radius: 12 + r * 14,
                speed: (68 + r * 24) * intensity,
                life: 1.0 - r * 0.14
            });
        }
    }

    /* Dessine le célèbre Bunker (Blockhaus) ensablé du Cap Ferret avec ses tags */
    function drawCapFerretBunker(bx, by, scale, sunProgress) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(scale, scale);

        ctx.save();
        ctx.rotate(-0.15);

        ctx.fillStyle = 'rgba(40, 32, 24, 0.25)';
        ctx.beginPath();
        ctx.ellipse(8, 28, 62, 14, 0.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = lerpColor([118, 112, 104], [62, 60, 58], sunProgress * 0.8);
        ctx.beginPath();
        ctx.moveTo(36, -32);
        ctx.lineTo(58, -22);
        ctx.lineTo(54, 28);
        ctx.lineTo(36, 30);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = lerpColor([168, 160, 148], [94, 90, 86], sunProgress * 0.8);
        ctx.beginPath();
        ctx.moveTo(-48, -28);
        ctx.lineTo(36, -32);
        ctx.lineTo(36, 30);
        ctx.lineTo(-46, 28);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = lerpColor([188, 178, 164], [110, 105, 98], sunProgress * 0.8);
        ctx.beginPath();
        ctx.moveTo(-52, -28);
        ctx.lineTo(-40, -44);
        ctx.lineTo(44, -45);
        ctx.lineTo(58, -22);
        ctx.lineTo(36, -32);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#1E1D1B';
        ctx.fillRect(-30, -24, 48, 7);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(-48, -28, 84, 4);

        ctx.fillStyle = 'rgba(46, 196, 182, 0.85)';
        ctx.beginPath();
        ctx.arc(-26, 2, 13, 0, Math.PI * 2);
        ctx.arc(-14, 6, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 93, 143, 0.85)';
        ctx.beginPath();
        ctx.roundRect(-18, -11, 44, 18, 6);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 190, 11, 0.85)';
        ctx.beginPath();
        ctx.arc(22, 6, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 93, 143, 0.85)';
        ctx.fillRect(-8, 7, 2.2, 8);
        ctx.fillRect(10, 7, 2, 6);
        ctx.fillStyle = 'rgba(46, 196, 182, 0.85)';
        ctx.fillRect(-28, 14, 2, 7);

        ctx.save();
        ctx.rotate(-0.04);
        ctx.font = '900 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#1C1B19';
        ctx.lineWidth = 3;
        ctx.strokeText('FERRET', 3, -2);
        ctx.fillStyle = '#FFFDF7';
        ctx.fillText('FERRET', 3, -2);
        ctx.restore();

        ctx.font = '12px sans-serif';
        ctx.fillStyle = '#FFE5EC';
        ctx.fillText('♥', 45, -2);

        ctx.strokeStyle = 'rgba(40, 36, 32, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-38, -28);
        ctx.lineTo(-33, -12);
        ctx.lineTo(-36, -4);
        ctx.stroke();

        ctx.restore();

        ctx.fillStyle = lerpColor([226, 203, 172], [138, 123, 108], sunProgress * 0.7);
        ctx.beginPath();
        ctx.moveTo(-68, 26);
        ctx.quadraticCurveTo(-10, 8, 66, 24);
        ctx.lineTo(66, 42);
        ctx.lineTo(-68, 42);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#5F7353';
        ctx.lineWidth = 1.6;
        [-42, -36, 32, 38].forEach((ox, idx) => {
            ctx.beginPath();
            ctx.moveTo(ox, 20);
            ctx.quadraticCurveTo(ox + (idx % 2 === 0 ? -8 : 8), 5, ox + (idx % 2 === 0 ? -13 : 13), 10);
            ctx.stroke();
        });

        ctx.restore();
    }

    function drawEnvironment(sunsetState, dt, scrollFactor) {
        const slopePitch = duneState.slopePitch;
        const sunsetT = sunsetState?.sunsetT ?? 0.1;
        const nightFade = sunsetState?.nightFade ?? 0;
        const warmRose = clamp((sunsetT - 0.15) / 0.75, 0, 1);

        const geom = computeDuneGeometry(width, height, slopePitch, duneState.descentProgress, 0.81, diff.difficulty);
        const { horizonY, crestY, pathTopW, pathBotW, pathHeight, sunX } = geom;

        // 1. Ciel dynamique : fin d'après-midi dorée en montée -> beau coucher de soleil doré / rose en descente !
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
        let topColor = lerpColor([218, 128, 108], [136, 76, 126], warmRose);
        let midColor = lerpColor([246, 174, 120], [240, 120, 148], warmRose);
        let warmBandColor = lerpColor([255, 206, 148], [255, 164, 134], warmRose);
        let botColor = lerpColor([255, 224, 168], [255, 198, 126], warmRose);

        if (nightFade > 0.01) {
            topColor = lerpColor([136, 76, 126], [20, 26, 44], nightFade * 0.88);
            midColor = lerpColor([240, 120, 148], [72, 54, 88], nightFade * 0.88);
            warmBandColor = lerpColor([255, 164, 134], [140, 80, 74], nightFade * 0.85);
            botColor = lerpColor([255, 198, 126], [164, 96, 72], nightFade * 0.82);
        }

        skyGrad.addColorStop(0, topColor);
        skyGrad.addColorStop(0.46, midColor);
        skyGrad.addColorStop(0.78, warmBandColor);
        skyGrad.addColorStop(1, botColor);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(-30, -20, width + 60, horizonY + 34);

        // Lueur horizontale dorée / rosée derrière le soleil couchant le long de l'océan
        if (warmRose > 0.05 && nightFade < 0.8) {
            const horizonGlow = ctx.createRadialGradient(
                sunX,
                horizonY,
                10,
                sunX,
                horizonY,
                width * 0.72
            );
            const glowStrength = warmRose * (1 - nightFade * 0.85);
            horizonGlow.addColorStop(0, `rgba(255, 214, 132, ${0.46 * glowStrength})`);
            horizonGlow.addColorStop(0.42, `rgba(255, 148, 168, ${0.32 * glowStrength})`);
            horizonGlow.addColorStop(1, 'rgba(255, 130, 160, 0)');
            ctx.fillStyle = horizonGlow;
            ctx.fillRect(-30, Math.max(-20, horizonY - 120), width + 60, 136);
        }

        // 2. Soleil qui se couche doucement dans l'océan à partir de la crête & descente
        const sunRadius = Math.min(width, height) * (0.11 - slopePitch * 0.012);
        const startSunY = horizonY * 0.44;
        const setSunY = horizonY - sunRadius * 0.16; // Le bas du soleil effleure et plonge derrière l'horizon
        const sunY = startSunY + Math.pow(sunsetT, 0.92) * (setSunY - startSunY) + nightFade * (sunRadius * 1.15);

        const haloGrad = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.18, sunX, sunY, sunRadius * 3.15);
        haloGrad.addColorStop(0, warmRose > 0.2 ? 'rgba(255, 232, 168, 0.96)' : 'rgba(255, 248, 225, 0.95)');
        haloGrad.addColorStop(0.32, warmRose > 0.2 ? 'rgba(255, 184, 128, 0.56)' : 'rgba(255, 205, 135, 0.45)');
        haloGrad.addColorStop(0.64, warmRose > 0.2 ? 'rgba(255, 138, 166, 0.28)' : 'rgba(255, 175, 130, 0.18)');
        haloGrad.addColorStop(1, 'rgba(255, 135, 165, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunRadius * 3.15, 0, Math.PI * 2);
        ctx.fill();

        const sunDiscGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
        sunDiscGrad.addColorStop(0, lerpColor([255, 253, 246], [255, 232, 162], warmRose));
        sunDiscGrad.addColorStop(0.65, lerpColor([255, 248, 220], [255, 192, 128], warmRose));
        sunDiscGrad.addColorStop(1, lerpColor([255, 236, 198], [255, 148, 146], warmRose));
        ctx.fillStyle = sunDiscGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
        ctx.fill();

        // Mouettes planant dans le ciel doré-rosé pendant la crête et la descente
        drawSeagulls(ctx, width, horizonY, worldScroll, slopePitch);

        // 3. Océan Atlantique à l'horizon (vient naturellement couper le bas du soleil couchant !)
        const oceanGrad = ctx.createLinearGradient(0, horizonY - 4, 0, crestY + 14);
        if (nightFade > 0.05) {
            oceanGrad.addColorStop(0, lerpColor([68, 84, 118], [20, 30, 44], nightFade * 0.85));
            oceanGrad.addColorStop(0.55, lerpColor([72, 92, 124], [18, 28, 42], nightFade * 0.82));
            oceanGrad.addColorStop(1, lerpColor([62, 126, 148], [22, 48, 66], nightFade * 0.72));
        } else {
            oceanGrad.addColorStop(0, lerpColor([58, 90, 112], [78, 84, 120], warmRose * 0.65));
            oceanGrad.addColorStop(0.55, lerpColor([46, 92, 118], [84, 92, 124], warmRose * 0.52));
            oceanGrad.addColorStop(1, lerpColor([54, 126, 146], [70, 128, 146], warmRose * 0.45));
        }
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(-30, horizonY - 4, width + 60, crestY - horizonY + 18);

        if (nightFade < 0.95 && geom.shoreT <= 0.001) {
            const shimmerLines = Math.round(6 + slopePitch * 8);
            const bandSpan = Math.max(24, crestY - horizonY);
            ctx.fillStyle = warmRose > 0.2
                ? `rgba(255, 212, 178, ${0.46 * (1 - nightFade * 0.6)})`
                : 'rgba(255, 232, 185, 0.45)';
            for (let i = 0; i < shimmerLines; i++) {
                const t = (i + 0.4) / shimmerLines;
                const waveY = horizonY + 3 + t * (bandSpan - 6);
                const waveW = (46 + slopePitch * 38 * t - i * 2.5) * (1 - nightFade * 0.45);
                const shimmer = Math.sin(worldScroll * 4.2 + i * 1.7) * (5 + slopePitch * 5);
                if (waveW > 8) {
                    ctx.fillRect(sunX - waveW / 2 + shimmer, waveY, waveW, 2.2 + slopePitch * 0.8);
                }
            }
        }

        // 4. Corps de la Dune du Ferret (sable doré réchauffé par les reflets rosés en descente)
        const sandGrad = ctx.createLinearGradient(0, crestY, 0, height);
        const sandTopBase = lerpColor([238, 218, 188], [228, 190, 168], warmRose * 0.68);
        const sandBotBase = lerpColor([216, 190, 154], [202, 166, 144], warmRose * 0.68);
        sandGrad.addColorStop(0, nightFade > 0.01 ? lerpColor([228, 190, 168], [122, 108, 98], nightFade * 0.72) : sandTopBase);
        sandGrad.addColorStop(1, nightFade > 0.01 ? lerpColor([202, 166, 144], [96, 84, 76], nightFade * 0.72) : sandBotBase);
        ctx.fillStyle = sandGrad;

        const crestArch = 14 * (1 - slopePitch * 0.8);
        ctx.beginPath();
        ctx.moveTo(-30, crestY + 8 * (1 - slopePitch * 0.6));
        ctx.quadraticCurveTo(width * 0.5, crestY - crestArch, width + 30, crestY + 8 * (1 - slopePitch * 0.6));
        ctx.lineTo(width + 30, height + 30);
        ctx.lineTo(-30, height + 30);
        ctx.closePath();
        ctx.fill();

        // Courbes des dunes latérales
        ctx.fillStyle = `rgba(180, 150, 115, ${0.22 * (1 - slopePitch * 0.45)})`;
        ctx.beginPath();
        ctx.moveTo(0, crestY + 40);
        ctx.quadraticCurveTo(width * 0.28, crestY + 95, 0, height * 0.78);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(width, crestY + 55);
        ctx.quadraticCurveTo(width * 0.72, crestY + 110, width, height * 0.82);
        ctx.fill();

        // 6. BUNKER TAGUÉ DU CAP FERRET (visible pendant l'ascension, s'efface en passant derrière la crête)
        if (slopePitch < 0.85) {
            ctx.save();
            ctx.globalAlpha = clamp(1 - slopePitch * 1.25, 0, 1);
            const bunkerProgress = duneState.altitude / 100;
            const bunkerX = width * 0.20 - bunkerProgress * 8 - slopePitch * 35;
            const bunkerY = crestY + 34 + bunkerProgress * 28 + slopePitch * 90;
            const bunkerScale = (Math.min(width, 430) / 390) * (0.82 + bunkerProgress * 0.16);
            drawCapFerretBunker(bunkerX, bunkerY, bunkerScale, nightFade * 0.8 + sunsetT * 0.18);
            ctx.restore();
        }

        // 7. Chemin sinueux + Caillebotis (montée) -> Grande pente sablonneuse dorée (descente)
        const segments = 28;
        const trackAlpha = clamp(1 - slopePitch * 1.1, 0, 1);

        if (trackAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = trackAlpha;
            ctx.fillStyle = lerpColor([243, 229, 208], [168, 152, 136], nightFade * 0.7 + sunsetT * 0.15);
            ctx.beginPath();
            for (let i = 0; i <= segments; i++) {
                const p = i / segments;
                const py = crestY + p * pathHeight;
                const w = pathTopW + p * (pathBotW - pathTopW);
                const cx = sunX + getPathCurveOffset(p);
                if (i === 0) ctx.moveTo(cx - w / 2, py);
                else ctx.lineTo(cx - w / 2, py);
            }
            for (let i = segments; i >= 0; i--) {
                const p = i / segments;
                const py = crestY + p * pathHeight;
                const w = pathTopW + p * (pathBotW - pathTopW);
                const cx = sunX + getPathCurveOffset(p);
                ctx.lineTo(cx + w / 2, py);
            }
            ctx.closePath();
            ctx.fill();

            // Bordures de sable mou le long du chemin
            ctx.strokeStyle = 'rgba(165, 135, 100, 0.42)';
            ctx.lineWidth = 2.5;
            [-1, 1].forEach((side) => {
                ctx.beginPath();
                for (let i = 0; i <= segments; i++) {
                    const p = i / segments;
                    const py = crestY + p * pathHeight;
                    const w = pathTopW + p * (pathBotW - pathTopW);
                    const cx = sunX + getPathCurveOffset(p) + side * (w * 0.5);
                    if (i === 0) ctx.moveTo(cx, py);
                    else ctx.lineTo(cx, py);
                }
                ctx.stroke();
            });

            // Lattes de caillebotis qui suivent les virages de la piste
            const numSlats = 16;
            for (let i = 0; i < numSlats; i++) {
                const rawP = ((i / numSlats) + (worldScroll * 0.58)) % 1;
                const p = Math.pow(rawP, 1.65);
                const slatY = crestY + p * pathHeight;
                const currentPathW = pathTopW + p * (pathBotW - pathTopW);
                const slatW = currentPathW * 0.66;
                const slatH = Math.max(1.5, p * 6.5);
                const slatCenterX = sunX + getPathCurveOffset(p);

                ctx.fillStyle = `rgba(138, 118, 98, ${0.25 + p * 0.45})`;
                ctx.beginPath();
                ctx.roundRect(slatCenterX - slatW / 2, slatY, slatW, slatH, 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Détails de pente descendante (rides de sable doré + lignes de vitesse sur glissade)
        drawDownhillSandDetails(ctx, width, height, geom, worldScroll, slopePitch, duneState.slideBoostTimer);

        // Rivage océanique qui s'avance vers Clara pendant la seconde moitié de la descente !
        drawApproachingOcean(ctx, width, height, geom, sunsetState, worldScroll, slopePitch, elapsed);

        // Silhouette du Phare du Cap Ferret au loin sur la droite (dessinée au-dessus de l'horizon océanique)
        const lhX = width * 0.84;
        const lhBaseY = horizonY + 2;
        const lhScale = 1 - slopePitch * 0.2;
        ctx.save();
        ctx.translate(lhX, lhBaseY);
        ctx.scale(lhScale, lhScale);
        ctx.fillStyle = '#23312B';
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(-2, -26);
        ctx.lineTo(2, -26);
        ctx.lineTo(4, 0);
        ctx.fill();
        ctx.fillStyle = '#8B3A3A';
        ctx.fillRect(-2.5, -31, 5, 5);
        const beamAlpha = 0.15 + Math.sin(worldScroll * 4) * 0.08;
        ctx.fillStyle = `rgba(255, 243, 196, ${beamAlpha})`;
        ctx.beginPath();
        ctx.moveTo(0, -29);
        ctx.lineTo(-55, -42);
        ctx.lineTo(-55, -18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 8. Pins maritimes et oyats sur les bords (s'effacent naturellement en approchant la plage)
        const pineVisibility = clamp(1 - geom.shoreT * 1.6, 0, 1);
        if (pineVisibility > 0.02) {
            ctx.save();
            ctx.globalAlpha = pineVisibility;
            pines.forEach((pine) => {
                pine.progress = (pine.progress + dt * 0.28 * scrollFactor) % 1;
                if (slopePitch < 0.5 && pine.side === -1 && pine.progress < 0.34) return;

                const p = Math.pow(pine.progress, 1.6);
                const py = crestY + p * pathHeight;
                if (geom.shoreT > 0.05 && py < geom.shorelineY + 26) return;

                const currentPathW = pathTopW + p * (pathBotW - pathTopW);
                const edgeExpand = slopePitch * 38;
                const px = sunX + getPathCurveOffset(p) + pine.side * (currentPathW * 0.58 + p * 38 + edgeExpand);
                const scale = (0.25 + p * 0.95) * pine.sizeVar;

                // Touffes d'oyats (toujours présentes sur la dune descendante)
                ctx.strokeStyle = '#6B7F5E';
                ctx.lineWidth = 1.5 * scale;
                for (let b = -2; b <= 2; b++) {
                    ctx.beginPath();
                    ctx.moveTo(px + b * 4 * scale, py);
                    ctx.quadraticCurveTo(px + b * 9 * scale, py - 14 * scale, px + b * 13 * scale, py - 8 * scale);
                    ctx.stroke();
                }

                // En descente face à l'océan, les grands pins restent derrière la crête (on garde surtout les oyats)
                if (slopePitch < 0.72) {
                    const treeAlpha = clamp(1 - slopePitch * 1.4, 0, 1);
                    ctx.save();
                    ctx.globalAlpha *= treeAlpha;
                    ctx.fillStyle = '#4A3728';
                    ctx.fillRect(px - 3 * scale, py - 38 * scale, 6 * scale, 38 * scale);

                    ctx.fillStyle = '#24382F';
                    ctx.beginPath();
                    ctx.ellipse(px, py - 42 * scale, 26 * scale, 12 * scale, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#2F483D';
                    ctx.beginPath();
                    ctx.ellipse(px - 4 * scale, py - 46 * scale, 20 * scale, 9 * scale, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            });
            ctx.restore();
        }

        return geom;
    }

    /* Dessine une VRAIE BARRIÈRE EN BOIS de 2 voies de large */
    function drawWoodenBarrier(leftX, rightX, oy, scale) {
        const w = Math.max(24, rightX - leftX);
        const h = 28 * scale;
        const postW = Math.max(4, 7 * scale);
        const railH = Math.max(3.5, 6.5 * scale);

        ctx.save();

        // Ombre portée de la barrière sur le sable
        ctx.fillStyle = 'rgba(28, 24, 18, 0.26)';
        ctx.beginPath();
        ctx.roundRect(leftX - 2, oy + 2 * scale, w + 4, 8 * scale, 4);
        ctx.fill();

        // Poteaux verticaux en bois (gauche, milieu et droite) plantés dans la dune
        const postsX = [leftX + postW * 0.6, (leftX + rightX) / 2, rightX - postW * 0.6];
        postsX.forEach((px) => {
            ctx.fillStyle = '#5C3D28';
            ctx.beginPath();
            ctx.roundRect(px - postW / 2, oy - h, postW, h + 5 * scale, 2);
            ctx.fill();

            ctx.fillStyle = '#7A5236';
            ctx.fillRect(px - postW / 2, oy - h, postW * 0.45, h + 4 * scale);

            ctx.fillStyle = '#DEC3A1';
            ctx.beginPath();
            ctx.ellipse(px, oy + 4 * scale, postW * 1.1, 3 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // Planche horizontale basse en bois
        const bottomRailY = oy - h * 0.42;
        ctx.fillStyle = '#8D6346';
        ctx.strokeStyle = '#4A301E';
        ctx.lineWidth = Math.max(1, 1.3 * scale);
        ctx.beginPath();
        ctx.roundRect(leftX, bottomRailY, w, railH, 2);
        ctx.fill();
        ctx.stroke();

        // Planche horizontale haute en bois avec chevrons / repères de chantier de dune
        const topRailY = oy - h * 0.88;
        ctx.fillStyle = '#9C6F4F';
        ctx.beginPath();
        ctx.roundRect(leftX, topRailY, w, railH * 1.15, 2);
        ctx.fill();
        ctx.stroke();

        // Bandes rouges et blanches d'avertissement sur la planche haute
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(leftX, topRailY, w, railH * 1.15, 2);
        ctx.clip();
        const stripeStep = Math.max(10, 18 * scale);
        for (let sx = leftX - 10; sx < rightX + 10; sx += stripeStep) {
            ctx.fillStyle = 'rgba(158, 42, 43, 0.82)';
            ctx.beginPath();
            ctx.moveTo(sx, topRailY);
            ctx.lineTo(sx + stripeStep * 0.48, topRailY);
            ctx.lineTo(sx + stripeStep * 0.25, topRailY + railH * 1.2);
            ctx.lineTo(sx - stripeStep * 0.23, topRailY + railH * 1.2);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();

        // Clous sur les poteaux
        ctx.fillStyle = '#2B2118';
        postsX.forEach((px) => {
            ctx.beginPath();
            ctx.arc(px, topRailY + railH * 0.55, Math.max(1, 1.4 * scale), 0, Math.PI * 2);
            ctx.arc(px, bottomRailY + railH * 0.5, Math.max(1, 1.4 * scale), 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.restore();
    }

    /* Dessine le Vélo Blanc à récupérer sur la piste */
    function drawWhiteBikePickup(ox, oy, scale) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);

        const pulse = 1 + Math.sin(worldScroll * 8) * 0.1;
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 * pulse);
        aura.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        aura.addColorStop(0.55, 'rgba(255, 230, 150, 0.55)');
        aura.addColorStop(1, 'rgba(255, 230, 150, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 32 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(30, 53, 43, 0.85)';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(-9, 5, 5.5, 0, Math.PI * 2);
        ctx.arc(9, 5, 5.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-9, 5);
        ctx.lineTo(-2, -4);
        ctx.lineTo(7, -4);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.moveTo(-2, -4);
        ctx.lineTo(-4, -8);
        ctx.moveTo(9, 5);
        ctx.lineTo(6, -8);
        ctx.lineTo(3, -9);
        ctx.stroke();

        ctx.strokeStyle = '#D4A373';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-6.5, -8);
        ctx.lineTo(-1.5, -8);
        ctx.stroke();

        ctx.font = '700 9px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('VÉLO BLANC', 0, -27);

        ctx.restore();
    }

    /* Dessine Mamie à vélo qui se retourne pour nous regarder et tangue ! */
    function drawGrandmaCyclist(ox, oy, scale, obs) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);

        const wobbleAngle = obs.hasTurnedHead
            ? obs.lookDir * 0.16 + Math.sin(obs.wobblePhase) * 0.12
            : Math.sin(obs.wobblePhase) * 0.03;

        if (obs.hasTurnedHead) {
            ctx.save();
            ctx.strokeStyle = 'rgba(158, 42, 43, 0.75)';
            ctx.fillStyle = 'rgba(158, 42, 43, 0.75)';
            ctx.lineWidth = 2;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(0, 14);
            ctx.lineTo(obs.lookDir * 34, 14);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(obs.lookDir * 36, 14);
            ctx.lineTo(obs.lookDir * 29, 10);
            ctx.lineTo(obs.lookDir * 29, 18);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        ctx.fillStyle = 'rgba(28, 27, 25, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 22, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(wobbleAngle);

        ctx.strokeStyle = '#2B2D42';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 5);
        ctx.lineTo(0, 22);
        ctx.stroke();

        ctx.strokeStyle = '#457B9D';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(0, 0);
        ctx.moveTo(-11, -12);
        ctx.quadraticCurveTo(0, -8, 11, -12);
        ctx.stroke();

        ctx.fillStyle = '#D4A373';
        ctx.beginPath();
        ctx.roundRect(-8, -18, 16, 8, 2);
        ctx.fill();

        ctx.fillStyle = '#F1FAEE';
        ctx.beginPath();
        ctx.roundRect(-11, -12, 22, 16, 7);
        ctx.fill();
        ctx.fillStyle = '#457B9D';
        ctx.fillRect(-10, -9, 20, 2.2);
        ctx.fillRect(-10, -4, 20, 2.2);
        ctx.fillRect(-10, 1, 20, 2.2);

        ctx.fillStyle = '#F3D5B5';
        ctx.beginPath();
        ctx.arc(0, -19, 8.5, 0, Math.PI * 2);
        ctx.fill();

        if (obs.hasTurnedHead) {
            ctx.fillStyle = '#D9D9D9';
            ctx.beginPath();
            ctx.arc(-obs.lookDir * 3, -24, 6.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#1D3557';
            ctx.lineWidth = 1.3;
            ctx.strokeRect(obs.lookDir * 2 - 5, -21, 4.2, 3.2);
            ctx.strokeRect(obs.lookDir * 2 + 0.8, -21, 4.2, 3.2);

            ctx.beginPath();
            ctx.arc(obs.lookDir * 2, -16, 2.5, 0.1 * Math.PI, 0.9 * Math.PI);
            ctx.stroke();

            ctx.save();
            ctx.rotate(-wobbleAngle);
            ctx.font = '700 10px Plus Jakarta Sans, sans-serif';
            const msg = obs.lookDir > 0 ? 'Mamie regarde à droite ➔' : '⬅ Mamie regarde à gauche';
            const tw = ctx.measureText(msg).width;
            ctx.fillStyle = 'rgba(158, 42, 43, 0.92)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2 - 7, -44, tw + 14, 17, 8);
            ctx.fill();
            ctx.fillStyle = '#FAF7F2';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(msg, 0, -35.5);
            ctx.restore();
        } else {
            ctx.fillStyle = '#D8DBE2';
            ctx.beginPath();
            ctx.arc(0, -20, 8.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#C5C9D1';
            ctx.beginPath();
            ctx.arc(0, -26, 4.8, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    function drawPlayer(dt, isOffTrack) {
        const phase = duneState.phase;
        const isDescent = phase === FERRET_PHASES.DESCENT || phase === FERRET_PHASES.CREST;
        const isSplash = phase === FERRET_PHASES.SPLASHDOWN || phase === FERRET_PHASES.WON;
        const onBike = bikeTimeLeft > 0 && phase === FERRET_PHASES.ASCENT;
        const onSlideBoost = duneState.slideBoostTimer > 0 && phase === FERRET_PHASES.DESCENT;

        // Vitesse du cycle de course adaptée à chaque phase
        const cycleSpeed = isSplash
            ? 12
            : (onBike ? 22 : (onSlideBoost ? 24 : (isDescent ? 18 : (isOffTrack ? 3.2 : 14))));
        runCycle += dt * cycleSpeed;

        const bobY = isSplash
            ? Math.abs(Math.sin(runCycle * 0.85)) * 7.5
            : (onBike
                ? Math.sin(runCycle) * 1.8
                : (onSlideBoost
                    ? Math.sin(runCycle * 0.8) * 2.4
                    : Math.abs(Math.sin(runCycle)) * (isOffTrack ? 1.2 : (isDescent ? 5.6 : 4))));
        const tilt = isSplash
            ? Math.sin(runCycle * 0.7) * 0.08
            : (player.targetScreenPos - player.screenPos) * (onBike || onSlideBoost ? 0.48 : 0.36);

        const px = player.x;
        const py = player.y - bobY;

        // Projections de sable / étincelles / gouttelettes derrière Clara
        if (isRunning && !isSplash && (Math.sin(runCycle) > 0.72 || onBike || onSlideBoost)) {
            particles.push({
                x: px + (Math.random() * 14 - 7),
                y: player.y + 20,
                vx: (Math.random() - 0.5) * (onBike || onSlideBoost ? 65 : (isDescent ? 44 : 25)),
                vy: isDescent ? -(12 + Math.random() * 34) : (15 + Math.random() * (onBike ? 45 : 20)),
                gravity: isDescent ? 110 : 0,
                life: onBike || onSlideBoost ? 0.75 : 0.58,
                decay: 1.45,
                color: onBike
                    ? 'rgba(255, 250, 225, 0.9)'
                    : (onSlideBoost
                        ? 'rgba(255, 232, 150, 0.92)'
                        : (isOffTrack ? 'rgba(185, 145, 100, 0.85)' : 'rgba(222, 194, 152, 0.78)')),
                size: (onBike || onSlideBoost ? 4.5 : 3.8) + Math.random() * 3
            });
        }

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(tilt);

        // Aura lumineuse d'invincibilité (Vélo Blanc en montée) ou de glissade dorée (en descente)
        if (onBike || onSlideBoost) {
            const shieldGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 38);
            shieldGrad.addColorStop(0, onBike ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 238, 168, 0.58)');
            shieldGrad.addColorStop(0.65, onBike ? 'rgba(255, 224, 153, 0.32)' : 'rgba(253, 186, 116, 0.28)');
            shieldGrad.addColorStop(1, 'rgba(255, 224, 153, 0)');
            ctx.fillStyle = shieldGrad;
            ctx.beginPath();
            ctx.arc(0, 0, 38, 0, Math.PI * 2);
            ctx.fill();
        }

        // Ombre portée (ou reflet doux dans l'eau peu profonde à l'arrivée)
        ctx.fillStyle = isSplash ? 'rgba(30, 86, 106, 0.28)' : 'rgba(44, 35, 25, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 22 + bobY, onBike ? 20 : 18, onBike ? 7 : 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bras légèrement écartés en descente ou levés de joie dans les vagues !
        if (isDescent || isSplash) {
            ctx.strokeStyle = '#E6C1A3';
            ctx.lineWidth = 4.2;
            ctx.lineCap = 'round';
            const armLift = isSplash ? -10 - Math.abs(Math.sin(runCycle * 0.85)) * 5 : (onSlideBoost ? -3 : 2);
            const armSpread = isSplash ? 19 : (onSlideBoost ? 22 : 18);
            ctx.beginPath();
            ctx.moveTo(-10, 1);
            ctx.lineTo(-armSpread, armLift);
            ctx.moveTo(10, 1);
            ctx.lineTo(armSpread, armLift);
            ctx.stroke();
        }

        // Si Clara a récupéré le Vélo Blanc : on dessine le Vélo Blanc sous elle !
        if (onBike) {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-18, -9);
            ctx.quadraticCurveTo(0, -15, 18, -9);
            ctx.stroke();

            ctx.strokeStyle = '#C59B5F';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(-20, -8.5);
            ctx.lineTo(-15, -9.5);
            ctx.moveTo(20, -8.5);
            ctx.lineTo(15, -9.5);
            ctx.stroke();
        }

        // T-SHIRT JAUNE DE CLARA
        ctx.fillStyle = '#F7D046';
        ctx.strokeStyle = '#DFB426';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-11, -2);
        ctx.lineTo(11, -2);
        ctx.lineTo(16, 15);
        ctx.lineTo(-16, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Si Clara est sur le Vélo Blanc : cadre blanc arrière, selle et roue blanche qui tourne !
        if (onBike) {
            const pedalOffset = Math.sin(runCycle) * 4;
            ctx.fillStyle = '#D4A373';
            ctx.fillRect(-11, 13 + pedalOffset, 5, 3);
            ctx.fillRect(6, 13 - pedalOffset, 5, 3);

            ctx.fillStyle = '#A67C52';
            ctx.beginPath();
            ctx.ellipse(0, 8, 6.5, 3, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(-7, 9);
            ctx.lineTo(0, 22);
            ctx.lineTo(7, 9);
            ctx.moveTo(0, 8);
            ctx.lineTo(0, 25);
            ctx.stroke();

            ctx.strokeStyle = '#2B2D42';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(0, 14);
            ctx.lineTo(0, 27);
            ctx.stroke();

            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, 15);
            ctx.lineTo(0, 26);
            ctx.stroke();
        }

        // Cou et tête de Clara (vue de dos)
        ctx.fillStyle = '#E6C1A3';
        ctx.fillRect(-3, -6, 6, 5);
        ctx.beginPath();
        ctx.arc(0, -11.5, 9, 0, Math.PI * 2);
        ctx.fill();

        // Longs cheveux bruns de Clara (flottent davantage dans la brise océane en descente !)
        const windBoost = isDescent ? 1.75 : 1.0;
        const sway = clamp(-tilt * 9 * windBoost, -6.5, 6.5) + Math.sin(runCycle * 0.55) * (isDescent ? 1.6 : 0.7);
        const hairGrad = ctx.createLinearGradient(0, -21, 0, 10);
        hairGrad.addColorStop(0, '#4B2E1B');
        hairGrad.addColorStop(0.5, '#382012');
        hairGrad.addColorStop(1, '#27150B');
        ctx.fillStyle = hairGrad;

        ctx.beginPath();
        ctx.arc(0, -12.5, 9.8, Math.PI * 0.85, Math.PI * 2.15);
        ctx.bezierCurveTo(11.2, -4, 11.5 + sway * 0.7, 3, 8.5 + sway, 9.5);
        ctx.quadraticCurveTo(3.8 + sway, 12.2, 0 + sway * 0.9, 10.2);
        ctx.quadraticCurveTo(-3.8 + sway, 12.2, -8.5 + sway, 9.5);
        ctx.bezierCurveTo(-11.5 + sway * 0.7, 3, -11.2, -4, -9.6, -11.5);
        ctx.closePath();
        ctx.fill();

        // Reflets bruns doux dans les longueurs
        ctx.strokeStyle = 'rgba(120, 78, 48, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-3.8, -16);
        ctx.quadraticCurveTo(-5.2 + sway * 0.5, -2, -4.5 + sway, 8);
        ctx.moveTo(3.8, -16);
        ctx.quadraticCurveTo(5.2 + sway * 0.5, -2, 4.5 + sway, 8);
        ctx.stroke();

        // Collerette d'écume autour des pieds quand Clara est dans l'océan !
        if (isSplash) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.ellipse(0, 21 + bobY, 19 + Math.sin(runCycle) * 3, 5.5, 0, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Affichage des coeurs (vies) ou du compteur Vélo Blanc / Glissade au-dessus de Clara
        ctx.rotate(-tilt);
        if (isSplash) {
            ctx.font = '14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🌊❤️🌊', 0, -33);
        } else if (onBike) {
            ctx.font = '700 10px Plus Jakarta Sans, sans-serif';
            ctx.fillStyle = '#1E352B';
            ctx.beginPath();
            ctx.roundRect(-38, -40, 76, 16, 8);
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`🚲 ${bikeTimeLeft.toFixed(1)}s ⚡`, 0, -32);
        } else if (onSlideBoost) {
            ctx.font = '700 10px Plus Jakarta Sans, sans-serif';
            ctx.fillStyle = '#1C4B5C';
            ctx.beginPath();
            ctx.roundRect(-39, -40, 78, 16, 8);
            ctx.fill();
            ctx.strokeStyle = '#F6D365';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#FFFDF7';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`⚡ GLISSE ${duneState.slideBoostTimer.toFixed(1)}s`, 0, -32);
        } else {
            const heartsStr = '❤️'.repeat(Math.max(0, duneState.lives)) + '🖤'.repeat(Math.max(0, diff.maxLives - duneState.lives));
            ctx.font = '11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(heartsStr, 0, -31);
        }

        ctx.restore();
    }

    function finishGame(won, reason = 'time') {
        isRunning = false;
        duneState.phase = won ? FERRET_PHASES.WON : FERRET_PHASES.LOST;
        fsOverlay.dataset.phase = duneState.phase;

        if (won) {
            markGameWon(item.day);
            addParticles(width / 2, height * 0.35, '#FFE099', 24);
            addWaterSplash(player.x, player.y + 14, 28, 0.9);

            if (isHard) {
                fsEndBadge.style.display = 'inline-block';
                fsEndBadge.textContent = UI_TEXTS.FERRET_GAME.HARD_WIN_BADGE;
            } else {
                fsEndBadge.style.display = 'none';
            }
            fsEndTitle.textContent = UI_TEXTS.FERRET_GAME.WIN_TITLE;
            fsEndDesc.textContent = UI_TEXTS.FERRET_GAME.WIN_DESC;
            fsEndBtn.textContent = UI_TEXTS.FERRET_GAME.WIN_BTN;
            fsEndBtn.onclick = () => {
                closeFullscreenGame();
                openModal(item);
            };
        } else {
            fsEndBadge.style.display = 'inline-block';
            if (reason === 'lives') {
                fsEndBadge.textContent = `${diff.maxLives} ${UI_TEXTS.FERRET_GAME.LOSS_LIVES_BADGE.toLowerCase()}`;
                fsEndTitle.textContent = UI_TEXTS.FERRET_GAME.LOSS_LIVES_TITLE;
                fsEndDesc.textContent = duneState.slopePitch > 0.5
                    ? UI_TEXTS.FERRET_GAME.LOSS_DESCENT_LIVES_DESC
                    : UI_TEXTS.FERRET_GAME.LOSS_LIVES_DESC;
            } else {
                fsEndBadge.textContent = UI_TEXTS.FERRET_GAME.LOSS_TIME_BADGE;
                fsEndTitle.textContent = UI_TEXTS.FERRET_GAME.LOSS_TIME_TITLE;
                fsEndDesc.textContent = UI_TEXTS.FERRET_GAME.LOSS_TIME_DESC;
            }
            fsEndBtn.textContent = isHard ? UI_TEXTS.FERRET_GAME.HARD_RETRY_BTN : UI_TEXTS.FERRET_GAME.RETRY_BTN;
            fsEndBtn.onclick = () => {
                launchFullscreenFerretGame(item, diff.difficulty);
            };
        }

        fsEndCard.classList.add('visible');
    }

    let lastHudPct = -1;
    let lastHudTimer = '';
    let lastHudPhase = '';

    function syncHudForPhase() {
        const phase = duneState.phase;
        if (phase !== lastHudPhase) {
            lastHudPhase = phase;
            fsOverlay.dataset.phase = isRunning ? phase : fsOverlay.dataset.phase;
            if (fsStatTitle) {
                let baseTitle = UI_TEXTS.FERRET_GAME.HUD_TITLE;
                if (phase === FERRET_PHASES.CREST) {
                    baseTitle = UI_TEXTS.FERRET_GAME.HUD_CREST_TITLE;
                } else if (phase === FERRET_PHASES.DESCENT) {
                    baseTitle = UI_TEXTS.FERRET_GAME.HUD_DESCENT_TITLE;
                } else if (phase === FERRET_PHASES.SPLASHDOWN || phase === FERRET_PHASES.WON) {
                    baseTitle = UI_TEXTS.FERRET_GAME.HUD_SPLASH_TITLE;
                }
                fsStatTitle.textContent = isHard
                    ? `${baseTitle} ${UI_TEXTS.FERRET_GAME.HARD_HUD_SUFFIX}`
                    : baseTitle;
            }
            if (fsAltBar) {
                if (phase === FERRET_PHASES.DESCENT || phase === FERRET_PHASES.SPLASHDOWN || phase === FERRET_PHASES.WON) {
                    fsAltBar.style.background = 'linear-gradient(90deg, #F6D365 0%, #63C5DA 58%, #2E86AB 100%)';
                } else {
                    fsAltBar.style.background = isHard
                        ? 'linear-gradient(90deg, #D9534F 0%, #F6D365 100%)'
                        : 'linear-gradient(90deg, #F6D365 0%, #FDA085 100%)';
                }
            }
        }

        const pct = phase === FERRET_PHASES.ASCENT
            ? Math.floor(duneState.altitude)
            : (phase === FERRET_PHASES.CREST
                ? 100
                : Math.floor(duneState.descentProgress));

        if (pct !== lastHudPct) {
            lastHudPct = pct;
            fsAltText.textContent = `${pct}%`;
            fsAltBar.style.width = `${pct}%`;
            fsOverlay.dataset.progress = String(pct);
        }

        const timerPrefix = phase === FERRET_PHASES.DESCENT || phase === FERRET_PHASES.SPLASHDOWN || phase === FERRET_PHASES.WON
            ? '🌊'
            : (bikeTimeLeft > 0 ? '🚲' : '☀️');
        const timerStr = `${timerPrefix} ${Math.ceil(duneState.timeLeft)}s`;
        if (timerStr !== lastHudTimer) {
            lastHudTimer = timerStr;
            fsTimer.textContent = timerStr;
        }
    }

    function loop(now) {
        if (document.hidden) {
            lastTime = now;
            animId = requestAnimationFrame(loop);
            return;
        }
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        elapsed += dt;

        const phase = duneState.phase;
        const isAscent = phase === FERRET_PHASES.ASCENT;
        const isCrest = phase === FERRET_PHASES.CREST;
        const isDescent = phase === FERRET_PHASES.DESCENT;
        const isSplash = phase === FERRET_PHASES.SPLASHDOWN || phase === FERRET_PHASES.WON;

        // Position du joueur et détection hors-piste (uniquement pendant l'ascension !)
        player.screenPos += (player.targetScreenPos - player.screenPos) * (isSplash ? 0.06 : 0.18);
        player.y = height * 0.81;
        const playerDepthP = 0.81;
        const ascentPathTopW = width * diff.pathTopRatio;
        const ascentPathBotW = width * diff.pathBotRatio;
        const playerPathWidth = ascentPathTopW + playerDepthP * (ascentPathBotW - ascentPathTopW);
        const pathCenterAtPlayer = width * 0.5 + getPathCurveOffset(playerDepthP);

        player.x = width * 0.5 + player.screenPos * (width * 0.43);
        const distFromPathCenter = Math.abs(player.x - pathCenterAtPlayer);
        const isOffTrack = isAscent && distFromPathCenter > (playerPathWidth * diff.offTrackThresholdRatio);

        // Calcul du défilement selon la phase active
        let scrollFactor = 1.0;
        if (isAscent) {
            scrollFactor = bikeTimeLeft > 0 ? 1.85 : (isOffTrack ? 0.06 : (isHard ? 1.24 : 1.0));
        } else if (isCrest) {
            scrollFactor = 1.08;
        } else if (isDescent) {
            scrollFactor = computeDescentMotion(duneState.slideBoostTimer, duneState.stumbleTimer, diff.difficulty).scrollFactor;
        } else {
            scrollFactor = 0.16;
        }

        // Coucher de soleil doré / rose qui s'amorce dès la bascule et accompagne toute la descente
        const sunsetState = computeSunsetState(duneState);

        // Légère inclinaison dynamique et douce de la caméra en descente quand Clara vire à gauche/droite
        const targetBank = isDescent ? clamp((player.targetScreenPos - player.screenPos) * -0.036, -0.018, 0.018) : 0;
        cameraBankTilt += (targetBank - cameraBankTilt) * 0.10;

        ctx.save();
        if (Math.abs(cameraBankTilt) > 0.0005) {
            ctx.translate(width * 0.5, height * 0.5);
            ctx.rotate(cameraBankTilt);
            ctx.scale(1.03, 1.03);
            ctx.translate(-width * 0.5, -height * 0.5);
        }

        const geom = drawEnvironment(sunsetState, dt, scrollFactor);

        if (isRunning) {
            if (bikeTimeLeft > 0) {
                bikeTimeLeft = Math.max(0, bikeTimeLeft - dt);
            }
            if (offTrackPopupCooldown > 0) {
                offTrackPopupCooldown = Math.max(0, offTrackPopupCooldown - dt);
            }

            let ascentClimbSpeed = 0;
            if (isAscent) {
                ascentClimbSpeed = diff.normalClimbSpeed;
                if (bikeTimeLeft > 0) {
                    ascentClimbSpeed = diff.bikeClimbSpeed;
                } else if (isOffTrack) {
                    ascentClimbSpeed = diff.offTrackClimbSpeed;
                    if (offTrackPopupCooldown <= 0) {
                        popups.push({
                            x: player.x,
                            y: player.y - 38,
                            text: UI_TEXTS.FERRET_GAME.OFF_TRACK_POPUP,
                            bonus: false,
                            life: 0.85
                        });
                        offTrackPopupCooldown = 1.25;
                    }
                }
            }

            const phaseEvents = stepDunePhase(duneState, dt, { ascentClimbSpeed });
            worldScroll += dt * scrollFactor;

            // Transition 1 : Passage de la crête !
            if (phaseEvents.justEnteredCrest) {
                bikeTimeLeft = 0;
                playFerretSfx('crest');
                // Dissipe les obstacles restants de l'ascension en poussière dorée
                obstacles.forEach((o) => {
                    const op = Math.pow(Math.max(0.01, o.progress), 1.55);
                    const oy = geom.crestY + op * geom.pathHeight;
                    const ow = geom.pathTopW + op * (geom.pathBotW - geom.pathTopW);
                    const ox = geom.sunX + getPathCurveOffset(op) + o.lane * (ow * 0.44);
                    addParticles(ox, oy, '#FFE099', 8);
                });
                obstacles.length = 0;

                addParticles(player.x, player.y - 20, '#F6D365', 22);
                popups.push({
                    x: width * 0.5,
                    y: player.y - 54,
                    text: phaseEvents.healedHeart
                        ? `☀️ +${phaseEvents.descentBonusSec}s & +1 ❤️`
                        : `☀️ +${phaseEvents.descentBonusSec}s !`,
                    bonus: true,
                    life: 1.5
                });
            }

            // Transition 2 : Début de la descente vers l'océan !
            if (phaseEvents.justEnteredDescent) {
                descentSpawnTimer = 0.25;
                if (fsHint) {
                    fsHint.textContent = UI_TEXTS.FERRET_GAME.DESCENT_HINT;
                    fsHint.style.opacity = '1';
                    clearTimeout(descentHintHideTimeout);
                    descentHintHideTimeout = setTimeout(() => {
                        if (fsHint) fsHint.style.opacity = '0';
                    }, 3400);
                }
            }

            // Transition 3 : Clara touche l'océan -> ÉCLABOUSSURES !
            if (phaseEvents.justEnteredSplash) {
                obstacles.length = 0;
                splashPulseTimer = 0;
                playFerretSfx('splash');
                addWaterSplash(player.x, player.y + 14, 52, 1.25);
                screenShake = 6;
                popups.push({
                    x: player.x,
                    y: player.y - 46,
                    text: UI_TEXTS.FERRET_GAME.SPLASH_POPUP,
                    bonus: true,
                    life: 1.7
                });
            }

            // Transition 4 : Fin de la célébration d'éclaboussures -> Victoire !
            if (phaseEvents.justFinishedWin) {
                finishGame(true);
            } else if (phaseEvents.justLost) {
                finishGame(false, phaseEvents.lossReason || 'time');
            }

            // Spawns spécifiques à l'ascension
            if (duneState.phase === FERRET_PHASES.ASCENT) {
                const spawnRateMult = 1 + (duneState.altitude / 100) * (isHard ? 0.36 : 0.22);
                spawnTimer += dt * (isOffTrack && bikeTimeLeft <= 0 ? 0.25 : spawnRateMult);
                if (spawnTimer > diff.obstacleSpawnInterval) {
                    spawnObstacle();
                    spawnTimer = 0;
                }

                grandmaTimer += dt * (isOffTrack && bikeTimeLeft <= 0 ? 0.25 : spawnRateMult);
                if (grandmaTimer > diff.grandmaSpawnInterval) {
                    spawnGrandmaBike();
                    grandmaTimer = 0;
                }

                if (whiteBikeSpawnsRemaining > 0 && elapsed >= nextWhiteBikeTime) {
                    spawnWhiteBikePickup();
                    whiteBikeSpawnsRemaining--;
                    nextWhiteBikeTime = diff.whiteBikeSecondTimeSec;
                }
            }

            // Spawns spécifiques à la descente vers l'océan
            if (duneState.phase === FERRET_PHASES.DESCENT && shouldSpawnDescentEntity(duneState.descentProgress, diff.difficulty)) {
                const descentSpawnMult = duneState.slideBoostTimer > 0 ? 1.18 : (isHard ? 1.08 : 0.96);
                descentSpawnTimer += dt * descentSpawnMult;
                if (descentSpawnTimer > diff.descentSpawnInterval) {
                    spawnDescentEntity();
                    descentSpawnTimer = 0;
                }
            }

            // Petites éclaboussures continues tant que Clara saute de joie dans les vagues !
            if (duneState.phase === FERRET_PHASES.SPLASHDOWN) {
                splashPulseTimer += dt;
                if (splashPulseTimer >= 0.34) {
                    splashPulseTimer = 0;
                    addWaterSplash(
                        player.x + (Math.random() - 0.5) * 18,
                        player.y + 16,
                        15,
                        0.68
                    );
                }
            }
        }

        // Mise à jour et dessin des ondes concentriques sur l'eau
        for (let i = waterRipples.length - 1; i >= 0; i--) {
            const r = waterRipples[i];
            r.radius += r.speed * dt;
            r.life -= dt * 0.65;
            if (r.life <= 0) {
                waterRipples.splice(i, 1);
            }
        }
        drawWaterRipples(ctx, waterRipples);

        ctx.save();
        if (screenShake > 0) {
            const dx = (Math.random() - 0.5) * screenShake;
            const dy = (Math.random() - 0.5) * screenShake;
            ctx.translate(dx, dy);
            screenShake = Math.max(0, screenShake - dt * 28);
        }

        for (let i = obstacles.length - 1; i >= 0; i--) {
            const obs = obstacles[i];
            if (isRunning) {
                let obsScrollMult = 1.0;
                if (duneState.phase === FERRET_PHASES.ASCENT) {
                    obsScrollMult = bikeTimeLeft > 0 && obs.kind !== 'white_bike'
                        ? 1.35
                        : (isOffTrack ? 0.15 : 1.0);
                } else if (duneState.phase === FERRET_PHASES.DESCENT) {
                    obsScrollMult = duneState.slideBoostTimer > 0
                        ? (isHard ? 1.24 : 1.16)
                        : (duneState.stumbleTimer > 0 ? 0.52 : (isHard ? 1.04 : 0.86));
                }
                obs.progress += obs.speed * dt * obsScrollMult;

                if (obs.kind === 'grandma') {
                    obs.wobblePhase += dt * (isHard ? 13 : 10);
                    if (obs.progress >= (isHard ? 0.16 : 0.22) && !obs.hasTurnedHead) {
                        obs.hasTurnedHead = true;
                    }
                    if (obs.hasTurnedHead) {
                        obs.lane += obs.lookDir * diff.grandmaTurnRate * dt + Math.sin(obs.wobblePhase) * (isHard ? 0.36 : 0.25) * dt;
                        obs.lane = clamp(obs.lane, -0.92, 0.92);
                    }
                } else if (obs.kind === 'white_bike') {
                    obs.weavePhase += dt * diff.whiteBikeWeaveFreq;
                    obs.lane = obs.baseLane + Math.sin(obs.weavePhase) * 0.46;
                } else if (obs.kind === 'crab') {
                    obs.scuttlePhase += dt * (isHard ? 7.5 : 5.5);
                    obs.lane += obs.scuttleDir * diff.crabScuttleSpeed * dt;
                    if (obs.lane > 0.82 || obs.lane < -0.82) {
                        obs.scuttleDir *= -1;
                        obs.lane = clamp(obs.lane, -0.82, 0.82);
                    }
                }
            }

            if (obs.progress <= 0.01) {
                continue;
            }
            const p = Math.pow(obs.progress, 1.55);
            const oy = geom.crestY + p * geom.pathHeight;

            // Ne pas dessiner les objets terrestres au-dessus de la ligne d'eau quand le rivage avance
            if (duneState.phase === FERRET_PHASES.DESCENT && geom.shoreT > 0.05 && oy < geom.shorelineY + 8) {
                continue;
            }

            const currentW = geom.pathTopW + p * (geom.pathBotW - geom.pathTopW);
            const pathCenterX = geom.sunX + getPathCurveOffset(p);
            const laneSpread = duneState.phase === FERRET_PHASES.DESCENT ? 0.42 : 0.44;
            const ox = pathCenterX + obs.lane * (currentW * laneSpread);
            const scale = 0.38 + p * 0.85;
            const radius = (obs.kind === 'grandma' ? 23 : 20) * scale;

            let hit = false;

            if (obs.kind === 'wooden_barrier') {
                const barrierLeftX = pathCenterX + obs.laneStart * (currentW * 0.48);
                const barrierRightX = pathCenterX + obs.laneEnd * (currentW * 0.48);
                drawWoodenBarrier(barrierLeftX, barrierRightX, oy, scale);

                if (
                    isRunning &&
                    Math.abs(oy - player.y) < 16 * scale + 8 &&
                    player.x >= barrierLeftX - 10 &&
                    player.x <= barrierRightX + 10
                ) {
                    hit = true;
                }
            } else if (obs.kind === 'driftwood') {
                const woodLeftX = pathCenterX + obs.laneStart * (currentW * 0.45);
                const woodRightX = pathCenterX + obs.laneEnd * (currentW * 0.45);
                drawDriftwoodLog(ctx, woodLeftX, woodRightX, oy, scale);

                if (
                    isRunning &&
                    Math.abs(oy - player.y) < 15 * scale + 8 &&
                    player.x >= woodLeftX - 8 &&
                    player.x <= woodRightX + 8
                ) {
                    hit = true;
                }
            } else if (obs.kind === 'sand_slide') {
                drawSandSlideBoost(ctx, ox, oy, scale, worldScroll);
                if (isRunning && Math.hypot(ox - player.x, oy - player.y) < 30 * scale + 16) {
                    hit = true;
                }
            } else if (obs.kind === 'seashell') {
                drawSeashellPickup(ctx, ox, oy, scale, worldScroll);
                if (isRunning && Math.hypot(ox - player.x, oy - player.y) < 22 * scale + 16) {
                    hit = true;
                }
            } else if (obs.kind === 'crab') {
                drawBeachCrab(ctx, ox, oy, scale, obs);
                if (isRunning && Math.hypot(ox - player.x, oy - player.y) < 18 * scale + 14) {
                    hit = true;
                }
            } else if (obs.kind === 'white_bike') {
                drawWhiteBikePickup(ox, oy, scale);
                if (isRunning && Math.hypot(ox - player.x, oy - player.y) < radius + 16) {
                    hit = true;
                }
            } else if (obs.kind === 'grandma') {
                drawGrandmaCyclist(ox, oy, scale, obs);
                if (isRunning && Math.hypot(ox - player.x, oy - player.y) < radius + 15) {
                    hit = true;
                }
            } else {
                ctx.fillStyle = 'rgba(28, 27, 25, 0.18)';
                ctx.beginPath();
                ctx.ellipse(ox, oy + radius * 0.75, radius * 0.9, radius * 0.35, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = obs.bonus ? 'rgba(255, 243, 210, 0.92)' : 'rgba(255, 255, 255, 0.88)';
                ctx.strokeStyle = obs.color;
                ctx.lineWidth = 2 * scale;
                ctx.beginPath();
                ctx.arc(ox, oy, radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.font = `${Math.round(22 * scale)}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(obs.emoji, ox, oy + 1);

                if (isRunning && Math.hypot(ox - player.x, oy - player.y) < radius + 15) {
                    hit = true;
                }
            }

            if (hit) {
                if (obs.kind === 'white_bike') {
                    bikeTimeLeft = diff.bikeDurationSec;
                    playFerretSfx('boost');
                    addParticles(ox, oy, '#FFFFFF', 24);
                    addParticles(ox, oy, '#FFE099', 16);
                    popups.push({
                        x: ox,
                        y: oy - 18,
                        text: obs.label,
                        bonus: true,
                        life: 1.25
                    });
                } else if (obs.kind === 'sand_slide') {
                    duneState.slideBoostTimer = diff.descentBoostDurationSec;
                    duneState.descentProgress = clamp(duneState.descentProgress + (isHard ? 5 : 7), 0, 99.5);
                    playFerretSfx('boost');
                    addParticles(ox, oy, '#FFE099', 20, 120);
                    popups.push({
                        x: player.x,
                        y: oy - 20,
                        text: obs.label,
                        bonus: true,
                        life: 1.1
                    });
                } else if (obs.kind === 'seashell') {
                    duneState.shellsCollected += 1;
                    duneState.descentProgress = clamp(duneState.descentProgress + (isHard ? 4 : 6), 0, 99.5);
                    playFerretSfx('shell');
                    addParticles(ox, oy, '#FFF4D6', 18, 80);
                    addParticles(ox, oy, '#FAD2B4', 10, 80);
                    popups.push({
                        x: player.x,
                        y: oy - 20,
                        text: obs.label,
                        bonus: true,
                        life: 1.05
                    });
                } else if (obs.kind === 'driftwood' || obs.kind === 'crab') {
                    if (duneState.slideBoostTimer > 0) {
                        // Pendant une glissade dorée, Clara saute par-dessus sans perdre de cœur !
                        addParticles(ox, oy, '#FFE099', 14, 120);
                        popups.push({
                            x: player.x,
                            y: oy - 16,
                            text: '⚡ Saut de glissade !',
                            bonus: true,
                            life: 0.9
                        });
                    } else {
                        duneState.lives = Math.max(0, duneState.lives - 1);
                        duneState.stumbleTimer = diff.descentStumbleDurationSec;
                        screenShake = 11;
                        playFerretSfx('hit');
                        addParticles(player.x, oy, '#9E2A2B', 12, 90);
                        addParticles(player.x, oy, '#DEC3A1', 12, 120);
                        popups.push({
                            x: player.x,
                            y: oy - 18,
                            text: obs.label,
                            bonus: false,
                            life: 1.05
                        });
                    }
                } else if (bikeTimeLeft > 0 && !obs.bonus) {
                    addParticles(ox, oy, '#FFFFFF', 16);
                    popups.push({
                        x: player.x,
                        y: oy - 15,
                        text: '🚲 Obstacle franchi !',
                        bonus: true,
                        life: 0.85
                    });
                } else {
                    duneState.altitude = clamp(duneState.altitude + (obs.penalty || 0), 0, 100);

                    popups.push({
                        x: player.x,
                        y: oy - 18,
                        text: obs.label,
                        bonus: obs.bonus,
                        life: 1.05
                    });

                    if (obs.bonus) {
                        playFerretSfx('shell');
                        addParticles(ox, oy, '#FFD166', 16);
                    } else {
                        duneState.lives = Math.max(0, duneState.lives - 1);
                        screenShake = 13;
                        playFerretSfx('hit');
                        addParticles(player.x, oy, '#9E2A2B', 14);
                        addParticles(player.x, oy, '#D4A373', 10);
                    }
                }

                obstacles.splice(i, 1);

                if (isRunning && duneState.lives <= 0) {
                    finishGame(false, 'lives');
                }
                continue;
            }

            if (oy > height + 50) {
                obstacles.splice(i, 1);
            }
        }

        drawPlayer(dt, isOffTrack);

        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            if (pt.gravity) {
                pt.vy += pt.gravity * dt;
            }
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.life -= dt * (pt.decay || 1.4);
            if (pt.life <= 0) {
                particles.splice(i, 1);
                continue;
            }
            ctx.fillStyle = pt.color;
            ctx.globalAlpha = Math.max(0, pt.life);
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        for (let i = popups.length - 1; i >= 0; i--) {
            const pop = popups[i];
            pop.y -= dt * 42;
            pop.life -= dt * 0.95;
            if (pop.life <= 0) {
                popups.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = Math.max(0, pop.life);
            ctx.font = '600 13px Plus Jakarta Sans, sans-serif';
            const textW = ctx.measureText(pop.text).width;
            ctx.fillStyle = pop.bonus ? '#1E352B' : '#9E2A2B';
            ctx.beginPath();
            ctx.roundRect(pop.x - textW / 2 - 10, pop.y - 13, textW + 20, 26, 99);
            ctx.fill();

            ctx.fillStyle = '#FAF8F5';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(pop.text, pop.x, pop.y);
            ctx.restore();
        }

        // Bannière douce pendant le passage de la crête
        if (duneState.phase === FERRET_PHASES.CREST) {
            drawCrestBanner(ctx, width, height, UI_TEXTS.FERRET_GAME.CREST_BANNER, duneState.crestProgress);
        }

        ctx.restore(); // Fin du screenShake
        ctx.restore(); // Fin du cameraBankTilt

        syncHudForPhase();

        animId = requestAnimationFrame(loop);
    }

    // Exposition test non visible pour la vérification automatisée de chaque phase du parcours
    fsOverlay.__ferretController = {
        getState: () => ({ ...duneState, isRunning }),
        jumpToPhase: (targetPhase) => {
            countdownTimeouts.forEach(clearTimeout);
            if (countdownEl) countdownEl.classList.remove('active');
            fsEndCard.classList.remove('visible');
            fsEndTitle.textContent = '';
            fsEndDesc.textContent = '';
            isRunning = true;
            duneState.lives = diff.maxLives;
            obstacles.length = 0;
            if (targetPhase === 'crest') {
                duneState.phase = FERRET_PHASES.ASCENT;
                duneState.altitude = 99.8;
            } else if (targetPhase === 'descent') {
                duneState.phase = FERRET_PHASES.DESCENT;
                duneState.altitude = 100;
                duneState.slopePitch = 1;
                duneState.descentProgress = 58;
                duneState.timeLeft = isHard ? 16 : 24;
                spawnDescentEntity();
                spawnDescentEntity();
            } else if (targetPhase === 'splash') {
                duneState.phase = FERRET_PHASES.DESCENT;
                duneState.altitude = 100;
                duneState.slopePitch = 1;
                duneState.descentProgress = 99.6;
                duneState.timeLeft = isHard ? 12 : 18;
            }
        }
    };

    animId = requestAnimationFrame(loop);

    setActiveGameCleanup(() => {
        isRunning = false;
        cancelAnimationFrame(animId);
        countdownTimeouts.forEach(clearTimeout);
        clearTimeout(descentHintHideTimeout);
        delete fsOverlay.__ferretController;
        if (countdownEl) {
            countdownEl.classList.remove('active');
        }
        canvas.removeEventListener('touchstart', onTouchStart);
        canvas.removeEventListener('touchmove', onTouchMove);
        canvas.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', resizeCanvas);
    });
}
