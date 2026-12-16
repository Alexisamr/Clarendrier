/**
 * ============================================================================
 * LOGIQUE PURE DE LA BOULE À NEIGE DES VACANCES (JOUR 18)
 * - Physique des flocons et poussières dorées dans un dôme circulaire
 * - Progression douce en 4 secousses : bascule du dernier jour de travail
 *   vers les vacances de Noël (cohérent avec toute l'histoire d'Alexis & Clara)
 * - Volumes sonores volontairement très discrets
 * ============================================================================
 */

export const SNOWGLOBE_TOTAL_STAGES = 4;
export const SNOWGLOBE_SHAKE_COOLDOWN_MS = 650;
export const SNOWGLOBE_DRAG_THRESHOLD = 115;

export const SNOWGLOBE_AUDIO_CONFIG = {
    SWIRL_GAIN: 0.008,
    CHIME_PEAK_VOL: 0.013,
    FINALE_PEAK_VOL: 0.015
};

export const SNOWGLOBE_STAGES = [
    {
        stage: 0,
        kicker: '18 Décembre · Dernier jour avant les vacances',
        title: 'La boule à neige des vacances',
        body: "Tourne la boule du doigt pour l'explorer en 3D et secoue-la pour lancer tes vacances.",
        actionLabel: 'Secouer la boule',
        chaletLit: false,
        treeLit: false,
        auroraLit: false,
        heartLit: false
    },
    {
        stage: 1,
        kicker: 'Étape 1 sur 4 · Mode travail désactivé',
        title: 'Tu peux enfin souffler',
        body: "Ton dernier jour de boulot s'efface sous la neige. Ferme les dossiers, coupe les réveils : tu as tellement mérité ces vacances.",
        actionLabel: 'Secouer encore',
        chaletLit: true,
        treeLit: false,
        auroraLit: false,
        heartLit: false
    },
    {
        stage: 2,
        kicker: 'Étape 2 sur 4 · Le programme des vacances',
        title: 'Tout ce qui nous attend',
        body: "Spider-Man au ciné dès ce week-end, un énorme massage d'1h minimum, notre Mystery Date et zéro pression. Juste nous deux.",
        actionLabel: 'Secouer encore',
        chaletLit: true,
        treeLit: true,
        auroraLit: false,
        heartLit: false
    },
    {
        stage: 3,
        kicker: 'Étape 3 sur 4 · Nos souvenirs sous la neige',
        title: 'De nos balades à nos rêves',
        body: "Du Muséum jusqu'au Cap Ferret, du tiramisu aux dunes au coucher du soleil, et bientôt Annecy et les Pyrénées rien que pour nous.",
        actionLabel: 'Dernière secousse',
        chaletLit: true,
        treeLit: true,
        auroraLit: true,
        heartLit: false
    },
    {
        stage: 4,
        kicker: 'Vacances de Noël officiellement ouvertes',
        title: 'Bonnes vacances mon cœur ❤️',
        body: "Ton dernier jour est derrière toi. À partir de maintenant : chocolat chaud, plaid, attaques de bisous sur demande (des vrais de vrais) et tout notre temps ensemble.",
        actionLabel: 'Secouer la neige',
        chaletLit: true,
        treeLit: true,
        auroraLit: true,
        heartLit: true
    }
];

export function createSnowglobeSession() {
    return {
        stage: 0,
        viewingStage: 0,
        lastAdvanceAtMs: -SNOWGLOBE_SHAKE_COOLDOWN_MS,
        dragAccumulated: 0,
        shakeEnergy: 0.18,
        completed: false
    };
}

export function getSnowglobeStageInfo(stageIndex) {
    const safe = Math.max(0, Math.min(SNOWGLOBE_TOTAL_STAGES, Math.floor(stageIndex || 0)));
    return SNOWGLOBE_STAGES[safe];
}

/**
 * Déclenche une secousse (bouton, geste sur le verre ou accéléromètre).
 * - Augmente l'énergie de tourbillon de la neige à chaque fois.
 * - Fait avancer d'une étape (jusqu'à 4) si le délai minimal est respecté.
 */
