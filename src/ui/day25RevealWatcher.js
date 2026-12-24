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
import { shouldArmDay25ReturnShield } from '../logic/day25RevealLogic.js';
import {
    prefetchDay25Reveal,
    playDay25RevealLazy
} from './lazyExperiences.js';

const MIN_AWAY_DELAY_MS = 350;

let isWatcherInitialized = false;
let hasLeftPageSinceDay24 = false;
let day24OpenTimestamp = 0;
let shieldButtonEl = null;
let isLaunchingReveal = false;
let renderGridCallback = null;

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
