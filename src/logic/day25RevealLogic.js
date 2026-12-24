/**
 * ============================================================================
 * LOGIQUE PURE DE RÉVÉLATION DE LA CASE SECRÈTE DU 25 DÉCEMBRE
 * ============================================================================
 * Chorégraphie complète (sans son, déterministe et testable) :
 * 1. whisper      : Phrase d'annonce confortable à lire (~4.9s visible)
 * 2. star_spin    : L'étoile dorée apparaît et accélère sa rotation de plus en plus
 * 3. star_vibrate : L'étoile se charge d'énergie et vibre de plus en plus fort
 * 4. star_expand  : L'étoile s'agrandit puissamment tandis qu'une faille dorée s'illumine
 * 5. star_split   : L'étoile s'ouvre nettement en deux moitiés et la case 25 en sort
 * 6. card_bloom   : La case 25 s'épanouit au centre dans tout son éclat
 * 7. glide/settle : La case 25 glisse se poser à sa place monumentale sous le 24
 */

export const DAY25_REVEAL_TIMING = {
    TOTAL_DURATION_MS: 13700,
    VEIL_IN_END_MS: 450,
    WHISPER_START_MS: 260,
    WHISPER_PEAK_END_MS: 4700,
    WHISPER_OUT_END_MS: 5200,
    STAR_START_MS: 4950,
    STAR_SPIN_END_MS: 7600,
    STAR_VIBRATE_START_MS: 7600,
    STAR_VIBRATE_END_MS: 9250,
    STAR_EXPAND_START_MS: 9250,
    STAR_SPLIT_START_MS: 9850,
    STAR_SPLIT_END_MS: 11250,
    CARD_BLOOM_START_MS: 9920,
    CARD_BLOOM_END_MS: 10900,
    CARD_HOLD_END_MS: 11950,
    GLIDE_START_MS: 11950,
    GLIDE_END_MS: 13150,
    SETTLE_END_MS: 13700
};

export const DAY25_STAY_ON_PAGE_FALLBACK_MS = 20000;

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

