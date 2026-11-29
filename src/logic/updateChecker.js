/**
 * ============================================================================
 * LOGIQUE PURE DE DÉTECTION DES MISES À JOUR & CHANGEMENT DE JOUR
 * ============================================================================
 */

export const UPDATE_CHECK_MIN_INTERVAL_MS = 10_000;
export const UPDATE_RELOAD_COOLDOWN_MS = 60_000;

/**
 * Retourne la clé calendaire locale au format YYYY-MM-DD.
 */
export function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Indique si la date du calendrier a changé depuis l'ouverture de la page
 * (ex. application restée figée en arrière-plan jusqu'au lendemain).
 */
export function hasCalendarDayChanged(initialDateKey, date = new Date()) {
    if (!initialDateKey || typeof initialDateKey !== 'string') return false;
    return getLocalDateKey(date) !== initialDateKey;
}

/**
 * Calcule le nombre de millisecondes jusqu'au prochain minuit local (+ marge).
 */
export function getMsUntilNextMidnight(date = new Date(), bufferMs = 1000) {
    const nextMidnight = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + 1,
        0,
        0,
        0,
        0
    );
    return Math.max(1000, nextMidnight.getTime() - date.getTime() + Math.max(0, bufferMs));
}

/**
 * Limite la fréquence des requêtes de vérification de version.
 */
export function shouldCheckForUpdate(nowMs, lastCheckMs, minIntervalMs = UPDATE_CHECK_MIN_INTERVAL_MS) {
    if (!Number.isFinite(lastCheckMs) || lastCheckMs <= 0) return true;
    return (nowMs - lastCheckMs) >= minIntervalMs;
}

/**
 * Compare la version embarquée avec la version publiée dans version.json.
 */
export function hasNewAppVersion(currentBuildId, remoteVersion) {
    if (typeof currentBuildId !== 'string' || typeof remoteVersion !== 'string') {
        return false;
    }
    const localId = currentBuildId.trim();
    const remoteId = remoteVersion.trim();
    if (!localId || !remoteId || localId === 'dev' || remoteId === 'dev') {
        return false;
    }
    return localId !== remoteId;
}

/**
 * Évite toute boucle de rechargement si le navigateur vient déjà de recharger
 * pour cette même version distante dans la fenêtre de temporisation.
 */
export function canReloadForVersion(
    remoteVersion,
    lastReloadState,
    nowMs = Date.now(),
    cooldownMs = UPDATE_RELOAD_COOLDOWN_MS
) {
    if (!remoteVersion) return false;
    if (!lastReloadState || lastReloadState.version !== remoteVersion) return true;
    const elapsed = nowMs - (Number(lastReloadState.timestamp) || 0);
    return elapsed >= cooldownMs;
}
