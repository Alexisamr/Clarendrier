/**
 * ============================================================================
 * CHARGEMENT À LA DEMANDE (CODE-SPLITTING) DES INTROS & MINI-JEUX PLEIN ÉCRAN
 * ============================================================================
 * Réduit drastiquement le JS initial téléchargé et compilé par iOS Safari tout
 * en préchargeant en silence la ressource utile dès l'ouverture d'une modale
 * pour une réactivité instantanée au clic.
 */

import { ASSET_PATHS } from '../data/calendarData.js';

const introPromises = Object.create(null);
const gamePromises = Object.create(null);
const initializedGames = new Set();
const loadedGameModules = Object.create(null);
let annecyMusicBufferPromise = null;
let annecyPreloadStarted = false;

/* -------------------------------------------------------------------------
   1. ANIMATIONS D'INTRODUCTION (MONTAGNE, CAP FERRET, MUSÉUM, ANNECY)
   ------------------------------------------------------------------------- */
export function prefetchAnnecyMusicBuffer() {
    if (annecyMusicBufferPromise) return annecyMusicBufferPromise;
    annecyMusicBufferPromise = fetch(ASSET_PATHS.ANNECY_MUSIC)
        .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.arrayBuffer();
        })
        .catch(() => {
            annecyMusicBufferPromise = null;
            return null;
        });
    return annecyMusicBufferPromise;
}

export function prefetchIntro(introKey) {
    if (!introKey) return null;
    if (introPromises[introKey]) return introPromises[introKey];

    if (introKey === 'capferret') {
        introPromises[introKey] = import('./intro-capferret.js');
    } else if (introKey === 'museum') {
        introPromises[introKey] = import('./intro-museum.js');
    } else if (introKey === 'annecy') {
        introPromises[introKey] = import('./intro-annecy.js');
    } else {
        introPromises[introKey] = import('./intro-montagne.js');
    }

    return introPromises[introKey];
}

/**
 * Précharge en arrière-plan tout ce qui peut l'être pour la case 8 (Annecy 3D) :
 * - le bundle JS / Three.js
 * - la piste MP3 "Evergreen" en mémoire (ArrayBuffer)
 * - les textures procédurales 2D mises en cache
 */
export function preloadAnnecyExperience() {
    prefetchAnnecyMusicBuffer();
    const modPromise = prefetchIntro('annecy');
    if (!annecyPreloadStarted && modPromise) {
        annecyPreloadStarted = true;
        modPromise
            .then((mod) => {
                if (typeof mod.prewarmAnnecyAssets === 'function') {
                    mod.prewarmAnnecyAssets();
                }
            })
            .catch(() => {
                annecyPreloadStarted = false;
            });
    }
    return modPromise;
}

export function createPreUnlockedAudioContext() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        // Débloque immédiatement la sortie audio sur iOS Safari dans le geste utilisateur synchrone
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        return ctx;
    } catch {
        return null;
    }
}

export async function playIntroLazy(introKey, callbacks = {}) {
    const key =
        introKey === 'capferret' || introKey === 'museum' || introKey === 'annecy'
            ? introKey
            : 'mountain';

    // Capture le geste utilisateur (clic) de manière synchrone AVANT le premier await
    const preUnlockedAudioContext =
        key === 'annecy'
            ? (callbacks.audioContext || createPreUnlockedAudioContext())
            : null;

    if (key === 'annecy') {
        prefetchAnnecyMusicBuffer();
    }

    const mod = await prefetchIntro(key);
    if (key === 'capferret') {
        mod.lancerIntroCapFerret(callbacks);
    } else if (key === 'museum') {
        mod.lancerIntroMuseum(callbacks);
    } else if (key === 'annecy') {
        mod.lancerIntroAnnecy({
            ...callbacks,
            audioContext: preUnlockedAudioContext,
            musicBufferPromise: annecyMusicBufferPromise
        });
    } else {
        mod.playMountainIntro(callbacks);
    }
}

export function prefetchWelcomeIntro() {
    if (!introPromises.welcome) {
        introPromises.welcome = import('./welcomeIntroPlayer.js');
    }
    return introPromises.welcome;
}

export async function playWelcomeIntroLazy(options = {}) {
    const mod = await prefetchWelcomeIntro();
    mod.playWelcomeIntro(options);
}

