/**
 * ============================================================================
 * ANIMATION SPÉCIALE DE RÉVÉLATION — CASE SECRÈTE DU 25 DÉCEMBRE
 * ============================================================================
 * Chargée à la demande (code-splitting) dès le retour de Clara après la case 24.
 * Acte 1 : Voile crépusculaire doux + poussière d'étoiles dorées + phrase d'annonce
 * Acte 2 : Étoile dorée qui accélère sa rotation, vibre, s'agrandit puis s'ouvre en 2
 * Acte 3 : La case 25 jaillit hors de l'étoile avec une pluie d'étincelles dorées
 *          puis glisse directement se poser à sa place monumentale sous la case 24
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

/**
 * Construit une moitié exacte (gauche ou droite) de l'étoile 8 branches parfaitement centrée en (60, 60).
 * Réunies, les deux moitiés forment une étoile dorée sans couture ; au split, elles s'ouvrent nettement en deux.
 */
function buildStarHalfSvg(side) {
    const isLeft = side === 'left';
    const clipId = isLeft ? 'd25-star-clip-left' : 'd25-star-clip-right';
    const gradId = isLeft ? 'd25-star-core-left' : 'd25-star-core-right';
    const diagGradId = isLeft ? 'd25-star-diag-left' : 'd25-star-diag-right';
    const clipX = isLeft ? 0 : 59.65;
    const clipW = 60.35;

    return `
        <svg class="day25-reveal-star-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true">
            <defs>
                <clipPath id="${clipId}">
                    <rect x="${clipX}" y="0" width="${clipW}" height="120" />
                </clipPath>
                <radialGradient id="${gradId}" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#FFFDF7"/>
                    <stop offset="46%" stop-color="#F6DC9E"/>
                    <stop offset="82%" stop-color="#D7AF63"/>
                    <stop offset="100%" stop-color="#AE813B"/>
                </radialGradient>
                <linearGradient id="${diagGradId}" x1="20%" y1="20%" x2="80%" y2="80%">
                    <stop offset="0%" stop-color="#F2D497"/>
                    <stop offset="100%" stop-color="#B98A40"/>
                </linearGradient>
            </defs>
            <g clip-path="url(#${clipId})">
                <!-- 4 rayons diagonaux dorés (étoile 8 branches façon joyau de Noël) -->
                <path d="M60 32 L68 52 L88 32 L68 60 L88 88 L60 68 L32 88 L52 60 L32 32 L52 52 Z" fill="url(#${diagGradId})" opacity="0.82"/>
                <!-- 4 grandes branches cardinales -->
                <path d="M60 6 L69.5 50.5 L114 60 L69.5 69.5 L60 114 L50.5 69.5 L6 60 L50.5 50.5 Z" fill="url(#${gradId})"/>
                <!-- Cœur nacré lumineux -->
                <path d="M60 24 L65 55 L96 60 L65 65 L60 96 L55 65 L24 60 L55 55 Z" fill="#FFFDF6" opacity="0.9"/>
                <!-- Facette centrale brillante -->
                <circle cx="60" cy="60" r="7.5" fill="#FFFFFF" opacity="0.92"/>
            </g>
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

function createSplitBurstParticles(count, originX, originY) {
    const sparks = [];
    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.24;
        const speed = 130 + Math.random() * 340;
        const isBig = Math.random() > 0.62;
        sparks.push({
            x: originX + (Math.random() - 0.5) * 12,
            y: originY + (Math.random() - 0.5) * 28,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 22,
            radius: isBig ? 2.4 + Math.random() * 2.3 : 1.1 + Math.random() * 1.4,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.95,
            twinklePhase: Math.random() * Math.PI * 2,
            warm: Math.random() > 0.28,
            diamond: isBig && Math.random() > 0.45
        });
    }
    return sparks;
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

    const flightCard = document.createElement('div');
    flightCard.className = 'day25-reveal-card-flight';
    flightCard.innerHTML = `
        ${buildDay25StarFlankSvg('left')}
        <span class="day-kicker">${UI_TEXTS.CARD_KICKER_DAY_25}</span>
        <span class="day-number">${CALENDAR_CONFIG.CHRISTMAS_DAY}</span>
        ${buildDay25StarFlankSvg('right')}
    `;

    const starWrap = document.createElement('div');
    starWrap.className = 'day25-reveal-star';
    starWrap.dataset.testid = 'day25-reveal-star';

    const starGlow = document.createElement('div');
    starGlow.className = 'day25-reveal-star-glow';

    const starSeam = document.createElement('div');
    starSeam.className = 'day25-reveal-star-seam';

    const starHalves = document.createElement('div');
    starHalves.className = 'day25-reveal-star-halves';

    const starHalfLeft = document.createElement('div');
    starHalfLeft.className = 'day25-reveal-star-half day25-reveal-star-half-left';
    starHalfLeft.innerHTML = buildStarHalfSvg('left');

    const starHalfRight = document.createElement('div');
    starHalfRight.className = 'day25-reveal-star-half day25-reveal-star-half-right';
    starHalfRight.innerHTML = buildStarHalfSvg('right');

    starHalves.appendChild(starHalfLeft);
    starHalves.appendChild(starHalfRight);
    starWrap.appendChild(starGlow);
    starWrap.appendChild(starSeam);
    starWrap.appendChild(starHalves);

    let isFinished = false;
    let hasLanded = false;
    let hasTriggeredSplitBurst = false;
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

    // Ordre des calques : voile -> particules/ondes -> texte -> case 25 -> étoile (s'ouvre devant la case qui en sort) -> bouton fermer
    overlay.appendChild(veil);
    overlay.appendChild(canvas);
    overlay.appendChild(whisper);
    overlay.appendChild(flightCard);
    overlay.appendChild(starWrap);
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
    const particles = createStardustParticles(52, viewportW, viewportH);
    let burstSparks = [];
    let shockwaves = [];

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

    function drawCanvasEffects(dtSec, frame) {
        if (!ctx || viewportW < 1 || viewportH < 1) return;
        ctx.clearRect(0, 0, viewportW, viewportH);

        const globalAlpha = frame.veilOpacity;
        const starCx = viewportW * 0.5;
        const starCy = viewportH * 0.48;
        const isCharging =
            frame.phase === 'star_spin' ||
            frame.phase === 'star_vibrate' ||
            frame.phase === 'star_expand';

        // 1. Poussière d'étoiles dorée (attirée doucement vers l'étoile pendant la charge)
        if (globalAlpha > 0.005) {
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                if (isCharging) {
                    const dx = starCx - p.x;
                    const dy = starCy - p.y;
                    const dist = Math.hypot(dx, dy) || 1;
                    const pull = (18 + frame.starVibrateIntensity * 68) * dtSec;
                    p.x += (p.vx * 0.65 + (dx / dist) * pull) * dtSec;
                    p.y += (p.vy * 0.65 + (dy / dist) * pull) * dtSec;
                    if (dist < 22) {
                        const angle = Math.random() * Math.PI * 2;
                        const spawnR = Math.max(viewportW, viewportH) * 0.48;
                        p.x = starCx + Math.cos(angle) * spawnR;
                        p.y = starCy + Math.sin(angle) * spawnR;
                    }
                } else {
                    p.x += p.vx * dtSec;
                    p.y += p.vy * dtSec;
                }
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

        // 2. Anneau d'énergie doré subtil autour de l'étoile qui se charge
        if ((frame.phase === 'star_vibrate' || frame.phase === 'star_expand') && frame.starOpacity > 0.01) {
            const ringRadius = 56 * frame.starScale;
            const ringAlpha = (0.18 + 0.38 * frame.starVibrateIntensity) * frame.starOpacity;
            ctx.strokeStyle = `rgba(248, 224, 168, ${ringAlpha.toFixed(3)})`;
            ctx.lineWidth = 1.6 + frame.starVibrateIntensity * 1.4;
            ctx.beginPath();
            ctx.arc(starCx + frame.starVibrateX, starCy + frame.starVibrateY, ringRadius, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 3. Flash lumineux doré au moment exact où l'étoile s'ouvre en deux
        if (frame.starBurstFlash > 0.01) {
            const maxFlashR = Math.max(viewportW, viewportH) * 0.55;
            const flashR = 80 + (1 - frame.starBurstFlash) * maxFlashR;
            const grad = ctx.createRadialGradient(starCx, starCy, 0, starCx, starCy, flashR);
            grad.addColorStop(0, `rgba(255, 250, 234, ${(frame.starBurstFlash * 0.55).toFixed(3)})`);
            grad.addColorStop(0.45, `rgba(236, 202, 132, ${(frame.starBurstFlash * 0.24).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(236, 202, 132, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, viewportW, viewportH);
        }

        // 4. Ondes de choc dorées lors de l'ouverture en deux
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.life += dtSec;
            const p = sw.life / sw.maxLife;
            if (p >= 1) {
                shockwaves.splice(i, 1);
                continue;
            }
            const eased = 1 - Math.pow(1 - p, 3);
            const r = sw.startRadius + eased * sw.maxRadius;
            const alpha = (1 - p) * sw.baseAlpha;
            ctx.strokeStyle = `rgba(248, 226, 174, ${alpha.toFixed(3)})`;
            ctx.lineWidth = Math.max(0.8, sw.lineWidth * (1 - p * 0.7));
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 5. Pluie d'étincelles dorées jaillissant de l'étoile fendue en deux
        for (let i = burstSparks.length - 1; i >= 0; i--) {
            const s = burstSparks[i];
            s.life += dtSec;
            const p = s.life / s.maxLife;
            if (p >= 1) {
                burstSparks.splice(i, 1);
                continue;
            }
            const drag = Math.exp(-2.4 * dtSec);
            s.vx *= drag;
            s.vy = s.vy * drag + 48 * dtSec;
            s.x += s.vx * dtSec;
            s.y += s.vy * dtSec;
            s.twinklePhase += 12 * dtSec;

            const fade = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
            const twinkle = 0.65 + 0.35 * Math.sin(s.twinklePhase);
            const alpha = Math.max(0, fade * twinkle);
            ctx.fillStyle = s.warm
                ? `rgba(244, 214, 148, ${alpha.toFixed(3)})`
                : `rgba(255, 250, 238, ${alpha.toFixed(3)})`;

            if (s.diamond) {
                const d = s.radius * 1.45;
                ctx.beginPath();
                ctx.moveTo(s.x, s.y - d);
                ctx.lineTo(s.x + d * 0.65, s.y);
                ctx.lineTo(s.x, s.y + d);
                ctx.lineTo(s.x - d * 0.65, s.y);
                ctx.closePath();
                ctx.fill();
            } else {
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    function tick(now) {
        if (isFinished) return;

        const dtMs = document.hidden ? 0 : Math.min(80, Math.max(0, now - lastNow));
        lastNow = now;
        elapsedMs += dtMs;

        const frame = computeDay25RevealFrame(elapsedMs, DAY25_REVEAL_TIMING);
        overlay.dataset.revealPhase = frame.phase;

        // Déclenche l'explosion dorée au moment précis où l'étoile s'ouvre en deux
        if (!hasTriggeredSplitBurst && frame.starSplitProgress > 0) {
            hasTriggeredSplitBurst = true;
            const cx = viewportW * 0.5;
            const cy = viewportH * 0.48;
            burstSparks = createSplitBurstParticles(68, cx, cy);
            const maxR = Math.min(viewportW, viewportH) * 0.58;
            shockwaves = [
                { x: cx, y: cy, startRadius: 34, maxRadius: maxR, life: 0, maxLife: 0.72, baseAlpha: 0.75, lineWidth: 3.2 },
                { x: cx, y: cy, startRadius: 18, maxRadius: maxR * 0.72, life: 0, maxLife: 0.55, baseAlpha: 0.52, lineWidth: 2 }
            ];
        }

        veil.style.opacity = frame.veilOpacity.toFixed(4);
        drawCanvasEffects(dtMs / 1000, frame);

        // 1. Texte d'annonce
        whisper.style.opacity = frame.whisperOpacity.toFixed(4);
        whisper.style.transform = `translate3d(-50%, calc(-50% + ${frame.whisperTranslateY.toFixed(2)}px), 0)`;

        // 2. Étoile dorée (tourne de plus en plus -> vibre -> s'agrandit -> s'ouvre en deux)
        starWrap.style.opacity = frame.starOpacity.toFixed(4);
        starWrap.style.transform = `translate3d(calc(-50% + ${frame.starVibrateX.toFixed(2)}px), calc(-50% + ${frame.starVibrateY.toFixed(2)}px), 0) scale(${frame.starScale.toFixed(3)})`;

        starGlow.style.opacity = frame.starGlowOpacity.toFixed(4);
        starGlow.style.transform = `scale(${frame.starGlowScale.toFixed(3)})`;

        starSeam.style.opacity = frame.starSeamOpacity.toFixed(4);
        starSeam.style.transform = `translate3d(-50%, -50%, 0) scaleY(${(0.5 + 0.65 * frame.starSeamOpacity).toFixed(3)})`;

        // Rotation accélérée appliquée au conteneur des deux moitiés
        starHalves.style.transform = `rotate(${frame.starRotationDeg.toFixed(2)}deg)`;

        // Écartement net en deux moitiés gauche / droite lorsque l'étoile s'ouvre
        const splitOffsetPx = frame.starSplitProgress * 124;
        const splitTiltDeg = frame.starSplitProgress * 19;
        starHalfLeft.style.transform = `translate3d(${(-splitOffsetPx).toFixed(2)}px, 0, 0) rotate(${(-splitTiltDeg).toFixed(2)}deg)`;
        starHalfRight.style.transform = `translate3d(${splitOffsetPx.toFixed(2)}px, 0, 0) rotate(${splitTiltDeg.toFixed(2)}deg)`;

        // 3. Carte cérémonielle en vol : jaillit de l'étoile ouverte, s'épanouit au centre puis glisse dans la grille
        if (frame.cardOpacity > 0 && !frame.isLanded) {
            const centerX = (viewportW - targetRect.width) * 0.5;
            const centerY = (viewportH - targetRect.height) * 0.48;

            const currentX = centerX + (targetRect.left - centerX) * frame.glideProgress;
            const currentY = centerY + (targetRect.top - centerY) * frame.glideProgress;

            flightCard.style.opacity = frame.cardOpacity.toFixed(4);
            flightCard.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) scale(${frame.cardScale.toFixed(4)})`;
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
