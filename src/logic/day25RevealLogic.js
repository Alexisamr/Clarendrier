/**
 * ============================================================================
 * LOGIQUE PURE DE RÉVÉLATION DE LA CASE SECRÈTE DU 25 DÉCEMBRE
 * ============================================================================
 */

export const DAY25_REVEAL_TIMING = {
    TOTAL_DURATION_MS: 6900,
    VEIL_IN_END_MS: 450,
    WHISPER_START_MS: 260,
    WHISPER_PEAK_END_MS: 3100,
    WHISPER_OUT_END_MS: 3600,
    STAR_START_MS: 3250,
    CARD_BLOOM_START_MS: 3750,
    CARD_HOLD_END_MS: 5200,
    GLIDE_START_MS: 5200,
    GLIDE_END_MS: 6350,
    SETTLE_END_MS: 6900
};

function clamp01(value) {
    if (value <= 0) return 0;
    if (value >= 1) return 1;
    return value;
}

function easeOutCubic(t) {
    const inv = 1 - clamp01(t);
    return 1 - inv * inv * inv;
}

function easeInOutCubic(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Détermine si l'écran invisible plein écran doit s'armer au retour sur l'application.
 * Se déclenche une seule fois : après ouverture de la case 24 et tant que la case 25
 * n'a pas encore été révélée.
 */
export function shouldArmDay25ReturnShield({ day24Opened, day25Revealed } = {}) {
    return Boolean(day24Opened) && !Boolean(day25Revealed);
}

/**
 * Détermine si la 25e case secrète doit être affichée dans la grille du calendrier.
 */
export function shouldShowDay25Card({ day25Revealed } = {}) {
    return Boolean(day25Revealed);
}

/**
 * Calcule l'état visuel déterministe de chaque couche de l'animation de révélation
 * à l'instant `elapsedMs`.
 */
export function computeDay25RevealFrame(elapsedMs, timing = DAY25_REVEAL_TIMING) {
    const t = Math.max(0, Number(elapsedMs) || 0);
    const total = timing.TOTAL_DURATION_MS;

    // 1. Voile crépusculaire (fond sobre chaud qui s'efface pendant l'atterrissage)
    let veilOpacity = 1;
    if (t < timing.VEIL_IN_END_MS) {
        veilOpacity = easeOutCubic(t / timing.VEIL_IN_END_MS);
    } else if (t > timing.GLIDE_START_MS) {
        const fadeOutSpan = Math.max(1, timing.GLIDE_END_MS - timing.GLIDE_START_MS);
        veilOpacity = 1 - easeInOutCubic((t - timing.GLIDE_START_MS) / fadeOutSpan);
    }

    // 2. Phrase d'annonce ("Ce calendrier est un peu spécial…")
    let whisperOpacity = 0;
    let whisperTranslateY = 14;
    if (t >= timing.WHISPER_START_MS && t < timing.WHISPER_OUT_END_MS) {
        if (t < timing.WHISPER_START_MS + 550) {
            const p = easeOutCubic((t - timing.WHISPER_START_MS) / 550);
            whisperOpacity = p;
            whisperTranslateY = 14 * (1 - p);
        } else if (t <= timing.WHISPER_PEAK_END_MS) {
            whisperOpacity = 1;
            whisperTranslateY = 0;
        } else {
            const p = easeInOutCubic(
                (t - timing.WHISPER_PEAK_END_MS) /
                    Math.max(1, timing.WHISPER_OUT_END_MS - timing.WHISPER_PEAK_END_MS)
            );
            whisperOpacity = 1 - p;
            whisperTranslateY = -10 * p;
        }
    }

    // 3. Étoile dorée de Noël (éclosion centrale puis fusion dans la carte 25)
    let starOpacity = 0;
    let starScale = 0.25;
    if (t >= timing.STAR_START_MS && t < timing.CARD_BLOOM_START_MS + 700) {
        if (t < timing.CARD_BLOOM_START_MS) {
            const p = easeOutCubic(
                (t - timing.STAR_START_MS) /
                    Math.max(1, timing.CARD_BLOOM_START_MS - timing.STAR_START_MS)
            );
            starOpacity = p;
            starScale = 0.25 + 0.95 * p;
        } else {
            const p = easeInOutCubic((t - timing.CARD_BLOOM_START_MS) / 700);
            starOpacity = 1 - p;
            starScale = 1.2 + 0.45 * p;
        }
    }

    // 4. Apparition de la carte cérémonielle du 25 puis glissement vers sa place dans la grille
    let cardOpacity = 0;
    let cardBloomProgress = 0;
    let glideProgress = 0;
    if (t >= timing.CARD_BLOOM_START_MS) {
        cardBloomProgress = easeOutCubic((t - timing.CARD_BLOOM_START_MS) / 850);
        cardOpacity = clamp01(cardBloomProgress * 1.15);
    }
    if (t >= timing.GLIDE_START_MS) {
        glideProgress = easeInOutCubic(
            (t - timing.GLIDE_START_MS) / Math.max(1, timing.GLIDE_END_MS - timing.GLIDE_START_MS)
        );
    }

    // 5. Phase courante
    let phase = 'whisper';
    if (t >= total) {
        phase = 'done';
    } else if (t >= timing.GLIDE_END_MS) {
        phase = 'settle';
    } else if (t >= timing.GLIDE_START_MS) {
        phase = 'glide';
    } else if (t >= timing.CARD_BLOOM_START_MS) {
        phase = 'card_bloom';
    } else if (t >= timing.STAR_START_MS) {
        phase = 'star';
    }

    return {
        phase,
        veilOpacity: clamp01(veilOpacity),
        whisperOpacity: clamp01(whisperOpacity),
        whisperTranslateY,
        starOpacity: clamp01(starOpacity),
        starScale,
        cardOpacity: clamp01(cardOpacity),
        cardBloomProgress: clamp01(cardBloomProgress),
        glideProgress: clamp01(glideProgress),
        isLanded: t >= timing.GLIDE_END_MS,
        isFinished: t >= total
    };
}