export function applySnowglobeShake(state, nowMs = 0, impulse = 1) {
    const safeImpulse = Math.max(0.25, Math.min(2.2, Number.isFinite(impulse) ? impulse : 1));
    const nextEnergy = Math.min(1.6, Math.max(state.shakeEnergy || 0, 0.55) + 0.55 * safeImpulse);

    const canAdvance =
        state.stage < SNOWGLOBE_TOTAL_STAGES &&
        nowMs - state.lastAdvanceAtMs >= SNOWGLOBE_SHAKE_COOLDOWN_MS;

    if (canAdvance) {
        const nextStage = state.stage + 1;
        return {
            advanced: true,
            justCompleted: nextStage === SNOWGLOBE_TOTAL_STAGES,
            nextState: {
                ...state,
                stage: nextStage,
                viewingStage: nextStage,
                lastAdvanceAtMs: nowMs,
                dragAccumulated: 0,
                shakeEnergy: Math.min(1.8, nextEnergy + 0.25),
                completed: nextStage >= SNOWGLOBE_TOTAL_STAGES
            }
        };
    }

    return {
        advanced: false,
        justCompleted: false,
        nextState: {
            ...state,
            dragAccumulated: 0,
            shakeEnergy: nextEnergy
        }
    };
}

/**
 * Accumule la distance parcourue par le doigt/curseur sur le dôme de verre.
 * Lorsque le seuil est atteint, déclenche une vraie secousse.
 */
export function accumulateSnowglobeDrag(state, deltaDistance, nowMs = 0) {
    const safeDelta = Math.max(0, Number.isFinite(deltaDistance) ? deltaDistance : 0);
    const accumulated = (state.dragAccumulated || 0) + safeDelta;

    if (accumulated >= SNOWGLOBE_DRAG_THRESHOLD) {
        return applySnowglobeShake(
            { ...state, dragAccumulated: 0 },
            nowMs,
            1
        );
    }

    return {
        advanced: false,
        justCompleted: false,
        nextState: {
            ...state,
            dragAccumulated: accumulated,
            shakeEnergy: Math.min(1.4, (state.shakeEnergy || 0) + safeDelta * 0.0022)
        }
    };
}

/**
 * Permet de relire une étape déjà débloquée (1..stage).
 */
export function selectUnlockedStage(state, targetStage) {
    const safeTarget = Math.floor(targetStage);
    if (!Number.isFinite(safeTarget) || safeTarget < 1 || safeTarget > state.stage) {
        return state;
    }
    return {
        ...state,
        viewingStage: safeTarget
    };
}

/**
 * Génère les flocons et poussières dorées à l'intérieur du dôme normalisé (rayon <= 0.94).
 */
export function createSnowParticles(count = 135, seed = 18122026) {
    let s = seed >>> 0;
    const rand = () => {
        s = (1664525 * s + 1013904223) >>> 0;
        return s / 4294967296;
    };

    const particles = [];
    for (let i = 0; i < count; i++) {
        const angle = rand() * Math.PI * 2;
        const radius = Math.sqrt(rand()) * 0.9;
        const isGold = i % 7 === 0;
        const depth = 0.45 + rand() * 0.55;
        particles.push({
            x: Math.cos(angle) * radius,
            y: Math.sin(angle) * radius,
            vx: (rand() - 0.5) * 0.14,
            vy: 0.04 + rand() * 0.12,
            size: isGold ? (1.4 + rand() * 1.9) : (1.1 + rand() * 2.5) * depth,
            alpha: isGold ? (0.55 + rand() * 0.4) : (0.38 + rand() * 0.56),
            phase: rand() * Math.PI * 2,
            isGold,
            depth
        });
    }
    return particles;
}

/**
 * Avance d'un pas de physique les flocons dans le dôme normalisé [-1, 1] (rayon interne 0.94).
 * Retourne la nouvelle énergie de tourbillon amortie.
 */
