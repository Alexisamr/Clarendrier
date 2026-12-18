/**
 * Logique pure du cadeau du Jour 18 — « La Boule en Vacances » (3D).
 *
 * Quatre mondes de vacances à explorer à 360° dans la boule en cristal :
 *   0 — Hiver : chalet enneigé, sapin illuminé & montagnes d'hiver
 *   1 — Annecy : mini Vieil Annecy, Palais de l'Île & lac turquoise en été
 *   2 — Vignemale : grand massif du Vignemale en été & petit refuge face à la montagne
 *   3 — Islande : falaises de basalte, cascade, source chaude, aurores boréales & Alexis et Clara
 *
 * Mécanique d'agitation au doigt / secousse :
 *   - Explorer doucement à 360° laisse l'intérieur stable pour admirer chaque détail.
 *   - Bouger / tourner / agiter vivement la boule fait monter l'agitation (0 → 1)
 *     et tourbillonner les particules de plus en plus fort, jusqu'au déclenchement
 *     d'une transition scintillante qui révèle la destination de vacances suivante.
 *
 * Module 100 % pur (sans DOM ni Canvas ni Three.js) pour être testé sous node:test.
 */

export const VACATION_GLOBE_WORLDS = Object.freeze([
    Object.freeze({
        id: 'winter',
        index: 0,
        label: 'Hiver',
        plaque: 'VACANCES · HIVER',
        season: 'winter'
    }),
    Object.freeze({
        id: 'annecy',
        index: 1,
        label: 'Annecy',
        plaque: 'VACANCES · ANNECY',
        season: 'summer'
    }),
    Object.freeze({
        id: 'vignemale',
        index: 2,
        label: 'Vignemale',
        plaque: 'VACANCES · VIGNEMALE',
        season: 'summer'
    }),
    Object.freeze({
        id: 'iceland',
        index: 3,
        label: 'Islande',
        plaque: 'VACANCES · ISLANDE',
        season: 'winter'
    })
]);

export const VACATION_WORLD_COUNT = VACATION_GLOBE_WORLDS.length;

// Seuils d'agitation au doigt / souris / accéléromètre :
// Calibrés pour explorer librement à 360° sans jamais changer de monde par accident,
// tout en demandant une vraie secousse vigoureuse (beaucoup de mouvement / allers-retours) pour basculer.
export const GLOBE_GENTLE_SPEED_THRESHOLD = 3.2;  // rad/s : permet de tourner librement autour de la boule
export const GLOBE_AGITATION_GAIN = 0.052;        // gain modéré en rotation simple (exige de nombreux tours rapides)
export const GLOBE_AGITATION_DECAY = 0.46;        // retombe vite dès qu'on explore tranquillement
export const GLOBE_REVERSAL_BONUS = 0.082;        // ~10-12 vrais allers-retours rapides au doigt pour basculer
export const GLOBE_MORPH_COOLDOWN_MS = 1350;      // évite un double saut pendant l'inertie OrbitControls
export const GLOBE_MORPH_DURATION_S = 1.15;       // durée totale de la transition scintillante
export const GLOBE_MORPH_SWAP_POINT = 0.46;       // instant exact où le décor bascule dans le tourbillon

// Rayon logique de la boule en cristal 3D (synchronisé avec snowglobe3DScene.js)
export const SNOWGLOBE_3D_DOME_RADIUS = 1.62;

// Niveaux audio volontairement très discrets (cohérents avec le reste du calendrier)
export const SNOWGLOBE_AUDIO_CONFIG = Object.freeze({
    SWIRL_GAIN: 0.011,
    CHIME_PEAK_VOL: 0.015,
    FINALE_PEAK_VOL: 0.016
});

export const VACATION_COMPLETION_MESSAGE =
    'Tu les auras bien mérité ces vacances ... Bon courage pour ta dernière journée de cours ce soir tu fête ça comme il se doit !';

/**
 * Retourne les métadonnées d'un monde (0..3).
 */
export function getVacationWorldInfo(index) {
    const safe = ((Math.floor(index) % VACATION_WORLD_COUNT) + VACATION_WORLD_COUNT) % VACATION_WORLD_COUNT;
    return VACATION_GLOBE_WORLDS[safe];
}

/**
 * Crée l'état initial d'une session « La Boule Vacance ».
 */
