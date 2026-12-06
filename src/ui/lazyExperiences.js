/**
 * ============================================================================
 * CHARGEMENT À LA DEMANDE (CODE-SPLITTING) DES INTROS & MINI-JEUX PLEIN ÉCRAN
 * ============================================================================
 * Réduit drastiquement le JS initial téléchargé et compilé par iOS Safari tout
 * en préchargeant en silence la ressource utile dès l'ouverture d'une modale
 * pour une réactivité instantanée au clic.
 */

const introPromises = Object.create(null);
const gamePromises = Object.create(null);
const initializedGames = new Set();
const loadedGameModules = Object.create(null);

/* -------------------------------------------------------------------------
   1. ANIMATIONS D'INTRODUCTION (MONTAGNE, CAP FERRET, MUSÉUM)
   ------------------------------------------------------------------------- */
export function prefetchIntro(introKey) {
    if (!introKey) return null;
    if (introPromises[introKey]) return introPromises[introKey];

    if (introKey === 'capferret') {
        introPromises[introKey] = import('./intro-capferret.js');
    } else if (introKey === 'museum') {
        introPromises[introKey] = import('./intro-museum.js');
    } else {
        introPromises[introKey] = import('./intro-montagne.js');
    }

    return introPromises[introKey];
}

export async function playIntroLazy(introKey, callbacks = {}) {
    const key = introKey === 'capferret' || introKey === 'museum' ? introKey : 'mountain';
    const mod = await prefetchIntro(key);
    if (key === 'capferret') {
        mod.lancerIntroCapFerret(callbacks);
    } else if (key === 'museum') {
        mod.lancerIntroMuseum(callbacks);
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
}
