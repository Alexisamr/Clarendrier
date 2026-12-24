/**
 * ============================================================================
 * ANIMATION SPÉCIALE DE RÉVÉLATION — CASE SECRÈTE DU 25 DÉCEMBRE
 * ============================================================================
 * Chargée à la demande (code-splitting) dès le retour de Clara après la case 24.
 * Acte 1 : Voile crépusculaire doux + poussière d'étoiles dorées + phrase d'annonce
 * Acte 2 : Éclosion d'une étoile de Noël qui donne naissance à la case 25 (Nuit & Or)
 * Acte 3 : La case 25 glisse directement se poser à sa place sous la case 24
 */

import { CALENDAR_CONFIG, UI_TEXTS } from '../data/calendarData.js';
import {
    DAY25_REVEAL_TIMING,
    computeDay25RevealFrame
} from '../logic/day25RevealLogic.js';
import { setThemeColor, resetThemeColor } from '../utils/helpers.js';
import { closeModal } from './modal.js';
import { createIntroCloseButton } from './introCloseButton.js';

let activeRevealCleanup = null;

export function isDay25RevealPlaying() {
    return activeRevealCleanup !== null;
}

function buildDay25StarFlankSvg(side) {
    return `
        <svg class="day-25-flank ${side}" width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M16 2.5L18.6 11.4L27.5 14L18.6 16.6L16 25.5L13.4 16.6L4.5 14L13.4 11.4L16 2.5Z" fill="#E8C98A"/>
            <path d="M16 6.5L17.4 12.6L23.5 14L17.4 15.4L16 21.5L14.6 15.4L8.5 14L14.6 12.6L16 6.5Z" fill="#FFF6E2"/>
            <circle cx="8" cy="7.5" r="1.2" fill="#D8B46C" opacity="0.8"/>
            <circle cx="24" cy="21" r="1.2" fill="#D8B46C" opacity="0.8"/>
        </svg>
    `;
}

function buildCenterStarSvg() {
    return `
        <svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
            <defs>
                <radialGradient id="d25-star-core" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#FFFDF6"/>
                    <stop offset="55%" stop-color="#F2D497"/>
                    <stop offset="100%" stop-color="#C59B5F"/>
                </radialGradient>
            </defs>
            <path d="M40 4L45.8 30.2L72 36L45.8 41.8L40 68L34.2 41.8L8 36L34.2 30.2L40 4Z" fill="url(#d25-star-core)"/>
            <path d="M40 16L43.2 32.8L60 36L43.2 39.2L40 56L36.8 39.2L20 36L36.8 32.8L40 16Z" fill="#FFFDF6" opacity="0.88"/>
        </svg>
    `;
}


function createStardustParticles(count, width, height) {
    const particles = [];
    for (let i = 0; i < count; i++) {
        particles.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 14,
            vy: -(10 + Math.random() * 22),
            radius: 0.9 + Math.random() * 2.1,
            phase: Math.random() * Math.PI * 2,
            speed: 1.4 + Math.random() * 2.4,
            warm: Math.random() > 0.35
        });
    }
    return particles;
}

