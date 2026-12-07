/**
 * ============================================================================
 * ENVIRONNEMENT 3D HAUTE FIDÉLITÉ — CIEL AU LEVER DU SOLEIL, ALPES & EAU DU THIOU
 * ============================================================================
 * Module 100 % procédural (zéro média externe) :
 *   - Textures PBR 512x512 riches et contrastées (albedo sRGB + bump linéaire)
 *   - Dôme céleste du lever du soleil : azur alpin profond, nuages cirrus dorés/rosés,
 *     halo solaire chaud sur les crêtes (calibré sRGB, jamais noir ni surexposé)
 *   - Massifs alpins 3D facettés & escarpés (Mont Veyrier, Parmelan, Tournette) :
 *     versants sapins bleu-vert foncé + falaises calcaires ciselées + arêtes dorées
 *   - Eau vert émeraude profond du Thiou & coin du lac avec reflets ondulants fins
 *   - Nappes de brume matinale translucides au ras de l'eau qui se dissipent
 */

import * as THREE from 'three';

function makeCanvasTexture(size, drawFn, { srgb = true, repeat = [1, 1], anisotropy = 4 } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
}

function seededRand(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

let cachedAnnecyTextures = null;

/* -------------------------------------------------------------------------
   1. TEXTURES PBR PROCÉDURALES 512x512 (TONS RICHES & PATINÉS, MISES EN CACHE)
   ------------------------------------------------------------------------- */
export function prewarmAnnecyTextures(maxAnisotropy = 4) {
    return createAnnecyTextures(maxAnisotropy);
}

export function createAnnecyTextures(maxAnisotropy = 4) {
    if (cachedAnnecyTextures) {
        const targetAniso = Math.max(1, maxAnisotropy || 1);
        Object.values(cachedAnnecyTextures).forEach((tex) => {
            if (tex && tex.anisotropy !== targetAniso) {
                tex.anisotropy = targetAniso;
                tex.needsUpdate = true;
            }
        });
        return cachedAnnecyTextures;
    }

    // A. Pavés de granit anciens (gris-taupe humide de rosée, joints profonds, 100 % raccord sans couture)
    const cobbleColor = makeCanvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#332F2C';
        ctx.fillRect(0, 0, s, s);
        const rows = 12;
        const cols = 8;
        const rh = s / rows;
        const cw = s / cols;

        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const cWrap = ((c % cols) + cols) % cols;
                const idx = r * 31 + cWrap * 17 + 13;
                const jitterX = (seededRand(idx) - 0.5) * 2.6;
                const jitterY = (seededRand(idx + 3) - 0.5) * 1.8;
                const x = c * cw + offset + 3.5 + jitterX;
                const y = r * rh + 3.5 + jitterY;
                const w = cw - 7;
                const h = rh - 7;

                const base = 98 + Math.floor(seededRand(idx + 7) * 38);
                const warm = Math.floor((seededRand(idx + 11) - 0.35) * 20);
                const cool = Math.floor((seededRand(idx + 17) - 0.5) * 12);

                const grad = ctx.createLinearGradient(x, y, x, y + h);
                grad.addColorStop(0, `rgb(${base + warm + 12}, ${base + warm + 7}, ${base + cool + 2})`);
                grad.addColorStop(0.65, `rgb(${base + warm}, ${base + warm - 4}, ${base + cool - 8})`);
                grad.addColorStop(1, `rgb(${base - 20}, ${base - 22}, ${base - 24})`);
                ctx.fillStyle = grad;

                ctx.beginPath();
                ctx.roundRect(x, y, w, h, 6);
                ctx.fill();

                ctx.strokeStyle = 'rgba(255, 240, 220, 0.16)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(x + 5, y + 2);
                ctx.lineTo(x + w - 5, y + 2);
                ctx.stroke();
            }
        }
    }, { srgb: true, repeat: [2, 16], anisotropy: maxAnisotropy });

    const cobbleBridgeColor = cobbleColor.clone();
    cobbleBridgeColor.repeat.set(1, 1);
    cobbleBridgeColor.needsUpdate = true;

    const cobbleBump = makeCanvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#181818';
        ctx.fillRect(0, 0, s, s);
        const rows = 12;
        const cols = 8;
        const rh = s / rows;
        const cw = s / cols;
        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const cWrap = ((c % cols) + cols) % cols;
                const idx = r * 31 + cWrap * 17 + 13;
                const jitterX = (seededRand(idx) - 0.5) * 2.6;
                const jitterY = (seededRand(idx + 3) - 0.5) * 1.8;
                const v = 180 + Math.floor(seededRand(idx + 5) * 60);
                ctx.fillStyle = `rgb(${v},${v},${v})`;
                ctx.beginPath();
                ctx.roundRect(c * cw + offset + 4 + jitterX, r * rh + 4 + jitterY, cw - 8, rh - 8, 7);
                ctx.fill();
            }
        }
    }, { srgb: false, repeat: [2, 16], anisotropy: maxAnisotropy });

    const cobbleBridgeBump = cobbleBump.clone();
    cobbleBridgeBump.repeat.set(1, 1);
    cobbleBridgeBump.needsUpdate = true;

    // B. Crépi savoyard taloché à la chaux (patine chaude 100 % raccord, zéro bande horizontale ni couture)
    const plaster = makeCanvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#E8E2D7';
        ctx.fillRect(0, 0, s, s);

        // Marbrures douces répétées en périodique (-s, 0, +s) pour un raccord parfaitement invisible
        for (let i = 0; i < 64; i++) {
            const cx = seededRand(i * 3.1) * s;
            const cy = seededRand(i * 5.7) * s;
            const rad = 28 + seededRand(i * 7.3) * 62;
            const warm = i % 2 === 0;
            for (let ox = -s; ox <= s; ox += s) {
                for (let oy = -s; oy <= s; oy += s) {
                    const px = cx + ox;
                    const py = cy + oy;
                    if (px + rad < 0 || px - rad > s || py + rad < 0 || py - rad > s) continue;
                    const g = ctx.createRadialGradient(px, py, 4, px, py, rad);
                    g.addColorStop(0, warm ? 'rgba(182, 164, 142, 0.14)' : 'rgba(255, 250, 240, 0.14)');
                    g.addColorStop(1, 'rgba(232, 226, 215, 0)');
                    ctx.fillStyle = g;
                    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
                }
            }
        }

        // Grain fin de chaux talochée (uniforme sans rayures répétitives)
        for (let i = 0; i < 4200; i++) {
            const x = seededRand(i * 1.9 + 11) * s;
            const y = seededRand(i * 2.7 + 29) * s;
            const a = 0.03 + seededRand(i * 4.1) * 0.045;
            ctx.fillStyle = i % 2 === 0 ? `rgba(102, 86, 70, ${a})` : `rgba(255, 250, 240, ${a})`;
            ctx.fillRect(x, y, 2.2, 2.2);
        }
    }, { srgb: true, repeat: [2, 3], anisotropy: maxAnisotropy });

    const plasterBump = makeCanvasTexture(256, (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 2600; i++) {
            const x = seededRand(i * 2.3) * s;
            const y = seededRand(i * 4.7) * s;
            const v = 96 + Math.floor(seededRand(i * 8.1) * 62);
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            ctx.fillRect(x, y, 2, 2);
        }
    }, { srgb: false, repeat: [2, 3], anisotropy: maxAnisotropy });

    // C. Pierre calcaire patinée de Haute-Savoie (tons miel-ocre-gris chaud, joints creusés, 100 % raccord)
    const limestone = makeCanvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#7E7160';
        ctx.fillRect(0, 0, s, s);
        const rows = 9;
        const rh = s / rows;

        for (let r = 0; r < rows; r++) {
            const cols = 4 + (r % 2);
            const cw = s / cols;
            const shift = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const cWrap = ((c % cols) + cols) % cols;
                const idx = r * 41 + cWrap * 23 + 5;
                const x = c * cw + shift + 2.5;
                const y = r * rh + 2.5;
                const w = cw - 5;
                const h = rh - 5;

                const tone = 166 + Math.floor(seededRand(idx) * 42);
                const warm = Math.floor((seededRand(idx + 2) - 0.25) * 24);
                const grad = ctx.createLinearGradient(x, y, x, y + h);
                grad.addColorStop(0, `rgb(${Math.min(238, tone + warm + 12)}, ${Math.min(224, tone + warm - 2)}, ${Math.min(204, tone - 20)})`);
                grad.addColorStop(1, `rgb(${tone + warm - 14}, ${tone + warm - 24}, ${tone - 40})`);
                ctx.fillStyle = grad;
                ctx.fillRect(x, y, w, h);

                for (let k = 0; k < 18; k++) {
                    const px = x + seededRand(idx + k * 7) * w;
                    const py = y + seededRand(idx + k * 13) * h;
                    ctx.fillStyle = k % 2 === 0 ? 'rgba(84, 70, 54, 0.14)' : 'rgba(248, 236, 218, 0.12)';
                    ctx.fillRect(px, py, 6, 3.5);
                }
            }
        }
    }, { srgb: true, repeat: [2, 2], anisotropy: maxAnisotropy });

    const limestoneBump = makeCanvasTexture(256, (ctx, s) => {
        ctx.fillStyle = '#2A2A2A';
        ctx.fillRect(0, 0, s, s);
        const rows = 9;
        const rh = s / rows;
        for (let r = 0; r < rows; r++) {
            const cols = 4 + (r % 2);
            const cw = s / cols;
            const shift = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const cWrap = ((c % cols) + cols) % cols;
                const v = 175 + Math.floor(seededRand(r * 19 + cWrap * 11) * 60);
                ctx.fillStyle = `rgb(${v},${v},${v})`;
                ctx.fillRect(c * cw + shift + 3, r * rh + 3, cw - 6, rh - 6);
            }
        }
    }, { srgb: false, repeat: [2, 2], anisotropy: maxAnisotropy });

    // D. Tuiles écailles savoyardes (brun-tuile profond & riche, 100 % raccord)
    const roofTiles = makeCanvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#3C1B16';
        ctx.fillRect(0, 0, s, s);
        const rows = 16;
        const cols = 12;
        const rh = s / rows;
        const cw = s / cols;

        for (let r = 0; r < rows; r++) {
            const shift = (r % 2) * (cw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const cWrap = ((c % cols) + cols) % cols;
                const idx = r * 53 + cWrap * 19 + 9;
                const x = c * cw + shift + 1.2;
                const y = r * rh + 1;
                const w = cw - 2.4;
                const h = rh + 3;

                const delta = Math.floor((seededRand(idx) - 0.45) * 44);
                const rCol = Math.min(186, Math.max(76, 128 + delta));
                const gCol = Math.min(108, Math.max(40, 68 + Math.floor(delta * 0.58)));
                const bCol = Math.min(86, Math.max(32, 52 + Math.floor(delta * 0.45)));

                const grad = ctx.createLinearGradient(x, y, x, y + h);
                grad.addColorStop(0, `rgb(${rCol - 24}, ${gCol - 15}, ${bCol - 10})`);
                grad.addColorStop(0.55, `rgb(${rCol}, ${gCol}, ${bCol})`);
                grad.addColorStop(1, `rgb(${rCol + 14}, ${gCol + 8}, ${bCol + 6})`);
                ctx.fillStyle = grad;

                ctx.beginPath();
                ctx.roundRect(x, y, w, h, [2, 2, 8, 8]);
                ctx.fill();
            }
            ctx.fillStyle = 'rgba(26, 10, 8, 0.36)';
            ctx.fillRect(0, (r + 1) * rh - 2, s, 3);
        }
    }, { srgb: true, repeat: [3, 3], anisotropy: maxAnisotropy });

    // E. Chêne ancien chaleureux (porte & parquet)
    const oakWood = makeCanvasTexture(512, (ctx, s) => {
        ctx.fillStyle = '#362012';
        ctx.fillRect(0, 0, s, s);
        const planks = 6;
        const pw = s / planks;

        for (let p = 0; p < planks; p++) {
            const tone = Math.floor((seededRand(p * 17 + 3) - 0.5) * 26);
            const x = p * pw + 2;
            const w = pw - 4;
            const grad = ctx.createLinearGradient(x, 0, x + w, 0);
            grad.addColorStop(0, `rgb(${94 + tone}, ${60 + Math.floor(tone * 0.7)}, ${36 + Math.floor(tone * 0.5)})`);
            grad.addColorStop(0.5, `rgb(${112 + tone}, ${72 + Math.floor(tone * 0.7)}, ${44 + Math.floor(tone * 0.5)})`);
            grad.addColorStop(1, `rgb(${84 + tone}, ${52 + Math.floor(tone * 0.7)}, ${31 + Math.floor(tone * 0.5)})`);
            ctx.fillStyle = grad;
            ctx.fillRect(x, 0, w, s);

            for (let g = 0; g < 36; g++) {
                const gx = x + 3 + seededRand(p * 101 + g * 7) * (w - 6);
                const gy = seededRand(p * 73 + g * 13) * s;
                const gh = 45 + seededRand(p * 37 + g * 19) * 145;
                ctx.fillStyle = g % 3 === 0 ? 'rgba(42, 22, 10, 0.30)' : 'rgba(164, 118, 76, 0.12)';
                ctx.fillRect(gx, gy, 1.8, gh);
            }
        }
    }, { srgb: true, repeat: [1, 1], anisotropy: maxAnisotropy });

    // F. Brume rosée douce de coucher de soleil
    const mistPuff = makeCanvasTexture(256, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const grad = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.04, s * 0.5, s * 0.5, s * 0.5);
        grad.addColorStop(0, 'rgba(255, 212, 224, 0.44)');
        grad.addColorStop(0.45, 'rgba(246, 192, 212, 0.20)');
        grad.addColorStop(0.78, 'rgba(218, 174, 206, 0.05)');
        grad.addColorStop(1, 'rgba(218, 174, 206, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
    }, { srgb: true, repeat: [1, 1], anisotropy: 1 });
    mistPuff.wrapS = THREE.ClampToEdgeWrapping;
    mistPuff.wrapT = THREE.ClampToEdgeWrapping;

    // G. Lueur rosée douce au sol sous la porte (halo elliptique fondu sur les 4 bords, zéro rectangle dur)
    const underDoorGlow = makeCanvasTexture(256, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        ctx.save();
        ctx.translate(s * 0.5, s * 0.14);
        ctx.scale(1.0, 1.45);
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, s * 0.44);
        grad.addColorStop(0.0, 'rgba(255, 206, 224, 0.56)');
        grad.addColorStop(0.32, 'rgba(246, 184, 212, 0.28)');
        grad.addColorStop(0.68, 'rgba(222, 162, 198, 0.08)');
        grad.addColorStop(1.0, 'rgba(222, 162, 198, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-s * 0.5, -s * 0.2, s, s);
        ctx.restore();
    }, { srgb: true, repeat: [1, 1], anisotropy: 1 });
    underDoorGlow.wrapS = THREE.ClampToEdgeWrapping;
    underDoorGlow.wrapT = THREE.ClampToEdgeWrapping;

    // H. Enseigne peinte de restaurant typique savoyard ("L'Auberge du Thiou")
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 160;
    const sCtx = signCanvas.getContext('2d');
    sCtx.fillStyle = '#243C31';
    sCtx.fillRect(0, 0, 512, 160);
    // Grain de bois peint subtil
    for (let i = 0; i < 42; i++) {
        sCtx.fillStyle = i % 2 === 0 ? 'rgba(255,244,220,0.035)' : 'rgba(12,22,16,0.08)';
        sCtx.fillRect(0, i * 4, 512, 2);
    }
    sCtx.strokeStyle = '#E6C27A';
    sCtx.lineWidth = 4;
    sCtx.strokeRect(10, 10, 492, 140);
    sCtx.strokeStyle = 'rgba(230, 194, 122, 0.45)';
    sCtx.lineWidth = 1.5;
    sCtx.strokeRect(18, 18, 476, 124);
    sCtx.fillStyle = '#FCE6B4';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.font = 'bold 40px Georgia, serif';
    sCtx.fillText("L'AUBERGE DU THIOU", 256, 68);
    sCtx.fillStyle = '#E8B878';
    sCtx.font = 'italic 20px Georgia, serif';
    sCtx.fillText('Fondue • Tartiflette • Soupe de betchise', 256, 114, 456);
    const restaurantSign = new THREE.CanvasTexture(signCanvas);
    restaurantSign.colorSpace = THREE.SRGBColorSpace;
    restaurantSign.anisotropy = maxAnisotropy;

    // I. Ardoise de menu typique d'Annecy devant le restaurant
    const menuCanvas = document.createElement('canvas');
    menuCanvas.width = 256;
    menuCanvas.height = 384;
    const mCtx = menuCanvas.getContext('2d');
    mCtx.fillStyle = '#23262A';
    mCtx.fillRect(0, 0, 256, 384);
    mCtx.strokeStyle = '#D9B67A';
    mCtx.lineWidth = 5;
    mCtx.strokeRect(12, 12, 232, 360);
    mCtx.textAlign = 'center';
    mCtx.fillStyle = '#F7D794';
    mCtx.font = 'bold 26px Georgia, serif';
    mCtx.fillText('ARDOISE', 128, 54);
    mCtx.strokeStyle = 'rgba(247, 215, 148, 0.55)';
    mCtx.lineWidth = 2;
    mCtx.beginPath();
    mCtx.moveTo(52, 72);
    mCtx.lineTo(204, 72);
    mCtx.stroke();
    mCtx.fillStyle = '#F4EFE4';
    mCtx.font = 'italic 19px Georgia, serif';
    const menuLines = [
        'Fondue Savoyarde',
        'aux 3 fromages',
        '✦',
        'Tartiflette',
        'au Reblochon fermier',
        '✦',
        'Diots au vin blanc',
        '& crozets dorés',
        '✦',
        'Tarte aux myrtilles'
    ];
    menuLines.forEach((line, idx) => {
        mCtx.fillStyle = line === '✦' ? '#E6B86E' : '#F4EFE4';
        mCtx.fillText(line, 128, 108 + idx * 25);
    });
    const restaurantMenu = new THREE.CanvasTexture(menuCanvas);
    restaurantMenu.colorSpace = THREE.SRGBColorSpace;
    restaurantMenu.anisotropy = maxAnisotropy;

    // J. Nappe à carreaux vichy rouge & crème de bistrot savoyard
    const ginghamCloth = makeCanvasTexture(256, (ctx, s) => {
        ctx.fillStyle = '#FAF2E3';
        ctx.fillRect(0, 0, s, s);
        const step = 32;
        for (let y = 0; y < s; y += step) {
            ctx.fillStyle = 'rgba(182, 46, 52, 0.42)';
            ctx.fillRect(0, y, s, step * 0.5);
        }
        for (let x = 0; x < s; x += step) {
            ctx.fillStyle = 'rgba(182, 46, 52, 0.42)';
            ctx.fillRect(x, 0, step * 0.5, s);
        }
    }, { srgb: true, repeat: [2, 2], anisotropy: maxAnisotropy });

    // K. Sillage en V délicat pour les canards & cygnes
    const duckWake = makeCanvasTexture(256, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const cx = s * 0.5;
        ctx.lineCap = 'round';
        // Ondes en V qui s'ouvrent derrière l'oiseau (+Z = avant en local, donc V vers -Z)
        for (let i = 0; i < 4; i++) {
            const alpha = 0.42 - i * 0.085;
            const y0 = 64 + i * 28;
            const spread = 34 + i * 24;
            ctx.strokeStyle = `rgba(255, 240, 246, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 5 - i * 0.8;
            ctx.beginPath();
            ctx.moveTo(cx - spread, y0 + 78);
            ctx.quadraticCurveTo(cx, y0 - 18, cx + spread, y0 + 78);
            ctx.stroke();
        }
        // Fin anneau autour du corps
        const ring = ctx.createRadialGradient(cx, 78, 12, cx, 78, 52);
        ring.addColorStop(0, 'rgba(255, 240, 246, 0.0)');
        ring.addColorStop(0.65, 'rgba(255, 236, 244, 0.28)');
        ring.addColorStop(1, 'rgba(255, 236, 244, 0.0)');
        ctx.fillStyle = ring;
        ctx.fillRect(0, 0, s, s);
    }, { srgb: true, repeat: [1, 1], anisotropy: maxAnisotropy });
    duckWake.wrapS = THREE.ClampToEdgeWrapping;
    duckWake.wrapT = THREE.ClampToEdgeWrapping;

    // L. Fenêtre savoyarde vitrée avec reflets rosés du ciel, voilages crème & petits carreaux
    const makeSavoyardWindowTexture = (warmLit) => {
        const wc = document.createElement('canvas');
        wc.width = 256;
        wc.height = 384;
        const wCtx = wc.getContext('2d');

        // 1. Fond vitré profond avec dégradé ciel couchant / intérieur d'appartement
        const glassGrad = wCtx.createLinearGradient(0, 0, 256, 384);
        if (warmLit) {
            glassGrad.addColorStop(0, '#5A3628');
            glassGrad.addColorStop(0.45, '#B87846');
            glassGrad.addColorStop(0.85, '#E4AD6A');
            glassGrad.addColorStop(1, '#7D4E32');
        } else {
            glassGrad.addColorStop(0, '#1B2D40');
            glassGrad.addColorStop(0.42, '#2B445C');
            glassGrad.addColorStop(0.76, '#485970');
            glassGrad.addColorStop(1, '#223142');
        }
        wCtx.fillStyle = glassGrad;
        wCtx.fillRect(0, 0, 256, 384);

        // 2. Suggestion d'intérieur doux (halo de lampe ou plafond) + voilages crème translucides sur les côtés
        if (warmLit) {
            const lampGlow = wCtx.createRadialGradient(128, 130, 12, 128, 150, 165);
            lampGlow.addColorStop(0, 'rgba(255, 240, 198, 0.92)');
            lampGlow.addColorStop(0.55, 'rgba(255, 192, 114, 0.55)');
            lampGlow.addColorStop(1, 'rgba(120, 62, 34, 0.0)');
            wCtx.fillStyle = lampGlow;
            wCtx.fillRect(0, 0, 256, 384);
        } else {
            // Douce silhouette de pièce intérieure en haut + reflet ciel rose-pêche en oblique
            const skyRefl = wCtx.createLinearGradient(0, 0, 220, 290);
            skyRefl.addColorStop(0, 'rgba(246, 178, 206, 0.34)');
            skyRefl.addColorStop(0.48, 'rgba(255, 208, 198, 0.18)');
            skyRefl.addColorStop(0.72, 'rgba(138, 176, 208, 0.14)');
            skyRefl.addColorStop(1, 'rgba(30, 46, 64, 0.0)');
            wCtx.fillStyle = skyRefl;
            wCtx.fillRect(0, 0, 256, 384);
        }

        // Voilages blancs / lin légèrement drapés à gauche et à droite derrière la vitre
        const drapeAlpha = warmLit ? 0.36 : 0.44;
        const leftCurtain = wCtx.createLinearGradient(0, 0, 96, 0);
        leftCurtain.addColorStop(0, `rgba(248, 240, 228, ${(drapeAlpha + 0.18).toFixed(2)})`);
        leftCurtain.addColorStop(0.65, `rgba(242, 232, 218, ${drapeAlpha.toFixed(2)})`);
        leftCurtain.addColorStop(1, 'rgba(242, 232, 218, 0.0)');
        wCtx.fillStyle = leftCurtain;
        wCtx.beginPath();
        wCtx.moveTo(0, 0);
        wCtx.lineTo(94, 0);
        wCtx.quadraticCurveTo(66, 190, 44, 384);
        wCtx.lineTo(0, 384);
        wCtx.closePath();
        wCtx.fill();

        const rightCurtain = wCtx.createLinearGradient(256, 0, 160, 0);
        rightCurtain.addColorStop(0, `rgba(248, 240, 228, ${(drapeAlpha + 0.18).toFixed(2)})`);
        rightCurtain.addColorStop(0.65, `rgba(242, 232, 218, ${drapeAlpha.toFixed(2)})`);
        rightCurtain.addColorStop(1, 'rgba(242, 232, 218, 0.0)');
        wCtx.fillStyle = rightCurtain;
        wCtx.beginPath();
        wCtx.moveTo(256, 0);
        wCtx.lineTo(162, 0);
        wCtx.quadraticCurveTo(190, 190, 212, 384);
        wCtx.lineTo(256, 384);
        wCtx.closePath();
        wCtx.fill();

        // Plis verticaux très fins des voilages
        wCtx.strokeStyle = warmLit ? 'rgba(255, 245, 224, 0.22)' : 'rgba(225, 222, 230, 0.20)';
        wCtx.lineWidth = 3;
        [18, 36, 54, 202, 220, 238].forEach((cx) => {
            wCtx.beginPath();
            wCtx.moveTo(cx, 0);
            wCtx.lineTo(cx + (cx < 128 ? -8 : 8), 384);
            wCtx.stroke();
        });

        // 3. Reflets diagonaux vitrés réalistes (éclat du coucher de soleil rose)
        wCtx.save();
        wCtx.globalCompositeOperation = 'screen';
        wCtx.fillStyle = warmLit ? 'rgba(255, 225, 210, 0.14)' : 'rgba(255, 208, 224, 0.24)';
        wCtx.beginPath();
        wCtx.moveTo(14, 0);
        wCtx.lineTo(74, 0);
        wCtx.lineTo(14, 150);
        wCtx.closePath();
        wCtx.fill();

        wCtx.beginPath();
        wCtx.moveTo(118, 0);
        wCtx.lineTo(146, 0);
        wCtx.lineTo(26, 260);
        wCtx.lineTo(0, 260);
        wCtx.closePath();
        wCtx.fill();

        wCtx.fillStyle = warmLit ? 'rgba(255, 232, 216, 0.10)' : 'rgba(232, 216, 246, 0.16)';
        wCtx.beginPath();
        wCtx.moveTo(234, 96);
        wCtx.lineTo(256, 96);
        wCtx.lineTo(146, 384);
        wCtx.lineTo(116, 384);
        wCtx.closePath();
        wCtx.fill();
        wCtx.restore();

        // 4. Ombre intérieure d'encadrement + petits bois peints crème/gris clair (6 carreaux)
        wCtx.strokeStyle = 'rgba(18, 22, 28, 0.45)';
        wCtx.lineWidth = 14;
        wCtx.strokeRect(7, 7, 242, 370);

        wCtx.fillStyle = '#E6DDD0';
        wCtx.fillRect(0, 0, 256, 12);
        wCtx.fillRect(0, 372, 256, 12);
        wCtx.fillRect(0, 0, 12, 384);
        wCtx.fillRect(244, 0, 12, 384);
        // Montant central vertical & 2 traverses horizontales
        wCtx.fillRect(122, 0, 12, 384);
        wCtx.fillRect(0, 124, 256, 9);
        wCtx.fillRect(0, 250, 256, 9);

        // Filet d'ombre fin sous chaque petit bois pour le relief
        wCtx.fillStyle = 'rgba(28, 24, 22, 0.30)';
        wCtx.fillRect(134, 12, 3, 360);
        wCtx.fillRect(12, 133, 232, 3);
        wCtx.fillRect(12, 259, 232, 3);

        const tex = new THREE.CanvasTexture(wc);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        return tex;
    };

    const windowGlassDay = makeSavoyardWindowTexture(false);
    const windowGlassWarm = makeSavoyardWindowTexture(true);

    // M. Porte savoyarde texturée en bois mouluré + imposte vitrée pour tous les rez-de-chaussée
    const doorCanvas = document.createElement('canvas');
    doorCanvas.width = 256;
    doorCanvas.height = 384;
    const dCtx = doorCanvas.getContext('2d');
    const woodBase = dCtx.createLinearGradient(0, 0, 256, 384);
    woodBase.addColorStop(0, '#7E5438');
    woodBase.addColorStop(0.5, '#69432B');
    woodBase.addColorStop(1, '#543420');
    dCtx.fillStyle = woodBase;
    dCtx.fillRect(0, 0, 256, 384);

    // Veines de bois verticales douces
    for (let x = 0; x < 256; x += 6) {
        const lum = 0.05 + ((Math.sin(x * 0.35) + 1) * 0.035);
        dCtx.fillStyle = x % 12 === 0 ? `rgba(255, 225, 190, ${lum.toFixed(3)})` : `rgba(22, 12, 6, ${(lum + 0.04).toFixed(3)})`;
        dCtx.fillRect(x, 0, 4, 384);
    }

    // Imposte vitrée supérieure avec petits carreaux & lueur intérieure douce
    const transomGrad = dCtx.createLinearGradient(34, 24, 222, 126);
    transomGrad.addColorStop(0, '#364A5E');
    transomGrad.addColorStop(0.55, '#685C5E');
    transomGrad.addColorStop(1, '#9A7860');
    dCtx.fillStyle = transomGrad;
    dCtx.fillRect(34, 24, 188, 102);
    // Reflet diagonal sur l'imposte
    dCtx.fillStyle = 'rgba(255, 216, 226, 0.24)';
    dCtx.beginPath();
    dCtx.moveTo(46, 24);
    dCtx.lineTo(96, 24);
    dCtx.lineTo(54, 126);
    dCtx.lineTo(34, 126);
    dCtx.closePath();
    dCtx.fill();
    // Cadre & croisillons bois de l'imposte
    dCtx.strokeStyle = '#3B2214';
    dCtx.lineWidth = 8;
    dCtx.strokeRect(34, 24, 188, 102);
    dCtx.fillStyle = '#4B2E1C';
    dCtx.fillRect(124, 24, 8, 102);
    dCtx.fillRect(34, 72, 188, 7);

    // Deux panneaux moulurés sculptés en partie basse
    const drawPanel = (x, y, w, h) => {
        dCtx.fillStyle = '#4B2D1B';
        dCtx.fillRect(x, y, w, h);
        dCtx.strokeStyle = '#7F5638';
        dCtx.lineWidth = 4;
        dCtx.strokeRect(x + 4, y + 4, w - 8, h - 8);
        dCtx.strokeStyle = 'rgba(20, 10, 4, 0.55)';
        dCtx.lineWidth = 3;
        dCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    };
    drawPanel(32, 148, 86, 98);
    drawPanel(138, 148, 86, 98);
    drawPanel(32, 264, 86, 92);
    drawPanel(138, 264, 86, 92);

    // Poignée & heurtoir en laiton doré
    dCtx.fillStyle = '#DFB968';
    dCtx.beginPath();
    dCtx.arc(210, 212, 8, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.fillStyle = '#9D7B36';
    dCtx.fillRect(205, 198, 10, 28);
    dCtx.fillStyle = '#F2D282';
    dCtx.beginPath();
    dCtx.arc(210, 210, 6, 0, Math.PI * 2);
    dCtx.fill();

    const groundDoorWood = new THREE.CanvasTexture(doorCanvas);
    groundDoorWood.colorSpace = THREE.SRGBColorSpace;
    groundDoorWood.anisotropy = maxAnisotropy;

    cachedAnnecyTextures = {
        cobbleColor,
        cobbleBridgeColor,
        cobbleBump,
        cobbleBridgeBump,
        plaster,
        plasterBump,
        limestone,
        limestoneBump,
        roofTiles,
        oakWood,
        mistPuff,
        underDoorGlow,
        restaurantSign,
        restaurantMenu,
        ginghamCloth,
        duckWake,
        windowGlassDay,
        windowGlassWarm,
        groundDoorWood
    };
    return cachedAnnecyTextures;
}

/* -------------------------------------------------------------------------
   2. DÔME CÉLESTE DU LEVER DU SOLEIL (AZUR ALPIN + CIRRUS ROSÉS-DORÉS + SOLEIL)
   ------------------------------------------------------------------------- */
export function createMorningSkyMaterial() {
    return new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: {
            uSunrise: { value: 0.0 },
            uTime: { value: 0.0 },
            uSunDir: { value: new THREE.Vector3(0.22, 0.16, -0.96).normalize() }
        },
        vertexShader: /* glsl */ `
            varying vec3 vDir;
            void main() {
                vDir = normalize(position);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uSunrise;
            uniform float uTime;
            uniform vec3 uSunDir;
            varying vec3 vDir;

            float hash21(vec2 p) {
                p = fract(p * vec2(234.34, 435.345));
                p += dot(p, p + 34.23);
                return fract(p.x * p.y);
            }

            float vnoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 u = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + vec2(1.0, 0.0));
                float c = hash21(i + vec2(0.0, 1.0));
                float d = hash21(i + vec2(1.0, 1.0));
                return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
            }

            float fbmClouds(vec2 p) {
                float v = 0.0;
                float amp = 0.52;
                mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
                for (int i = 0; i < 4; i++) {
                    v += amp * vnoise(p);
                    p = rot * p * 2.06 + vec2(1.7, 9.2);
                    amp *= 0.48;
                }
                return v;
            }

            void main() {
                vec3 dir = normalize(vDir);
                float h = clamp(dir.y, 0.0, 1.0);

                // Coucher de soleil rose alpin lumineux : zénith violet-lilas -> rose poudré -> corail-rose chaud
                vec3 zenithEarly = vec3(0.22, 0.16, 0.42);
                vec3 zenithMorn  = vec3(0.32, 0.22, 0.50);

                vec3 midEarly    = vec3(0.74, 0.40, 0.62);  // Rose-mauve doux
                vec3 midMorn     = vec3(0.90, 0.48, 0.68);  // Rose barbe-à-papa lumineux

                vec3 horizEarly  = vec3(1.00, 0.64, 0.56);  // Corail-pêche golden hour
                vec3 horizMorn   = vec3(1.00, 0.80, 0.64);  // Pêche dorée lumineuse

                vec3 zenith = mix(zenithEarly, zenithMorn, uSunrise);
                vec3 mid    = mix(midEarly, midMorn, uSunrise);
                vec3 horiz  = mix(horizEarly, horizMorn, uSunrise);

                vec3 sky = mix(horiz, mid, smoothstep(0.0, 0.28, h));
                sky = mix(sky, zenith, smoothstep(0.22, 0.74, h));

                // Disque solaire doux & aura rose-abricot du coucher de soleil
                vec3 sDir = normalize(uSunDir);
                float sunDot = max(dot(dir, sDir), 0.0);
                float broadGlow = pow(sunDot, 2.6);
                float tightGlow = pow(sunDot, 16.0);
                float sunCore = smoothstep(0.9966, 0.9992, sunDot);

                sky += vec3(1.00, 0.44, 0.56) * broadGlow * (0.34 - 0.04 * uSunrise) * (1.0 - smoothstep(0.45, 0.88, h));
                sky += vec3(1.00, 0.74, 0.68) * tightGlow * (0.44 + 0.14 * uSunrise);
                sky = mix(sky, vec3(1.00, 0.94, 0.90), sunCore);

                // Voiles de nuages cirrus diagonaux illuminés en rose flamant & pêche-or
                if (dir.y > 0.03) {
                    vec2 cloudUv = dir.xz / (dir.y + 0.24);
                    vec2 warped = vec2(cloudUv.x * 0.92 + cloudUv.y * 0.45, cloudUv.y * 1.45 - cloudUv.x * 0.28);
                    warped += vec2(uTime * 0.007, uTime * 0.003);
                    float c1 = fbmClouds(warped * 0.92);
                    float c2 = fbmClouds(warped * 2.25 + vec2(3.1, -1.8));
                    float wisps = smoothstep(0.46, 0.82, c1 * 0.70 + c2 * 0.36);
                    float elevMask = smoothstep(0.05, 0.24, dir.y) * (1.0 - smoothstep(0.62, 0.92, dir.y));

                    vec3 cloudBase = mix(vec3(0.98, 0.66, 0.76), vec3(1.00, 0.78, 0.82), uSunrise);
                    vec3 cloudGold = vec3(1.00, 0.82, 0.72);
                    vec3 cloudLit = mix(cloudBase, cloudGold, pow(sunDot, 1.8) * 0.65);
                    sky = mix(sky, cloudLit, wisps * elevMask * 0.72);
                }

                if (dir.y < 0.0) {
                    sky = mix(horiz, vec3(0.76, 0.50, 0.66), smoothstep(0.0, -0.18, dir.y));
                }

                gl_FragColor = vec4(clamp(sky, 0.0, 1.0), 1.0);
            }
        `
    });
}

/* -------------------------------------------------------------------------
   3. MASSIFS ALPINS 3D ESCARPÉS & SOMMETS ENNEIGÉS (LA TOURNETTE / MONT VEYRIER)
   ------------------------------------------------------------------------- */
function ridgedNoise1D(x, seed) {
    const a = 1.0 - Math.abs(Math.sin(x * 1.0 + seed));
    const b = 1.0 - Math.abs(Math.sin(x * 2.17 + seed * 1.7 + 0.6));
    const c = 1.0 - Math.abs(Math.sin(x * 4.53 + seed * 2.9 + 1.4));
    const d = 1.0 - Math.abs(Math.sin(x * 9.31 + seed * 4.1 + 2.3));
    return a * 0.46 + b * 0.28 + c * 0.16 + d * 0.10;
}

function createAlpineRidgeMesh({
    zCenter,
    width,
    depth,
    maxHeight,
    baseY,
    peakProfileFn,
    seed,
    layerDepthFactor,
    snowLine = 0.46,
    snowStrength = 0.96,
    cragginess = 1.0,
    disposables,
    shaderRefs
}) {
    // Densité optimisée mobile : crêtes ciselées nettes pour 3x moins de sommets
    const segX = 128;
    const segZ = 22;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const slopes = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const zLocal = pos.getZ(i);
        const u = x / width + 0.5;
        const v = zLocal / depth + 0.5;

        // Silhouette alpine asymétrique, dentelée et en gradins (inspirée de la Tournette sur la photo)
        const baseRidge = peakProfileFn(u);
        const cragMacro = ridgedNoise1D(u * 13.0, seed) * 0.26;
        const cragMid = ridgedNoise1D(u * 29.0, seed + 2.7) * 0.15;
        const cragTeeth = ridgedNoise1D(u * 62.0, seed + 5.9) * 0.085;
        const asymShoulder = Math.sin(u * 21.0 + seed) * 0.06;
        const ridgeMod = 0.78 + (cragMacro + cragMid + cragTeeth) * 0.62 * cragginess + asymShoulder * cragginess;
        const ridgeH = Math.max(0.03, baseRidge * ridgeMod);

        // Versant avant sculpté en arêtes diagonales, cirques, couloirs enneigés et barres rocheuses
        const crestPos = 0.36 + Math.sin(u * 14.0 + seed) * 0.08 + Math.cos(u * 31.0 - seed) * 0.035;
        let transverse;
        if (v < crestPos) {
            transverse = Math.pow(v / Math.max(0.05, crestPos), 0.76);
        } else {
            const down = Math.min(1.0, Math.max(0.0, (v - crestPos) / Math.max(0.05, 1.0 - crestPos)));
            // Contreforts diagonaux & ravines profondes (effet relief facetté de haute montagne)
            const diagRib1 = (1.0 - Math.abs(Math.sin(u * 38.0 + down * 4.2 + seed))) * 0.24 * Math.sin(down * Math.PI);
            const diagRib2 = (1.0 - Math.abs(Math.sin(u * 64.0 - down * 3.1 + seed * 1.4))) * 0.12 * down * (1.0 - down);
            const rockyTerrace = Math.sin(down * Math.PI * 5.0 + Math.sin(u * 20.0 + seed)) * 0.036 * cragginess;
            transverse = Math.pow(Math.max(0.0, 1.0 - down), 0.94) + diagRib1 * cragginess + diagRib2 * cragginess + rockyTerrace;
        }

        let h = maxHeight * ridgeH * Math.max(0, transverse);

        // Gradins calcaires marqués sur la face (fameuses strates rocheuses d'Annecy)
        const normH = h / Math.max(1, maxHeight);
        if (normH > 0.26 && normH < 0.88) {
            h += Math.sin(normH * 19.0 + u * 16.0 + seed) * 1.15 * cragginess;
        }

        const edgeFade = THREE.MathUtils.smoothstep(u, 0.0, 0.04) * (1.0 - THREE.MathUtils.smoothstep(u, 0.96, 1.0));
        const frontFoot = 1.0 - THREE.MathUtils.smoothstep(v, 0.93, 1.0);
        h = Math.max(0, h * edgeFade * frontFoot);

        pos.setY(i, baseY + h);
        slopes[i] = h / Math.max(1, maxHeight);
    }

    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(slopes, 1));
    geo.computeVertexNormals();
    disposables.geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
        fog: false,
        toneMapped: false,
        uniforms: {
            uSunrise: { value: 0.0 },
            uSunDir: { value: new THREE.Vector3(-0.68, 0.44, 0.42).normalize() },
            uLayerHaze: { value: layerDepthFactor },
            uSnowLine: { value: snowLine },
            uSnowStrength: { value: snowStrength }
        },
        vertexShader: /* glsl */ `
            attribute float aHeightNorm;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            varying float vHeightNorm;
            void main() {
                vHeightNorm = aHeightNorm;
                vNormalW = normalize(mat3(modelMatrix) * normal);
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uSunrise;
            uniform vec3 uSunDir;
            uniform float uLayerHaze;
            uniform float uSnowLine;
            uniform float uSnowStrength;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            varying float vHeightNorm;

            float hash(vec2 p) {
                return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
            }
            float noise2(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 u = f * f * (3.0 - 2.0 * f);
                return mix(
                    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
                    u.y
                );
            }
            float rockFbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                for (int i = 0; i < 4; i++) {
                    v += a * noise2(p);
                    p = p * 2.12 + vec2(11.3, 6.7);
                    a *= 0.5;
                }
                return v;
            }
            float ridgedFbm(vec2 p) {
                float v = 0.0;
                float a = 0.55;
                for (int i = 0; i < 3; i++) {
                    float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
                    v += a * n * n;
                    p = p * 2.18 + vec2(7.9, 13.1);
                    a *= 0.5;
                }
                return v;
            }

            void main() {
                vec3 N = normalize(vNormalW);
                vec3 L = normalize(uSunDir);

                // Strates calcaires inclinées + arêtes rocheuses acérées (style photo La Tournette & Mont Veyrier)
                vec2 diagCoord = vec2(vWorldPos.x * 0.14 + vWorldPos.y * 0.12, vWorldPos.y * 0.34 - vWorldPos.x * 0.07);
                float strata = rockFbm(diagCoord);
                float cragRidges = ridgedFbm(vec2(vWorldPos.x * 0.24, vWorldPos.y * 0.20));
                float couloirs = ridgedFbm(vec2(vWorldPos.x * 0.38 - vWorldPos.y * 0.18, vWorldPos.y * 0.14));
                float fineRock = rockFbm(vec2(vWorldPos.x * 0.92, vWorldPos.y * 0.78));
                float pineTex = noise2(vec2(vWorldPos.x * 1.15, vWorldPos.y * 1.15));

                // Normale facettée pour un vrai relief rocheux alpin
                vec3 rockN = normalize(N + vec3(
                    (cragRidges - 0.5) * 0.72 + (fineRock - 0.5) * 0.26,
                    (strata - 0.5) * 0.36,
                    (couloirs - 0.5) * 0.28
                ));
                float steepness = 1.0 - clamp(rockN.y, 0.0, 1.0);

                // 1. Versants boisés sombres de sapins (pied du Mont Veyrier sur la photo)
                vec3 pineDeep  = vec3(0.13, 0.14, 0.20);
                vec3 pineMid   = vec3(0.21, 0.23, 0.29);
                vec3 forestCol = mix(pineDeep, pineMid, pineTex * 0.60 + strata * 0.40);

                // 2. Falaises calcaires claires & arêtes sombres (barres rocheuses blanches/grises de la photo)
                vec3 cliffDark = vec3(0.20, 0.23, 0.32);
                vec3 cliffMid  = vec3(0.46, 0.50, 0.57);
                vec3 cliffPale = vec3(0.76, 0.78, 0.82);
                vec3 rockCol = mix(cliffDark, cliffMid, smoothstep(0.24, 0.62, strata));
                // Veines calcaires pâles verticales dans les falaises du premier plan
                float limestoneBand = smoothstep(0.56, 0.82, cragRidges) * smoothstep(0.32, 0.72, steepness);
                rockCol = mix(rockCol, cliffPale, limestoneBand * 0.78);

                // Transition forêt -> roche escarpée
                float treeLine = 0.38 + (strata - 0.5) * 0.18 - steepness * 0.30;
                float cliffMask = smoothstep(treeLine - 0.08, treeLine + 0.08, vHeightNorm);
                vec3 mountainRock = mix(forestCol, rockCol, cliffMask);

                // 3. Neige alpine réaliste : névés lumineux, crêtes enneigées & couloirs blancs
                //    AVEC des barres rocheuses sombres bien découpées qui percent la neige (pas de cône lisse !)
                float snowAlt = vHeightNorm + (strata - 0.5) * 0.18 + (couloirs - 0.5) * 0.14;
                // Barres rocheuses escarpées qui résistent à la neige (signature photographique de la Tournette)
                float rockBreakthrough = smoothstep(0.52, 0.82, cragRidges) * smoothstep(0.34, 0.74, steepness);
                float upperSnow = smoothstep(uSnowLine - 0.05, uSnowLine + 0.10, snowAlt)
                                * (1.0 - rockBreakthrough * 0.76);
                // Neige accumulée dans les couloirs & vires descendant sous la limite des neiges
                float gullySnow = smoothstep(uSnowLine - 0.20, uSnowLine + 0.04, snowAlt)
                                * smoothstep(0.54, 0.78, couloirs) * 0.82;
                // Crête sommitale enneigée avec dents rocheuses apparentes
                float summitSnow = smoothstep(uSnowLine + 0.12, uSnowLine + 0.28, vHeightNorm)
                                 * (1.0 - rockBreakthrough * 0.38);
                float snowMask = clamp(max(upperSnow, max(gullySnow, summitSnow)) * uSnowStrength, 0.0, 1.0);
                // Transition nette neige / roche (évite l'effet dégradé aérographe)
                snowMask = smoothstep(0.22, 0.72, snowMask);

                // Éclairage rasant fort (soleil latéral qui sculpte face éclairée vs versant à l'ombre)
                float ndotl = dot(rockN, L);
                float sunLit = smoothstep(-0.22, 0.52, ndotl);

                vec3 rockSunTint    = mix(vec3(0.98, 0.70, 0.78), vec3(1.04, 0.79, 0.83), uSunrise);
                vec3 rockShadowTint = mix(vec3(0.28, 0.29, 0.46), vec3(0.34, 0.35, 0.54), uSunrise);
                vec3 rockLit = mountainRock * (rockShadowTint * 0.86 + rockSunTint * sunLit * 1.04);

                // Neige alpine contrastée : névés blanc nacré-rosé au soleil / bleu glacier profond à l'ombre
                vec3 snowSunCol    = mix(vec3(1.00, 0.93, 0.96), vec3(1.00, 0.97, 0.98), uSunrise);
                vec3 snowShadowCol = mix(vec3(0.46, 0.54, 0.76), vec3(0.55, 0.63, 0.84), uSunrise);
                vec3 snowLit = mix(snowShadowCol, snowSunCol, smoothstep(-0.14, 0.42, ndotl));
                // Éclat fin sur les arêtes neigeuses
                snowLit += vec3(0.06, 0.05, 0.07) * smoothstep(0.62, 0.92, fineRock) * sunLit;

                vec3 col = mix(rockLit, snowLit, snowMask);

                // Perspective atmosphérique douce (laisse le Mont Veyrier sombre et net devant,
                // et adoucit subtilement la base des Alpes lointaines comme sur la photo)
                vec3 hazeCol = mix(vec3(0.76, 0.62, 0.78), vec3(0.88, 0.70, 0.82), uSunrise);
                float valleyMist = (1.0 - smoothstep(0.0, 0.30, vHeightNorm)) * mix(0.36, 0.18, uSunrise);
                float depthHaze = uLayerHaze * mix(0.32, 0.24, uSunrise) * (1.0 - snowMask * 0.65);
                col = mix(col, hazeCol, clamp(valleyMist + depthHaze, 0.0, 0.48));

                gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
            }
        `
    });

    disposables.materials.push(mat);
    shaderRefs.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, zCenter);
    return mesh;
}

export function buildAlpineBackdropAndLake(disposables) {
    const group = new THREE.Group();
    const mountainShaders = [];

    // 1. Premier massif rocheux & boisé (Mont Veyrier sur la gauche de la photo de référence) :
    //    versant sombre couvert de sapins avec falaises calcaires gris clair qui plonge en diagonale
    //    de la gauche vers le lac, créant une vraie profondeur devant la haute chaîne enneigée !
    group.add(createAlpineRidgeMesh({
        zCenter: -112,
        width: 155,
        depth: 34,
        maxHeight: 34,
        baseY: -1.5,
        seed: 2.3,
        layerDepthFactor: 0.12,
        snowLine: 0.92,
        snowStrength: 0.18,
        cragginess: 0.95,
        disposables,
        shaderRefs: mountainShaders,
        peakProfileFn: (u) => {
            // Versant Mont Veyrier qui descend en diagonale depuis la gauche (comme sur la photo !)
            const leftSlope = Math.exp(-Math.pow((u - 0.30) / 0.17, 2)) * 0.92;
            const leftCliffShoulder = Math.exp(-Math.pow((u - 0.42) / 0.085, 2)) * 0.64;
            // Contrefort bas lointain à droite pour encadrer la vallée
            const rightLowSlope = Math.exp(-Math.pow((u - 0.72) / 0.18, 2)) * 0.56;
            // Vallée du lac au centre-droit pour laisser toute la majesté aux sommets enneigés derrière
            const lakeOpen = 1.0 - Math.exp(-Math.pow((u - 0.55) / 0.14, 2)) * 0.58;
            return Math.max(0.10, Math.max(leftSlope, leftCliffShoulder, rightLowSlope) * lakeOpen);
        }
    }));

    // 2. Haute chaîne alpine enneigée (La Tournette & Dents de Lanfon, inspirée de la photo) :
    //    vaste massif continu à pentes réalistes (35-42°), crêtes dentelées, épaulements et sommets
    //    en gradins enneigés s'étendant majestueusement sur tout l'horizon derrière le Palais de l'Isle !
    group.add(createAlpineRidgeMesh({
        zCenter: -152,
        width: 170,
        depth: 54,
        maxHeight: 64,
        baseY: -2.0,
        seed: 6.4,
        layerDepthFactor: 0.34,
        snowLine: 0.44,
        snowStrength: 1.0,
        cragginess: 1.18,
        disposables,
        shaderRefs: mountainShaders,
        peakProfileFn: (u) => {
            // Large massif de La Tournette côté droit-centre avec sommet ciselé et dentelé
            const tournetteBody = Math.exp(-Math.pow((u - 0.585) / 0.16, 2)) * 0.86;
            const tournetteCrown = Math.exp(-Math.pow(Math.abs(u - 0.595) / 0.058, 3.6)) * 0.94;
            const tournetteSubPeak = Math.exp(-Math.pow((u - 0.53) / 0.055, 2)) * 0.70;
            // Crête continue & pic secondaire (Dents de Lanfon) plus à droite
            const lanfon = Math.exp(-Math.pow((u - 0.73) / 0.11, 2)) * 0.76;
            // Massif enneigé côté gauche-centre (Parmelan / Bauges) bien visible à gauche du Palais
            const leftMassif = Math.exp(-Math.pow((u - 0.395) / 0.15, 2)) * 0.84;
            const leftCrest = Math.exp(-Math.pow(Math.abs(u - 0.415) / 0.062, 3.2)) * 0.88;
            const farLeftRange = Math.exp(-Math.pow((u - 0.25) / 0.14, 2)) * 0.74;
            // Chaîne continue (col élevé derrière la flèche du Palais pour une vraie chaîne de montagnes)
            const continuousChain = 0.46 + Math.sin(u * Math.PI * 5.0 + 0.8) * 0.08;
            return Math.max(
                continuousChain,
                tournetteBody,
                tournetteCrown,
                tournetteSubPeak,
                lanfon,
                leftMassif,
                leftCrest,
                farLeftRange
            );
        }
    }));

    // 3. Rivage boisé bas encadrant le coin du lac d'Annecy derrière les dernières maisons
    group.add(createAlpineRidgeMesh({
        zCenter: -101,
        width: 165,
        depth: 15,
        maxHeight: 13.0,
        baseY: -1.0,
        seed: 8.4,
        layerDepthFactor: 0.08,
        snowLine: 1.5,
        snowStrength: 0.0,
        cragginess: 0.55,
        disposables,
        shaderRefs: mountainShaders,
        peakProfileFn: (u) => {
            const lakeGap = 1.0 - Math.exp(-Math.pow((u - 0.51) / 0.10, 2)) * 0.90;
            const hills = 0.50 + Math.sin(u * Math.PI * 6.0) * 0.18 + Math.cos(u * Math.PI * 11.0) * 0.10;
            return Math.max(0.03, hills * lakeGap);
        }
    }));

    return { group, mountainShaders };
}

/* -------------------------------------------------------------------------
   4. SHADER EAU ÉMERAUDE PROFOND DU THIOU & COIN DU LAC (REFLETS FINS)
   ------------------------------------------------------------------------- */
export function createCanalWaterMaterial() {
    return new THREE.ShaderMaterial({
        toneMapped: false,
        uniforms: {
            uTime: { value: 0.0 },
            uSunrise: { value: 0.0 },
            uSunDir: { value: new THREE.Vector3(0.22, 0.18, -0.95).normalize() },
            uFogColor: { value: new THREE.Color('#B8CEE0') },
            uFogDensity: { value: 0.004 }
        },
        vertexShader: /* glsl */ `
            varying vec3 vWorldPos;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorldPos = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform float uSunrise;
            uniform vec3 uSunDir;
            uniform vec3 uFogColor;
            uniform float uFogDensity;
            varying vec3 vWorldPos;

            vec3 getFacadeReflection(float zPos, float sideSign) {
                float cell = floor((zPos + sideSign * 2.8) * 0.14);
                float h = fract(sin(cell * 12.9898 + sideSign * 37.719) * 43758.5453);
                if (h < 0.20) return vec3(0.76, 0.56, 0.26);      // Ocre doré
                if (h < 0.40) return vec3(0.76, 0.48, 0.42);      // Saumon / rose
                if (h < 0.58) return vec3(0.72, 0.65, 0.52);      // Pierre chaude
                if (h < 0.76) return vec3(0.36, 0.55, 0.40);      // Vert d'eau
                return vec3(0.70, 0.44, 0.26);                    // Terre cuite / ocre
            }

            float causticPattern(vec2 p, float t) {
                vec2 p1 = p * 3.1 + vec2(t * 0.45, -t * 0.62);
                vec2 p2 = p * 4.3 + vec2(-t * 0.38, t * 0.50);
                float c1 = sin(p1.x + sin(p1.y * 1.45 + t * 0.7)) * cos(p1.y + cos(p1.x * 1.35 - t * 0.55));
                float c2 = sin(p2.x - cos(p2.y * 1.55 - t * 0.8)) * cos(p2.y + sin(p2.x * 1.25 + t * 0.45));
                float sharpNet = pow(clamp(1.0 - abs(c1 + c2) * 0.92, 0.0, 1.0), 8.5);
                float softDapple = smoothstep(0.15, 0.88, 0.5 + 0.5 * c1 * c2);
                return sharpNet * 0.72 + softDapple * 0.28;
            }

            void main() {
                vec3 viewVec = cameraPosition - vWorldPos;
                float dist = length(viewVec);
                vec3 V = normalize(viewVec);

                // Ondulations fluides multi-octaves du courant du Thiou (très belles vues de près)
                float t = uTime;
                vec2 flowPos = vWorldPos.xz + vec2(0.0, t * 0.52);
                float w1 = sin(flowPos.y * 3.8 + t * 1.25 + sin(flowPos.x * 2.4) * 1.25);
                float w2 = cos(flowPos.x * 5.4 - t * 1.10 + flowPos.y * 2.6);
                float w3 = sin((flowPos.x * 4.2 - flowPos.y * 7.2) + t * 1.90) * 0.50;
                float w4 = cos((flowPos.x * 9.2 + flowPos.y * 10.4) - t * 2.45) * 0.26;
                float w5 = sin((flowPos.x * 14.5 - flowPos.y * 12.2) + t * 3.05) * 0.15;
                float w6 = cos((flowPos.x * 20.0 + flowPos.y * 17.5) - t * 3.30) * 0.09;

                vec3 N = normalize(vec3(
                    (w1 * 0.026 + w2 * 0.022 + w3 * 0.017 + w4 * 0.013 + w5 * 0.009 + w6 * 0.006),
                    1.0,
                    (w2 * 0.028 + w3 * 0.021 + w4 * 0.016 + w5 * 0.010 + w6 * 0.007)
                ));

                float ndotv = max(dot(N, V), 0.0);
                // Fresnel de Schlick réaliste : cristal émeraude de près en plongée, miroir rose à distance
                float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 3.8);

                // Eau alpine limpide du Thiou : émeraude profond -> turquoise clair près des berges
                vec3 deepAlpineTeal = mix(vec3(0.03, 0.21, 0.26), vec3(0.05, 0.28, 0.32), uSunrise);
                vec3 clearTurquoise = mix(vec3(0.10, 0.39, 0.40), vec3(0.14, 0.48, 0.46), uSunrise);

                float lakeMask = smoothstep(-80.0, -96.0, vWorldPos.z);
                float bankProximity = smoothstep(0.0, 3.8, abs(vWorldPos.x - 2.1));
                vec3 waterBase = mix(deepAlpineTeal, clearTurquoise, bankProximity * 0.72);

                // Fond de galets submergés + délicats filets de lumière solaire (caustiques naturelles)
                float closeLookMask = smoothstep(24.0, 4.2, dist) * smoothstep(0.28, 0.86, ndotv) * (1.0 - lakeMask);
                vec2 bedCoord = vWorldPos.xz + N.xz * 0.65;
                float pebbles1 = 0.5 + 0.5 * sin(bedCoord.x * 9.5 + sin(bedCoord.y * 7.8)) * cos(bedCoord.y * 10.2);
                float pebbles2 = 0.5 + 0.5 * sin(bedCoord.x * 19.0 - bedCoord.y * 15.0);
                float pebbles = pebbles1 * 0.68 + pebbles2 * 0.32;
                float caustics = causticPattern(bedCoord * 0.88, t * 0.88);
                vec3 bedTint = mix(vec3(0.06, 0.23, 0.25), vec3(0.18, 0.43, 0.41), pebbles);
                waterBase = mix(waterBase, bedTint, closeLookMask * 0.48);
                waterBase += vec3(0.28, 0.68, 0.64) * caustics * closeLookMask * (0.16 + 0.10 * uSunrise);
                waterBase += vec3(0.96, 0.68, 0.70) * caustics * closeLookMask * 0.09;

                vec3 lakeViolet = mix(vec3(0.36, 0.28, 0.48), vec3(0.48, 0.38, 0.58), uSunrise);
                waterBase = mix(waterBase, lakeViolet, lakeMask);

                // Reflet soyeux rose-lilas & pêche du ciel de coucher de soleil
                vec3 skyRefl = mix(vec3(0.82, 0.48, 0.66), vec3(0.94, 0.58, 0.72), uSunrise);
                vec3 horizonPeach = mix(vec3(1.00, 0.58, 0.62), vec3(1.00, 0.74, 0.70), uSunrise);
                skyRefl = mix(skyRefl, horizonPeach, smoothstep(-8.0, -76.0, vWorldPos.z) * 0.48);
                skyRefl += vec3(0.12, 0.08, 0.11) * smoothstep(0.15, 0.95, w1 * 0.5 + 0.5);

                // Reflets ondulants des façades colorées de chaque berge + petites touches dorées de fenêtres
                float rz = vWorldPos.z + N.z * 3.8;
                float rx = vWorldPos.x + N.x * 2.6;
                float sideSign = step(1.6, rx) * 2.0 - 1.0;
                vec3 houseRefl = getFacadeReflection(rz, sideSign);
                float bankBand = smoothstep(0.45, 3.6, abs(rx - 1.6)) * (1.0 - lakeMask);
                float winGlint = smoothstep(0.86, 0.98, sin(rz * 2.4 + sideSign * 1.5) * cos(rx * 1.9 + N.x * 6.0));
                houseRefl = mix(houseRefl, vec3(1.0, 0.80, 0.56), winGlint * 0.34);

                // Reflet chaleureux du Palais de l'Isle devant sa proue
                float palaisZ = smoothstep(-50.0, -45.0, rz) * (1.0 - smoothstep(-38.5, -32.5, rz));
                float palaisX = 1.0 - smoothstep(1.1, 3.2, abs(rx - 0.35));
                float palaisMask = palaisZ * palaisX;
                vec3 palaisRefl = mix(vec3(0.76, 0.56, 0.54), vec3(0.52, 0.25, 0.28), smoothstep(-43.5, -37.0, rz));

                vec3 refl = skyRefl;
                refl = mix(refl, houseRefl * (0.76 + 0.24 * uSunrise), bankBand * 0.66);
                refl = mix(refl, palaisRefl * (0.78 + 0.22 * uSunrise), palaisMask * 0.76);

                float reflWeight = clamp(0.18 + fresnel * 0.74, 0.0, 0.88);
                vec3 col = mix(waterBase, refl, reflWeight);

                // Ombres réalistes sous les ponts et le long des quais en pierre
                float bridgeShadow1 = exp(-pow((vWorldPos.z + 25.8) / 2.5, 2.0)) * 0.42;
                float bridgeShadow2 = exp(-pow((vWorldPos.z + 59.5) / 2.2, 2.0)) * 0.45;
                float quayAO = smoothstep(2.9, 4.1, abs(vWorldPos.x - 2.1)) * 0.26 * (1.0 - lakeMask);
                col *= (1.0 - clamp(bridgeShadow1 + bridgeShadow2 + quayAO, 0.0, 0.58));

                // Fins reflets scintillants rose-or soyeux du coucher de soleil (sans grille de points blancs)
                vec3 Nspark = normalize(vec3(N.x * 1.45, 1.0, N.z * 2.25));
                vec3 R = reflect(-V, Nspark);
                float sunDot = max(dot(R, normalize(uSunDir)), 0.0);
                float rippleLine = smoothstep(0.20, 0.90, 0.5 + 0.5 * sin(vWorldPos.z * 14.0 + sin(vWorldPos.x * 5.2) * 1.8 + t * 2.2));
                float fineSpark = pow(sunDot, 76.0) * 0.42 + pow(sunDot, 18.0) * rippleLine * 0.24;
                float crestShimmer = pow(max(0.0, w3 * 0.5 + w4 * 0.5 + 0.32), 5.0) * closeLookMask * 0.18;
                col += vec3(1.0, 0.76, 0.74) * (fineSpark * (0.48 + 0.38 * uSunrise) + crestShimmer);

                // Perspective atmosphérique rosée
                float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
                col = mix(col, uFogColor, clamp(fogFactor * 0.68, 0.0, 0.68));

                gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
            }
        `
    });
}

/* -------------------------------------------------------------------------
   5. NAPPES DE BRUME MATINALE FLOTTANTES SUR LE THIOU
   ------------------------------------------------------------------------- */
export function buildMorningMistRibbons(mistTexture, disposables) {
    const group = new THREE.Group();
    const mistSpecs = [
        { x: 1.5, y: 0.36, z: -4.0, sx: 6.0, sz: 10.0, phase: 0.2 },
        { x: 2.1, y: 0.42, z: -15.5, sx: 6.8, sz: 11.5, phase: 1.4 },
        { x: 0.8, y: 0.40, z: -37.5, sx: 8.2, sz: 12.5, phase: 2.8 },
        { x: 1.4, y: 0.48, z: -53.0, sx: 11.0, sz: 13.5, phase: 4.1 },
        { x: 0.5, y: 0.62, z: -72.0, sx: 20.0, sz: 17.0, phase: 5.0 }
    ];

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI * 0.5);
    disposables.geometries.push(geo);

    const mat = new THREE.MeshBasicMaterial({
        map: mistTexture,
        color: 0xFFD4E2,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
    });
    disposables.materials.push(mat);

    const ribbons = mistSpecs.map((sp) => {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(sp.x, sp.y, sp.z);
        mesh.scale.set(sp.sx, 1, sp.sz);
        group.add(mesh);
        return { mesh, ...sp };
    });

    function update(elapsed, sunriseProgress) {
        const mistAlpha = Math.max(0, (1.0 - THREE.MathUtils.smoothstep(sunriseProgress, 0.12, 0.82)) * 0.38);
        mat.opacity = mistAlpha;
        group.visible = mistAlpha > 0.008;
        if (!group.visible) return;
        for (let i = 0; i < ribbons.length; i++) {
            const r = ribbons[i];
            r.mesh.position.x = r.x + Math.sin(elapsed * 0.25 + r.phase) * 0.60;
            r.mesh.position.z = r.z + Math.cos(elapsed * 0.18 + r.phase) * 0.80;
        }
    }

    return { group, update };
}
