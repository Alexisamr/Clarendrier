/**
 * ============================================================================
 * LOGIQUE PURE — ASCENSION PUIS DESCENTE DE LA DUNE DU CAP FERRET (JOUR 5)
 * - Machine d'états : ascent -> crest -> descent -> splashdown -> won
 * - Calculs de géométrie d'inclinaison du terrain et d'approche de l'océan
 * - Règles de vitesse, boost de glissade sur sable et transitions propres
 * ============================================================================
 */

export const FERRET_PHASES = Object.freeze({
    ASCENT: 'ascent',
    CREST: 'crest',
    DESCENT: 'descent',
    SPLASHDOWN: 'splashdown',
    WON: 'won',
    LOST: 'lost'
});

export const FERRET_DIFFICULTIES = Object.freeze({
    NORMAL: 'normal',
    HARD: 'hard'
});

export const FERRET_DUNE_CONFIG = Object.freeze({
    TOTAL_ASCENT_TIME_SEC: 45,
    DESCENT_BONUS_TIME_SEC: 25,
    MAX_LIVES: 3,
    CREST_DURATION_SEC: 2.5,
    SPLASH_DURATION_SEC: 2.6,
    DESCENT_BASE_SPEED: 4.4, // ~22.7s en croisière tranquille, ~16-18s avec bonus doux
    DESCENT_BOOST_MULT: 1.45,
    DESCENT_STUMBLE_MULT: 0.58,
    DESCENT_BOOST_DURATION_SEC: 2.0,
    DESCENT_STUMBLE_DURATION_SEC: 0.75,
    DESCENT_SPAWN_STOP_PCT: 83,
    SHORELINE_APPEAR_PCT: 48
});

const NORMAL_DIFFICULTY_SETTINGS = Object.freeze({
    difficulty: FERRET_DIFFICULTIES.NORMAL,
    maxLives: FERRET_DUNE_CONFIG.MAX_LIVES,
    totalAscentTimeSec: FERRET_DUNE_CONFIG.TOTAL_ASCENT_TIME_SEC,
    descentBonusTimeSec: FERRET_DUNE_CONFIG.DESCENT_BONUS_TIME_SEC,
    healAtCrest: true,
    normalClimbSpeed: 2.5,
    bikeClimbSpeed: 5.2,
    offTrackClimbSpeed: 0.08,
    bikeDurationSec: 4.5,
    whiteBikeCount: 2,
    whiteBikeFirstTimeSec: 11.0,
    whiteBikeSecondTimeSec: 26.5,
    whiteBikeSpeed: 0.54,
    whiteBikeWeaveFreq: 5.0,
    obstacleSpawnInterval: 0.80,
    obstacleSpeedMult: 1.0,
    grandmaSpawnInterval: 3.8,
    grandmaSpeed: 0.31,
    grandmaTurnRate: 0.92,
    pathTopRatio: 0.21,
    pathBotRatio: 0.74,
    curveAmpRatio: 0.12,
    curveMaxPx: 58,
    curveFreq: 1.05,
    offTrackThresholdRatio: 0.44,
    descentBaseSpeed: FERRET_DUNE_CONFIG.DESCENT_BASE_SPEED,
    descentBoostMult: FERRET_DUNE_CONFIG.DESCENT_BOOST_MULT,
    descentStumbleMult: FERRET_DUNE_CONFIG.DESCENT_STUMBLE_MULT,
    descentBoostDurationSec: FERRET_DUNE_CONFIG.DESCENT_BOOST_DURATION_SEC,
    descentStumbleDurationSec: FERRET_DUNE_CONFIG.DESCENT_STUMBLE_DURATION_SEC,
    descentSpawnInterval: 1.08,
    descentSpeedMult: 1.0,
    crabScuttleSpeed: 0.32,
    descentSpawnStopPct: FERRET_DUNE_CONFIG.DESCENT_SPAWN_STOP_PCT
});

