/**
 * ============================================================================
 * SCÈNE 3D THREE.JS — LA BOULE À NEIGE DES VACANCES (JOUR 18)
 * - Diorama hivernal 360° artisanal : socle tourné en noyer & laiton gravé,
 *   dôme en cristal avec reflets Fresnel, chaînes de montagnes enneigées,
 *   chalet alpin détaillé (fenêtres ambrées, cheminée fumante, bûches),
 *   sapin de Noël illuminé, lanterne, bonhomme de neige, silhouettes 3D
 *   d'Alexis & Clara, cœur doré sculpté, aurore boréale 3D et neige physique.
 * - 100 % procédural (zéro fichier externe / zéro 404).
 * ============================================================================
 */

import * as THREE from 'three';
import { SNOWGLOBE_3D_DOME_RADIUS } from '../logic/snowglobeLogic.js';
import { buildAnnecyWorld } from './snowglobeAnnecyWorld.js';
import { buildVignemaleWorld } from './snowglobeVignemaleWorld.js';
import { buildIcelandWorld } from './snowglobeIcelandWorld.js';

const R = SNOWGLOBE_3D_DOME_RADIUS;
const FLOOR_BASE_Y = -R * 0.25;

/**
 * Hauteur organique du manteau neigeux dans le repère du dôme (centre sphère = 0,0,0).
 * Assure que chaque objet 3D repose parfaitement sur la neige sans jamais flotter.
 */
export function snowHeightAt(x, z) {
    const radial = Math.hypot(x, z);
    const normR = Math.min(1, radial / (R * 0.94));
    // Douce cuvette sur l'avant et léger relief doux vers les montagnes à l'arrière
    const backSlope = Math.max(0, -z) * 0.12;
    const undulation =
        Math.sin(x * 2.1 + 0.4) * Math.cos(z * 1.9 - 0.3) * 0.045 +
        Math.sin((x - z) * 3.1) * 0.018;
    const edgeDrop = Math.pow(normR, 3.2) * 0.14;
    return FLOOR_BASE_Y + 0.05 + backSlope + undulation * (1 - normR * 0.6) - edgeDrop;
}

function createWalnutTexture(maxAnisotropy) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#2B1B12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < canvas.height; y++) {
        const wave = Math.sin(y * 0.11) * 0.5 + Math.sin(y * 0.31) * 0.25;
        const r = Math.round(46 + wave * 18);
        const g = Math.round(28 + wave * 11);
        const b = Math.round(18 + wave * 7);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, y, canvas.width, 1);
    }

    // Veines fines du noyer
    ctx.strokeStyle = 'rgba(18, 10, 6, 0.36)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 42; i++) {
        const y0 = (i / 42) * canvas.height;
        ctx.beginPath();
        for (let x = 0; x <= canvas.width; x += 16) {
            const yy = y0 + Math.sin(x * 0.018 + i * 0.7) * 5;
            if (x === 0) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
        }
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    return tex;
}

function createCabinWoodTexture(maxAnisotropy) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#6A462E';
    ctx.fillRect(0, 0, 256, 256);

    const planks = 8;
    const plankH = 256 / planks;
    for (let i = 0; i < planks; i++) {
        const y = i * plankH;
        const shade = (i % 2 === 0 ? 1 : -1) * 8;
        ctx.fillStyle = `rgb(${106 + shade}, ${71 + Math.round(shade * 0.65)}, ${46 + Math.round(shade * 0.45)})`;
        ctx.fillRect(0, y, 256, plankH - 2);
        ctx.fillStyle = 'rgba(34, 19, 10, 0.55)';
        ctx.fillRect(0, y + plankH - 2, 256, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    return tex;
}

function createSnowflakeSpriteTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.35, 'rgba(255, 252, 245, 0.9)');
    grad.addColorStop(0.7, 'rgba(255, 248, 236, 0.28)');
    grad.addColorStop(1, 'rgba(255, 248, 236, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createContactShadowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 4, 0.72)');
    grad.addColorStop(0.55, 'rgba(3, 8, 6, 0.34)');
    grad.addColorStop(1, 'rgba(3, 8, 6, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createPlaquePainter(maxAnisotropy) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;

    let lastLabel = '';
    function update(label) {
        if (label === lastLabel) return;
        lastLabel = label;

        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, '#BA8E4A');
        grad.addColorStop(0.28, '#EED39C');
        grad.addColorStop(0.54, '#FBF0CF');
        grad.addColorStop(0.78, '#D5AE69');
        grad.addColorStop(1, '#9E7334');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Fines stries brossées horizontales
        ctx.fillStyle = 'rgba(255, 250, 232, 0.12)';
        for (let y = 4; y < canvas.height; y += 5) {
            ctx.fillRect(0, y, canvas.width, 1);
        }

        // Filet gravé intérieur
        ctx.strokeStyle = 'rgba(66, 42, 14, 0.45)';
        ctx.lineWidth = 4;
        ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

        // Quatre petits rivets discrets aux coins
        const rivets = [
            [28, 28],
            [canvas.width - 28, 28],
            [28, canvas.height - 28],
            [canvas.width - 28, canvas.height - 28]
        ];
        ctx.fillStyle = 'rgba(72, 46, 16, 0.55)';
        for (const [rx, ry] of rivets) {
            ctx.beginPath();
            ctx.arc(rx, ry, 5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Inscription gravée haute lisibilité
        ctx.fillStyle = '#25170B';
        ctx.font = '600 36px "Plus Jakarta Sans", -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);

        texture.needsUpdate = true;
    }

    update('VACANCES · HIVER');
    return { texture, update };
}

function createStarGeometry(outerR = 0.095, innerR = 0.042, depth = 0.024) {
    const shape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
        const radius = i % 2 === 0 ? outerR : innerR;
        const angle = (i * Math.PI) / spikes + Math.PI / 2;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.007,
        bevelSegments: 2
    });
    geo.center();
    return geo;
}

function createHeartGeometry(scale = 0.12) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.58 * scale);
    s.bezierCurveTo(
        -0.95 * scale, -0.05 * scale,
        -0.88 * scale, 0.72 * scale,
        -0.36 * scale, 0.76 * scale
    );
    s.bezierCurveTo(
        -0.1 * scale, 0.78 * scale,
        0, 0.52 * scale,
        0, 0.36 * scale
    );
    s.bezierCurveTo(
        0, 0.52 * scale,
        0.1 * scale, 0.78 * scale,
        0.36 * scale, 0.76 * scale
    );
    s.bezierCurveTo(
        0.88 * scale, 0.72 * scale,
        0.95 * scale, -0.05 * scale,
        0, -0.58 * scale
    );

    const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.24 * scale,
        bevelEnabled: true,
        bevelThickness: 0.08 * scale,
        bevelSize: 0.06 * scale,
        bevelSegments: 4
    });
    geo.center();
    return geo;
}

