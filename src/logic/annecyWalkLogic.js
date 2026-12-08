/**
 * ============================================================================
 * LOGIQUE PURE & TIMELINE — BALADE À VIEIL ANNECY AU COUCHER DU SOLEIL (~47s)
 * ============================================================================
 * Aucune dépendance DOM / Three.js : 100 % testable unitairement avec node:test.
 * Déroulé calme à allure de promenade constante (~1.35 m/s, sans coups d'accélération) :
 *   1. Intérieur maison (x=-8.75 -> -5.35, z=5.5) : la porte s'ouvre face au canal (+X)
 *      révélant le Thiou et les maisons colorées de la rive d'en face.
 *   2. Avancée douce vers le garde-corps, léger penchement vers l'eau scintillante
 *      et les canards qui passent juste en dessous (7.5s -> 10.8s).
 *   3. Relèvement doux et virage à 90° vers la gauche (-Z) pour reprendre l'axe
 *      de la ruelle pavée le long du canal à vitesse de marche tranquille et régulière.
 *   4. Entrée sous l'arcade voûtée (arches préservées à droite) : ralentissement doux
 *      et regard tourné vers la gauche pour admirer le petit restaurant typique savoyard.
 *   5. Traversée tranquille du pont de pierre puis arrêt face au Palais de l'Isle.
 */

export const ANNECY_TIMELINE = {
    TOTAL_DURATION: 62.2,
    FADE_IN_END: 0.80,
    DOOR_OPEN_START: 1.15,
    DOOR_OPEN_END: 3.60,
    THRESHOLD_CROSS_START: 3.10,
    THRESHOLD_CROSS_END: 5.30,
    DAZZLE_PEAK: 4.30,
    DUCK_GAZE_START: 7.90,
    DUCK_GAZE_END: 11.30,
    PHASE_2_START: 4.80,
    PHASE_3_START: 23.30,
    RESTAURANT_GAZE_START: 25.50,
    RESTAURANT_GAZE_END: 30.10,
    PHASE_4_START: 42.30,
    MESSAGE_FADE_IN_START: 43.00,
    MESSAGE_FADE_IN_END: 44.80,
    CAT_APPEAR_START: 45.20,
    CAT_APPEAR_END: 47.00,
    CAT_STRETCH_START: 47.40,
    CAT_STRETCH_END: 50.40,
    CAT_HEAD_TURN_START: 50.20,
    CAT_HEAD_TURN_END: 52.40,
    FADE_OUT_START: 59.80,
    FADE_OUT_END: 62.00,
    AUDIO_FADE_OUT_DURATION: 5.00,
    AUDIO_FADE_OUT_START: 57.20,
    PASS_THROUGH_AT: 60.90,
    STEP_CADENCE_HZ: 1.24
};

function clampVal(v, min, max) {
    return Math.min(max, Math.max(min, v));
}

export function smoothstep(edge0, edge1, x) {
    const span = Math.max(0.0001, edge1 - edge0);
    const t = clampVal((x - edge0) / span, 0, 1);
    return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
    return a + (b - a) * t;
}

/**
 * Précalcule les tangentes PCHIP (Piecewise Cubic Hermite Interpolating Polynomial)
 * en fonction du temps réel `t` : garantit une courbe C¹ parfaitement fluide sans
 * aucun pic de vitesse ni rebond entre segments de durées différentes.
 */
function buildPchipTangents(times, values) {
    const n = values.length;
    const tangents = new Array(n).fill(0);
    if (n < 2) return tangents;

    const h = new Array(n - 1);
    const delta = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
        h[i] = Math.max(0.0001, times[i + 1] - times[i]);
        delta[i] = (values[i + 1] - values[i]) / h[i];
    }

    if (n === 2) {
        tangents[0] = delta[0];
        tangents[1] = delta[0];
        return tangents;
    }

    for (let i = 1; i < n - 1; i++) {
        const dPrev = delta[i - 1];
        const dNext = delta[i];
        if (dPrev === 0 || dNext === 0 || (dPrev > 0) !== (dNext > 0)) {
            tangents[i] = 0;
        } else {
            const w1 = 2 * h[i] + h[i - 1];
            const w2 = h[i] + 2 * h[i - 1];
            tangents[i] = (w1 + w2) / (w1 / dPrev + w2 / dNext);
        }
    }

    // Extrémités douces (démarrage calme et arrêt posé sans à-coup)
    tangents[0] = delta[0] * 0.5;
    tangents[n - 1] = 0;
    return tangents;
}