export function stepSnowParticles(
    particles,
    dt,
    shakeEnergy = 0,
    swirlDir = 1,
    touchPoint = null
) {
    const safeDt = Math.max(0.001, Math.min(0.05, Number.isFinite(dt) ? dt : 0.016));
    const maxRadius = 0.935;
    const floorY = 0.66;
    const dir = swirlDir < 0 ? -1 : 1;

    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += safeDt * (1.4 + p.depth * 1.1);

        // Tourbillon radial doux quand la boule vient d'être secouée
        if (shakeEnergy > 0.03) {
            const tangential = shakeEnergy * 1.35 * dir * (0.65 + p.depth * 0.55);
            p.vx += (-p.y * tangential + Math.cos(p.phase * 1.7) * shakeEnergy * 0.45) * safeDt;
            p.vy += (p.x * tangential * 0.72 - shakeEnergy * 0.62 * p.depth) * safeDt;
        }

        // Interaction douce sous le doigt / curseur dans le dôme
        if (touchPoint && Number.isFinite(touchPoint.x) && Number.isFinite(touchPoint.y)) {
            const dx = p.x - touchPoint.x;
            const dy = p.y - touchPoint.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 0.24 && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const push = (1 - dist / Math.sqrt(0.24)) * 1.35 * safeDt;
                p.vx += ((dx / dist) * 0.45 - (dy / dist) * 0.95) * push;
                p.vy += ((dy / dist) * 0.45 + (dx / dist) * 0.95 - 0.35) * push;
            }
        }

        // Gravité douce + dérive horizontale aérienne
        const gravity = p.isGold ? 0.14 : (0.2 + p.depth * 0.12);
        p.vy += gravity * safeDt;
        p.vx += Math.sin(p.phase) * 0.075 * safeDt;

        // Amortissement fluide de l'eau dans la boule à neige
        const damping = Math.pow(0.28, safeDt);
        p.vx *= damping;
        p.vy *= damping;

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;

        // Si le flocon se pose doucement sur la neige au sol, il remonte lentement quand la boule est agitée
        // ou se recycle en douceur tout en haut du dôme pour garder une neige vivante
        if (p.y > floorY) {
            if (shakeEnergy > 0.28) {
                p.y = floorY - 0.01;
                p.vy = -0.35 - shakeEnergy * 0.55 * p.depth;
                p.vx += Math.cos(p.phase * 2.3) * 0.35;
            } else {
                const topSpread = Math.sin(p.phase * 1.9 + i) * 0.72;
                p.x = topSpread;
                p.y = -Math.sqrt(Math.max(0.05, maxRadius * maxRadius - topSpread * topSpread)) + 0.04;
                p.vy = 0.04 + p.depth * 0.06;
                p.vx = Math.cos(p.phase) * 0.05;
            }
        }

        // Confinement strict à l'intérieur de la sphère de verre
        const distSq = p.x * p.x + p.y * p.y;
        if (distSq > maxRadius * maxRadius) {
            const dist = Math.sqrt(distSq);
            const nx = p.x / dist;
            const ny = p.y / dist;
            p.x = nx * maxRadius;
            p.y = ny * maxRadius;
            const dot = p.vx * nx + p.vy * ny;
            if (dot > 0) {
                p.vx -= 1.45 * dot * nx;
                p.vy -= 1.45 * dot * ny;
            }
        }
    }

    return Math.max(0, shakeEnergy * Math.pow(0.42, safeDt));
}

export const SNOWGLOBE_3D_DOME_RADIUS = 1.68;

/**
 * Génère les flocons et paillettes dorées en 3D à l'intérieur de la sphère de cristal.
 * Repère centré au centre du dôme (y > -0.42 correspond au volume au-dessus du sol enneigé).
 */
export function createSnowParticles3D(count = 280, domeRadius = SNOWGLOBE_3D_DOME_RADIUS, seed = 18122026) {
    let s = seed >>> 0;
    const rand = () => {
        s = (1664525 * s + 1013904223) >>> 0;
        return s / 4294967296;
    };

    const maxR = domeRadius * 0.92;
    const floorY = -domeRadius * 0.24;
    const particles = [];

    for (let i = 0; i < count; i++) {
        let x = 0;
        let y = 0;
        let z = 0;
        for (let attempt = 0; attempt < 10; attempt++) {
            const u = rand() * 2 - 1;
            const theta = rand() * Math.PI * 2;
            const r = Math.cbrt(rand()) * maxR;
            const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
            x = r * sinPhi * Math.cos(theta);
            y = r * u;
            z = r * sinPhi * Math.sin(theta);
            if (y >= floorY + 0.05) break;
            y = floorY + 0.08 + rand() * (maxR - floorY - 0.12);
            const horizMax = Math.sqrt(Math.max(0.01, maxR * maxR - y * y));
            const hr = Math.sqrt(rand()) * horizMax * 0.96;
            x = Math.cos(theta) * hr;
            z = Math.sin(theta) * hr;
        }

        const isGold = i % 6 === 0;
        const weight = 0.55 + rand() * 0.65;
        particles.push({
            x,
            y,
            z,
            vx: (rand() - 0.5) * 0.16,
            vy: -0.08 - rand() * 0.14,
            vz: (rand() - 0.5) * 0.16,
            size: isGold ? (0.048 + rand() * 0.036) : (0.036 + rand() * 0.046),
            phase: rand() * Math.PI * 2,
            isGold,
            weight
        });
    }
    return particles;
}