function buildCompositePine(height, radius, mats) {
    const group = new THREE.Group();

    const trunkH = height * 0.22;
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.14, radius * 0.2, trunkH, 8),
        mats.trunk
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    group.add(trunk);

    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
        const t = i / tiers;
        const coneR = radius * (1 - t * 0.38);
        const coneH = height * (0.44 - t * 0.06);
        const yPos = trunkH * 0.85 + i * (height * 0.24) + coneH * 0.5;

        const foliage = new THREE.Mesh(
            new THREE.ConeGeometry(coneR, coneH, 8),
            mats.pine
        );
        foliage.position.y = yPos;
        foliage.rotation.y = i * 0.6;
        foliage.castShadow = true;
        foliage.receiveShadow = true;
        group.add(foliage);

        // Délicate coiffe de neige sur chaque étage du sapin
        const snowCap = new THREE.Mesh(
            new THREE.ConeGeometry(coneR * 0.72, coneH * 0.36, 8),
            mats.snow
        );
        snowCap.position.y = yPos + coneH * 0.33;
        snowCap.rotation.y = i * 0.6;
        snowCap.receiveShadow = true;
        group.add(snowCap);
    }

    return group;
}

function buildAlpineChalet(mats, shadowEnabled) {
    const group = new THREE.Group();

    // 1. Socle en pierre alpine
    const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.11, 0.56),
        mats.stone
    );
    plinth.position.y = 0.055;
    plinth.castShadow = shadowEnabled;
    plinth.receiveShadow = true;
    group.add(plinth);

    // 2. Corps du chalet en rondins / bois chaud
    const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.34, 0.48),
        mats.cabinWood
    );
    body.position.y = 0.28;
    body.castShadow = shadowEnabled;
    body.receiveShadow = true;
    group.add(body);

    // 3. Poteaux d'angle en bois sombre
    const cornerOffsets = [
        [-0.29, -0.24],
        [0.29, -0.24],
        [-0.29, 0.24],
        [0.29, 0.24]
    ];
    for (const [cx, cz] of cornerOffsets) {
        const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, 0.36, 0.045),
            mats.darkWood
        );
        post.position.set(cx, 0.28, cz);
        group.add(post);
    }

    // 4. Pignons triangulaires avant & arrière
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.3, 0);
    gableShape.lineTo(0.3, 0);
    gableShape.lineTo(0, 0.28);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: 0.48,
        bevelEnabled: false
    });
    gableGeo.translate(0, 0.45, -0.24);
    const gable = new THREE.Mesh(gableGeo, mats.cabinWood);
    gable.castShadow = shadowEnabled;
    gable.receiveShadow = true;
    group.add(gable);

    // 5. Toiture pentue en bois sombre + épais manteau neigeux
    const roofSlopeLen = 0.48;
    const roofDepth = 0.64;
    const roofAngle = Math.atan2(0.28, 0.3);

    for (const side of [-1, 1]) {
        const roofPanel = new THREE.Mesh(
            new THREE.BoxGeometry(roofSlopeLen, 0.036, roofDepth),
            mats.roofWood
        );
        roofPanel.position.set(side * 0.175, 0.59, 0.02);
        roofPanel.rotation.z = -side * roofAngle;
        roofPanel.castShadow = shadowEnabled;
        roofPanel.receiveShadow = true;
        group.add(roofPanel);

        const roofSnow = new THREE.Mesh(
            new THREE.BoxGeometry(roofSlopeLen * 1.03, 0.048, roofDepth * 1.02),
            mats.snow
        );
        roofSnow.position.set(side * 0.186, 0.625, 0.02);
        roofSnow.rotation.z = -side * roofAngle;
        roofSnow.receiveShadow = true;
        group.add(roofSnow);
    }

    // Faîtière enneigée douce au sommet du toit
    const ridgeSnow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, roofDepth * 1.02, 10),
        mats.snow
    );
    ridgeSnow.rotation.x = Math.PI / 2;
    ridgeSnow.position.set(0, 0.76, 0.02);
    group.add(ridgeSnow);

    // 6. Cheminée en pierre + fumée douce (animée à l'étape 1+)
    const chimney = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.26, 0.11),
        mats.stone
    );
    chimney.position.set(0.16, 0.72, -0.1);
    chimney.castShadow = shadowEnabled;
    group.add(chimney);

    const chimneyCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.135, 0.028, 0.135),
        mats.snow
    );
    chimneyCap.position.set(0.16, 0.858, -0.1);
    group.add(chimneyCap);

    // 7. Porte d'entrée + perron couvert
    const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.125, 0.22, 0.028),
        mats.darkWood
    );
    door.position.set(0, 0.22, 0.244);
    group.add(door);

    const doorHandle = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 8, 8),
        mats.brass
    );
    doorHandle.position.set(0.04, 0.21, 0.264);
    group.add(doorHandle);

    const step = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.045, 0.14),
        mats.darkWood
    );
    step.position.set(0, 0.09, 0.3);
    group.add(step);

    // 8. Fenêtres lumineuses à croisillons sur TOUTES les faces (avant, gauche, droite, lucarne)
    const addWindow = (x, y, z, rotY, w = 0.125, h = 0.12) => {
        const winGroup = new THREE.Group();
        winGroup.position.set(x, y, z);
        winGroup.rotation.y = rotY;

        const frame = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.026, h + 0.026, 0.02),
            mats.darkWood
        );
        winGroup.add(frame);

        const glass = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            mats.windowGlow
        );
        glass.position.z = 0.012;
        winGroup.add(glass);

        // Croisillons bois
        const vBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, h, 0.016),
            mats.darkWood
        );
        vBar.position.z = 0.013;
        winGroup.add(vBar);

        const hBar = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.012, 0.016),
            mats.darkWood
        );
        hBar.position.z = 0.013;
        winGroup.add(hBar);

        // Petit rebord enneigé
        const sill = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.045, 0.02, 0.036),
            mats.snow
        );
        sill.position.set(0, -h * 0.5 - 0.012, 0.016);
        winGroup.add(sill);

        group.add(winGroup);
    };

    // Façade avant (2 fenêtres + petite lucarne ronde/carrée sous le pignon)
    addWindow(-0.175, 0.28, 0.244, 0, 0.12, 0.115);
    addWindow(0.175, 0.28, 0.244, 0, 0.12, 0.115);
    addWindow(0, 0.54, 0.244, 0, 0.09, 0.09);
    // Côtés gauche & droite + arrière (superbe quand on tourne autour à 360°)
    addWindow(-0.294, 0.29, 0, -Math.PI / 2, 0.15, 0.12);
    addWindow(0.294, 0.29, 0, Math.PI / 2, 0.15, 0.12);
    addWindow(0, 0.29, -0.244, Math.PI, 0.16, 0.12);

    // 9. Petit tas de bûches empilées sur le côté du chalet (détail 360°)
    for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3 - row; col++) {
            const log = new THREE.Mesh(
                new THREE.CylinderGeometry(0.022, 0.022, 0.12, 7),
                mats.trunk
            );
            log.rotation.z = Math.PI / 2;
            log.position.set(
                -0.34,
                0.08 + row * 0.036,
                -0.14 + col * 0.046 + row * 0.022
            );
            group.add(log);
        }
    }

    // 10. Fumée douce de cheminée (4 petites boules translucides animées)
    const smokePuffs = [];
    for (let i = 0; i < 4; i++) {
        const puff = new THREE.Mesh(
            new THREE.SphereGeometry(0.038, 10, 10),
            mats.smoke.clone()
        );
        puff.position.set(0.16, 0.9 + i * 0.08, -0.1);
        puff.visible = false;
        group.add(puff);
        smokePuffs.push(puff);
    }

    return { group, smokePuffs };
}