function createVec3PchipSampler(waypoints, key) {
    const times = waypoints.map((w) => w.t);
    const xs = waypoints.map((w) => w[key][0]);
    const ys = waypoints.map((w) => w[key][1]);
    const zs = waypoints.map((w) => w[key][2]);

    const tx = buildPchipTangents(times, xs);
    const ty = buildPchipTangents(times, ys);
    const tz = buildPchipTangents(times, zs);

    const evalAxis = (vals, tans, segIdx, h, s) => {
        const s2 = s * s;
        const s3 = s2 * s;
        const h00 = 2 * s3 - 3 * s2 + 1;
        const h10 = s3 - 2 * s2 + s;
        const h01 = -2 * s3 + 3 * s2;
        const h11 = s3 - s2;
        return (
            h00 * vals[segIdx] +
            h10 * h * tans[segIdx] +
            h01 * vals[segIdx + 1] +
            h11 * h * tans[segIdx + 1]
        );
    };

    return function sampleAt(t) {
        const clampedT = clampVal(t, times[0], times[times.length - 1]);
        let segIdx = 0;
        while (segIdx < times.length - 2 && clampedT > times[segIdx + 1]) {
            segIdx += 1;
        }
        const h = Math.max(0.0001, times[segIdx + 1] - times[segIdx]);
        const s = clampVal((clampedT - times[segIdx]) / h, 0, 1);
        return {
            x: evalAxis(xs, tx, segIdx, h, s),
            y: evalAxis(ys, ty, segIdx, h, s),
            z: evalAxis(zs, tz, segIdx, h, s)
        };
    };
}

/**
 * Trajectoire 1ère personne complète à rythme constant et apaisé (~1.25–1.39 m/s) :
 * - Aucune accélération brusque sur toute la ruelle, l'arcade ou le pont
 * - Pause calme au bord de l'eau pour observer les canards
 * - Léger ralentissement naturel devant « L'Auberge du Thiou » sous l'arcade
 * - Arrêt posé tout en douceur face au Palais de l'Isle
 */
const WALK_STOP_TIME = 42.50;

const WAYPOINTS = [
    // Phase 1 : Intérieur maison, face à la porte en chêne orientée vers le canal (+X)
    { t: 0.0,  pos: [-8.75, 2.82, 5.50],  look: [-5.35, 2.52, 5.50] },
    { t: 2.4,  pos: [-7.25, 2.86, 5.50],  look: [3.50,  2.65, 5.45] },
    { t: 4.5,  pos: [-4.95, 2.90, 5.50],  look: [6.80,  2.78, 5.40] },

    // Phase 2a : Avancée tranquille vers le fleuve, freinage tout en douceur puis observation des canards
    { t: 6.7,  pos: [-2.45, 2.88, 5.50],  look: [4.20,  1.65, 5.30] },
    { t: 8.3,  pos: [-1.76, 2.74, 5.50],  look: [1.75,  0.14, 5.15] },
    { t: 11.1, pos: [-1.74, 2.75, 5.45],  look: [1.95,  0.16, 3.85] },

    // Phase 2b : Relèvement doux et virage à gauche (90°), puis promenade régulière (~1.38 m/s)
    { t: 12.8, pos: [-2.45, 2.90, 4.70],  look: [1.60,  2.45, -4.50] },
    { t: 15.1, pos: [-3.10, 2.90, 1.90],  look: [-0.65, 3.20, -18.0] },
    { t: 20.5, pos: [-3.18, 2.90, -5.60], look: [-0.70, 3.35, -28.0] },

    // Phase 3a : Entrée sous l'arcade (arches à droite) -> ralentissement doux & regard à gauche sur le petit resto
    { t: 24.7, pos: [-2.85, 2.90, -11.4], look: [-2.40, 3.05, -23.0] },
    { t: 26.8, pos: [-2.32, 2.86, -13.8], look: [-5.55, 2.86, -15.6] },
    { t: 29.2, pos: [-2.30, 2.86, -15.9], look: [-5.55, 2.80, -16.9] },
    { t: 31.9, pos: [-2.95, 2.90, -19.2], look: [-1.15, 3.30, -34.0] },

    // Phase 3b : Traversée calme du pont de pierre puis arrêt tout en douceur face au Palais de l'Isle
    { t: 34.2, pos: [-2.35, 3.18, -22.2], look: [0.05,  3.75, -41.0] },
    { t: 37.2, pos: [-0.65, 3.52, -26.0], look: [0.35,  4.15, -46.0] },
    { t: 40.3, pos: [0.95,  3.04, -30.1], look: [0.35,  5.25, -51.0] },
    { t: WALK_STOP_TIME, pos: [1.15, 2.95, -31.50], look: [0.35, 6.15, -54.0] }
];

