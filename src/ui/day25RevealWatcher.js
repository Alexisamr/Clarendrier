/**
 * ============================================================================
 * DÉTECTION DU RETOUR APRÈS LA CASE 24 & BOUTON INVISIBLE PLEIN ÉCRAN (CASE 25)
 * ============================================================================
 * - Léger et toujours actif dès le démarrage
 * - Dès que Clara ouvre la case du 24, retient cet état dans localStorage et
 *   surveille son retour sur l'application (mise en veille, changement d'app,
 *   retour d'arrière-plan ou réouverture complète).
 * - À son retour (et une seule fois), place un énorme bouton invisible couvrant
 *   tout l'écran : dès qu'elle appuie n'importe où, l'animation spéciale
 *   d'apparition de la case 25 se lance et la case 25 reste ensuite dans la grille.
 */

import {
    isDay24OpenedFor25,
    markDay24OpenedFor25,
    isDay25Revealed,
    markDay25Revealed,
    getScheduledGateQuestion
} from '../logic/state.js';
import {
    DAY25_STAY_ON_PAGE_FALLBACK_MS,
    shouldArmDay25ReturnShield,
    shouldArmDay25AfterStayOnPage
} from '../logic/day25RevealLogic.js';
import { modalOverlay } from './dom.js';
import {
    prefetchDay25Reveal,
    playDay25RevealLazy
} from './lazyExperiences.js';

const MIN_AWAY_DELAY_MS = 350;

let isWatcherInitialized = false;
let hasLeftPageSinceDay24 = false;
let day24OpenTimestamp = 0;
let stayOnPageTimerId = null;
let shieldButtonEl = null;
let isLaunchingReveal = false;
let renderGridCallback = null;

function clearStayOnPageFallbackTimer() {
    if (stayOnPageTimerId !== null) {
        clearTimeout(stayOnPageTimerId);
        stayOnPageTimerId = null;
    }
}

function scheduleStayOnPageFallbackTimer(delayMs = DAY25_STAY_ON_PAGE_FALLBACK_MS) {
    clearStayOnPageFallbackTimer();
    if (!isDay25ReturnPending() || shieldButtonEl || isLaunchingReveal) return;

    const targetDelayMs = Math.max(0, Number(delayMs) || 0);
    const scheduleTick = (waitMs) => {
        stayOnPageTimerId = window.setTimeout(() => {
            stayOnPageTimerId = null;
            if (shieldButtonEl || isLaunchingReveal || !isDay25ReturnPending()) return;

            const elapsedSinceOpen = Date.now() - day24OpenTimestamp;
            if (
                shouldArmDay25AfterStayOnPage({
                    day24Opened: isDay24OpenedFor25(),
                    day25Revealed: isDay25Revealed(),
                    elapsedSinceDay24OpenMs: elapsedSinceOpen,
                    fallbackDelayMs: targetDelayMs
                })
            ) {
                armDay25ReturnShield();
            } else {
                const remainingMs = Math.max(25, targetDelayMs - elapsedSinceOpen);
                scheduleTick(remainingMs);
            }
        }, waitMs);
    };

    scheduleTick(targetDelayMs);
}

export function isDay25ReturnPending() {
    return shouldArmDay25ReturnShield({
        day24Opened: isDay24OpenedFor25(),
        day25Revealed: isDay25Revealed()
    });
}

export function isDay25ReturnShieldActive() {
    return shieldButtonEl !== null;
}

export function removeDay25ReturnShield() {
    clearStayOnPageFallbackTimer();
    hasLeftPageSinceDay24 = false;
    day24OpenTimestamp = 0;
    if (shieldButtonEl) {
        shieldButtonEl.remove();
        shieldButtonEl = null;
    }
}

function runDay25RevealSequence() {
    if (isLaunchingReveal) return;
    isLaunchingReveal = true;

    markDay25Revealed();
    removeDay25ReturnShield();

    // Si la modale du 24 était encore ouverte sur l'écran, on la referme proprement
    // pour que l'animation dévoile la case du 25 directement sur la grille.
    if (modalOverlay && modalOverlay.classList.contains('active')) {
        modalOverlay.classList.remove('active', 'is-dev-code-only');
        modalOverlay.setAttribute('aria-hidden', 'true');
    }

    playDay25RevealLazy({
        onRevealInGrid: () => {
            if (typeof renderGridCallback === 'function') {
                renderGridCallback();
            }
        },
        onComplete: () => {
            isLaunchingReveal = false;
        }
    }).catch(() => {
        if (typeof renderGridCallback === 'function') {
            renderGridCallback();
        }
        isLaunchingReveal = false;
    });
}

export function launchDay25RevealFromDev() {
    runDay25RevealSequence();
}

export function armDay25ReturnShield({ force = false } = {}) {
    if (shieldButtonEl || isLaunchingReveal) return;
    if (!force && !isDay25ReturnPending()) return;

    clearStayOnPageFallbackTimer();
    prefetchDay25Reveal();

    const shield = document.createElement('button');
    shield.type = 'button';
    shield.className = 'day25-return-shield';
    shield.dataset.testid = 'day25-return-shield';
    shield.setAttribute('aria-label', 'Appuyer pour découvrir la surprise du 25 décembre');

    const triggerReveal = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        runDay25RevealSequence();
    };

    shield.addEventListener('click', triggerReveal);
    shield.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    shield.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });

    document.body.appendChild(shield);
    shieldButtonEl = shield;
}

/**
 * Appelé dès que Clara ouvre la case du 24 décembre.
 */
export function notifyDay24Opened() {
    if (isDay25Revealed()) return;
    markDay24OpenedFor25();
    if (!isDay25ReturnPending()) return;

    day24OpenTimestamp = Date.now();
    hasLeftPageSinceDay24 = false;
    prefetchDay25Reveal();
    // Sécurité : arme aussi le bouton invisible après 20s même si elle ne quitte pas la page
    scheduleStayOnPageFallbackTimer(DAY25_STAY_ON_PAGE_FALLBACK_MS);
}

function handlePageLeave() {
    if (!isDay25ReturnPending()) return;
    hasLeftPageSinceDay24 = true;
}

function handlePossibleReturn(forceFromBfcache = false) {
    if (!isDay25ReturnPending()) return;
    if (shieldButtonEl || isLaunchingReveal) return;

    const elapsedSinceOpen = Date.now() - day24OpenTimestamp;
    if (forceFromBfcache || (hasLeftPageSinceDay24 && elapsedSinceOpen >= MIN_AWAY_DELAY_MS)) {
        armDay25ReturnShield();
    }
}

export function initDay25RevealWatcher({ renderGrid } = {}) {
    if (typeof renderGrid === 'function') {
        renderGridCallback = renderGrid;
    }
    if (isWatcherInitialized) return;
    isWatcherInitialized = true;

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            handlePageLeave();
        } else {
            handlePossibleReturn(false);
        }
    });

    window.addEventListener('blur', () => {
        handlePageLeave();
    });

    window.addEventListener('pagehide', () => {
        handlePageLeave();
    });

    window.addEventListener('focus', () => {
        handlePossibleReturn(false);
    });

    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
            handlePossibleReturn(true);
        } else {
            handlePossibleReturn(false);
        }
    });

    // Cas où Clara revient après avoir fermé l'app ou rechargé l'onglet après la case 24
    if (isDay25ReturnPending() && !getScheduledGateQuestion()) {
        armDay25ReturnShield();
    }
}
