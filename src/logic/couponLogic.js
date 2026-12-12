/**
 * ============================================================================
 * LOGIQUE PURE — GARDE DE FERMETURE DES COUPONS À DÉCOUPER
 * ============================================================================
 * Empêche toute fermeture accidentelle du ticket juste après la fin de la
 * découpe (relâchement du doigt/souris sur le fond ou sur le bouton × qui
 * se décale pendant le repli du talon).
 */

export const COUPON_POST_TEAR_CLOSE_GUARD_MS = 750;

/**
 * Détermine si une demande de fermeture du coupon plein écran doit être ignorée.
 * @param {object} params
 * @param {boolean} params.isBackdropClick - true si le clic provient du fond sombre / stage
 * @param {boolean} params.startedOnBackdrop - true si le geste (pointerdown/touchstart) a commencé sur le fond
 * @param {boolean} params.wasDraggingCut - true si le geste courant correspond à une découpe
 * @param {number} params.nowMs - horodatage courant (ms)
 * @param {number|null} params.tornAtMs - horodatage exact de la fin de découpe (ou null si pas encore découpé)
 * @param {number} [params.guardMs] - durée de protection après découpe (ms)
 * @returns {boolean} true si la fermeture doit être bloquée
 */
export function shouldIgnoreCouponClose({
    isBackdropClick,
    startedOnBackdrop,
    wasDraggingCut,
    nowMs,
    tornAtMs,
    guardMs = COUPON_POST_TEAR_CLOSE_GUARD_MS
}) {
    // 1. Pendant la fenêtre de grâce juste après la découpe (repli du talon + clic synthétique mobile),
    //    on bloque toute fermeture accidentelle (fond OU bouton ×) pour que le cadeau reste visible.
    if (typeof tornAtMs === 'number' && Number.isFinite(tornAtMs)) {
        const elapsedSinceTear = nowMs - tornAtMs;
        if (elapsedSinceTear >= 0 && elapsedSinceTear < guardMs) {
            return true;
        }
    }

    // 2. Un clic sur le fond ne doit fermer que si le geste a réellement commencé sur le fond
    //    (jamais à la fin d'un glisser commencé sur le ticket ou les ciseaux).
    if (isBackdropClick) {
        if (wasDraggingCut || !startedOnBackdrop) {
            return true;
        }
    }

    return false;
}