const HARD_DIFFICULTY_SETTINGS = Object.freeze({
    difficulty: FERRET_DIFFICULTIES.HARD,
    maxLives: 2,
    totalAscentTimeSec: 34,
    descentBonusTimeSec: 16,
    healAtCrest: false,
    normalClimbSpeed: 2.28,
    bikeClimbSpeed: 4.55,
    offTrackClimbSpeed: 0.02,
    bikeDurationSec: 2.8,
    whiteBikeCount: 1,
    whiteBikeFirstTimeSec: 13.0,
    whiteBikeSecondTimeSec: 999,
    whiteBikeSpeed: 0.66,
    whiteBikeWeaveFreq: 7.4,
    obstacleSpawnInterval: 0.44,
    obstacleSpeedMult: 1.44,
    grandmaSpawnInterval: 2.05,
    grandmaSpeed: 0.45,
    grandmaTurnRate: 1.48,
    pathTopRatio: 0.165,
    pathBotRatio: 0.56,
    curveAmpRatio: 0.175,
    curveMaxPx: 86,
    curveFreq: 1.45,
    offTrackThresholdRatio: 0.41,
    descentBaseSpeed: 5.05,
    descentBoostMult: 1.38,
    descentStumbleMult: 0.38,
    descentBoostDurationSec: 1.35,
    descentStumbleDurationSec: 1.15,
    descentSpawnInterval: 0.52,
    descentSpeedMult: 1.36,
    crabScuttleSpeed: 0.74,
    descentSpawnStopPct: 90
});

/**
 * Retourne les paramètres complets selon la difficulté ('normal' ou 'hard').
 */
export function getDuneDifficultySettings(difficulty = FERRET_DIFFICULTIES.NORMAL) {
    return difficulty === FERRET_DIFFICULTIES.HARD
        ? HARD_DIFFICULTY_SETTINGS
        : NORMAL_DIFFICULTY_SETTINGS;
}

