/**
 * ============================================================================
 * RENDU VISUEL & AUDIO DE LA DESCENTE VERS L'OCÉAN — CAP FERRET (JOUR 5)
 * - Même direction artistique chaleureuse (golden hour, sable doré, pins, océan)
 * - Entités dédiées à la descente : glissades dorées, coquillages, bois flottés, crabes
 * - Rivage Atlantique animé (sable mouillé, vagues turquoise, écume) & éclaboussures
 * ============================================================================
 */

import { lerpColor } from '../utils/helpers.js';

let audioCtx = null;

function getAudioContext() {
    try {
        if (!audioCtx && typeof window !== 'undefined') {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    } catch {
        return null;
    }
}

/**
 * Petits effets sonores doux synthétisés (Web Audio API, aucune ressource externe).
 */
export function playFerretSfx(type) {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
        const now = ctx.currentTime;
        if (type === 'crest') {
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.085);
                gain.gain.setValueAtTime(0.001, now + idx * 0.085);
                gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.085 + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.42);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.085);
                osc.stop(now + idx * 0.085 + 0.45);
            });
        } else if (type === 'boost' || type === 'shell') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const base = type === 'boost' ? 540 : 680;
            osc.frequency.setValueAtTime(base, now);
            osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.16);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.exponentialRampToValueAtTime(0.055, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.26);
        } else if (type === 'hit') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(160, now);
            osc.frequency.exponentialRampToValueAtTime(68, now + 0.14);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.18);
        } else if (type === 'splash') {
            // Bruit d'eau filtré + petit accord solaire d'arrivée
            const dur = 0.65;
            const bufferSize = Math.floor(ctx.sampleRate * dur);
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                const env = Math.pow(1 - i / bufferSize, 1.5);
                data[i] = (Math.random() * 2 - 1) * env;
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;

            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1450, now);
            filter.frequency.exponentialRampToValueAtTime(420, now + dur);
            filter.Q.value = 0.9;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.11, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(ctx.destination);
            noise.start(now);

            // Accord chaleureux de victoire
            [523.25, 659.25, 783.99].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + 0.12 + idx * 0.06);
                g.gain.setValueAtTime(0.001, now + 0.12 + idx * 0.06);
                g.gain.exponentialRampToValueAtTime(0.045, now + 0.18 + idx * 0.06);
                g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
                osc.connect(g);
                g.connect(ctx.destination);
                osc.start(now + 0.12 + idx * 0.06);
                osc.stop(now + 1.1);
            });
        }
    } catch {
        // Ignorer silencieusement si audio bloqué
    }
}

/**
 * Dessine des mouettes planant doucement dans le ciel doré du Cap Ferret (phase crête + descente).
 */
export function drawSeagulls(ctx, width, horizonY, worldScroll, slopePitch) {
    if (slopePitch <= 0.05) return;
    ctx.save();
    ctx.globalAlpha = Math.min(0.82, slopePitch * 0.85);
    ctx.strokeStyle = '#362D2A';
    ctx.lineCap = 'round';

    const gulls = [
        { baseX: 0.22, yOff: -42, speed: 0.045, flap: 3.2, size: 8.5 },
        { baseX: 0.34, yOff: -28, speed: 0.036, flap: 2.7, size: 6.5 },
        { baseX: 0.72, yOff: -36, speed: 0.04, flap: 3.0, size: 7.5 }
    ];

    gulls.forEach((g, idx) => {
        const x = ((g.baseX + worldScroll * g.speed) % 1.2 - 0.1) * width;
        const y = Math.max(18, horizonY + g.yOff + Math.sin(worldScroll * 1.4 + idx * 2) * 5);
        const wingY = Math.sin(worldScroll * g.flap + idx * 1.7) * (g.size * 0.42);

        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - g.size, y + wingY);
        ctx.quadraticCurveTo(x - g.size * 0.45, y - g.size * 0.45, x, y);
        ctx.quadraticCurveTo(x + g.size * 0.45, y - g.size * 0.45, x + g.size, y + wingY);
        ctx.stroke();
    });

    ctx.restore();
}

/**
 * Dessine l'océan Atlantique qui s'agrandit en passant la crête, puis le rivage
 * (sable mouillé miroitant + eau turquoise peu profonde + double ligne d'écume) qui avance vers Clara !
 */
