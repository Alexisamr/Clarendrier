/**
 * ============================================================================
 * LOGIQUE PURE DE L'INTRO DE BIENVENUE (ÉTAT DE RETOUR & SYNCHRONISATION)
 * ============================================================================
 * Fonctions pures (sans DOM) pour :
 *  - déterminer si l'intro doit s'armer au retour sur l'application
 *  - calculer à chaque instant l'opacité du voile noir, la position du texte
 *    défilant et le défilement synchronisé du calendrier jusqu'à la case 24
 */

function clampUnit(value) {
    return Math.min(1, Math.max(0, value));
}

function easeOutCubic(t) {
    const p = clampUnit(t);
    return 1 - Math.pow(1 - p, 3);
}

function easeInOutQuad(t) {
    const p = clampUnit(t);
    return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}

/**
 * Détermine si l'écran doit s'armer sur la case 1 au retour de Clara
 * (uniquement si la case 1 Spotify a été cliquée et que l'intro n'a jamais été jouée).
 */
export function shouldShowWelcomeIntroOnReturn({ spotifyClicked, introPlayed }) {
    return Boolean(spotifyClicked) && !Boolean(introPlayed);
}

/**
 * Calcule l'état d'une frame de l'intro de bienvenue.
 *
 * Chronologie :
 *  - [0 .. fadeInMs]           : fondu d'apparition du voile noir (0 -> 1)
 *  - [0 .. crawlDurationMs]    : défilement linéaire du texte (bas -> haut)
 *                                synchronisé avec le scroll du calendrier (0 -> maxScrollY)
 *  - [crawlDurationMs .. total]: le texte est terminé, le fond est arrivé à la case 24,
 *                                et le voile noir disparaît doucement (1 -> 0)
 */
export function computeWelcomeIntroFrame({
    elapsedMs,
    totalDurationMs,
    fadeInMs = 750,
    fadeOutMs = 1600,
    viewportHeight = 844,
    textHeight = 680,
    maxScrollY = 900,
    endMarginPx = 52
}) {
    const safeTotal = Math.max(2000, Number(totalDurationMs) || 65000);
    const safeFadeOut = Math.min(Math.max(200, fadeOutMs), safeTotal * 0.25);
    const safeFadeIn = Math.min(Math.max(100, fadeInMs), safeTotal * 0.15);
    const crawlDurationMs = Math.max(1000, safeTotal - safeFadeOut);
    const t = Math.max(0, Number(elapsedMs) || 0);

    const crawlProgress = clampUnit(t / crawlDurationMs);
    const totalProgress = clampUnit(t / safeTotal);
    const isFinished = t >= safeTotal;

    // Opacité du voile noir : fondu d'entrée, maintien à 1, puis fondu de sortie doux
    let veilOpacity = 1;
    let phase = 'scrolling';

    if (t < safeFadeIn) {
        veilOpacity = easeOutCubic(t / safeFadeIn);
        phase = 'fading-in';
    } else if (t >= crawlDurationMs) {
        const fadeOutProgress = clampUnit((t - crawlDurationMs) / safeFadeOut);
        veilOpacity = 1 - easeInOutQuad(fadeOutProgress);
        phase = isFinished ? 'finished' : 'fading-out';
    }

    // Position verticale du texte (vitesse constante confortable type générique)
    const startY = viewportHeight + 16;
    const endY = -(Math.max(0, textHeight) + Math.max(0, endMarginPx));
    const textY = startY + (endY - startY) * crawlProgress;

    // Défilement synchronisé du calendrier en arrière-plan (0 -> case 24)
    const safeMaxScroll = Math.max(0, Number(maxScrollY) || 0);
    const calendarScrollY = safeMaxScroll * crawlProgress;

    return {
        phase,
        crawlProgress,
        totalProgress,
        veilOpacity,
        textY,
        calendarScrollY,
        isFinished
    };
}