const samplePosSpline = createVec3PchipSampler(WAYPOINTS, 'pos');
const sampleLookSpline = createVec3PchipSampler(WAYPOINTS, 'look');

function sampleTimelineVectors(elapsed) {
    const t = clampVal(elapsed, 0, ANNECY_TIMELINE.TOTAL_DURATION);
    const walkT = clampVal(t, 0, WALK_STOP_TIME);

    const pos = t >= WALK_STOP_TIME
        ? { x: 1.15, y: 2.95, z: -31.50 }
        : samplePosSpline(walkT);
    const look = sampleLookSpline(walkT);

    // Légère élévation contemplative du regard vers le ciel rose une fois arrêté
    if (t > WALK_STOP_TIME) {
        const settle = smoothstep(WALK_STOP_TIME, ANNECY_TIMELINE.TOTAL_DURATION, t);
        look.y += settle * 0.55;
    }

    return { pos, look };
}

/**
 * Calcule l'état complet d'une frame de l'animation Vieil Annecy à un instant `elapsed` (en secondes).
 */
/**
 * Enveloppe sonore pure & testable :
 * - Début intérieur calme (musique douce + légère atténuation intérieure)
 * - Dès que la porte est quasi terminée d'être ouverte (doorOpenProgress ~0.62 -> 1.0),
 *   la musique s'épanouit et l'ambiance douce (oiseaux + eau du canal) démarre réellement
 * - Long fondu de 5 secondes en fin d'animation jusqu'au silence total (0.0)
 */
export function computeAnnecyAudioEnvelope(rawElapsed, rawDoorOpenProgress) {
    const elapsed = clampVal(Number.isFinite(rawElapsed) ? rawElapsed : 0, 0, ANNECY_TIMELINE.TOTAL_DURATION);
    const doorOpenProgress = Number.isFinite(rawDoorOpenProgress)
        ? clampVal(rawDoorOpenProgress, 0, 1)
        : smoothstep(ANNECY_TIMELINE.DOOR_OPEN_START, ANNECY_TIMELINE.DOOR_OPEN_END, elapsed);

    const introRamp = smoothstep(0, 0.55, elapsed);
    const doorBloom = smoothstep(0.62, 1.0, doorOpenProgress);
    const endFade = 1 - smoothstep(
        ANNECY_TIMELINE.AUDIO_FADE_OUT_START,
        ANNECY_TIMELINE.TOTAL_DURATION,
        elapsed
    );

    const musicGain = clampVal(introRamp * lerp(0.10, 0.36, doorBloom) * endFade, 0, 1);
    const musicLowpassHz = lerp(1150, 20000, doorBloom);
    const outdoorAmbience = clampVal(doorBloom * endFade, 0, 1);

    const duckWaterBoost =
        smoothstep(6.8, 8.2, elapsed) *
        (1 - smoothstep(11.0, 12.6, elapsed));
    const waterGain = outdoorAmbience * lerp(0.052, 0.088, duckWaterBoost);
    const birdsGain = outdoorAmbience * 0.018;
    const birdsEnabled = outdoorAmbience > 0.35 && endFade > 0.05;

    return {
        musicGain,
        musicLowpassHz,
        outdoorAmbience,
        waterGain,
        birdsGain,
        birdsEnabled,
        endFade
    };
}