function buildChristmasTree(mats, shadowEnabled) {
    const group = new THREE.Group();

    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.068, 0.16, 8),
        mats.trunk
    );
    trunk.position.y = 0.08;
    trunk.castShadow = shadowEnabled;
    group.add(trunk);

    const tierConfigs = [
        { y: 0.29, r: 0.33, h: 0.34 },
        { y: 0.51, r: 0.26, h: 0.30 },
        { y: 0.70, r: 0.19, h: 0.25 },
        { y: 0.86, r: 0.12, h: 0.20 }
    ];

    tierConfigs.forEach((cfg, idx) => {
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry(cfg.r, cfg.h, 10),
            mats.christmasPine
        );
        cone.position.y = cfg.y;
        cone.rotation.y = idx * 0.55;
        cone.castShadow = shadowEnabled;
        cone.receiveShadow = true;
        group.add(cone);

        const snowMantle = new THREE.Mesh(
            new THREE.ConeGeometry(cfg.r * 0.7, cfg.h * 0.3, 10),
            mats.snow
        );
        snowMantle.position.y = cfg.y + cfg.h * 0.34;
        snowMantle.rotation.y = idx * 0.55;
        group.add(snowMantle);
    });

    // Boules lumineuses tout autour du sapin (360°)
    const ornamentMeshes = [];
    const baubleGeo = new THREE.SphereGeometry(0.028, 10, 10);
    const rings = [
        { y: 0.24, r: 0.27, count: 6 },
        { y: 0.45, r: 0.21, count: 5 },
        { y: 0.64, r: 0.15, count: 4 },
        { y: 0.80, r: 0.095, count: 3 }
    ];
    let ornamentIndex = 0;
    for (const ring of rings) {
        for (let i = 0; i < ring.count; i++) {
            const angle = (i / ring.count) * Math.PI * 2 + ring.y * 2.1;
            const mat = ornamentIndex % 2 === 0 ? mats.baubleGold : mats.baubleRed;
            const bauble = new THREE.Mesh(baubleGeo, mat);
            bauble.position.set(
                Math.cos(angle) * ring.r,
                ring.y,
                Math.sin(angle) * ring.r
            );
            group.add(bauble);
            ornamentMeshes.push(bauble);
            ornamentIndex++;
        }
    }

    // Étoile dorée 3D sculptée au sommet
    const star = new THREE.Mesh(createStarGeometry(0.088, 0.038, 0.02), mats.treeStar);
    star.position.y = 1.02;
    group.add(star);

    return { group, star, ornamentMeshes };
}

function buildCoupleFigures(mats, shadowEnabled) {
    const group = new THREE.Group();

    // Alexis (légèrement plus grand, manteau vert sapin profond + écharpe bordeaux)
    const alexis = new THREE.Group();
    alexis.position.set(-0.075, 0, 0);

    const aCoat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.056, 0.21, 12),
        mats.alexisCoat
    );
    aCoat.position.y = 0.135;
    aCoat.castShadow = shadowEnabled;
    alexis.add(aCoat);

    const aBoots = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.04, 0.04, 10),
        mats.darkWood
    );
    aBoots.position.y = 0.02;
    alexis.add(aBoots);

    const aScarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.038, 0.014, 8, 16),
        mats.scarfRed
    );
    aScarf.rotation.x = Math.PI / 2;
    aScarf.position.y = 0.242;
    alexis.add(aScarf);

    const aHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 12, 12),
        mats.skin
    );
    aHead.position.y = 0.292;
    aHead.castShadow = shadowEnabled;
    alexis.add(aHead);

    const aHair = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        mats.hair
    );
    aHair.position.set(0, 0.298, -0.004);
    alexis.add(aHair);

    group.add(alexis);

    // Clara (contre lui, manteau bordeaux chaleureux + bonnet ivoire à pompon)
    const clara = new THREE.Group();
    clara.position.set(0.068, 0, 0.012);

    const cCoat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.058, 0.19, 12),
        mats.claraCoat
    );
    cCoat.position.y = 0.125;
    cCoat.castShadow = shadowEnabled;
    clara.add(cCoat);

    const cBoots = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.036, 0.038, 10),
        mats.darkWood
    );
    cBoots.position.y = 0.019;
    clara.add(cBoots);

    const cScarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.013, 8, 16),
        mats.scarfCream
    );
    cScarf.rotation.x = Math.PI / 2;
    cScarf.position.y = 0.222;
    clara.add(cScarf);

    const cHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.041, 12, 12),
        mats.skin
    );
    cHead.position.y = 0.268;
    cHead.castShadow = shadowEnabled;
    clara.add(cHead);

    const cHair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.048, 0.055, 12),
        mats.hair
    );
    cHair.position.set(0, 0.252, -0.008);
    clara.add(cHair);

    const cBeanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mats.scarfCream
    );
    cBeanie.position.y = 0.278;
    clara.add(cBeanie);

    const cPom = new THREE.Mesh(
        new THREE.SphereGeometry(0.016, 10, 10),
        mats.snow
    );
    cPom.position.y = 0.33;
    clara.add(cPom);

    group.add(clara);

    // Petit cœur doré 3D sculpté qui apparaît et tourne doucement à l'Étape 4
    const heart = new THREE.Mesh(createHeartGeometry(0.155), mats.goldHeart);
    heart.position.set(0, 0.56, 0.01);
    heart.scale.setScalar(0.001);
    heart.visible = false;
    group.add(heart);

    return { group, heart };
}