export function drawApproachingOcean(ctx, width, height, geom, sunsetState, worldScroll, slopePitch, timeSec) {
    if (slopePitch <= 0.02 || geom.shoreT <= 0.001) return;

    const sunsetT = typeof sunsetState === 'number' ? sunsetState : (sunsetState?.sunsetT ?? 0.45);
    const nightFade = typeof sunsetState === 'number' ? 0 : (sunsetState?.nightFade ?? 0);
    const warmRose = Math.max(0, Math.min(1, (sunsetT - 0.25) / 0.65)) * (1 - nightFade);

    const { horizonY, crestY, shorelineY, shoreT, sunX } = geom;
    const wavePulse = Math.sin(timeSec * 2.5) * 6 + Math.cos(timeSec * 1.6) * 3;
    const activeShoreY = shorelineY + wavePulse * Math.min(1, shoreT * 1.8);
    const padX = 28; // Marge latérale généreuse pour couvrir le léger roulis caméra en descente

    const getWaveY = (x) =>
        activeShoreY
        + Math.sin(x * 0.018 + timeSec * 2.1) * (5.5 + shoreT * 5.5)
        + Math.cos(x * 0.037 - timeSec * 1.6) * 2.5;

    ctx.save();

    // 1. Bande de sable mouillé qui reflète la lueur dorée/rosée du coucher de soleil
    const wetBandH = 30 + shoreT * 42;
    const wetGrad = ctx.createLinearGradient(0, activeShoreY - 10, 0, activeShoreY + wetBandH);
    const wetTop = nightFade > 0.1
        ? lerpColor([148, 120, 92], [68, 56, 54], nightFade * 0.85)
        : lerpColor([154, 124, 96], [176, 122, 118], warmRose * 0.65);
    wetGrad.addColorStop(0, wetTop);
    wetGrad.addColorStop(0.42, warmRose > 0.2 ? 'rgba(202, 146, 134, 0.50)' : 'rgba(176, 146, 114, 0.52)');
    wetGrad.addColorStop(1, 'rgba(216, 190, 154, 0)');
    ctx.fillStyle = wetGrad;
    ctx.beginPath();
    ctx.moveTo(-padX, activeShoreY - 8);
    for (let x = -padX; x <= width + padX; x += 20) {
        const curve = Math.sin(x * 0.014 + timeSec * 1.6) * (5 + shoreT * 6);
        ctx.lineTo(x, activeShoreY + wetBandH + curve);
    }
    ctx.lineTo(width + padX, activeShoreY + wetBandH);
    ctx.lineTo(width + padX, activeShoreY - 8);
    ctx.closePath();
    ctx.fill();

    // Reflet doré / rose doux du soleil couchant sur le sable mouillé (radial sans bord rectangulaire)
    const wetGlowRadius = width * 0.44;
    const wetGlow = ctx.createRadialGradient(
        sunX,
        activeShoreY + wetBandH * 0.25,
        6,
        sunX,
        activeShoreY + wetBandH * 0.25,
        wetGlowRadius
    );
    wetGlow.addColorStop(0, warmRose > 0.25 ? 'rgba(255, 202, 168, 0.44)' : 'rgba(255, 224, 166, 0.36)');
    wetGlow.addColorStop(0.55, warmRose > 0.25 ? 'rgba(255, 164, 162, 0.18)' : 'rgba(255, 214, 148, 0.12)');
    wetGlow.addColorStop(1, 'rgba(255, 210, 140, 0)');
    ctx.fillStyle = wetGlow;
    ctx.beginPath();
    ctx.ellipse(sunX, activeShoreY + wetBandH * 0.28, wetGlowRadius, wetBandH * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Nappe d'océan Atlantique unifiée sans couture depuis l'horizon jusqu'au bord de l'eau !
    const waterTopY = horizonY - 4;
    const waterGrad = ctx.createLinearGradient(0, waterTopY, 0, activeShoreY + 8);
    if (nightFade > 0.1) {
        waterGrad.addColorStop(0, lerpColor([58, 90, 112], [22, 35, 48], nightFade * 0.85));
        waterGrad.addColorStop(0.45, lerpColor([42, 88, 114], [19, 32, 46], nightFade * 0.82));
        waterGrad.addColorStop(0.76, lerpColor([48, 128, 150], [30, 62, 82], nightFade * 0.72));
        waterGrad.addColorStop(0.93, lerpColor([102, 182, 190], [60, 102, 118], nightFade * 0.65));
    } else {
        waterGrad.addColorStop(0, lerpColor([58, 90, 112], [74, 82, 118], warmRose * 0.65));
        waterGrad.addColorStop(0.32, lerpColor([48, 96, 122], [86, 94, 126], warmRose * 0.50));
        waterGrad.addColorStop(0.74, lerpColor([48, 128, 150], [64, 134, 154], warmRose * 0.45));
        waterGrad.addColorStop(0.93, lerpColor([102, 182, 190], [134, 186, 188], warmRose * 0.45));
    }
    waterGrad.addColorStop(1, 'rgba(202, 232, 230, 0.90)');

    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(-padX, waterTopY);
    ctx.lineTo(width + padX, waterTopY);
    ctx.lineTo(width + padX, getWaveY(width + padX));
    for (let x = width + padX; x >= -padX; x -= 18) {
        ctx.lineTo(x, getWaveY(x));
    }
    ctx.lineTo(-padX, getWaveY(-padX));
    ctx.closePath();
    ctx.fill();

    // 3. Reflets scintillants dorés & rosés du soleil couchant de l'horizon au rivage
    const oceanSpan = Math.max(24, activeShoreY - horizonY - 18);
    const sparkleRows = Math.floor(8 + shoreT * 10);
    for (let i = 0; i < sparkleRows; i++) {
        const t = (i + 0.35) / (sparkleRows + 0.4);
        const wy = horizonY + 4 + t * oceanSpan;
        const wSpan = (34 + t * 86) * (1 - nightFade * 0.55);
        const drift = Math.sin(timeSec * 2.5 + i * 1.85) * (6 + t * 7);
        const sparkleAlpha = (0.24 + (1 - Math.abs(t - 0.48)) * 0.28) * (1 - nightFade * 0.6);
        ctx.fillStyle = warmRose > 0.25
            ? `rgba(255, 214, 182, ${sparkleAlpha})`
            : `rgba(255, 236, 190, ${sparkleAlpha})`;
        ctx.beginPath();
        ctx.roundRect(sunX - wSpan / 2 + drift, wy, wSpan, 2.3 + t * 1.4, 2);
        ctx.fill();
    }

    // 4. Vaguelette intermédiaire blanche dans l'eau
    if (activeShoreY - crestY > 42) {
        const midWaveY = crestY + (activeShoreY - crestY) * 0.58 + Math.sin(timeSec * 2.4) * 5;
        ctx.strokeStyle = 'rgba(255, 252, 245, 0.48)';
        ctx.lineWidth = 2.5 + shoreT * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = -padX; x <= width + padX; x += 20) {
            const y = midWaveY + Math.sin(x * 0.024 - timeSec * 2.2) * 4;
            if (x === -padX) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    // 5. Ligne d'écume blanche principale au bord de l'eau (celle que Clara touche !)
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.94)';
    ctx.lineWidth = 4.5 + shoreT * 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -padX; x <= width + padX; x += 14) {
        const waveY = getWaveY(x);
        if (x === -padX) ctx.moveTo(x, waveY);
        else ctx.lineTo(x, waveY);
    }
    ctx.stroke();

    // Petites bulles d'écume scintillantes le long de la vague
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    for (let x = -padX + 12; x < width + padX; x += 32) {
        const waveY = getWaveY(x);
        const r = 2 + (Math.sin(x * 0.2 + timeSec * 4) + 1) * 1.3;
        ctx.beginPath();
        ctx.arc(x, waveY + 4, r, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

/**
 * Dessine les stries de sable doré en pente et les lignes de vitesse pendant la descente.
 */
export function drawDownhillSandDetails(ctx, width, height, geom, worldScroll, slopePitch, slideBoostTimer) {
    if (slopePitch <= 0.08) return;

    const { crestY, pathHeight, shorelineY, shoreT, sunX } = geom;
    const sandTopY = shoreT > 0.01 ? Math.max(crestY, shorelineY) : crestY;
    if (sandTopY >= height - 10) return;

    ctx.save();
    ctx.globalAlpha = slopePitch;

    // Rides de sable doré balayées par le vent qui défilent vite sous nos pieds
    const numRipples = 14;
    for (let i = 0; i < numRipples; i++) {
        const rawP = ((i / numRipples) + (worldScroll * 0.85)) % 1;
        const p = Math.pow(rawP, 1.45);
        const ry = crestY + p * pathHeight;
        if (ry < sandTopY + 12) continue;

        const rw = width * (0.28 + p * 0.72);
        const rx = sunX + Math.sin(i * 2.1 + worldScroll * 0.4) * width * 0.14;

        ctx.strokeStyle = `rgba(178, 146, 108, ${0.14 + p * 0.22})`;
        ctx.lineWidth = 1.5 + p * 1.8;
        ctx.beginPath();
        ctx.moveTo(rx - rw * 0.35, ry);
        ctx.quadraticCurveTo(rx, ry - 4 - p * 4, rx + rw * 0.35, ry + 1);
        ctx.stroke();
    }

    // Lignes de vitesse dorées sur les côtés quand Clara prend une glissade !
    if (slideBoostTimer > 0) {
        const boostAlpha = Math.min(1, slideBoostTimer * 0.9) * 0.55;
        ctx.strokeStyle = `rgba(255, 240, 185, ${boostAlpha})`;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            const offset = ((worldScroll * 2.8 + i * 0.37) % 1);
            const lx = sunX + side * (width * (0.28 + (i % 4) * 0.06));
            const ly = crestY + offset * pathHeight;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(lx + side * 12, ly + 42);
            ctx.stroke();
        }
    }

    ctx.restore();
}

/**
 * Dessine une bande de glissade dorée dans le sable (chevrons lumineux orientés vers le bas).
 */
export function drawSandSlideBoost(ctx, ox, oy, scale, worldScroll) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const pulse = 0.75 + Math.sin(worldScroll * 9) * 0.25;

    // Halo sable doré
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    grad.addColorStop(0, `rgba(255, 232, 148, ${0.65 * pulse})`);
    grad.addColorStop(1, 'rgba(255, 210, 110, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 36, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Triple chevron doré pointant vers l'océan
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let c = -1; c <= 1; c++) {
        const cy = c * 9;
        const alpha = 0.55 + ((Math.sin(worldScroll * 10 - c * 1.3) + 1) * 0.22);
        ctx.strokeStyle = `rgba(255, 248, 220, ${alpha})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-16, cy - 5);
        ctx.lineTo(0, cy + 4);
        ctx.lineTo(16, cy - 5);
        ctx.stroke();

        ctx.strokeStyle = `rgba(232, 165, 62, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    ctx.restore();
}

/**
 * Dessine un coquillage doré nacré sur la pente de sable.
 */
export function drawSeashellPickup(ctx, ox, oy, scale, worldScroll) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const bob = Math.sin(worldScroll * 7) * 2.5;
    ctx.translate(0, bob);

    // Aura nacrée douce
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
    glow.addColorStop(0, 'rgba(255, 244, 214, 0.85)');
    glow.addColorStop(0.6, 'rgba(253, 186, 148, 0.35)');
    glow.addColorStop(1, 'rgba(253, 186, 148, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // Ombre sur le sable
    ctx.fillStyle = 'rgba(44, 34, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coquille en éventail (coquillage du Bassin)
    const shellGrad = ctx.createLinearGradient(0, -14, 0, 12);
    shellGrad.addColorStop(0, '#FFF8EE');
    shellGrad.addColorStop(0.55, '#FAD2B4');
    shellGrad.addColorStop(1, '#E69F78');
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = '#9C5C3D';
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-14, -3);
    ctx.quadraticCurveTo(-11, -15, 0, -14);
    ctx.quadraticCurveTo(11, -15, 14, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Côtes du coquillage
    ctx.strokeStyle = 'rgba(156, 92, 61, 0.45)';
    ctx.lineWidth = 1.1;
    [-8, -3.5, 3.5, 8].forEach((tx) => {
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(tx, -10);
        ctx.stroke();
    });

    // Petite perle scintillante
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-4, -6, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

/**
 * Dessine un tronc de bois flotté blanchi par l'océan Atlantique.
 */
export function drawDriftwoodLog(ctx, leftX, rightX, oy, scale) {
    const w = Math.max(30, rightX - leftX);
    const h = Math.max(10, 17 * scale);
    const cx = (leftX + rightX) / 2;

    ctx.save();
    ctx.translate(cx, oy);

    // Ombre douce dans le sable
    ctx.fillStyle = 'rgba(42, 32, 22, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.48, w * 0.52, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corps principal du bois flotté (gris-beige chaud blanchi par le sel)
    const woodGrad = ctx.createLinearGradient(0, -h * 0.6, 0, h * 0.5);
    woodGrad.addColorStop(0, '#D7C8B4');
    woodGrad.addColorStop(0.55, '#B29F88');
    woodGrad.addColorStop(1, '#7D6A56');

    ctx.fillStyle = woodGrad;
    ctx.strokeStyle = '#5B4B3C';
    ctx.lineWidth = Math.max(1.2, 1.5 * scale);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h * 0.55, w, h, h * 0.42);
    ctx.fill();
    ctx.stroke();

    // Petite branche cassée caractéristique du bois flotté
    ctx.strokeStyle = '#9C8872';
    ctx.lineWidth = Math.max(2.5, 4.5 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.16, -h * 0.25);
    ctx.lineTo(w * 0.28, -h * 1.05);
    ctx.stroke();

    // Stries du bois & nœud
    ctx.strokeStyle = 'rgba(80, 65, 50, 0.4)';
    ctx.lineWidth = Math.max(0.9, 1.1 * scale);
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, -h * 0.1);
    ctx.quadraticCurveTo(0, -h * 0.25, w * 0.34, 0);
    ctx.moveTo(-w * 0.28, h * 0.18);
    ctx.quadraticCurveTo(w * 0.05, h * 0.05, w * 0.28, h * 0.2);
    ctx.stroke();

    // Petit tas de sable autour du tronc
    ctx.fillStyle = 'rgba(226, 200, 166, 0.78)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.25, h * 0.42, w * 0.24, h * 0.22, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.22, h * 0.45, w * 0.22, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

/**
 * Dessine un petit crabe corail facétieux qui trottine latéralement sur le sable.
 */
export function drawBeachCrab(ctx, ox, oy, scale, obs) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    const scuttle = Math.sin(obs.scuttlePhase * 2) * 0.12;
    ctx.rotate(scuttle);

    // Ombre
    ctx.fillStyle = 'rgba(40, 28, 18, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pattes latérales animées
    ctx.strokeStyle = '#C94A38';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
        for (let leg = 0; leg < 3; leg++) {
            const lift = Math.sin(obs.scuttlePhase * 2.4 + leg * 1.4 + side) * 2.5;
            ctx.beginPath();
            ctx.moveTo(side * 10, -1 + leg * 3);
            ctx.lineTo(side * 17, 1 + leg * 3 + lift);
            ctx.lineTo(side * 20, 6 + leg * 2 + lift);
            ctx.stroke();
        }
    });

    // Pinces qui claquent doucement
    const pinch = Math.abs(Math.sin(obs.scuttlePhase * 1.6)) * 3;
    ctx.fillStyle = '#E05A47';
    [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(side * 14, -10 - pinch * 0.4, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#A83223';
        ctx.lineWidth = 1.2;
        ctx.stroke();
    });

    // Carapace ovale corail chaud
    const bodyGrad = ctx.createRadialGradient(-2, -4, 2, 0, 0, 15);
    bodyGrad.addColorStop(0, '#F0715B');
    bodyGrad.addColorStop(1, '#C43D2C');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Petits yeux sur tiges
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-4.5, -9, 2.8, 0, Math.PI * 2);
    ctx.arc(4.5, -9, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1C1B19';
    ctx.beginPath();
    ctx.arc(-4.5, -9, 1.3, 0, Math.PI * 2);
    ctx.arc(4.5, -9, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

/**
 * Dessine les ondes concentriques d'eau qui s'étendent autour des pieds de Clara à l'arrivée.
 */
export function drawWaterRipples(ctx, ripples) {
    if (!ripples.length) return;
    ctx.save();
    ripples.forEach((r) => {
        ctx.strokeStyle = `rgba(255, 253, 248, ${Math.max(0, r.life * 0.78)})`;
        ctx.lineWidth = 2.2 * Math.max(0.3, r.life);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(138, 220, 224, ${Math.max(0, r.life * 0.55)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.radius * 0.78, r.radius * 0.27, 0, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.restore();
}

/**
 * Dessine une bannière cinématique douce dans le ciel lors du passage de la crête.
 */
export function drawCrestBanner(ctx, width, height, text, crestProgress) {
    if (crestProgress <= 0 || crestProgress >= 1) return;
    const fadeIn = Math.min(1, crestProgress / 0.22);
    const fadeOut = Math.min(1, (1 - crestProgress) / 0.25);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    const slideY = (1 - fadeIn) * 14;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 13.5px Plus Jakarta Sans, sans-serif';
    const tw = ctx.measureText(text).width;
    const boxW = Math.min(width - 28, tw + 36);
    const boxH = 38;
    const bx = width * 0.5 - boxW / 2;
    const by = height * 0.37 + slideY;

    ctx.fillStyle = 'rgba(24, 34, 30, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 99);
    ctx.fill();

    ctx.strokeStyle = 'rgba(246, 211, 101, 0.82)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#FFFDF7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width * 0.5, by + boxH / 2 + 0.5);
    ctx.restore();
}