/**
 * Comportement naturel & testable du petit chat noir (cravate blanche sous le menton) :
 * - Déjà posé paisiblement sur le rebord fleuri dès le début de l'animation (zéro apparition en fondu)
 * - Mouvements subtils et réalistes d'un vrai chat assis :
 *   • pauses calmes entrecoupées de petits regards naturels (vers toi à ton arrivée, puis vers le canal & le Palais)
 *   • légères inclinaisons curieuses de la tête
 *   • clignements d'yeux félins lents et affectueux
 *   • mouvements d'oreilles indépendants et brefs frémissements aux sons lointains
 *   • base de la queue tranquille, bout de queue qui s'enroule / frémit par petites vagues paresseuses
 *   • respiration calme et imperceptible ajustement de posture (pattes avant solidement posées)
 */
export function computeAnnecyCatState(rawElapsed) {
    const elapsed = clampVal(Number.isFinite(rawElapsed) ? rawElapsed : 0, 0, ANNECY_TIMELINE.TOTAL_DURATION);

    // Helper : impulsion douce asymétrique (attaque fluide, maintien bref, relâchement lent)
    const smoothPulse = (startT, peakT, endT) => {
        if (elapsed <= startT || elapsed >= endT) return 0;
        if (elapsed < peakT) return smoothstep(startT, peakT, elapsed);
        return 1 - smoothstep(peakT, endT, elapsed);
    };

    // 1. Regards naturels avec vrais temps de pause (immobilité féline -> transition douce -> pause)
    const noticeArrival = smoothstep(41.2, 43.1, elapsed);   // Te remarque à ton arrivée au belvédère
    const turnToCanal = smoothstep(46.8, 49.0, elapsed);     // Se retourne calmement vers le canal & le Palais
    const glanceUpSky = smoothstep(53.4, 55.0, elapsed);     // Petit regard curieux vers les oiseaux / la tour
    const settleWater = smoothstep(56.4, 58.3, elapsed);     // Se repose sereinement face au canal

    let headYawRad = lerp(0.24, -0.14, noticeArrival);
    headYawRad = lerp(headYawRad, 0.36, turnToCanal);
    headYawRad = lerp(headYawRad, 0.16, glanceUpSky);
    headYawRad = lerp(headYawRad, 0.30, settleWater);
    // Micro-vie très discrète (pas d'oscillation pendulaire)
    headYawRad += Math.sin(elapsed * 0.42) * 0.012;

    // Légère élévation / inclinaison curieuse de la tête
    let headPitchRad = lerp(0.02, -0.045, noticeArrival);
    headPitchRad = lerp(headPitchRad, 0.015, turnToCanal);
    headPitchRad = lerp(headPitchRad, -0.075, glanceUpSky);
    headPitchRad = lerp(headPitchRad, 0.010, settleWater);
    headPitchRad += Math.sin(elapsed * 0.58 + 0.6) * 0.008;

    let headRollRad = lerp(0.0, 0.068, noticeArrival);
    headRollRad = lerp(headRollRad, -0.015, turnToCanal);
    headRollRad = lerp(headRollRad, -0.048, glanceUpSky);
    headRollRad = lerp(headRollRad, 0.012, settleWater);

    // 2. Clignements d'yeux félins lents et naturels (espacés irrégulièrement)
    const slowBlink = (centerT, halfDur) => {
        const d = Math.abs(elapsed - centerT);
        if (d >= halfDur) return 0;
        const u = 1 - d / halfDur;
        return u * u * (3 - 2 * u);
    };
    const blinkAmount = Math.max(
        slowBlink(39.4, 0.19),
        slowBlink(44.6, 0.28), // Clignement lent affectueux en te regardant
        slowBlink(50.8, 0.21),
        slowBlink(56.9, 0.26)
    );
    // Paupières très légèrement détendues dans la lumière dorée (regard apaisé)
    const relaxedSquint = 0.08 + 0.06 * noticeArrival * (1 - turnToCanal * 0.5);

    // 3. Mouvements d'oreilles indépendants (orientation calme + micro-frémissement félin)
    const bellListenA = smoothPulse(45.6, 46.05, 47.2);
    const bellListenB = smoothPulse(51.4, 51.82, 53.1);
    const earFlickR = smoothPulse(55.25, 55.38, 55.62); // Petit « twitch » vif d'une seule oreille
    const earListenLate = smoothPulse(58.4, 58.85, 60.0);

    const earSwivelLeft = bellListenB * 0.30 + earListenLate * 0.18 + bellListenA * 0.12;
    const earSwivelRight = -bellListenA * 0.24 - bellListenB * 0.12 - earFlickR * 0.34 - earListenLate * 0.10;
    const earTwitchRight = earFlickR;

    // 4. Queue féline naturelle : base très calme, bout de queue qui s'enroule par petites vagues paresseuses
    const tailCurlA = smoothPulse(43.2, 44.3, 46.2);
    const tailCurlB = smoothPulse(47.8, 49.1, 51.2);
    const tailCurlC = smoothPulse(52.8, 54.0, 56.1);
    const tailCurlD = smoothPulse(57.8, 59.0, 61.2);

    const tailBaseDrift = Math.sin(elapsed * 0.48) * 0.045 + (tailCurlB - tailCurlC) * 0.06;
    const tailWave = (tailCurlA * 0.16 - tailCurlB * 0.14 + tailCurlC * 0.15 - tailCurlD * 0.12)
        + Math.sin(elapsed * 0.72) * 0.035;
    const tailTipWave = (tailCurlA * 0.32 - tailCurlB * 0.28 + tailCurlC * 0.30 - tailCurlD * 0.24)
        + Math.sin(elapsed * 1.05 - 0.6) * 0.055;

    // 5. Micro-ajustement confortable de posture assise + respiration lente (~3.4s/cycle)
    const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.85);
    const postureShift = smoothPulse(46.5, 47.6, 49.4);

    return {
        visible: true,
        opacity: 1,
        canalGaze: turnToCanal,
        headYawRad,
        headPitchRad,
        headRollRad,
        blinkAmount,
        relaxedSquint,
        earSwivelLeft,
        earSwivelRight,
        earTwitchRight,
        tailBaseDrift,
        tailWave,
        tailTipWave,
        postureShift,
        breath
    };
}