function buildLanternPost(mats) {
    const group = new THREE.Group();

    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.034, 0.08, 8),
        mats.iron
    );
    base.position.y = 0.04;
    group.add(base);

    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.015, 0.36, 8),
        mats.iron
    );
    pole.position.y = 0.24;
    group.add(pole);

    const lanternGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.024, 0.068, 6),
        mats.lanternGlow
    );
    lanternGlass.position.y = 0.44;
    group.add(lanternGlass);

    const lanternCap = new THREE.Mesh(
        new THREE.ConeGeometry(0.044, 0.036, 6),
        mats.iron
    );
    lanternCap.position.y = 0.492;
    group.add(lanternCap);

    return group;
}

function buildMiniSnowman(mats) {
    const group = new THREE.Group();

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), mats.snow);
    b1.position.y = 0.062;
    group.add(b1);

    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), mats.snow);
    b2.position.y = 0.155;
    group.add(b2);

    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), mats.snow);
    b3.position.y = 0.228;
    group.add(b3);

    const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.038, 0.01, 8, 14),
        mats.scarfRed
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.195;
    group.add(scarf);

    const nose = new THREE.Mesh(
        new THREE.ConeGeometry(0.009, 0.042, 6),
        mats.carrot
    );
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.228, 0.044);
    group.add(nose);

    return group;
}

function buildWoodenBench(mats) {
    const group = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.085), mats.darkWood);
    seat.position.y = 0.07;
    group.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.018), mats.darkWood);
    back.position.set(0, 0.12, -0.038);
    back.rotation.x = -0.15;
    group.add(back);

    const snowDust = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.014, 0.072), mats.snow);
    snowDust.position.set(0, 0.085, 0.004);
    group.add(snowDust);

    for (const sx of [-0.095, 0.095]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.072, 0.075), mats.iron);
        leg.position.set(sx, 0.036, 0);
        group.add(leg);
    }
    return group;
}

function buildAuroraRibbon() {
    const geo = new THREE.CylinderGeometry(R * 0.72, R * 0.76, R * 0.42, 48, 12, true, -Math.PI * 0.65, Math.PI * 1.3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const angle = Math.atan2(x, z);
        const wave = Math.sin(angle * 3.0) * 0.1;
        pos.setY(i, y + wave);
        pos.setX(i, x * (1 - Math.abs(y) * 0.18));
        pos.setZ(i, z * (1 - Math.abs(y) * 0.18));
    }
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uOpacity: { value: 0 }
        },
        vertexShader: `
            varying vec2 vUv;
            uniform float uTime;
            void main() {
                vUv = uv;
                vec3 p = position;
                p.y += sin(uv.x * 9.0 + uTime * 0.85) * 0.045;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragmentShader: `
            varying vec2 vUv;
            uniform float uTime;
            uniform float uOpacity;
            void main() {
                float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
                float edgeY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
                float curtain = 0.55 + 0.45 * sin(vUv.x * 22.0 + uTime * 1.15 + sin(vUv.x * 7.0 - uTime * 0.6));
                vec3 emerald = vec3(0.36, 0.94, 0.74);
                vec3 gold = vec3(0.98, 0.86, 0.56);
                vec3 col = mix(emerald, gold, smoothstep(0.22, 0.82, vUv.y + 0.16 * sin(vUv.x * 6.0 + uTime * 0.5)));
                float alpha = edgeX * edgeY * curtain * uOpacity * 0.78;
                gl_FragColor = vec4(col, alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, R * 0.4, -R * 0.04);
    mesh.rotation.y = Math.PI;
    mesh.renderOrder = 6;
    return { mesh, material: mat };
}

function buildCrystalRimMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            uRimColor: { value: new THREE.Color('#FAF3E3') },
            uAccentColor: { value: new THREE.Color('#A8DEC8') }
        },
        vertexShader: `
            varying vec3 vNormal;
            varying vec3 vViewDir;
            varying vec3 vLocalPos;
            void main() {
                vLocalPos = position;
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vNormal = normalize(mat3(modelMatrix) * normal);
                vViewDir = normalize(cameraPosition - worldPos.xyz);
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: `
            varying vec3 vNormal;
            varying vec3 vViewDir;
            varying vec3 vLocalPos;
            uniform vec3 uRimColor;
            uniform vec3 uAccentColor;
            void main() {
                float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
                float fresnel = pow(1.0 - ndotv, 3.4);
                // Doux reflet spéculaire de studio en haut-gauche
                vec3 specDir = normalize(vec3(-0.48, 0.68, 0.55));
                vec3 halfVec = normalize(specDir + normalize(vViewDir));
                float spec = pow(max(dot(normalize(vNormal), halfVec), 0.0), 42.0);
                vec3 specDir2 = normalize(vec3(0.55, 0.35, -0.45));
                vec3 halfVec2 = normalize(specDir2 + normalize(vViewDir));
                float spec2 = pow(max(dot(normalize(vNormal), halfVec2), 0.0), 28.0);

                vec3 col = mix(uRimColor, uAccentColor, smoothstep(-0.6, 0.9, vLocalPos.y) * 0.25);
                col += vec3(1.0, 0.98, 0.94) * (spec * 0.9 + spec2 * 0.32);
                float alpha = clamp(fresnel * 0.52 + spec * 0.48 + spec2 * 0.16, 0.0, 0.72);
                gl_FragColor = vec4(col, alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide
    });
}

/**
 * Construit toute la boule à neige 3D et retourne les poignées d'animation et de nettoyage.
 */