export function prefetchDay25Reveal() {
    if (!introPromises.day25Reveal) {
        introPromises.day25Reveal = import('./day25RevealPlayer.js');
    }
    return introPromises.day25Reveal;
}

export async function playDay25RevealLazy(options = {}) {
    const mod = await prefetchDay25Reveal();
    mod.playDay25Reveal(options);
}

/* -------------------------------------------------------------------------
   2. MINI-JEUX & EXPÉRIENCES PLEIN ÉCRAN
   ------------------------------------------------------------------------- */
async function loadModuleOnce(key, importer, initFnName) {
    if (!gamePromises[key]) {
        gamePromises[key] = importer().then((mod) => {
            loadedGameModules[key] = mod;
            if (initFnName && !initializedGames.has(key) && typeof mod[initFnName] === 'function') {
                initializedGames.add(key);
                mod[initFnName]();
            }
            return mod;
        });
    }
    return gamePromises[key];
}

export function prefetchGameExperience(gameType) {
    switch (gameType) {
        case 'ferret':
            return loadModuleOnce('ferret', () => import('./ferretGame.js'), 'initFullscreenGameListeners');
        case 'midnight_swim':
            // Partage la fermeture de #fs-game-overlay avec ferretGame
            loadModuleOnce('ferret', () => import('./ferretGame.js'), 'initFullscreenGameListeners');
            return loadModuleOnce('midnight_swim', () => import('./midnightSwim.js'), null);
        case 'quiz_ete':
            return loadModuleOnce('quiz_ete', () => import('./quiz.js'), 'initQuizListeners');
        case 'coupon':
            return loadModuleOnce('coupon', () => import('./coupon.js'), 'initCouponListeners');
        case 'scratch_card':
            return loadModuleOnce('scratch_card', () => import('./scratchCard.js'), 'initScratchCardListeners');
        case 'lucky_wheel':
            return loadModuleOnce('lucky_wheel', () => import('./luckyWheel.js'), 'initLuckyWheelListeners');
        case 'holiday_snowglobe':
            return loadModuleOnce('holiday_snowglobe', () => import('./snowglobe.js'), null);
        case 'museum_gallery':
            // Partage la fermeture de #fs-game-overlay avec ferretGame
            loadModuleOnce('ferret', () => import('./ferretGame.js'), 'initFullscreenGameListeners');
            return loadModuleOnce('museum_gallery', () => import('./museumGame.js'), null);
        default:
            return null;
    }
}

export async function launchGameExperience(gameType, item, extraArg) {
    const mod = await prefetchGameExperience(gameType);
    if (!mod) return;

    if (gameType === 'ferret') {
        mod.launchFullscreenFerretGame(item, extraArg);
    } else if (gameType === 'midnight_swim') {
        await loadModuleOnce('ferret', () => import('./ferretGame.js'), 'initFullscreenGameListeners');
        mod.launchFullscreenMidnightSwim(item);
    } else if (gameType === 'quiz_ete') {
        mod.launchFullscreenQuiz(item);
    } else if (gameType === 'coupon') {
        mod.launchFullscreenCoupon(item);
    } else if (gameType === 'scratch_card') {
        mod.launchFullscreenScratchCard(item, extraArg);
    } else if (gameType === 'lucky_wheel') {
        mod.launchFullscreenLuckyWheel(item);
    } else if (gameType === 'holiday_snowglobe') {
        mod.launchFullscreenSnowglobe(item);
    } else if (gameType === 'museum_gallery') {
        await loadModuleOnce('ferret', () => import('./ferretGame.js'), 'initFullscreenGameListeners');
        mod.launchFullscreenMuseumGame(item);
    }
}

export function closeLoadedExperience(key) {
    const mod = loadedGameModules[key];
    if (!mod) return;
    if (key === 'scratch_card' && mod.closeFullscreenScratchCard) mod.closeFullscreenScratchCard();
    else if (key === 'coupon' && mod.closeFullscreenCoupon) mod.closeFullscreenCoupon();
    else if (key === 'quiz_ete' && mod.closeFullscreenQuiz) mod.closeFullscreenQuiz();
    else if (key === 'ferret' && mod.closeFullscreenGame) mod.closeFullscreenGame();
    else if (key === 'lucky_wheel' && mod.closeFullscreenLuckyWheel) mod.closeFullscreenLuckyWheel();
    else if (key === 'holiday_snowglobe' && mod.closeFullscreenSnowglobe) mod.closeFullscreenSnowglobe();
}