export function playDay25Reveal({
    onRevealInGrid,
    onComplete
} = {}) {
    if (activeRevealCleanup) {
        activeRevealCleanup();
        activeRevealCleanup = null;
    }

    closeModal();

    const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Insère immédiatement la vraie case 25 dans la grille (invisible pendant le vol)
    if (typeof onRevealInGrid === 'function') {
        onRevealInGrid();
    }

    const realDay25Card = document.querySelector(`.day-card[data-day="${CALENDAR_CONFIG.CHRISTMAS_DAY}"]`);

    if (prefersReducedMotion) {
        if (realDay25Card) {
            realDay25Card.scrollIntoView({ behavior: 'auto', block: 'center' });
            realDay25Card.classList.add('is-just-revealed');
        }
        if (typeof onComplete === 'function') {
            onComplete();
        }
        return;
    }

    if (realDay25Card) {
        realDay25Card.classList.add('is-flight-placeholder');
    }

    // Fait défiler en bas du calendrier pour que l'emplacement de la case 25 soit bien visible à l'atterrissage
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, maxScrollY);

    const overlay = document.createElement('div');
    overlay.className = 'day25-reveal-overlay';
    overlay.dataset.testid = 'day25-reveal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Apparition de la case du 25 décembre');

    const veil = document.createElement('div');
    veil.className = 'day25-reveal-veil';

    const canvas = document.createElement('canvas');
    canvas.className = 'day25-reveal-canvas';

    const whisper = document.createElement('div');
    whisper.className = 'day25-reveal-whisper';
    whisper.innerHTML = `
        <p class="day25-reveal-whisper-kicker">Ce calendrier est un peu spécial…</p>
        <p class="day25-reveal-whisper-title">Il reste encore une dernière et ultime case.</p>
    `;

    const starWrap = document.createElement('div');
    starWrap.className = 'day25-reveal-star';
    starWrap.innerHTML = `<div class="day25-reveal-star-glow"></div>${buildCenterStarSvg()}`;

    const flightCard = document.createElement('div');
    flightCard.className = 'day25-reveal-card-flight';
    flightCard.innerHTML = `
        ${buildDay25StarFlankSvg('left')}
        <span class="day-kicker">${UI_TEXTS.CARD_KICKER_DAY_25}</span>
        <span class="day-number">${CALENDAR_CONFIG.CHRISTMAS_DAY}</span>
        ${buildDay25StarFlankSvg('right')}
    `;

    let isFinished = false;
    let hasLanded = false;
    let animId = null;

    const finalizeLanding = () => {
        if (hasLanded) return;
        hasLanded = true;
        const cardEl = document.querySelector(`.day-card[data-day="${CALENDAR_CONFIG.CHRISTMAS_DAY}"]`);
        if (cardEl) {
            cardEl.classList.remove('is-flight-placeholder');
            cardEl.classList.remove('is-just-revealed');
            void cardEl.offsetWidth;
            cardEl.classList.add('is-just-revealed');
        }
    };

    const closeBtn = createIntroCloseButton(() => {
        if (isFinished) return;
        finalizeLanding();
        cleanup();
        if (typeof onComplete === 'function') {
            onComplete();
        }
    });

    overlay.appendChild(veil);
    overlay.appendChild(canvas);
    overlay.appendChild(whisper);
    overlay.appendChild(starWrap);
    overlay.appendChild(flightCard);
    overlay.appendChild(closeBtn);
    document.body.appendChild(overlay);
    setThemeColor('#14110F');

    const isCloseTarget = (e) => e.target instanceof Element && Boolean(e.target.closest('.intro-close-btn'));
    const blockEvent = (e) => {
        if (isCloseTarget(e)) return;
        e.preventDefault();
        e.stopPropagation();
    };
    overlay.addEventListener('touchmove', blockEvent, { passive: false });
    overlay.addEventListener('wheel', blockEvent, { passive: false });

    const ctx = canvas.getContext('2d');
    let viewportW = Math.max(1, window.innerWidth);
    let viewportH = Math.max(1, window.innerHeight);
    let particles = createStardustParticles(46, viewportW, viewportH);

    // Mesure de la géométrie exacte de la case 25 dans la grille
    let targetRect = {
        left: viewportW * 0.1,
        top: viewportH * 0.72,
        width: Math.min(540, viewportW - 40),
        height: 118
    };

    function measureLayout() {
        viewportW = Math.max(1, window.innerWidth);
        viewportH = Math.max(1, window.innerHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(viewportW * dpr);
        canvas.height = Math.round(viewportH * dpr);
        if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        const cardEl = document.querySelector(`.day-card[data-day="${CALENDAR_CONFIG.CHRISTMAS_DAY}"]`);
        if (cardEl) {
            const r = cardEl.getBoundingClientRect();
            if (r.width > 10 && r.height > 10) {
                targetRect = {
                    left: r.left,
                    top: r.top,
                    width: r.width,
                    height: r.height
                };
            }
        }

        flightCard.style.width = `${targetRect.width}px`;
        flightCard.style.height = `${targetRect.height}px`;
    }

    measureLayout();
    window.addEventListener('resize', measureLayout);

    function cleanup() {
        isFinished = true;
        if (animId !== null) {
            cancelAnimationFrame(animId);
            animId = null;
        }
        overlay.removeEventListener('touchmove', blockEvent);
        overlay.removeEventListener('wheel', blockEvent);
        window.removeEventListener('resize', measureLayout);
        overlay.remove();
        resetThemeColor();
        activeRevealCleanup = null;
    }

    activeRevealCleanup = cleanup;

    let elapsedMs = 0;
    let lastNow = performance.now();

    function drawStardust(dtSec, globalAlpha) {
        if (!ctx || viewportW < 1 || viewportH < 1) return;
        ctx.clearRect(0, 0, viewportW, viewportH);
        if (globalAlpha <= 0.005) return;

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.x += p.vx * dtSec;
            p.y += p.vy * dtSec;
            p.phase += p.speed * dtSec;

            if (p.y < -8) {
                p.y = viewportH + 8;
                p.x = Math.random() * viewportW;
            }
            if (p.x < -8) p.x = viewportW + 8;
            if (p.x > viewportW + 8) p.x = -8;

            const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase));
            const alpha = twinkle * globalAlpha * 0.78;
            ctx.fillStyle = p.warm
                ? `rgba(242, 212, 151, ${alpha.toFixed(3)})`
                : `rgba(255, 248, 236, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function tick(now) {
        if (isFinished) return;

        const dtMs = document.hidden ? 0 : Math.min(80, Math.max(0, now - lastNow));
        lastNow = now;
        elapsedMs += dtMs;

        const frame = computeDay25RevealFrame(elapsedMs, DAY25_REVEAL_TIMING);
        overlay.dataset.revealPhase = frame.phase;

        veil.style.opacity = frame.veilOpacity.toFixed(4);
        drawStardust(dtMs / 1000, frame.veilOpacity);

        // Whisper
        whisper.style.opacity = frame.whisperOpacity.toFixed(4);
        whisper.style.transform = `translate3d(-50%, calc(-50% + ${frame.whisperTranslateY.toFixed(2)}px), 0)`;

        // Étoile dorée
        starWrap.style.opacity = frame.starOpacity.toFixed(4);
        const starRot = (elapsedMs * 0.025) % 360;
        starWrap.style.transform = `translate3d(-50%, -50%, 0) scale(${frame.starScale.toFixed(3)}) rotate(${starRot.toFixed(1)}deg)`;

        // Carte cérémonielle en vol : naît au centre, puis glisse vers targetRect
        if (frame.cardOpacity > 0 && !frame.isLanded) {
            const centerX = (viewportW - targetRect.width) * 0.5;
            const centerY = (viewportH - targetRect.height) * 0.48;

            const currentX = centerX + (targetRect.left - centerX) * frame.glideProgress;
            const currentY = centerY + (targetRect.top - centerY) * frame.glideProgress;

            const bloomScale = 0.78 + 0.28 * frame.cardBloomProgress; // Monte à 1.06 au centre
            const currentScale = bloomScale + (1 - bloomScale) * frame.glideProgress;

            flightCard.style.opacity = frame.cardOpacity.toFixed(4);
            flightCard.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;
        } else if (frame.isLanded) {
            flightCard.style.opacity = '0';
            finalizeLanding();
        }

        if (frame.isFinished) {
            finalizeLanding();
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