export function computeAnnecyFrameState(rawElapsed) {
    const elapsed = clampVal(Number.isFinite(rawElapsed) ? rawElapsed : 0, 0, ANNECY_TIMELINE.TOTAL_DURATION);
    const progress = elapsed / ANNECY_TIMELINE.TOTAL_DURATION;

    // 1. Phase narrative
    let phase = 'indoor';
    if (elapsed >= ANNECY_TIMELINE.PHASE_4_START) {
        phase = 'finale';
    } else if (elapsed >= ANNECY_TIMELINE.PHASE_3_START) {
        phase = 'bridge_palais';
    } else if (elapsed >= ANNECY_TIMELINE.PHASE_2_START) {
        phase = 'canal_sunrise';
    }

    // 2. Trajectoire caméra + balancement de marche calme (se calme pendant l'observation des canards & du resto)
    const baseVecs = sampleTimelineVectors(elapsed);

    const duckPause =
        smoothstep(7.2, 8.2, elapsed) *
        (1 - smoothstep(11.0, 12.2, elapsed));
    const restaurantSlowdown =
        smoothstep(25.5, 26.7, elapsed) *
        (1 - smoothstep(29.1, 30.6, elapsed)) *
        0.55;

    const walkActivity =
        smoothstep(0.9, 2.2, elapsed) *
        (1 - smoothstep(40.4, 42.3, elapsed)) *
        (1 - duckPause * 0.92) *
        (1 - restaurantSlowdown);

    const stridePhase = elapsed * Math.PI * 2 * ANNECY_TIMELINE.STEP_CADENCE_HZ;
    const bobY = Math.abs(Math.sin(stridePhase)) * 0.028 * walkActivity;
    const swayX = Math.cos(stridePhase) * 0.014 * walkActivity;
    const rollZ = Math.cos(stridePhase) * 0.0036 * walkActivity;

    // Indice discret de pas pour synchroniser un bruit de pas doux sur les pavés (quand on marche dehors)
    const isSteppingOutside = elapsed >= 4.0 && elapsed <= 41.0 && duckPause < 0.45;
    const stepIndex = isSteppingOutside
        ? Math.floor(elapsed * ANNECY_TIMELINE.STEP_CADENCE_HZ * 2)
        : -1;

    // 3. Porte en bois qui s'ouvre vers l'extérieur (pivot gauche côté nord z=4.87 -> tourne vers +Y)
    const doorOpenProgress = smoothstep(
        ANNECY_TIMELINE.DOOR_OPEN_START,
        ANNECY_TIMELINE.DOOR_OPEN_END,
        elapsed
    );
    // Rotation en radians : +104 degrés (~1.815 rad) vers l'extérieur du quai, rabattue sur la gauche
    const doorAngleRad = doorOpenProgress * 1.815;

    // 4. Sortie directe de la porte sans halo lumineux / éblouissement superposé
    const thresholdDazzle = 0;

    // 5. Lumière de coucher de soleil rose, brume délicate qui s'éclaircit et extinction douce de quelques fenêtres
    const sunriseProgress = smoothstep(2.0, 34.0, elapsed);
    const sunElevationDeg = lerp(5.5, 19.5, sunriseProgress);
    const fogDensity = lerp(0.0102, 0.0062, smoothstep(4.5, 29.0, elapsed));
    const windowGlow = 1 - smoothstep(12.0, 32.0, elapsed);

    // 6. Opacités d'interface : fondu d'entrée, message final et fondu de sortie
    const introFadeIn = smoothstep(0, ANNECY_TIMELINE.FADE_IN_END, elapsed);
    const messageOpacity = smoothstep(
        ANNECY_TIMELINE.MESSAGE_FADE_IN_START,
        ANNECY_TIMELINE.MESSAGE_FADE_IN_END,
        elapsed
    ) * (1 - smoothstep(ANNECY_TIMELINE.FADE_OUT_START, ANNECY_TIMELINE.FADE_OUT_END - 0.15, elapsed));

    const fadeOutProgress = smoothstep(
        ANNECY_TIMELINE.FADE_OUT_START,
        ANNECY_TIMELINE.FADE_OUT_END,
        elapsed
    );
    const overlayOpacity = clampVal(introFadeIn * (1 - fadeOutProgress), 0, 1);

    // Voile rose-pêche doux pendant le fondu final vers le calendrier
    let finalVeilOpacity = 0;
    if (elapsed >= ANNECY_TIMELINE.FADE_OUT_START - 0.25) {
        const peak = ANNECY_TIMELINE.PASS_THROUGH_AT;
        if (elapsed <= peak) {
            finalVeilOpacity = smoothstep(ANNECY_TIMELINE.FADE_OUT_START - 0.25, peak, elapsed) * 0.56;
        } else {
            finalVeilOpacity = (1 - smoothstep(peak, ANNECY_TIMELINE.TOTAL_DURATION, elapsed)) * 0.56;
        }
    }

    const audioEnvelope = computeAnnecyAudioEnvelope(elapsed, doorOpenProgress);
    const catState = computeAnnecyCatState(elapsed);

    return {
        elapsed,
        progress,
        phase,
        cameraPosition: {
            x: baseVecs.pos.x + swayX,
            y: baseVecs.pos.y + bobY,
            z: baseVecs.pos.z
        },
        cameraLookAt: {
            x: baseVecs.look.x + swayX * 0.30,
            y: baseVecs.look.y + bobY * 0.40,
            z: baseVecs.look.z
        },
        cameraRollRad: rollZ,
        walkActivity,
        stepIndex,
        doorOpenProgress,
        doorAngleRad,
        thresholdDazzle,
        sunriseProgress,
        sunElevationDeg,
        fogDensity,
        windowGlow,
        audioEnvelope,
        catState,
        messageOpacity: clampVal(messageOpacity, 0, 1),
        overlayOpacity,
        finalVeilOpacity,
        isPassingThrough: elapsed >= ANNECY_TIMELINE.PASS_THROUGH_AT,
        isComplete: elapsed >= ANNECY_TIMELINE.TOTAL_DURATION
    };
}

