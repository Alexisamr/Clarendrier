/**
 * ============================================================================
 * LECTEUR DE L'INTRO DE BIENVENUE (GÉNÉRIQUE + SCROLL SYNCHRONISÉ CASE 1 -> 24)
 * ============================================================================
 * Chargé à la demande (code-splitting) pour garder le démarrage léger sur iPhone 13.
 * - Ferme la case 1 et place le calendrier tout en haut
 * - Recouvre l'écran d'un voile noir qui bloque toute interaction
 * - Fait défiler les paragraphes comme un générique en synchronisant exactement
 *   le défilement du calendrier en arrière-plan jusqu'à la case 24
 * - Fait disparaître doucement le voile noir à la fin
 */

import { WELCOME_INTRO_CONFIG } from '../data/welcomeIntroConfig.js';
import { computeWelcomeIntroFrame } from '../logic/welcomeIntroLogic.js';
import { setThemeColor, resetThemeColor } from '../utils/helpers.js';
import { closeModal } from './modal.js';
import { createIntroCloseButton } from './introCloseButton.js';

let activeWelcomeCleanup = null;

export function isWelcomeIntroPlaying() {
    return activeWelcomeCleanup !== null;
}

export function playWelcomeIntro({
    durationMs = WELCOME_INTRO_CONFIG.TOTAL_DURATION_MS,
    onComplete
} = {}) {
    if (activeWelcomeCleanup) {
        activeWelcomeCleanup();
        activeWelcomeCleanup = null;
    }

    // Ferme la case 1 (ou le menu secret en mode replay) pour afficher l'accueil complet
    closeModal();

    // Repart tout en haut du calendrier pour que le défilement atteigne la case 24 en fin de texte
    window.scrollTo(0, 0);

    const overlay = document.createElement('div');
    overlay.className = 'welcome-intro-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Message de bienvenue');
    overlay.dataset.welcomePhase = 'fading-in';
    overlay.dataset.welcomeProgress = '0';

    const viewport = document.createElement('div');
    viewport.className = 'welcome-intro-viewport';

    const credits = document.createElement('div');
    credits.className = 'welcome-intro-credits';

    WELCOME_INTRO_CONFIG.PARAGRAPHS.forEach((paragraphText) => {
        const p = document.createElement('p');
        p.className = 'welcome-intro-paragraph';
        p.textContent = paragraphText;
        credits.appendChild(p);
    });

    const closeBtn = createIntroCloseButton(() => {
        if (isFinished) return;
        window.scrollTo(0, 0);
        cleanup();
        if (typeof onComplete === 'function') {
            onComplete();
        }
    });

    viewport.appendChild(credits);
    overlay.appendChild(viewport);
    overlay.appendChild(closeBtn);
    document.body.appendChild(overlay);
    setThemeColor('#0D1411');

    // Bloque toute interaction (clic, toucher, molette, clavier) sauf la petite croix de fermeture
    const isCloseTarget = (e) => e.target instanceof Element && Boolean(e.target.closest('.intro-close-btn'));
    const blockEvent = (e) => {
        if (isCloseTarget(e)) return;
        e.preventDefault();
        e.stopPropagation();
    };
    const blockKeyEvent = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    overlay.addEventListener('touchstart', blockEvent, { passive: false });
    overlay.addEventListener('touchmove', blockEvent, { passive: false });
    overlay.addEventListener('wheel', blockEvent, { passive: false });
    overlay.addEventListener('pointerdown', blockEvent, { passive: false });
    overlay.addEventListener('click', blockEvent, true);
    window.addEventListener('wheel', blockEvent, { passive: false });
    window.addEventListener('touchmove', blockEvent, { passive: false });
    window.addEventListener('keydown', blockKeyEvent, true);

    let viewportHeight = window.innerHeight;
    let textHeight = credits.offsetHeight || 680;
    let maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    function measureDimensions() {
        viewportHeight = window.innerHeight;
        textHeight = credits.offsetHeight || textHeight;
        maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    measureDimensions();
    window.addEventListener('resize', measureDimensions);

    let isFinished = false;
    let animId = null;
    let lastAppliedScrollY = -1;
    let lastPhase = '';

    // Gère les pauses si Clara change d'onglet en cours d'intro pour ne pas sauter le texte
    let elapsedMs = 0;
    let lastFrameTime = performance.now();

    function cleanup() {
        isFinished = true;
        if (animId !== null) {
            cancelAnimationFrame(animId);
            animId = null;
        }
        overlay.removeEventListener('touchstart', blockEvent);
        overlay.removeEventListener('touchmove', blockEvent);
        overlay.removeEventListener('wheel', blockEvent);
        overlay.removeEventListener('pointerdown', blockEvent);
        overlay.removeEventListener('click', blockEvent, true);
        window.removeEventListener('wheel', blockEvent);
        window.removeEventListener('touchmove', blockEvent);
        window.removeEventListener('keydown', blockKeyEvent, true);
        window.removeEventListener('resize', measureDimensions);
        overlay.remove();
        resetThemeColor();
        activeWelcomeCleanup = null;
    }

    activeWelcomeCleanup = cleanup;

    function tick(now) {
        if (isFinished) return;

        // Ne progresse pas tant que l'onglet est caché (cap delta à 100ms pour éviter les sauts)
        const dt = document.hidden ? 0 : Math.min(100, Math.max(0, now - lastFrameTime));
        lastFrameTime = now;
        elapsedMs += dt;

        const frame = computeWelcomeIntroFrame({
            elapsedMs,
            totalDurationMs: durationMs,
            fadeInMs: WELCOME_INTRO_CONFIG.FADE_IN_MS,
            fadeOutMs: WELCOME_INTRO_CONFIG.FADE_OUT_MS,
            viewportHeight,
            textHeight,
            maxScrollY,
            endMarginPx: WELCOME_INTRO_CONFIG.TEXT_END_MARGIN_PX
        });

        overlay.style.opacity = frame.veilOpacity.toFixed(4);
        credits.style.transform = `translate3d(0, ${frame.textY.toFixed(2)}px, 0)`;

        if (Math.abs(frame.calendarScrollY - lastAppliedScrollY) >= 0.5) {
            lastAppliedScrollY = frame.calendarScrollY;
            window.scrollTo(0, frame.calendarScrollY);
        }

        if (frame.phase !== lastPhase) {
            lastPhase = frame.phase;
            overlay.dataset.welcomePhase = frame.phase;
        }
        overlay.dataset.welcomeProgress = frame.crawlProgress.toFixed(3);

        if (frame.isFinished) {
            // S'assure que le fond est bien arrivé en bas (case 24) avant de rendre la main
            window.scrollTo(0, maxScrollY);
            cleanup();
            if (typeof onComplete === 'function') {
                onComplete();
            }
            return;
        }

        animId = requestAnimationFrame(tick);
    }

    animId = requestAnimationFrame(tick);
}
