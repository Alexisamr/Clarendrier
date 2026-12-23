/**
 * ============================================================================
 * LOGIQUE PURE — VALIDATION DU CODE D'ACCÈS AU MENU DEV SECRET
 * ============================================================================
 */

import { DEV_ACCESS_CODE } from '../data/calendarData.js';

export const DEV_ACCESS_WARNING_THRESHOLD = 2;
export const DEV_ACCESS_WARNING_MESSAGE = "EH TU T'ARRETE OH 😠";

/**
 * Vérifie que la saisie correspond strictement et uniquement au code d'accès Dev (5768).
 * @param {unknown} rawInput
 * @param {string} [expectedCode]
 * @returns {boolean}
 */
export function isDevAccessCodeValid(rawInput, expectedCode = DEV_ACCESS_CODE) {
    if (typeof rawInput !== 'string' && typeof rawInput !== 'number') {
        return false;
    }
    const normalized = String(rawInput).trim();
    return normalized.length > 0 && normalized === String(expectedCode);
}

/**
 * Retourne true dès que le nombre d'erreurs dépasse le seuil (> 2, soit à partir de la 3e erreur).
 * @param {number} wrongAttempts
 * @param {number} [threshold]
 * @returns {boolean}
 */
export function shouldShowDevAccessWarning(wrongAttempts, threshold = DEV_ACCESS_WARNING_THRESHOLD) {
    return typeof wrongAttempts === 'number' && Number.isFinite(wrongAttempts) && wrongAttempts > threshold;
}