function easeOutBack(t) {
    const x = clamp01(t);
    const c1 = 1.55;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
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
 * Sécurité : si Clara garde le téléphone allumé sur le calendrier sans quitter la page
 * ni le mettre en veille, arme aussi le bouton invisible après 20 secondes.
 */
export function shouldArmDay25AfterStayOnPage({
    day24Opened,
    day25Revealed,
    elapsedSinceDay24OpenMs,
    fallbackDelayMs = DAY25_STAY_ON_PAGE_FALLBACK_MS
} = {}) {
    if (!shouldArmDay25ReturnShield({ day24Opened, day25Revealed })) {
        return false;
    }
    const elapsed = Number(elapsedSinceDay24OpenMs);
    if (!Number.isFinite(elapsed)) {
        return false;
    }
    return elapsed >= fallbackDelayMs;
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

    // 1. Voile crépusculaire (fond chaud sombre qui s'efface pendant l'atterrissage)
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

    // 3. Étoile dorée : apparition -> rotation accélérée -> vibration -> agrandissement -> ouverture en 2
    let starOpacity = 0;
    let starScale = 0.25;
    let starRotationDeg = 0;
    let starVibrateIntensity = 0;
    let starVibrateX = 0;
    let starVibrateY = 0;
    let starSeamOpacity = 0;
    let starSplitProgress = 0;
    let starGlowScale = 1;
    let starGlowOpacity = 0;
    let starBurstFlash = 0;

    if (t >= timing.STAR_START_MS && t <= timing.STAR_SPLIT_END_MS + 180) {
        if (t < timing.STAR_SPIN_END_MS) {
            // Phase 2 : apparition douce + rotation qui accélère de plus en plus (3 tours complets = 1080°)
            const spinSpan = Math.max(1, timing.STAR_SPIN_END_MS - timing.STAR_START_MS);
            const pSpin = clamp01((t - timing.STAR_START_MS) / spinSpan);
            const fadeIn = easeOutCubic(clamp01((t - timing.STAR_START_MS) / 520));

            starOpacity = fadeIn;
            starScale = 0.28 + 0.8 * easeOutCubic(pSpin);
            // Accélération exponentielle : démarrage lent, puis tourne de plus en plus vite jusqu'à 1080° (droit)
            starRotationDeg = 1080 * Math.pow(pSpin, 2.35);
            starGlowScale = 0.9 + 0.45 * pSpin;
            starGlowOpacity = fadeIn * (0.45 + 0.35 * pSpin);
        } else if (t < timing.STAR_VIBRATE_END_MS) {
            // Phase 3 : l'étoile se charge d'énergie et vibre avec une intensité croissante
            const vibSpan = Math.max(1, timing.STAR_VIBRATE_END_MS - timing.STAR_VIBRATE_START_MS);
            const pVib = clamp01((t - timing.STAR_VIBRATE_START_MS) / vibSpan);
            const localSec = (t - timing.STAR_VIBRATE_START_MS) / 1000;

            starOpacity = 1;
            starVibrateIntensity = 0.16 + 0.84 * Math.pow(pVib, 1.4);
            const ampPx = 1.6 + 7.2 * starVibrateIntensity;
            starVibrateX =
                Math.sin(localSec * 64) * ampPx * 0.72 + Math.cos(localSec * 103) * ampPx * 0.28;
            starVibrateY =
                Math.cos(localSec * 73 + 0.7) * ampPx * 0.65 +
                Math.sin(localSec * 119) * ampPx * 0.35;

            const pulse = 0.045 * starVibrateIntensity * Math.sin(localSec * 36);
            starScale = 1.08 + 0.22 * easeInOutCubic(pVib) + pulse;
            starRotationDeg = 1080 + Math.sin(localSec * 52) * (1.5 + 3.6 * starVibrateIntensity);
            starSeamOpacity = clamp01((pVib - 0.22) / 0.78) * 0.88;
            starGlowScale = 1.35 + 0.55 * pVib;
            starGlowOpacity = 0.8 + 0.2 * pVib;
        } else if (t < timing.STAR_SPLIT_START_MS) {
            // Phase 4a : l'étoile s'agrandit puissamment juste avant de se fendre en deux
            const expSpan = Math.max(1, timing.STAR_SPLIT_START_MS - timing.STAR_EXPAND_START_MS);
            const pExp = clamp01((t - timing.STAR_EXPAND_START_MS) / expSpan);
            const localSec = (t - timing.STAR_VIBRATE_START_MS) / 1000;

            starOpacity = 1;
            starVibrateIntensity = 1 - 0.35 * pExp;
            const ampPx = 7.5 * (1 - 0.55 * pExp);
            starVibrateX = Math.sin(localSec * 78) * ampPx;
            starVibrateY = Math.cos(localSec * 89) * ampPx * 0.8;

            starScale = 1.3 + 0.88 * easeInOutCubic(pExp); // Monte à 2.18x
            starRotationDeg = 1080 + Math.sin(localSec * 60) * 2.2 * (1 - pExp);
            starSeamOpacity = 0.88 + 0.12 * pExp;
            starGlowScale = 1.9 + 0.65 * easeOutCubic(pExp);
            starGlowOpacity = 1;
        } else {
            // Phase 4b : l'étoile s'ouvre en deux moitiés (gauche & droite) et s'efface en laissant sortir la case 25
            const splitSpan = Math.max(1, timing.STAR_SPLIT_END_MS - timing.STAR_SPLIT_START_MS);
            const pSplit = clamp01((t - timing.STAR_SPLIT_START_MS) / splitSpan);

            starSplitProgress = easeOutCubic(pSplit);
            starScale = 2.18 + 0.24 * starSplitProgress;
            starRotationDeg = 1080;
            // Reste bien visible pendant l'écartement puis s'évapore gracieusement
            starOpacity = pSplit < 0.38 ? 1 : 1 - easeInOutCubic((pSplit - 0.38) / 0.62);
            starSeamOpacity = Math.max(0, 1 - pSplit * 2.8);
            starGlowScale = 2.55 + 0.7 * starSplitProgress;
            starGlowOpacity = Math.max(0, 1 - pSplit * 1.15);

            const flashSpan = 420;
            starBurstFlash = 1 - easeOutCubic(clamp01((t - timing.STAR_SPLIT_START_MS) / flashSpan));
        }
    }

    // 4. Émergence de la case 25 hors de l'étoile ouverte, puis glissement vers la grille
    let cardOpacity = 0;
    let cardBloomProgress = 0;
    let cardScale = 0.22;
    let glideProgress = 0;

    if (t >= timing.CARD_BLOOM_START_MS) {
        const bloomSpan = Math.max(1, timing.CARD_BLOOM_END_MS - timing.CARD_BLOOM_START_MS);
        const rawBloom = clamp01((t - timing.CARD_BLOOM_START_MS) / bloomSpan);
        cardBloomProgress = easeOutCubic(rawBloom);
        cardOpacity = clamp01(rawBloom * 2.1);

        // Sort petite de l'intérieur de l'étoile puis jaillit avec un léger rebond effet jeu
        const springScale = 0.22 + 0.84 * easeOutBack(rawBloom);
        if (t >= timing.GLIDE_START_MS) {
            glideProgress = easeInOutCubic(
                (t - timing.GLIDE_START_MS) /
                    Math.max(1, timing.GLIDE_END_MS - timing.GLIDE_START_MS)
            );
            cardScale = springScale + (1 - springScale) * glideProgress;
        } else {
            cardScale = springScale;
        }
    }

    // 5. Phase courante
    let phase = 'whisper';
    if (t >= total) {
        phase = 'done';
    } else if (t >= timing.GLIDE_END_MS) {
        phase = 'settle';
    } else if (t >= timing.GLIDE_START_MS) {
        phase = 'glide';
    } else if (t >= timing.STAR_SPLIT_END_MS) {
        phase = 'card_bloom';
    } else if (t >= timing.STAR_SPLIT_START_MS) {
        phase = 'star_split';
    } else if (t >= timing.STAR_EXPAND_START_MS) {
        phase = 'star_expand';
    } else if (t >= timing.STAR_VIBRATE_START_MS) {
        phase = 'star_vibrate';
    } else if (t >= timing.STAR_START_MS) {
        phase = 'star_spin';
    }

    return {
        phase,
        veilOpacity: clamp01(veilOpacity),
        whisperOpacity: clamp01(whisperOpacity),
        whisperTranslateY,
        starOpacity: clamp01(starOpacity),
        starScale,
        starRotationDeg,
        starVibrateIntensity: clamp01(starVibrateIntensity),
        starVibrateX,
        starVibrateY,
        starSeamOpacity: clamp01(starSeamOpacity),
        starSplitProgress: clamp01(starSplitProgress),
        starGlowScale,
        starGlowOpacity: clamp01(starGlowOpacity),
        starBurstFlash: clamp01(starBurstFlash),
        cardOpacity: clamp01(cardOpacity),
        cardBloomProgress: clamp01(cardBloomProgress),
        cardScale,
        glideProgress: clamp01(glideProgress),
        isLanded: t >= timing.GLIDE_END_MS,
        isFinished: t >= total
    };
}
