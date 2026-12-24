/**
 * ============================================================================
 * POINT D'ENTRÉE PRINCIPAL — CLARENDRIER
 * ============================================================================
 * Architecture modulaire :
 *  - src/data/calendarData.js : Toutes les données modifiables (cases, textes, dates, images)
 *  - src/logic/state.js       : Logique de déverrouillage, localStorage & synchronisation cloud
 *  - src/utils/helpers.js     : Fonctions utilitaires pures (maths, couleurs, audio, texte)
 *  - src/ui/*                 : Rendu de l'interface, modales et mini-jeux plein écran
 * ============================================================================
 */

import { initGate } from './src/ui/gate.js';
import { renderGrid } from './src/ui/calendarGrid.js';
import { initHangingBaublesPhysics } from './src/ui/hangingBaubles.js';
import { initModalAndEscapeListeners, openModal } from './src/ui/modal.js';
import { initSecretFooterTrigger } from './src/ui/secretNotebook.js';
import { initDikdikEasterEgg } from './src/ui/dikdikEasterEgg.js';
import { initAppUpdater } from './src/ui/appUpdater.js';
import { initWelcomeIntroWatcher } from './src/ui/welcomeIntroWatcher.js';
import { initDay25RevealWatcher } from './src/ui/day25RevealWatcher.js';
import { isDayUnlocked } from './src/logic/state.js';
import { preloadAnnecyExperience } from './src/ui/lazyExperiences.js';

initModalAndEscapeListeners();
initSecretFooterTrigger();
initDikdikEasterEgg();
initAppUpdater();

initGate();
renderGrid();
initWelcomeIntroWatcher({ openDay1Modal: openModal });
initDay25RevealWatcher({ renderGrid });
initHangingBaublesPhysics();

// Précharge silencieusement l'animation 3D & la musique du jour 8 dès que la case est débloquée
if (isDayUnlocked(8)) {
    const startPreload = () => {
        preloadAnnecyExperience();
    };
    if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(startPreload, { timeout: 2000 });
    } else {
        window.setTimeout(startPreload, 1100);
    }
}