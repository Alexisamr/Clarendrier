/**
 * ============================================================================
 * LOGIQUE PURE — VALIDATION DU CODE D'ACCÈS AU MENU DEV SECRET
 * ============================================================================
 */

import { DEV_ACCESS_CODE } from '../data/calendarData.js';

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