/**
 * Avance la physique 3D des flocons à l'intérieur du dôme de verre sphérique.
 * Réagit à la fois aux secousses (shakeEnergy) et à la vitesse de rotation orbitale (orbitImpulse).
 */
export function stepSnowParticles3D(
    particles,
    dt,
    shakeEnergy = 0,
    swirlDir = 1,
    domeRadius = SNOWGLOBE_3D_DOME_RADIUS,
    orbitImpulse = 0
) {
    const safeDt = Math.max(0.001, Math.min(0.05, Number.isFinite(dt) ? dt : 0.016));
    const maxR = domeRadius * 0.92;
    const maxRSq = maxR * maxR;
    const floorY = -domeRadius * 0.24;
    const dir = swirlDir < 0 ? -1 : 1;
    const safeOrbit = Math.max(-2.5, Math.min(2.5, Number.isFinite(orbitImpulse) ? orbitImpulse : 0));

    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += safeDt * (1.25 + p.weight * 0.9);

        // Tourbillon 3D autour de l'axe vertical lors des secousses + rotation orbitale douce
        const vortex = shakeEnergy * 2.15 * dir + safeOrbit * 0.55;
        if (Math.abs(vortex) > 0.02) {
            p.vx += (-p.z * vortex + Math.cos(p.phase * 1.5) * shakeEnergy * 0.65) * safeDt;
            p.vz += (p.x * vortex + Math.sin(p.phase * 1.3) * shakeEnergy * 0.65) * safeDt;
            p.vy += (shakeEnergy * 0.95 * p.weight + Math.sin(p.phase * 1.9) * shakeEnergy * 0.32) * safeDt;
        }

        // Gravité douce et dérive aérienne lente
        const gravity = p.isGold ? 0.16 : (0.24 + p.weight * 0.12);
        p.vy -= gravity * safeDt;
        p.vx += Math.sin(p.phase) * 0.085 * safeDt;
        p.vz += Math.cos(p.phase * 0.87) * 0.085 * safeDt;

        // Amortissement visqueux de l'eau dans la boule
        const damping = Math.pow(0.24, safeDt);
        p.vx *= damping;
        p.vy *= damping;
        p.vz *= damping;

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        // Sol enneigé : rebond tourbillonnant si la boule est agitée, sinon recyclage doux au sommet
        if (p.y < floorY) {
            if (shakeEnergy > 0.25) {
                p.y = floorY + 0.02;
                p.vy = 0.45 + shakeEnergy * 0.85 * p.weight;
                p.vx += Math.cos(p.phase * 2.1) * 0.42;
                p.vz += Math.sin(p.phase * 2.1) * 0.42;
            } else {
                const theta = p.phase * 1.7 + i * 2.39996;
                const spreadR = Math.sqrt(((i * 0.6180339) % 1)) * maxR * 0.78;
                p.x = Math.cos(theta) * spreadR;
                p.z = Math.sin(theta) * spreadR;
                p.y = Math.sqrt(Math.max(0.04, maxRSq - spreadR * spreadR)) - 0.06;
                p.vy = -0.06 - p.weight * 0.08;
                p.vx = Math.cos(p.phase) * 0.04;
                p.vz = Math.sin(p.phase) * 0.04;
            }
        }

        // Confinement strict à l'intérieur de la sphère 3D
        const distSq = p.x * p.x + p.y * p.y + p.z * p.z;
        if (distSq > maxRSq) {
            const dist = Math.sqrt(distSq);
            const nx = p.x / dist;
            const ny = p.y / dist;
            const nz = p.z / dist;
            p.x = nx * maxR;
            p.y = ny * maxR;
            p.z = nz * maxR;
            const dot = p.vx * nx + p.vy * ny + p.vz * nz;
            if (dot > 0) {
                p.vx -= 1.4 * dot * nx;
                p.vy -= 1.4 * dot * ny;
                p.vz -= 1.4 * dot * nz;
            }
        }
    }

    return Math.max(0, shakeEnergy * Math.pow(0.42, safeDt));
}