/**
 * Calcule le FOV vertical adapté au portrait mobile pour conserver une largeur
 * panoramique lisible sur les ruelles d'Annecy sans couper les façades latérales.
 */
export function computeResponsiveFovDeg(aspect) {
    const safeAspect = Number.isFinite(aspect) && aspect > 0.1 ? aspect : 1;
    if (safeAspect >= 1) return 52;
    const targetHalfHorizRad = (22 * Math.PI) / 180;
    const vertFovRad = 2 * Math.atan(Math.tan(targetHalfHorizRad) / safeAspect);
    const vertFovDeg = (vertFovRad * 180) / Math.PI;
    return clampVal(vertFovDeg, 54, 72);
}

/**
 * Trajectoires PCHIP C¹ des 5 oiseaux du final face au Palais de l'Isle :
 * - À droite : couple de 2 cygnes blancs contournant gracieusement la proue vers le bras droit du Thiou
 * - À gauche : petite famille de 3 canards colverts (mâle, femelle & caneton) filant dans le bras gauche
 * Tous nagent bec strictement en avant (yawRad = Math.atan2(vx, vz)), sans jamais toucher les murs
 * du Palais ni se téléporter en fin d'animation.
 */
export const FINALE_WATERFOWL_SPECS = [
    {
        id: 'swan_right_lead',
        kind: 'swan',
        variant: 'swan',
        phase: 0.4,
        waypoints: [
            { t: 32.0, x: 1.75, z: -39.2 },
            { t: 42.5, x: 2.45, z: -43.8 },
            { t: 48.0, x: 3.55, z: -47.0 },
            { t: 54.5, x: 4.22, z: -51.4 },
            { t: 62.2, x: 4.18, z: -56.8 }
        ]
    },
    {
        id: 'swan_right_mate',
        kind: 'swan',
        variant: 'swan',
        phase: 2.1,
        waypoints: [
            { t: 32.0, x: 2.55, z: -38.1 },
            { t: 42.5, x: 3.25, z: -42.6 },
            { t: 48.5, x: 4.05, z: -46.0 },
            { t: 55.0, x: 4.46, z: -50.4 },
            { t: 62.2, x: 4.42, z: -55.6 }
        ]
    },
    {
        id: 'duck_left_drake',
        kind: 'duck',
        variant: 'drake',
        phase: 1.2,
        waypoints: [
            { t: 32.0, x: -2.05, z: -41.2 },
            { t: 42.5, x: -3.45, z: -47.2 },
            { t: 48.0, x: -3.62, z: -50.2 },
            { t: 54.5, x: -3.55, z: -53.8 },
            { t: 62.2, x: -3.42, z: -58.0 }
        ]
    },
    {
        id: 'duck_left_hen',
        kind: 'duck',
        variant: 'hen',
        phase: 2.8,
        waypoints: [
            { t: 32.0, x: -1.65, z: -40.2 },
            { t: 42.5, x: -3.22, z: -46.1 },
            { t: 48.5, x: -3.38, z: -49.2 },
            { t: 55.0, x: -3.32, z: -52.8 },
            { t: 62.2, x: -3.20, z: -56.9 }
        ]
    },
    {
        id: 'duck_left_duckling',
        kind: 'duck',
        variant: 'duckling',
        phase: 4.1,
        waypoints: [
            { t: 32.0, x: -2.18, z: -39.5 },
            { t: 42.5, x: -3.68, z: -45.4 },
            { t: 48.5, x: -3.82, z: -48.5 },
            { t: 55.0, x: -3.72, z: -52.0 },
            { t: 62.2, x: -3.56, z: -56.1 }
        ]
    }
];