export function createVacationGlobeSession() {
    return {
        worldIndex: 0,
        pendingWorldIndex: null,
        discoveredWorlds: [0],
        agitation: 0,           // 0..1 : monte uniquement lorsqu'on secoue vraiment beaucoup la boule
        shakeEnergy: 0.28,      // 0..2.2 : intensité du tourbillon de particules + inclinaison
        morphing: false,
        morphProgress: 0,       // 0..1 pendant la transition entre deux mondes
        morphSwapped: false,
        lastDirection: 0,       // -1 | 0 | 1 pour détecter les allers-retours rapides
        lastMorphAt: -Infinity,
        hasInteracted: false,
        completed: false
    };
}

/**
 * Déclenche une transition magique vers le monde cible (ou le suivant par défaut).
 */
export function triggerVacationWorldMorph(state, nowMs = Date.now(), targetWorldIndex = null) {
    if (state.morphing) {
        return { started: false, nextState: state };
    }
    const nextWorld = targetWorldIndex === null
        ? (state.worldIndex + 1) % VACATION_WORLD_COUNT
        : ((Math.floor(targetWorldIndex) % VACATION_WORLD_COUNT) + VACATION_WORLD_COUNT) % VACATION_WORLD_COUNT;

    if (nextWorld === state.worldIndex) {
        return { started: false, nextState: state };
    }

    return {
        started: true,
        nextState: {
            ...state,
            pendingWorldIndex: nextWorld,
            morphing: true,
            morphProgress: 0,
            morphSwapped: false,
            agitation: 0,
            shakeEnergy: Math.min(2.2, Math.max(state.shakeEnergy + 0.95, 1.85)),
            lastMorphAt: nowMs,
            hasInteracted: true
        }
    };
}

/**
 * Accumule l'agitation issue du mouvement du doigt / de la caméra 3D / du téléphone.
 *
 * @param {object} state
 * @param {number} angularDelta   Amplitude de déplacement angulaire/gestuel sur la frame
 * @param {number} signedDir      Signe du mouvement principal (-1, 0, +1)
 * @param {number} dt             Delta temps en secondes
 * @param {number} nowMs          Horodatage en ms
 * @param {number} reversalCount  Nombre d'inversions rapides de direction (vrai geste de secousse)
 * @returns {{ nextState: object, morphStarted: boolean }}
 */
export function accumulateGlobeAgitation(
    state,
    angularDelta,
    signedDir = 0,
    dt = 1 / 60,
    nowMs = Date.now(),
    reversalCount = 0
) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const absDelta = Math.max(0, Number.isFinite(angularDelta) ? angularDelta : 0);
    const speed = absDelta / safeDt;

    let agitation = state.agitation;
    let shakeEnergy = state.shakeEnergy;
    let lastDirection = state.lastDirection;
    const hasInteracted = state.hasInteracted || absDelta > 0.004;

    const inCooldown = (nowMs - state.lastMorphAt) < GLOBE_MORPH_COOLDOWN_MS;
    const crossFrameReversal =
        signedDir !== 0 &&
        lastDirection !== 0 &&
        signedDir !== lastDirection &&
        speed > GLOBE_GENTLE_SPEED_THRESHOLD * 1.15;
    const totalReversals = Math.min(3, Math.max(0, Math.floor(reversalCount)) + (crossFrameReversal ? 1 : 0));

    if (!state.morphing && !inCooldown && (speed > GLOBE_GENTLE_SPEED_THRESHOLD || totalReversals > 0)) {
        const excessDist = Math.max(0, absDelta - GLOBE_GENTLE_SPEED_THRESHOLD * safeDt);
        let gain = Math.min(0.11, excessDist * GLOBE_AGITATION_GAIN);

        // Le vrai geste de secousse (allers-retours rapides au doigt) fait monter la jauge franchement
        if (totalReversals > 0) {
            gain += totalReversals * GLOBE_REVERSAL_BONUS;
        }

        agitation = Math.min(1, agitation + gain);
        shakeEnergy = Math.min(2.15, Math.max(shakeEnergy, 0.36 + agitation * 1.5) + excessDist * 0.12);
    } else if (!state.morphing) {
        agitation = Math.max(0, agitation - GLOBE_AGITATION_DECAY * safeDt);
    }

    if (signedDir !== 0 && absDelta > 0.012) {
        lastDirection = signedDir;
    }

    const updated = {
        ...state,
        agitation,
        shakeEnergy,
        lastDirection,
        hasInteracted
    };

    if (!updated.morphing && !inCooldown && updated.agitation >= 1) {
        const res = triggerVacationWorldMorph(updated, nowMs);
        return { nextState: res.nextState, morphStarted: res.started };
    }

    return { nextState: updated, morphStarted: false };
}

/**
 * Avance l'animation de transition scintillante entre deux mondes.
 * Retourne `worldSwapped: true` à l'instant exact où l'intérieur de la boule bascule.
 */