function clampVal(v, min, max) {
    return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0, edge1, x) {
    const t = clampVal((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}

/**
 * Crée l'état initial complet d'une partie Cap Ferret (Ascension + Descente).
 */
export function createInitialDuneState(difficulty = FERRET_DIFFICULTIES.NORMAL) {
    const settings = getDuneDifficultySettings(difficulty);
    return {
        difficulty: settings.difficulty,
        maxLives: settings.maxLives,
        phase: FERRET_PHASES.ASCENT,
        altitude: 0,           // 0 -> 100 (Ascension)
        crestProgress: 0,      // 0 -> 1 (Bascule de la crête vers l'océan)
        descentProgress: 0,    // 0 -> 100 (Descente vers le bord de l'eau)
        splashTimer: 0,        // 0 -> SPLASH_DURATION_SEC
        slopePitch: 0,         // 0 (montée) -> 1 (pente descendante face à l'océan)
        slideBoostTimer: 0,    // Boost de glissade sur sable doré
        stumbleTimer: 0,       // Ralentissement court après un obstacle en descente
        lives: settings.maxLives,
        timeLeft: settings.totalAscentTimeSec,
        shellsCollected: 0,
        lossReason: null
    };
}

/**
 * Calcule la progression du coucher de soleil doré/rose (sunsetT: 0..1)
 * ainsi que l'assombrissement nocturne uniquement si le temps est écoulé.
 * - Montée : fin d'après-midi lumineuse (0.04 -> 0.16)
 * - Crête : le soleil amorce sa descente vers l'océan (0.16 -> 0.36)
 * - Descente : beau coucher de soleil doré / rose jusqu'à l'horizon (0.36 -> 0.94)
 * - Plouf / Victoire : apogée du coucher de soleil doré / rose (0.94)
 */
export function computeSunsetState(state) {
    if (!state) return { sunsetT: 0.1, nightFade: 0 };

    if (state.phase === FERRET_PHASES.ASCENT) {
        const climbRatio = clampVal((state.altitude || 0) / 100, 0, 1);
        return {
            sunsetT: 0.04 + climbRatio * 0.12,
            nightFade: 0
        };
    }

    if (state.phase === FERRET_PHASES.CREST) {
        const c = smoothstep(0, 1, clampVal(state.crestProgress || 0, 0, 1));
        return {
            sunsetT: 0.16 + c * 0.20,
            nightFade: 0
        };
    }

    if (state.phase === FERRET_PHASES.DESCENT) {
        const d = clampVal((state.descentProgress || 0) / 100, 0, 1);
        return {
            sunsetT: 0.36 + smoothstep(0, 1, d) * 0.58,
            nightFade: 0
        };
    }

    if (state.phase === FERRET_PHASES.SPLASHDOWN || state.phase === FERRET_PHASES.WON) {
        return {
            sunsetT: 0.94,
            nightFade: 0
        };
    }

    // Phase LOST
    if (state.lossReason === 'time') {
        return { sunsetT: 1.0, nightFade: 1.0 };
    }
    const d = clampVal((state.descentProgress || 0) / 100, 0, 1);
    const pitch = clampVal(state.slopePitch || 0, 0, 1);
    return {
        sunsetT: pitch > 0.2 ? (0.36 + d * 0.52) : 0.22,
        nightFade: 0
    };
}

/**
 * Calcule la vitesse instantanée et le facteur de défilement en phase de descente.
 */
export function computeDescentMotion(
    slideBoostTimer,
    stumbleTimer,
    difficulty = FERRET_DIFFICULTIES.NORMAL
) {
    const settings = getDuneDifficultySettings(difficulty);
    if (stumbleTimer > 0) {
        return {
            progressSpeed: settings.descentBaseSpeed * settings.descentStumbleMult,
            scrollFactor: difficulty === FERRET_DIFFICULTIES.HARD ? 0.52 : 0.62
        };
    }
    if (slideBoostTimer > 0) {
        return {
            progressSpeed: settings.descentBaseSpeed * settings.descentBoostMult,
            scrollFactor: difficulty === FERRET_DIFFICULTIES.HARD ? 1.65 : 1.55
        };
    }
    return {
        progressSpeed: settings.descentBaseSpeed,
        scrollFactor: difficulty === FERRET_DIFFICULTIES.HARD ? 1.15 : 1.02
    };
}

/**
 * Indique si de nouveaux obstacles/bonus peuvent encore apparaître en descente.
 * On coupe les spawns à l'approche du rivage pour laisser un sprint final pur vers l'eau.
 */
export function shouldSpawnDescentEntity(descentProgress, difficulty = FERRET_DIFFICULTIES.NORMAL) {
    const settings = getDuneDifficultySettings(difficulty);
    return descentProgress < settings.descentSpawnStopPct;
}

/**
 * Calcule la géométrie dynamique du ciel, de la crête, de la pente et du rivage océanique.
 * - En montée (slopePitch = 0) : horizon à 34%, crête à 40%.
 * - En descente (slopePitch = 1) : horizon remonte à 16% (effet d'inclinaison du terrain vers la mer),
 *   et le rivage avance progressivement du haut de la pente jusqu'aux pieds de Clara (81%) !
 */
export function computeDuneGeometry(
    width,
    height,
    slopePitch,
    descentProgress,
    playerYRatio = 0.81,
    difficulty = FERRET_DIFFICULTIES.NORMAL
) {
    const settings = getDuneDifficultySettings(difficulty);
    const pitch = clampVal(slopePitch, 0, 1);
    const horizonY = height * (0.34 - pitch * 0.175); // 0.34 -> 0.165
    const baseOceanBand = height * (0.06 + pitch * 0.145); // bande d'océan qui s'élargit au sommet
    const crestY = horizonY + baseOceanBand;

    const playerY = height * playerYRatio;
    const shoreStartPct = FERRET_DUNE_CONFIG.SHORELINE_APPEAR_PCT;
    const shoreT = clampVal((descentProgress - shoreStartPct) / (100 - shoreStartPct), 0, 1);
    // Courbe accélérée en perspective : le rivage grossit de plus en plus vite en s'approchant
    const shoreEase = Math.pow(shoreT, 1.45);
    const shorelineY = crestY + shoreEase * (playerY - crestY + 18);

    // En descente, le chemin en sable s'élargit pour couvrir toute la face de la dune
    const targetDescentTopRatio = 0.56;
    const targetDescentBotRatio = 1.12;
    const pathTopW = width * (settings.pathTopRatio + pitch * (targetDescentTopRatio - settings.pathTopRatio));
    const pathBotW = width * (settings.pathBotRatio + pitch * (targetDescentBotRatio - settings.pathBotRatio));
    const pathHeight = Math.max(1, height - crestY);

    return {
        horizonY,
        crestY,
        shorelineY,
        shoreT,
        oceanVisibleHeight: Math.max(0, shorelineY - horizonY),
        pathTopW,
        pathBotW,
        pathHeight,
        sunX: width * 0.5,
        playerY
    };
}

/**
 * Fait avancer la machine d'états d'un pas dt et retourne les événements de transition déclenchés.
 */
export function stepDunePhase(state, dt, { ascentClimbSpeed = 0 } = {}) {
    const settings = getDuneDifficultySettings(state.difficulty);
    const events = {
        justEnteredCrest: false,
        justEnteredDescent: false,
        justEnteredSplash: false,
        justFinishedWin: false,
        justLost: false,
        lossReason: null,
        healedHeart: false,
        descentBonusSec: settings.descentBonusTimeSec
    };

    if (state.phase === FERRET_PHASES.WON || state.phase === FERRET_PHASES.LOST) {
        return events;
    }

    if (state.phase === FERRET_PHASES.ASCENT) {
        state.timeLeft = Math.max(0, state.timeLeft - dt);
        state.altitude = clampVal(state.altitude + dt * ascentClimbSpeed, 0, 100);

        if (state.altitude >= 100) {
            state.phase = FERRET_PHASES.CREST;
            state.crestProgress = 0;
            state.timeLeft += settings.descentBonusTimeSec;
            if (settings.healAtCrest && state.lives < settings.maxLives) {
                state.lives = Math.min(settings.maxLives, state.lives + 1);
                events.healedHeart = true;
            }
            events.justEnteredCrest = true;
            return events;
        }

        if (state.timeLeft <= 0) {
            state.phase = FERRET_PHASES.LOST;
            state.lossReason = 'time';
            events.justLost = true;
            events.lossReason = 'time';
        }
        return events;
    }

    if (state.phase === FERRET_PHASES.CREST) {
        state.crestProgress = clampVal(
            state.crestProgress + dt / FERRET_DUNE_CONFIG.CREST_DURATION_SEC,
            0,
            1
        );
        state.slopePitch = smoothstep(0, 1, state.crestProgress);

        if (state.crestProgress >= 1) {
            state.phase = FERRET_PHASES.DESCENT;
            state.slopePitch = 1;
            state.descentProgress = 0;
            events.justEnteredDescent = true;
        }
        return events;
    }

    if (state.phase === FERRET_PHASES.DESCENT) {
        state.timeLeft = Math.max(0, state.timeLeft - dt);
        if (state.slideBoostTimer > 0) {
            state.slideBoostTimer = Math.max(0, state.slideBoostTimer - dt);
        }
        if (state.stumbleTimer > 0) {
            state.stumbleTimer = Math.max(0, state.stumbleTimer - dt);
        }

        const { progressSpeed } = computeDescentMotion(
            state.slideBoostTimer,
            state.stumbleTimer,
            state.difficulty
        );
        state.descentProgress = clampVal(state.descentProgress + dt * progressSpeed, 0, 100);

        if (state.descentProgress >= 100) {
            state.phase = FERRET_PHASES.SPLASHDOWN;
            state.splashTimer = 0;
            state.slideBoostTimer = 0;
            state.stumbleTimer = 0;
            events.justEnteredSplash = true;
            return events;
        }

        if (state.timeLeft <= 0) {
            state.phase = FERRET_PHASES.LOST;
            state.lossReason = 'time';
            events.justLost = true;
            events.lossReason = 'time';
        }
        return events;
    }

    if (state.phase === FERRET_PHASES.SPLASHDOWN) {
        state.splashTimer += dt;
        if (state.splashTimer >= FERRET_DUNE_CONFIG.SPLASH_DURATION_SEC) {
            state.phase = FERRET_PHASES.WON;
            events.justFinishedWin = true;
        }
        return events;
    }

    return events;
}