function buildContinuousPchipTangents(times, values) {
    const n = values.length;
    const tangents = buildPchipTangents(times, values);
    if (n >= 2) {
        tangents[0] = (values[1] - values[0]) / Math.max(0.0001, times[1] - times[0]);
        tangents[n - 1] = (values[n - 1] - values[n - 2]) / Math.max(0.0001, times[n - 1] - times[n - 2]);
    }
    return tangents;
}

const FINALE_WATERFOWL_SAMPLERS = FINALE_WATERFOWL_SPECS.map((spec) => {
    const times = spec.waypoints.map((w) => w.t);
    const xs = spec.waypoints.map((w) => w.x);
    const zs = spec.waypoints.map((w) => w.z);
    const tx = buildContinuousPchipTangents(times, xs);
    const tz = buildContinuousPchipTangents(times, zs);

    const evalPosAndVel = (vals, tans, segIdx, h, s) => {
        const s2 = s * s;
        const s3 = s2 * s;
        const h00 = 2 * s3 - 3 * s2 + 1;
        const h10 = s3 - 2 * s2 + s;
        const h01 = -2 * s3 + 3 * s2;
        const h11 = s3 - s2;
        const pos =
            h00 * vals[segIdx] +
            h10 * h * tans[segIdx] +
            h01 * vals[segIdx + 1] +
            h11 * h * tans[segIdx + 1];

        const dh00 = 6 * s2 - 6 * s;
        const dh10 = 3 * s2 - 4 * s + 1;
        const dh01 = -6 * s2 + 6 * s;
        const dh11 = 3 * s2 - 2 * s;
        const vel =
            (dh00 * vals[segIdx] +
                dh10 * h * tans[segIdx] +
                dh01 * vals[segIdx + 1] +
                dh11 * h * tans[segIdx + 1]) / h;

        return { pos, vel };
    };

    return {
        spec,
        sample(rawElapsed) {
            const elapsed = clampVal(Number.isFinite(rawElapsed) ? rawElapsed : 0, 0, ANNECY_TIMELINE.TOTAL_DURATION);
            const clampedT = clampVal(elapsed, times[0], times[times.length - 1]);
            let segIdx = 0;
            while (segIdx < times.length - 2 && clampedT > times[segIdx + 1]) {
                segIdx += 1;
            }
            const h = Math.max(0.0001, times[segIdx + 1] - times[segIdx]);
            const s = clampVal((clampedT - times[segIdx]) / h, 0, 1);

            const rx = evalPosAndVel(xs, tx, segIdx, h, s);
            const rz = evalPosAndVel(zs, tz, segIdx, h, s);
            const y = Math.sin(elapsed * 2.1 + spec.phase) * 0.012;
            const yawRad = Math.atan2(rx.vel, rz.vel);

            return {
                x: rx.pos,
                y,
                z: rz.pos,
                vx: rx.vel,
                vz: rz.vel,
                yawRad
            };
        }
    };
});

/**
 * Échantillonne la position et l'orientation exacte (bec en avant) d'un oiseau du final.
 */
export function sampleFinaleWaterfowlPose(indexOrId, rawElapsed) {
    const entry = typeof indexOrId === 'number'
        ? FINALE_WATERFOWL_SAMPLERS[indexOrId]
        : FINALE_WATERFOWL_SAMPLERS.find((e) => e.spec.id === indexOrId);
    if (!entry) {
        return { x: 0, y: 0, z: -40, vx: 0, vz: -0.5, yawRad: Math.PI };
    }
    return entry.sample(rawElapsed);
}