export function buildSnowglobe3D({ renderer, isSoftwareGl, snowParticles3D }) {
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    const shadowEnabled = !isSoftwareGl;

    const root = new THREE.Group();
    const globePivot = new THREE.Group();
    root.add(globePivot);

    // Textures procédurales
    const walnutTex = createWalnutTexture(maxAnisotropy);
    const cabinWoodTex = createCabinWoodTexture(maxAnisotropy);
    const snowflakeTex = createSnowflakeSpriteTexture();
    const contactShadowTex = createContactShadowTexture();
    const plaquePainter = createPlaquePainter(maxAnisotropy);

    // Bibliothèque de matériaux PBR
    const mats = {
        walnut: new THREE.MeshStandardMaterial({
            map: walnutTex,
            roughness: 0.38,
            metalness: 0.06
        }),
        brass: new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#D4AE6A'),
            metalness: 0.92,
            roughness: 0.22,
            clearcoat: 0.35,
            clearcoatRoughness: 0.22
        }),
        plaque: new THREE.MeshStandardMaterial({
            map: plaquePainter.texture,
            metalness: 0.62,
            roughness: 0.28
        }),
        snow: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#F5EFE4'),
            roughness: 0.62,
            metalness: 0.02
        }),
        mountainRock: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#2B4039'),
            roughness: 0.88,
            metalness: 0.04,
            flatShading: true
        }),
        mountainSnow: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#EDE6D8'),
            roughness: 0.56,
            metalness: 0.03,
            flatShading: true
        }),
        stone: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#66625C'),
            roughness: 0.9,
            metalness: 0.04
        }),
        cabinWood: new THREE.MeshStandardMaterial({
            map: cabinWoodTex,
            roughness: 0.78,
            metalness: 0.02
        }),
        darkWood: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#3B2618'),
            roughness: 0.76,
            metalness: 0.04
        }),
        roofWood: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#2F1E14'),
            roughness: 0.82,
            metalness: 0.03
        }),
        trunk: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#473020'),
            roughness: 0.86,
            metalness: 0.02
        }),
        pine: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#1B3F31'),
            roughness: 0.78,
            metalness: 0.02,
            flatShading: true
        }),
        christmasPine: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#1E4D3B'),
            roughness: 0.72,
            metalness: 0.03,
            flatShading: true
        }),
        windowGlow: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#465257'),
            emissive: new THREE.Color('#FFB958'),
            emissiveIntensity: 0.0,
            roughness: 0.25,
            metalness: 0.1
        }),
        lanternGlow: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#D7C8AC'),
            emissive: new THREE.Color('#FFCB78'),
            emissiveIntensity: 0.15,
            roughness: 0.2,
            metalness: 0.05
        }),
        baubleGold: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#E8C06C'),
            emissive: new THREE.Color('#FFD27A'),
            emissiveIntensity: 0.0,
            metalness: 0.78,
            roughness: 0.2
        }),
        baubleRed: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#9E2A2B'),
            emissive: new THREE.Color('#E34444'),
            emissiveIntensity: 0.0,
            metalness: 0.38,
            roughness: 0.28
        }),
        treeStar: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#F2D28B'),
            emissive: new THREE.Color('#FFE299'),
            emissiveIntensity: 0.0,
            metalness: 0.72,
            roughness: 0.22
        }),
        alexisCoat: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#1A2E27'),
            roughness: 0.84,
            metalness: 0.02
        }),
        claraCoat: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#862628'),
            roughness: 0.8,
            metalness: 0.02
        }),
        scarfRed: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#A83032'),
            roughness: 0.88,
            metalness: 0.0
        }),
        scarfCream: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#F2EAE0'),
            roughness: 0.88,
            metalness: 0.0
        }),
        skin: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#E8C5AD'),
            roughness: 0.7,
            metalness: 0.0
        }),
        hair: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#2B201B'),
            roughness: 0.82,
            metalness: 0.02
        }),
        iron: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#202624'),
            roughness: 0.42,
            metalness: 0.78
        }),
        carrot: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#DC7633'),
            roughness: 0.72,
            metalness: 0.0
        }),
        smoke: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#F7F1E6'),
            roughness: 1.0,
            metalness: 0.0,
            transparent: true,
            opacity: 0.0,
            depthWrite: false
        }),
        goldHeart: new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#F2CE82'),
            emissive: new THREE.Color('#F7CA6B'),
            emissiveIntensity: 0.45,
            metalness: 0.88,
            roughness: 0.16,
            clearcoat: 0.8
        })
    };

    // =========================================================================
    // 1. SOCLE TOURNÉ EN NOYER & LAITON BROSSÉ (LatheGeometry)
    // =========================================================================
    const pedTopY = -R * 0.72;
    const pedBottomY = pedTopY - 0.84;

    const walnutProfile = [
        new THREE.Vector2(0.0, pedBottomY),
        new THREE.Vector2(1.42, pedBottomY),
        new THREE.Vector2(1.46, pedBottomY + 0.05),
        new THREE.Vector2(1.40, pedBottomY + 0.12),
        new THREE.Vector2(1.30, pedBottomY + 0.22),
        new THREE.Vector2(1.19, pedBottomY + 0.44),
        new THREE.Vector2(1.15, pedBottomY + 0.66),
        new THREE.Vector2(1.22, pedTopY - 0.06),
        new THREE.Vector2(1.16, pedTopY + 0.02),
        new THREE.Vector2(0.0, pedTopY + 0.02)
    ];
    const walnutGeo = new THREE.LatheGeometry(walnutProfile, 56);
    const walnutMesh = new THREE.Mesh(walnutGeo, mats.walnut);
    walnutMesh.castShadow = shadowEnabled;
    walnutMesh.receiveShadow = true;
    globePivot.add(walnutMesh);

    // Collerette supérieure en laiton brossé (berceau du globe)
    const upperRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.058, 18, 64),
        mats.brass
    );
    upperRing.rotation.x = Math.PI / 2;
    upperRing.position.y = pedTopY + 0.015;
    globePivot.add(upperRing);

    // Baguette inférieure dorée autour du socle
    const lowerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.43, 0.036, 14, 64),
        mats.brass
    );
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.y = pedBottomY + 0.065;
    globePivot.add(lowerRing);

    // Plaque courbée en laiton gravé sur l'avant du socle (épouse parfaitement la courbe)
    const plaqueGeo = new THREE.CylinderGeometry(
        1.195,
        1.305,
        0.31,
        28,
        1,
        true,
        -0.42,
        0.84
    );
    const plaqueMesh = new THREE.Mesh(plaqueGeo, mats.plaque);
    plaqueMesh.position.y = pedBottomY + 0.42;
    globePivot.add(plaqueMesh);

    // Ombre de contact douce directement sous le socle (zéro effet flottant)
    const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 4.2),
        new THREE.MeshBasicMaterial({
            map: contactShadowTex,
            transparent: true,
            depthWrite: false,
            opacity: 0.72
        })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = pedBottomY - 0.02;
    root.add(contactShadow);

    // =========================================================================
    // CONTENEUR DES 3 MONDES DE VACANCES (HIVER / ANNECY / VIGNEMALE)
    // =========================================================================
    const dioramaContainer = new THREE.Group();
    globePivot.add(dioramaContainer);

    const winterGroup = new THREE.Group();
    dioramaContainer.add(winterGroup);

    // =========================================================================
    // 2. MONDE 1 (HIVER) — SOL ENNEIGÉ SCULPTÉ ÉPOUSANT L'INTÉRIEUR DU DÔME
    // =========================================================================
    const terrainGeo = new THREE.SphereGeometry(
        R * 0.962,
        56,
        24,
        0,
        Math.PI * 2,
        Math.PI * 0.56,
        Math.PI * 0.28
    );
    const tPos = terrainGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
        const vx = tPos.getX(i);
        const vy = tPos.getY(i);
        const vz = tPos.getZ(i);
        // Maintient les parois inférieures parfaitement sphériques sous le niveau de neige
        const maxTopY = snowHeightAt(vx, vz);
        if (vy > maxTopY) {
            tPos.setY(i, maxTopY);
        }
    }
    terrainGeo.computeVertexNormals();
    const terrainBowl = new THREE.Mesh(terrainGeo, mats.snow);
    terrainBowl.receiveShadow = true;
    winterGroup.add(terrainBowl);

    // Disque supérieur enneigé organique (surface où reposent chalet, sapins & personnages)
    const topDiscR = Math.sqrt(Math.max(0.1, (R * 0.962) ** 2 - (FLOOR_BASE_Y + 0.02) ** 2));
    const topDiscGeo = new THREE.CircleGeometry(topDiscR, 56);
    topDiscGeo.rotateX(-Math.PI / 2);
    // Subdivise radialement en anneaux pour sculpter un vrai relief doux de congères
    const snowCapGeo = new THREE.CylinderGeometry(topDiscR, topDiscR * 0.985, 0.04, 56, 1, false);
    const scPos = snowCapGeo.attributes.position;
    for (let i = 0; i < scPos.count; i++) {
        const vx = scPos.getX(i);
        const vy = scPos.getY(i);
        const vz = scPos.getZ(i);
        const dist = Math.hypot(vx, vz);
        const targetY = snowHeightAt(vx, vz);
        const maxSphereY = Math.sqrt(Math.max(0.01, (R * 0.96) ** 2 - dist * dist));
        const clampedY = Math.min(targetY, maxSphereY - 0.02);
        scPos.setY(i, vy > 0 ? clampedY : clampedY - 0.05);
    }
    snowCapGeo.computeVertexNormals();
    topDiscGeo.dispose();

    const terrainMesh = new THREE.Mesh(snowCapGeo, mats.snow);
    terrainMesh.receiveShadow = true;
    winterGroup.add(terrainMesh);

    // Petit chemin de pierres plates sinueux menant du chalet vers le sapin
    const pathStones = [
        [-0.36, 0.24],
        [-0.24, 0.38],
        [-0.08, 0.48],
        [0.10, 0.52],
        [0.26, 0.46],
        [0.42, 0.36]
    ];
    for (let i = 0; i < pathStones.length; i++) {
        const [sx, sz] = pathStones[i];
        const stone = new THREE.Mesh(
            new THREE.CylinderGeometry(0.062, 0.072, 0.018, 7),
            mats.stone
        );
        stone.position.set(sx, snowHeightAt(sx, sz) + 0.008, sz);
        stone.rotation.y = i * 0.9;
        stone.receiveShadow = true;
        winterGroup.add(stone);
    }

    // =========================================================================
    // 3. CHAÎNE DE MONTAGNES ALPINES ENNEIGÉES
    // =========================================================================
    const mountainSpecs = [
        { x: -0.78, z: -0.68, r: 0.48, h: 0.88, rot: 0.3 },
        { x: -0.22, z: -0.92, r: 0.56, h: 1.18, rot: 1.1 },
        { x: 0.36, z: -0.84, r: 0.52, h: 1.04, rot: 2.2 },
        { x: 0.84, z: -0.52, r: 0.44, h: 0.78, rot: 0.8 },
        { x: -1.04, z: -0.18, r: 0.38, h: 0.62, rot: 1.8 }
    ];
    for (const m of mountainSpecs) {
        const mGroup = new THREE.Group();
        const baseY = snowHeightAt(m.x, m.z) - 0.08;
        mGroup.position.set(m.x, baseY, m.z);
        mGroup.rotation.y = m.rot;

        const peak = new THREE.Mesh(
            new THREE.ConeGeometry(m.r, m.h, 6),
            mats.mountainRock
        );
        peak.position.y = m.h * 0.5;
        peak.castShadow = shadowEnabled;
        peak.receiveShadow = true;
        mGroup.add(peak);

        const capH = m.h * 0.46;
        const cap = new THREE.Mesh(
            new THREE.ConeGeometry(m.r * 0.48, capH, 6),
            mats.mountainSnow
        );
        cap.position.y = m.h - capH * 0.49;
        cap.receiveShadow = true;
        mGroup.add(cap);

        winterGroup.add(mGroup);
    }

    // =========================================================================
    // 4. CHALET ALPIN DÉTAILLÉ (à gauche-centre, légèrement tourné vers le centre)
    // =========================================================================
    const chaletPos = { x: -0.46, z: -0.12 };
    const { group: chaletGroup, smokePuffs } = buildAlpineChalet(mats, shadowEnabled);
    chaletGroup.position.set(chaletPos.x, snowHeightAt(chaletPos.x, chaletPos.z) - 0.03, chaletPos.z);
    chaletGroup.rotation.y = 0.28;
    winterGroup.add(chaletGroup);

    // =========================================================================
    // 5. SAPIN DE NOËL ILLUMINÉ (à droite-avant)
    // =========================================================================
    const xmasPos = { x: 0.58, z: 0.16 };
    const { group: xmasTreeGroup, star: treeStarMesh } = buildChristmasTree(mats, shadowEnabled);
    xmasTreeGroup.position.set(xmasPos.x, snowHeightAt(xmasPos.x, xmasPos.z) - 0.02, xmasPos.z);
    winterGroup.add(xmasTreeGroup);

    // =========================================================================
    // 6. FORÊT DE SAPINS ALPINS ENNEIGÉS SUR 360°
    // =========================================================================
    const pinePlacements = [
        { x: -1.04, z: 0.34, h: 0.48, r: 0.18 },
        { x: -0.84, z: 0.62, h: 0.36, r: 0.14 },
        { x: -0.86, z: -0.34, h: 0.42, r: 0.16 },
        { x: -0.12, z: -0.52, h: 0.44, r: 0.16 },
        { x: 0.18, z: -0.46, h: 0.52, r: 0.19 },
        { x: 0.56, z: -0.42, h: 0.42, r: 0.16 },
        { x: 0.96, z: -0.10, h: 0.46, r: 0.17 },
        { x: 1.02, z: 0.34, h: 0.38, r: 0.14 },
        { x: 0.72, z: 0.68, h: 0.34, r: 0.13 },
        { x: -0.46, z: -0.68, h: 0.40, r: 0.15 }
    ];
    for (const p of pinePlacements) {
        const pine = buildCompositePine(p.h, p.r, mats);
        pine.position.set(p.x, snowHeightAt(p.x, p.z) - 0.025, p.z);
        winterGroup.add(pine);
    }

    // =========================================================================
    // 7. ALEXIS & CLARA + CŒUR DORÉ 3D + DÉTAILS 360° (LANTERNE, BANC, BONHOMME)
    // =========================================================================
    const couplePos = { x: 0.04, z: 0.46 };
    const { group: coupleGroup, heart: heartMesh } = buildCoupleFigures(mats, shadowEnabled);
    coupleGroup.position.set(couplePos.x, snowHeightAt(couplePos.x, couplePos.z) - 0.015, couplePos.z);
    coupleGroup.rotation.y = 0.08;
    winterGroup.add(coupleGroup);

    const lanternPos = { x: -0.12, z: 0.12 };
    const lanternPost = buildLanternPost(mats);
    lanternPost.position.set(lanternPos.x, snowHeightAt(lanternPos.x, lanternPos.z) - 0.015, lanternPos.z);
    winterGroup.add(lanternPost);

    const benchPos = { x: 0.28, z: -0.16 };
    const bench = buildWoodenBench(mats);
    bench.position.set(benchPos.x, snowHeightAt(benchPos.x, benchPos.z) - 0.012, benchPos.z);
    bench.rotation.y = -0.35;
    winterGroup.add(bench);

    const snowmanPos = { x: -0.62, z: 0.56 };
    const snowman = buildMiniSnowman(mats);
    snowman.position.set(snowmanPos.x, snowHeightAt(snowmanPos.x, snowmanPos.z) - 0.012, snowmanPos.z);
    snowman.rotation.y = 0.55;
    winterGroup.add(snowman);

    // =========================================================================
    // 8. LUMIÈRES DYNAMIQUES INTÉRIEURES (CHALET + SAPIN — MONDE HIVER)
    // =========================================================================
    const chaletLight = new THREE.PointLight('#FFB962', 2.4, 2.4, 2);
    chaletLight.position.set(chaletPos.x + 0.16, snowHeightAt(chaletPos.x, chaletPos.z) + 0.36, chaletPos.z + 0.34);
    winterGroup.add(chaletLight);

    const treeLight = new THREE.PointLight('#FFD784', 2.0, 2.2, 2);
    treeLight.position.set(xmasPos.x, snowHeightAt(xmasPos.x, xmasPos.z) + 0.56, xmasPos.z + 0.12);
    winterGroup.add(treeLight);

    // =========================================================================
    // 9. AURORE ALPINE 3D (MONDE HIVER)
    // =========================================================================
    const aurora = buildAuroraRibbon();
    winterGroup.add(aurora.mesh);

    // =========================================================================
    // MONDES 2, 3 & 4 : CONSTRUCTION DIFFÉRÉE À LA VOLÉE / EN ARRIÈRE-PLAN (ZÉRO LAG AU LANCEMENT)
    // =========================================================================
    let annecyWorld = null;
    let vignemaleWorld = null;
    let icelandWorld = null;

    function freezeStaticTree(rootObj, dynamicSet) {
        rootObj.traverse((obj) => {
            if (obj === rootObj || dynamicSet.has(obj)) return;
            if (obj.isMesh || obj.isGroup) {
                obj.updateMatrix();
                obj.matrixAutoUpdate = false;
            }
        });
    }

    const winterDynamic = new Set([treeStarMesh, heartMesh, aurora.mesh, ...smokePuffs]);
    freezeStaticTree(winterGroup, winterDynamic);

    function ensureWorldBuilt(index) {
        if (index === 1 && !annecyWorld) {
            annecyWorld = buildAnnecyWorld(R, shadowEnabled);
            annecyWorld.group.visible = false;
            dioramaContainer.add(annecyWorld.group);
        } else if (index === 2 && !vignemaleWorld) {
            vignemaleWorld = buildVignemaleWorld(R, shadowEnabled);
            vignemaleWorld.group.visible = false;
            dioramaContainer.add(vignemaleWorld.group);
        } else if (index === 3 && !icelandWorld) {
            icelandWorld = buildIcelandWorld(R, shadowEnabled);
            icelandWorld.group.visible = false;
            dioramaContainer.add(icelandWorld.group);
        }
    }

    // Voile lumineux scintillant lors de la métamorphose entre deux destinations
    const morphVeilMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#FFF7E0'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const morphVeil = new THREE.Mesh(new THREE.SphereGeometry(R * 0.96, 28, 20), morphVeilMat);
    morphVeil.renderOrder = 10;
    morphVeil.visible = false;
    globePivot.add(morphVeil);

    // =========================================================================
    // 10. FLOCONS & PAILLETTES DORÉES EN 3D (THREE.Points)
    // =========================================================================
    const snowCount = snowParticles3D.length;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowColors = new Float32Array(snowCount * 3);
    const snowGeo = new THREE.BufferGeometry();

    for (let i = 0; i < snowCount; i++) {
        const p = snowParticles3D[i];
        snowPositions[i * 3] = p.x;
        snowPositions[i * 3 + 1] = p.y;
        snowPositions[i * 3 + 2] = p.z;
        if (p.isGold) {
            snowColors[i * 3] = 0.98;
            snowColors[i * 3 + 1] = 0.85;
            snowColors[i * 3 + 2] = 0.56;
        } else {
            snowColors[i * 3] = 1.0;
            snowColors[i * 3 + 1] = 0.99;
            snowColors[i * 3 + 2] = 0.96;
        }
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    snowGeo.setAttribute('color', new THREE.BufferAttribute(snowColors, 3));

    const snowMat = new THREE.PointsMaterial({
        size: 0.088,
        map: snowflakeTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        sizeAttenuation: true,
        blending: THREE.AdditiveBlending
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.renderOrder = 8;
    snowPoints.frustumCulled = false;
    globePivot.add(snowPoints);

    // =========================================================================
    // 11. DÔME DE VERRE EN CRISTAL (PBR CLEARCOAT + SHELL FRESNEL OPTIQUE — 1 SEULE PASSE GPU)
    // =========================================================================
    const glassGeo = new THREE.SphereGeometry(R, 44, 32);
    const glassMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#FFFFFF'),
        metalness: 0.0,
        roughness: 0.04,
        transmission: 0,
        ior: 1.48,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        envMapIntensity: 1.45,
        transparent: true,
        opacity: 0.14,
        depthWrite: false
    });
    const glassDome = new THREE.Mesh(glassGeo, glassMat);
    glassDome.renderOrder = 11;
    globePivot.add(glassDome);

    const rimMat = buildCrystalRimMaterial();
    const crystalRim = new THREE.Mesh(new THREE.SphereGeometry(R * 1.003, 40, 28), rimMat);
    crystalRim.renderOrder = 12;
    globePivot.add(crystalRim);

    let appliedParticleWorld = -1;

    function syncParticlePalette(worldIndex) {
        if (appliedParticleWorld === worldIndex) return;
        appliedParticleWorld = worldIndex;
        const colAttr = snowGeo.attributes.color;

        for (let i = 0; i < snowCount; i++) {
            const p = snowParticles3D[i];
            if (worldIndex === 0) {
                // Hiver : flocons blanc pur & poussière d'or
                if (p.isGold) colAttr.setXYZ(i, 0.99, 0.86, 0.56);
                else colAttr.setXYZ(i, 1.0, 0.99, 0.97);
            } else if (worldIndex === 1) {
                // Annecy été : éclats dorés solaires & reflets turquoise-crème
                if (p.isGold) colAttr.setXYZ(i, 1.0, 0.88, 0.52);
                else if (i % 3 === 0) colAttr.setXYZ(i, 0.72, 0.97, 0.94);
                else colAttr.setXYZ(i, 1.0, 0.97, 0.86);
            } else if (worldIndex === 2) {
                // Vignemale été : paillettes de soleil alpin & brume d'altitude lumineuse
                if (p.isGold) colAttr.setXYZ(i, 1.0, 0.90, 0.58);
                else colAttr.setXYZ(i, 0.92, 0.97, 1.0);
            } else {
                // Islande : neige arctique cristalline & reflets d'aurores émeraude
                if (p.isGold) colAttr.setXYZ(i, 0.52, 0.98, 0.80);
                else if (i % 4 === 0) colAttr.setXYZ(i, 0.68, 0.94, 1.0);
                else colAttr.setXYZ(i, 0.97, 0.99, 1.0);
            }
        }
        colAttr.needsUpdate = true;
    }

    // Mise à jour par frame sans aucune allocation mémoire
    function updateFrame({
        elapsedTime,
        worldIndex = 0,
        agitation = 0,
        burstIntensity = 0,
        dioramaScale = 1,
        tiltZ = 0,
        tiltX = 0,
        plaqueLabel = 'VACANCES · HIVER'
    }) {
        globePivot.rotation.z = tiltZ;
        globePivot.rotation.x = tiltX;

        // S'assure que le monde demandé est prêt (déjà préchargé en arrière-plan)
        if (worldIndex !== 0) ensureWorldBuilt(worldIndex);

        // Bascule propre entre les 4 mondes de vacances
        winterGroup.visible = worldIndex === 0;
        if (annecyWorld) annecyWorld.group.visible = worldIndex === 1;
        if (vignemaleWorld) vignemaleWorld.group.visible = worldIndex === 2;
        if (icelandWorld) icelandWorld.group.visible = worldIndex === 3;

        // Éclosion organique lors de la métamorphose
        dioramaContainer.scale.setScalar(dioramaScale);

        if (worldIndex === 0) {
            // Monde Hiver : chaleureux & entièrement vivant dès l'ouverture
            mats.windowGlow.emissiveIntensity = 2.4;
            mats.lanternGlow.emissiveIntensity = 2.2;
            chaletLight.intensity = 2.6;

            for (let i = 0; i < smokePuffs.length; i++) {
                const puff = smokePuffs[i];
                const cycle = (elapsedTime * 0.32 + i * 0.25) % 1;
                puff.visible = true;
                puff.position.set(
                    0.16 + Math.sin(cycle * 5.2 + i) * 0.045,
                    0.88 + cycle * 0.34,
                    -0.1 + Math.cos(cycle * 4.4 + i) * 0.03
                );
                puff.scale.setScalar(0.6 + cycle * 1.35);
                puff.material.opacity = (1 - cycle) * 0.34;
            }

            const treePulse = 0.86 + 0.14 * Math.sin(elapsedTime * 2.8);
            mats.baubleGold.emissiveIntensity = 1.9 * treePulse;
            mats.baubleRed.emissiveIntensity = 1.65 * (1.7 - treePulse);
            mats.treeStar.emissiveIntensity = 2.5;
            treeLight.intensity = 2.2 * treePulse;
            treeStarMesh.rotation.y = elapsedTime * 0.55;

            aurora.material.uniforms.uTime.value = elapsedTime;
            aurora.material.uniforms.uOpacity.value = 0.72;
            aurora.mesh.visible = true;

            heartMesh.visible = true;
            heartMesh.scale.setScalar(0.95);
            heartMesh.position.y = 0.58 + Math.sin(elapsedTime * 2.2) * 0.025;
            heartMesh.rotation.y = elapsedTime * 0.9;
        } else if (worldIndex === 1 && annecyWorld) {
            annecyWorld.update(elapsedTime);
        } else if (worldIndex === 2 && vignemaleWorld) {
            vignemaleWorld.update(elapsedTime);
        } else if (worldIndex === 3 && icelandWorld) {
            icelandWorld.update(elapsedTime);
        }

        // Voile lumineux discret lors du changement d'intérieur
        if (burstIntensity > 0.01) {
            morphVeil.visible = true;
            morphVeilMat.opacity = burstIntensity * 0.16;
        } else {
            morphVeil.visible = false;
        }

        // Particules 3D adaptées à la saison + intensifiées pendant l'agitation
        syncParticlePalette(worldIndex);
        const isSummer = worldIndex === 1 || worldIndex === 2;
        snowMat.size = (isSummer ? 0.068 : 0.084) + agitation * 0.036 + burstIntensity * 0.055;
        snowMat.opacity = Math.min(1, (isSummer ? 0.52 : 0.86) + agitation * 0.42 + burstIntensity * 0.48);

        const posAttr = snowGeo.attributes.position;
        const posArr = posAttr.array;
        for (let i = 0; i < snowCount; i++) {
            const p = snowParticles3D[i];
            const idx = i * 3;
            posArr[idx] = p.x;
            posArr[idx + 1] = p.y;
            posArr[idx + 2] = p.z;
        }
        posAttr.needsUpdate = true;

        // Plaque gravée en laiton
        plaquePainter.update(plaqueLabel);
    }

    function prewarmWorld(index) {
        ensureWorldBuilt(index);
    }

    function dispose() {
        if (annecyWorld) annecyWorld.dispose();
        if (vignemaleWorld) vignemaleWorld.dispose();
        if (icelandWorld) icelandWorld.dispose();
        root.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
                else obj.material.dispose();
            }
        });
        walnutTex.dispose();
        cabinWoodTex.dispose();
        snowflakeTex.dispose();
        contactShadowTex.dispose();
        plaquePainter.texture.dispose();
    }

    return { root, globePivot, prewarmWorld, updateFrame, dispose };
}
