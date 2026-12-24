/**
 * ============================================================================
 * ACTUALISATION AUTOMATIQUE SUR TÉLÉPHONE (SIGNET / PWA FIGÉE EN ARRIÈRE-PLAN)
 * ============================================================================
 * - Vérifie silencieusement `/version.json` au retour sur l'application
 *   (visibilitychange, pageshow/bfcache, focus) et à intervalle régulier.
 * - Détecte aussi le passage à un nouveau jour (ex: minuit) si l'app est
 *   restée ouverte d'un jour sur l'autre.
 * - N'interrompt jamais une partie, un quiz, une carte à gratter ou une intro
 *   en cours : attend le retour à l'écran d'accueil avant de rafraîchir.
 * ============================================================================
 */

import {
    getLocalDateKey,
    hasCalendarDayChanged,
    getMsUntilNextMidnight,
    shouldCheckForUpdate,
    hasNewAppVersion,
    canReloadForVersion
} from '../logic/updateChecker.js';
import {
    modalOverlay,
    fsOverlay,
    fsQuizOverlay,
    fsCouponOverlay,
    fsScratchOverlay,
    fsWheelOverlay,
    fsDikdikOverlay
} from './dom.js';

const RELOAD_STATE_STORAGE_KEY = 'clarendrier_last_update_reload_v1';
const BACKGROUND_POLL_INTERVAL_MS = 120_000;
const PENDING_FLUSH_POLL_MS = 1_500;

function getCurrentBuildId() {
    return typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';
}

function readLastReloadState() {
    try {
        const raw = sessionStorage.getItem(RELOAD_STATE_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function writeLastReloadState(version, timestamp) {
    try {
        sessionStorage.setItem(
            RELOAD_STATE_STORAGE_KEY,
            JSON.stringify({ version, timestamp })
        );
    } catch {
        // Ignore si sessionStorage indisponible
    }
}

function isSafeToReload() {
    if (
        document.querySelector(
            '.intro-montagne-overlay, .intro-capferret-overlay, .intro-museum-overlay, .welcome-intro-overlay, .welcome-return-shield, .day25-return-shield, .day25-reveal-overlay'
        )
    ) {
        return false;
    }
    const activeOverlays = [
        modalOverlay,
        fsOverlay,
        fsQuizOverlay,
        fsCouponOverlay,
        fsScratchOverlay,
        fsWheelOverlay,
        fsDikdikOverlay
    ];
    return !activeOverlays.some((el) => el && el.classList.contains('active'));
}

async function performFreshReload(targetVersion) {
    writeLastReloadState(targetVersion, Date.now());
    try {
        // Force iOS WebKit / Safari à réactualiser son cache HTTP avant reload()
        await fetch(window.location.pathname || '/', {
            cache: 'reload',
            credentials: 'same-origin'
        });
    } catch {
        // On tente quand même le rechargement si hors-ligne temporaire
    }
    window.location.reload();
}

export function initAppUpdater() {
    const currentBuildId = getCurrentBuildId();
    const initialDateKey = getLocalDateKey(new Date());

    let lastCheckMs = 0;
    let isChecking = false;
    let isReloading = false;
    let pendingVersion = null;
    let pendingFlushTimer = null;

    function flushPendingUpdateIfSafe() {
        if (isReloading || !pendingVersion) return false;
        if (!isSafeToReload()) return false;

        const nowMs = Date.now();
        if (!canReloadForVersion(pendingVersion, readLastReloadState(), nowMs)) {
            pendingVersion = null;
            return false;
        }

        isReloading = true;
        if (pendingFlushTimer !== null) {
            clearInterval(pendingFlushTimer);
            pendingFlushTimer = null;
        }
        performFreshReload(pendingVersion);
        return true;
    }

    function schedulePendingFlush() {
        if (flushPendingUpdateIfSafe() || pendingFlushTimer !== null) return;
        pendingFlushTimer = window.setInterval(() => {
            if (!pendingVersion || isReloading) {
                clearInterval(pendingFlushTimer);
                pendingFlushTimer = null;
                return;
            }
            flushPendingUpdateIfSafe();
        }, PENDING_FLUSH_POLL_MS);
    }

    async function checkForUpdate({ force = false } = {}) {
        if (isReloading || isChecking) return;
        if (document.visibilityState === 'hidden') return;

        const now = new Date();
        const nowMs = now.getTime();

        if (hasCalendarDayChanged(initialDateKey, now)) {
            const newDayToken = `day:${getLocalDateKey(now)}`;
            if (canReloadForVersion(newDayToken, readLastReloadState(), nowMs)) {
                pendingVersion = newDayToken;
                schedulePendingFlush();
                return;
            }
        }

        if (!force && !shouldCheckForUpdate(nowMs, lastCheckMs)) {
            return;
        }

        isChecking = true;
        lastCheckMs = nowMs;

        try {
            const res = await fetch(`/version.json?_t=${nowMs}`, {
                cache: 'no-store',
                headers: { 'Cache-Control': 'no-cache' }
            });
            if (!res.ok) return;

            const data = await res.json();
            const remoteVersion = data && typeof data.version === 'string' ? data.version : '';
            if (
                hasNewAppVersion(currentBuildId, remoteVersion) &&
                canReloadForVersion(remoteVersion, readLastReloadState(), Date.now())
            ) {
                pendingVersion = remoteVersion;
                schedulePendingFlush();
            }
        } catch {
            // Hors-ligne ou erreur réseau passagère : réessaiera au prochain retour
        } finally {
            isChecking = false;
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            checkForUpdate({ force: true });
        }
    });

    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
            checkForUpdate({ force: true });
        }
    });

    window.addEventListener('focus', () => {
        checkForUpdate();
    });

    window.setInterval(() => {
        checkForUpdate();
    }, BACKGROUND_POLL_INTERVAL_MS);

    // Vérification exacte au passage à minuit (00:00:01) si l'app reste ouverte à l'écran
    window.setTimeout(() => {
        checkForUpdate({ force: true });
    }, getMsUntilNextMidnight(new Date(), 1000));

    // Vérification initiale discrète après le démarrage
    window.setTimeout(() => {
        checkForUpdate({ force: true });
    }, 1500);
}
