/**
 * ============================================================================
 * DÉTECTION DU RETOUR APRÈS LA CASE 1 SPOTIFY & BOUTON INVISIBLE PLEIN ÉCRAN
 * ============================================================================
 * - Léger et toujours actif dès le démarrage
 * - Dès que Clara clique sur la case 1 (Spotify), retient le clic dans localStorage
 *   et surveille son retour sur l'application (visibilitychange, focus, pageshow
 *   ou rechargement de la page)
 * - À son premier retour (et une seule fois), garde l'écran figé sur la case 1
 *   sous un bouton invisible plein écran : dès qu'elle appuie n'importe où,
 *   l'intro de bienvenue se lance et est marquée comme jouée.
 */

import { calendarData } from '../data/calendarData.js';
import {
    isDay1SpotifyClicked,
    markDay1SpotifyClicked,
    hasWelcomeIntroPlayed,
    markWelcomeIntroPlayed,
    getScheduledGateQuestion
} from '../logic/state.js';
import { shouldShowWelcomeIntroOnReturn } from '../logic/welcomeIntroLogic.js';
import { modalOverlay } from './dom.js';
import { prefetchWelcomeIntro, playWelcomeIntroLazy } from './lazyExperiences.js';

const MIN_AWAY_DELAY_MS = 350;

let isWatcherInitialized = false;
let hasLeftPageSinceClick = false;
let spotifyClickTimestamp = 0;
let shieldButtonEl = null;
let isLaunchingIntro = false;
let openDay1ModalCallback = null;

export function isWelcomeReturnPending() {
    return shouldShowWelcomeIntroOnReturn({
        spotifyClicked: isDay1SpotifyClicked(),
        introPlayed: hasWelcomeIntroPlayed()
    });
}

export function isWelcomeReturnShieldActive() {
    return shieldButtonEl !== null;
}

function openDay1FrozenForReturn() {
    const day1Item = calendarData.find((d) => d.day === 1);
    if (!day1Item || typeof openDay1ModalCallback !== 'function') return;
    if (!modalOverlay || !modalOverlay.classList.contains('active')) {
        openDay1ModalCallback(day1Item);
    }
}

function removeReturnShield() {
    if (shieldButtonEl) {
        shieldButtonEl.remove();
        shieldButtonEl = null;
    }
}

function armReturnShield() {
    if (shieldButtonEl || isLaunchingIntro) return;
    if (!isWelcomeReturnPending()) return;

    // Garde l'écran figé sur la case 1 (y compris après un rechargement de page iOS)
    openDay1FrozenForReturn();
    prefetchWelcomeIntro();

    const shield = document.createElement('button');
    shield.type = 'button';
    shield.className = 'welcome-return-shield';
    shield.setAttribute('aria-label', "Appuyer pour lancer le message d'accueil");

    const triggerWelcomeIntro = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (isLaunchingIntro) return;
        isLaunchingIntro = true;

        // Marque l'intro comme jouée dès le clic pour garantir un déclenchement unique
        markWelcomeIntroPlayed();
        removeReturnShield();

        playWelcomeIntroLazy({
            onComplete: () => {
                isLaunchingIntro = false;
            }
        }).catch(() => {
            isLaunchingIntro = false;
        });
    };

    shield.addEventListener('click', triggerWelcomeIntro);
    shield.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    shield.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });

    document.body.appendChild(shield);
    shieldButtonEl = shield;
}

/**
 * Appelé au clic sur le lien Spotify de la case 1.
 */
export function notifyDay1SpotifyClicked() {
    markDay1SpotifyClicked();
    if (!isWelcomeReturnPending()) return;

    spotifyClickTimestamp = Date.now();
    hasLeftPageSinceClick = false;
    prefetchWelcomeIntro();
}

function handlePageLeave() {
    if (!isWelcomeReturnPending()) return;
    hasLeftPageSinceClick = true;
}

function handlePossibleReturn(forceFromBfcache = false) {
    if (!isWelcomeReturnPending()) return;
    if (shieldButtonEl || isLaunchingIntro) return;

    const elapsedSinceClick = Date.now() - spotifyClickTimestamp;
    if (forceFromBfcache || (hasLeftPageSinceClick && elapsedSinceClick >= MIN_AWAY_DELAY_MS)) {
        armReturnShield();
    }
}

export function initWelcomeIntroWatcher({ openDay1Modal } = {}) {
    if (typeof openDay1Modal === 'function') {
        openDay1ModalCallback = openDay1Modal;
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

    // Cas du rechargement de la page après clic sur la case 1 Spotify (ex. iOS a rechargé l'onglet)
    if (isWelcomeReturnPending() && !getScheduledGateQuestion()) {
        armReturnShield();
    }
}