export function stepVacationGlobeMorph(state, dt = 1 / 60) {
    if (!state.morphing) {
        return {
            nextState: state,
            worldSwapped: false,
            justCompletedAll: false,
            burstIntensity: 0,
            dioramaScale: 1
        };
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const nextProgress = Math.min(1, state.morphProgress + safeDt / GLOBE_MORPH_DURATION_S);

    let worldIndex = state.worldIndex;
    let morphSwapped = state.morphSwapped;
    let discoveredWorlds = state.discoveredWorlds;
    let completed = state.completed;
    let worldSwapped = false;
    let justCompletedAll = false;

    if (!morphSwapped && nextProgress >= GLOBE_MORPH_SWAP_POINT && state.pendingWorldIndex !== null) {
        worldIndex = state.pendingWorldIndex;
        morphSwapped = true;
        worldSwapped = true;
        if (!discoveredWorlds.includes(worldIndex)) {
            discoveredWorlds = [...discoveredWorlds, worldIndex];
        }
        if (!completed && discoveredWorlds.length >= VACATION_WORLD_COUNT) {
            completed = true;
            justCompletedAll = true;
        }
    }

    // Intensité du tourbillon lumineux (courbe en cloche centrée sur GLOBE_MORPH_SWAP_POINT)
    let burstIntensity;
    if (nextProgress < GLOBE_MORPH_SWAP_POINT) {
        const u = nextProgress / GLOBE_MORPH_SWAP_POINT;
        burstIntensity = Math.sin(u * Math.PI * 0.5);
    } else {
        const u = (nextProgress - GLOBE_MORPH_SWAP_POINT) / (1 - GLOBE_MORPH_SWAP_POINT);
        burstIntensity = Math.cos(u * Math.PI * 0.5);
    }

    // Légère contraction/éclosion organique du diorama pendant le tourbillon
    let dioramaScale;
    if (nextProgress < GLOBE_MORPH_SWAP_POINT) {
        const u = nextProgress / GLOBE_MORPH_SWAP_POINT;
        dioramaScale = 1 - 0.14 * (u * u);
    } else {
        const u = (nextProgress - GLOBE_MORPH_SWAP_POINT) / (1 - GLOBE_MORPH_SWAP_POINT);
        const easeOut = 1 - Math.pow(1 - u, 3);
        dioramaScale = 0.86 + 0.14 * easeOut;
    }

    const finished = nextProgress >= 1;
    const nextState = {
        ...state,
        worldIndex,
        pendingWorldIndex: finished ? null : state.pendingWorldIndex,
        discoveredWorlds,
        completed,
        morphing: !finished,
        morphProgress: finished ? 0 : nextProgress,
        morphSwapped: finished ? false : morphSwapped
    };

    return {
        nextState,
        worldSwapped,
        justCompletedAll,
        burstIntensity,
        dioramaScale
    };
}

/**
 * Permet de revenir directement sur un monde déjà découvert (ou d'y basculer via les pastilles).
 */
export function selectVacationWorld(state, targetIndex, nowMs = Date.now()) {
    if (targetIndex < 0 || targetIndex >= VACATION_WORLD_COUNT) {
        return { started: false, nextState: state };
    }
    if (!state.discoveredWorlds.includes(targetIndex) || targetIndex === state.worldIndex) {
        return { started: false, nextState: state };
    }
    return triggerVacationWorldMorph(state, nowMs, targetIndex);
}

/**
 * Générateur pseudo-aléatoire déterministe (Mulberry32) pour des particules
 * reproductibles en tests et sans saut visuel.
 */
function createRng(seed = 1812) {
    let t = seed >>> 0;
    return () => {
        t += 0x6D2B79F5;
        let x = Math.imul(t ^ (t >>> 15), 1 | t);
        x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Crée un nuage de particules 3D confinées dans le dôme en cristal (rayon `domeRadius`).
 * Servent de flocons en Hiver et d'éclats dorés / lumière d'été à Annecy & au Vignemale.
 */
export function createSnowParticles3D(count = 260, domeRadius = SNOWGLOBE_3D_DOME_RADIUS, seed = 1812) {
    const rand = createRng(seed);
    const particles = [];
    const maxR = domeRadius * 0.88;
    const minY = -domeRadius * 0.22;

    for (let i = 0; i < count; i++) {
        const theta = rand() * Math.PI * 2;
        const cosPhi = -0.2 + rand() * 1.18;
        const clampedCos = Math.max(-0.22, Math.min(0.98, cosPhi));
        const sinPhi = Math.sqrt(Math.max(0, 1 - clampedCos * clampedCos));
        const rad = maxR * (0.28 + 0.72 * Math.cbrt(rand()));

        const x = rad * sinPhi * Math.cos(theta);
        const y = Math.max(minY, rad * clampedCos);
        const z = rad * sinPhi * Math.sin(theta);

        const isGold = rand() < 0.24;
        particles.push({
            x,
            y,
            z,
            vx: (rand() - 0.5) * 0.08,
            vy: -0.08 - rand() * 0.14,
            vz: (rand() - 0.5) * 0.08,
            size: isGold ? 0.65 + rand() * 0.65 : 0.75 + rand() * 0.9,
            phase: rand() * Math.PI * 2,
            isGold
        });
    }
    return particles;
}

/**
 * Fait évoluer les particules 3D à l'intérieur de la sphère en cristal :
 *   - En hiver : chute douce de neige + tourbillon dès qu'on bouge la boule.
 *   - En été (Annecy / Vignemale) : flottement léger d'éclats dorés + grand tourbillon magique à l'agitation.
 * Confinement sphérique strict dans `domeRadius * 0.92`.
 */
export function stepSnowParticles3D(
    particles,
    dt,
    shakeEnergy,
    swirlDir = 1,
    domeRadius = SNOWGLOBE_3D_DOME_RADIUS,
    orbitImpulse = 0,
    season = 'winter'
) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const maxR = domeRadius * 0.92;
    const floorY = -domeRadius * 0.24;
    const energy = Math.max(0, shakeEnergy);
    const orbitBoost = Math.max(-2.5, Math.min(2.5, orbitImpulse));
    const isSummer = season === 'summer';

    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += safeDt * (1.8 + energy * 3.8);

        const horizR = Math.hypot(p.x, p.z) + 0.001;
        const tx = -p.z / horizR;
        const tz = p.x / horizR;

        // Tourbillon azimutal autour de l'axe Y + portance organique répartie dans tout le volume 3D
        const swirlForce = (energy * 2.8 + Math.abs(orbitBoost) * 1.25) * (orbitBoost !== 0 ? Math.sign(orbitBoost) : swirlDir);
        const liftForce = energy * 1.55 + Math.abs(orbitBoost) * 0.42;
        const radialInward = energy * 0.32 * (0.4 + 0.6 * Math.abs(Math.sin(p.phase * 0.7 + i)));

        const driftAmp = isSummer ? 0.28 : 0.24;
        const baseGravity = isSummer ? -0.055 : -0.30;

        p.vx += (tx * swirlForce - (p.x / horizR) * radialInward + Math.sin(p.phase + i * 0.37) * driftAmp) * safeDt;
        p.vz += (tz * swirlForce - (p.z / horizR) * radialInward + Math.cos(p.phase * 1.13 + i * 0.51) * driftAmp) * safeDt;
        p.vy += (baseGravity + liftForce * (0.16 + 0.72 * Math.sin(p.phase * 1.4 + i * 0.61))) * safeDt;

        // Amortissement visqueux de l'eau / air dans la boule
        const damping = Math.exp(-safeDt * (isSummer ? 2.45 : 2.15));
        p.vx *= damping;
        p.vy *= damping;
        p.vz *= damping;

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        // Recyclage discret en bas du dôme
        if (p.y < floorY) {
            if (energy > 0.16) {
                p.y = floorY + 0.04;
                p.vy = 0.65 + energy * 1.3;
            } else {
                const angle = p.phase * 2.17 + i * 0.73;
                const rr = domeRadius * (0.14 + 0.64 * ((i * 37 % 100) / 100));
                p.x = Math.cos(angle) * rr;
                p.z = Math.sin(angle) * rr;
                p.y = Math.sqrt(Math.max(0.08, maxR * maxR - rr * rr)) * (0.65 + 0.28 * ((i * 19 % 100) / 100));
                p.vx = 0;
                p.vy = isSummer ? -0.04 : -0.1;
                p.vz = 0;
            }
        }

        // Confinement sphérique strict dans la paroi de cristal
        const dist = Math.hypot(p.x, p.y, p.z);
        if (dist > maxR) {
            const scale = maxR / dist;
            p.x *= scale;
            p.y *= scale;
            p.z *= scale;
            const nx = p.x / maxR;
            const ny = p.y / maxR;
            const nz = p.z / maxR;
            const dot = p.vx * nx + p.vy * ny + p.vz * nz;
            if (dot > 0) {
                p.vx -= 1.5 * dot * nx;
                p.vy -= 1.5 * dot * ny;
                p.vz -= 1.5 * dot * nz;
            }
        }
    }

    return Math.max(0, energy * Math.exp(-safeDt * 0.82));
}
