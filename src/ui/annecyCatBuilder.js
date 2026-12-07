/**
 * ============================================================================
 * CONSTRUCTEUR 3D — PETIT CHAT NOIR RÉALISTE (CRAVATE BLANCHE SOUS LE MENTON)
 * ============================================================================
 * - Corps félin assis sculpté d'un seul tenant par profil organique continu (zéro arête,
 *   zéro jointure cassée, silhouette courbe naturelle de dos, reins, épaules et poitrail)
 * - Pelage noir lustré procédural (micro-poils directionnels + bump) captant la lumière
 *   dorée du coucher de soleil et le contre-jour rosé
 * - Petits poils blancs fins localisés STRICTEMENT sous le menton en forme de petite cravate
 *   (nulle part ailleurs : pattes, ventre, museau et queue 100 % noirs)
 * - Tête féline réaliste : crâne affiné, museau délicat, yeux ambre-vert en amande avec
 *   paupières animées (clignements), oreilles courbées à bout adouci orientables aux cloches
 * - Queue effilée en 3 segments articulés, enroulée gracieusement sur le rebord dans le cadre
 * - Animation 100 % transform / opacity (coût nul avant 45,2 s -> 60 fps mobile)
 */

import * as THREE from 'three';

function registerGeo(disposables, geo) {
    disposables.geometries.push(geo);
    return geo;
}

function registerMat(disposables, mat) {
    disposables.materials.push(mat);
    return mat;
}

function registerTex(disposables, tex) {
    disposables.textures.push(tex);
    return tex;
}

function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

/**
 * Construit un tube organique lisse à rayon elliptique variable le long d'une courbe 3D,
 * avec normales strictement sortantes et extrémités doucement arrondies (zéro bord plat).
 */
function createTaperedOrganicTubeGeometry(curve, {
    tubularSegments = 24,
    radialSegments = 18,
    radiusXFn,
    radiusYFn,
    roundStart = true,
    roundEnd = true
}) {
    const frames = curve.computeFrenetFrames(tubularSegments, false);
    const positions = [];
    const uvs = [];
    const indices = [];

    const p = new THREE.Vector3();
    const sideAxis = new THREE.Vector3();
    const sagAxis = new THREE.Vector3();
    const v = new THREE.Vector3();

    // Repère droitier stable : sideAxis × sagAxis = +tangent
    const upHint = new THREE.Vector3(1, 0, 0);
    const ringCount = tubularSegments + 1;

    for (let i = 0; i <= tubularSegments; i++) {
        const t = i / tubularSegments;
        curve.getPointAt(t, p);
        const tangent = frames.tangents[i];

        // sagAxis = tangent × upHint ; sideAxis = sagAxis × tangent -> (sideAxis, sagAxis, tangent) droitier !
        sagAxis.crossVectors(tangent, upHint);
        if (sagAxis.lengthSq() < 1e-5) {
            sagAxis.copy(frames.normals[i]);
        } else {
            sagAxis.normalize();
        }
        sideAxis.crossVectors(sagAxis, tangent).normalize();

        // Arrondi organique doux aux extrémités (évite tout disque plat ou rebord anguleux)
        let capScale = 1.0;
        if (roundStart && t < 0.08) {
            const k = t / 0.08;
            capScale *= Math.sin(k * Math.PI * 0.5);
        }
        if (roundEnd && t > 0.92) {
            const k = (1 - t) / 0.08;
            capScale *= Math.sin(k * Math.PI * 0.5);
        }

        const rx = Math.max(0.0008, radiusXFn(t) * capScale);
        const ry = Math.max(0.0008, (radiusYFn ? radiusYFn(t) : radiusXFn(t)) * capScale);

        for (let j = 0; j <= radialSegments; j++) {
            const u = j / radialSegments;
            const theta = u * Math.PI * 2;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);

            v.copy(p)
                .addScaledVector(sideAxis, cosT * rx)
                .addScaledVector(sagAxis, sinT * ry);

            positions.push(v.x, v.y, v.z);
            uvs.push(u * 2.0, t * 2.5);
        }
    }

    // Winding CCW strictement sortant : (d - a) × (bIdx - a) = sagAxis × tangent = +sideAxis
    const stride = radialSegments + 1;
    for (let i = 0; i < tubularSegments; i++) {
        for (let j = 0; j < radialSegments; j++) {
            const a = i * stride + j;
            const bIdx = (i + 1) * stride + j;
            const c = (i + 1) * stride + (j + 1);
            const d = i * stride + (j + 1);
            indices.push(a, d, bIdx);
            indices.push(bIdx, d, c);
        }
    }

    // Fermeture propre aux pôles (dôme fermé)
    const startCenter = positions.length / 3;
    curve.getPointAt(0, p);
    positions.push(p.x, p.y, p.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
        indices.push(startCenter, j + 1, j);
    }

    const endCenter = positions.length / 3;
    curve.getPointAt(1, p);
    positions.push(p.x, p.y, p.z);
    uvs.push(0.5, 1);
    const base = (ringCount - 1) * stride;
    for (let j = 0; j < radialSegments; j++) {
        indices.push(endCenter, base + j, base + j + 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

/**
 * Texture procédurale de pelage noir court et soyeux (couleur + bump)
 * qui capte les reflets chauds du coucher de soleil sans être une silhouette plate.
 */
function createBlackFurTextures(disposables, maxAnisotropy = 4) {
    const size = 256;
    const rand = seededRand(8142);

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    cctx.fillStyle = '#17151A';
    cctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 3600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 6 + rand() * 13;
        const drift = (rand() - 0.5) * 1.8;
        const bright = rand();

        if (bright > 0.64) {
            cctx.strokeStyle = `rgba(54, 48, 58, ${0.15 + rand() * 0.22})`;
            bctx.strokeStyle = `rgba(190, 190, 190, ${0.24 + rand() * 0.20})`;
        } else if (bright > 0.28) {
            cctx.strokeStyle = `rgba(28, 25, 32, ${0.22 + rand() * 0.22})`;
            bctx.strokeStyle = `rgba(128, 128, 128, 0.22)`;
        } else {
            cctx.strokeStyle = `rgba(8, 7, 11, ${0.28 + rand() * 0.24})`;
            bctx.strokeStyle = `rgba(50, 50, 50, 0.26)`;
        }

        cctx.lineWidth = 0.65 + rand() * 0.85;
        cctx.beginPath();
        cctx.moveTo(x, y);
        cctx.lineTo(x + drift, y + len);
        cctx.stroke();

        bctx.lineWidth = 0.75 + rand() * 0.8;
        bctx.beginPath();
        bctx.moveTo(x, y);
        bctx.lineTo(x + drift, y + len);
        bctx.stroke();
    }

    const map = registerTex(disposables, new THREE.CanvasTexture(colorCanvas));
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);
    map.anisotropy = Math.min(4, maxAnisotropy);

    const bumpMap = registerTex(disposables, new THREE.CanvasTexture(bumpCanvas));
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(2, 2);

    return { map, bumpMap };
}

/**
 * Texture de petits poils blancs très fins en forme de petite cravate effilée
 * (STRICTEMENT localisée sous le menton / tout haut de la gorge).
 */
function createWhiteCravateTexture(disposables) {
    const size = 128;
    const rand = seededRand(3091);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, size, size);

    // Noyau doux en goutte / cravate effilée vers le bas
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.30, 3, size * 0.5, size * 0.44, size * 0.42);
    grad.addColorStop(0.0, 'rgba(252, 248, 240, 0.96)');
    grad.addColorStop(0.55, 'rgba(244, 238, 228, 0.86)');
    grad.addColorStop(0.86, 'rgba(235, 228, 218, 0.25)');
    grad.addColorStop(1.0, 'rgba(230, 222, 212, 0.0)');

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(size * 0.28, size * 0.14);
    ctx.quadraticCurveTo(size * 0.50, size * 0.05, size * 0.72, size * 0.14);
    ctx.quadraticCurveTo(size * 0.70, size * 0.50, size * 0.50, size * 0.90);
    ctx.quadraticCurveTo(size * 0.30, size * 0.50, size * 0.28, size * 0.14);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // Petits poils blancs individuels qui se fondent naturellement dans le pelage noir
    for (let i = 0; i < 320; i++) {
        const u = rand();
        const halfW = (1 - u * 0.86) * size * 0.24;
        const x = size * 0.5 + (rand() - 0.5) * 2 * halfW;
        const y = size * (0.09 + u * 0.78);
        const len = 5 + rand() * 10;
        const dx = (x - size * 0.5) * 0.05 + (rand() - 0.5) * 2.2;

        ctx.strokeStyle = `rgba(255, 252, 245, ${0.42 + rand() * 0.52})`;
        ctx.lineWidth = 0.7 + rand() * 0.95;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + len);
        ctx.stroke();
    }

    const tex = registerTex(disposables, new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Texture réaliste d'œil de chat noir : iris ambre-vert doré lumineux,
 * fibres radiales fines, pupille verticale fendue et éclat chaud naturel.
 */
function createCatEyeTexture(disposables) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const cx = size * 0.5;
    const cy = size * 0.5;

    ctx.fillStyle = '#14110E';
    ctx.fillRect(0, 0, size, size);

    const irisGrad = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.45);
    irisGrad.addColorStop(0.0, '#E4D862');
    irisGrad.addColorStop(0.38, '#D2B03C');
    irisGrad.addColorStop(0.76, '#9B7222');
    irisGrad.addColorStop(0.92, '#342610');
    irisGrad.addColorStop(1.0, '#120E0B');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
    ctx.fill();

    const rand = seededRand(9904);
    for (let i = 0; i < 110; i++) {
        const ang = (i / 110) * Math.PI * 2 + (rand() - 0.5) * 0.04;
        const r0 = size * (0.14 + rand() * 0.07);
        const r1 = size * (0.36 + rand() * 0.08);
        ctx.strokeStyle = i % 2 === 0
            ? `rgba(255, 236, 150, ${0.14 + rand() * 0.16})`
            : `rgba(80, 50, 12, ${0.18 + rand() * 0.16})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
        ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.stroke();
    }

    // Pupille féline verticale en amande fine
    ctx.fillStyle = '#070609';
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * 0.088, size * 0.29, 0, 0, Math.PI * 2);
    ctx.fill();

    // Reflet principal doré du ciel couchant + micro-reflet secondaire
    ctx.fillStyle = 'rgba(255, 248, 234, 0.94)';
    ctx.beginPath();
    ctx.ellipse(cx + size * 0.11, cy - size * 0.12, size * 0.056, size * 0.044, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 224, 198, 0.42)';
    ctx.beginPath();
    ctx.arc(cx - size * 0.11, cy + size * 0.13, size * 0.022, 0, Math.PI * 2);
    ctx.fill();

    const tex = registerTex(disposables, new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Ombre de contact douce projetée sur la pierre du rebord sous le chat.
 */
function createContactShadowTexture(disposables) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 4, size * 0.5, size * 0.5, size * 0.48);
    grad.addColorStop(0.0, 'rgba(24, 14, 18, 0.72)');
    grad.addColorStop(0.52, 'rgba(30, 18, 22, 0.42)');
    grad.addColorStop(1.0, 'rgba(30, 18, 22, 0.0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = registerTex(disposables, new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Rebord de balcon savoyard mouluré en pierre texturée & fleuri de géraniums,
 * ancré proprement sur le garde-corps vert Annecy du belvédère (statique -> auto-batché).
 */
export function buildCatBalconyLedge(shared, disposables) {
    const g = new THREE.Group();
    // Centré sur le côté gauche du garde-corps du belvédère (y = 2.23, z = -33.92)
    g.position.set(0.60, 2.255, -33.86);

    // Dalle principale en pierre calcaire savoyarde texturée (dessus à y_world = 2.288)
    const topSlab = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.98, 0.064, 0.36)),
        shared.materials.limestone
    );
    topSlab.castShadow = true;
    topSlab.receiveShadow = true;
    g.add(topSlab);

    // Fin rebord mouluré crème en couronnement supérieur (propre et architectural)
    const rimBevel = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.01, 0.018, 0.38)),
        shared.materials.creamTrim
    );
    rimBevel.position.set(0, 0.025, 0);
    rimBevel.receiveShadow = true;
    g.add(rimBevel);

    // Moulure de sous-face qui épouse la main courante verte
    const underMould = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.92, 0.042, 0.28)),
        shared.materials.limestone
    );
    underMould.position.set(0, -0.050, -0.02);
    g.add(underMould);

    // Consoles en fer forgé vert Annecy (fines & élégantes, assorties au garde-corps)
    [-0.36, 0.36].forEach((cx) => {
        const bracketVert = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.036, 0.16, 0.045)),
            shared.materials.annecyGreenIron
        );
        bracketVert.position.set(cx, -0.11, -0.055);
        g.add(bracketVert);

        const bracketDiag = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.030, 0.18, 0.030)),
            shared.materials.annecyGreenIron
        );
        bracketDiag.position.set(cx, -0.11, 0.035);
        bracketDiag.rotation.x = 0.62;
        g.add(bracketDiag);
    });

    // Petite jardinière en terre cuite côté droit du rebord + touffes fleuries fines des deux côtés
    const miniPot = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.24, 0.095, 0.17)),
        shared.materials.terracottaPot
    );
    miniPot.position.set(0.36, 0.075, -0.02);
    g.add(miniPot);

    const miniPotLip = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.26, 0.022, 0.19)),
        shared.materials.terracottaPot
    );
    miniPotLip.position.set(0.36, 0.122, -0.02);
    g.add(miniPotLip);

    // Feuillages et bouquets de petits géraniums détaillés (petites grappes fines pour le gros plan)
    const leafGeo = registerGeo(disposables, new THREE.DodecahedronGeometry(0.042, 1));
    const petalGeo = registerGeo(disposables, new THREE.SphereGeometry(0.015, 8, 6));

    const addFloralCluster = (cx, cy, cz, scale, bloomMatA, bloomMatB, seed) => {
        const rand = seededRand(seed);
        // Feuilles superposées organiques
        for (let l = 0; l < 5; l++) {
            const lfMat = l % 3 === 0
                ? shared.materials.foliageDark
                : l % 3 === 1
                    ? shared.materials.foliageMid
                    : shared.materials.foliageLight;
            const lf = new THREE.Mesh(leafGeo, lfMat);
            const ang = (l / 5) * Math.PI * 2 + rand() * 0.5;
            const rad = (0.022 + rand() * 0.028) * scale;
            lf.position.set(
                cx + Math.cos(ang) * rad,
                cy + (rand() - 0.3) * 0.026 * scale,
                cz + Math.sin(ang) * rad
            );
            lf.scale.set(
                (0.95 + rand() * 0.45) * scale,
                (0.55 + rand() * 0.25) * scale,
                (0.85 + rand() * 0.40) * scale
            );
            lf.rotation.set(rand() * 0.7, rand() * 3.1, rand() * 0.6);
            g.add(lf);
        }

        // Petits bouquets de 5 fleurons serrés (aspect géranium délicat en gros plan)
        for (let b = 0; b < 5; b++) {
            const bMat = b % 2 === 0 ? bloomMatA : bloomMatB;
            const fl = new THREE.Mesh(petalGeo, bMat);
            const ang = (b / 5) * Math.PI * 2 + rand() * 0.4;
            const rad = (0.012 + rand() * 0.026) * scale;
            fl.position.set(
                cx + Math.cos(ang) * rad,
                cy + (0.028 + rand() * 0.026) * scale,
                cz + Math.sin(ang) * rad
            );
            fl.scale.setScalar((0.75 + rand() * 0.42) * scale);
            g.add(fl);
        }
    };

    // Fleurs dans la petite jardinière droite (encadre le chat sans cacher le Palais)
    addFloralCluster(0.32, 0.135, -0.01, 1.05, shared.flowerMaterials[0], shared.flowerMaterials[2], 101);
    addFloralCluster(0.41, 0.132, -0.03, 0.96, shared.flowerMaterials[1], shared.flowerMaterials[3], 107);
    addFloralCluster(0.36, 0.118, 0.055, 0.84, shared.flowerMaterials[2], shared.flowerMaterials[0], 113);

    // Petite touffe fleurie côté gauche & retombée discrète devant la pierre
    addFloralCluster(-0.39, 0.060, 0.03, 0.95, shared.flowerMaterials[3], shared.flowerMaterials[0], 121);
    addFloralCluster(-0.31, 0.048, 0.09, 0.76, shared.flowerMaterials[2], shared.flowerMaterials[1], 127);
    addFloralCluster(-0.14, 0.016, 0.165, 0.64, shared.flowerMaterials[0], shared.flowerMaterials[2], 131);
    addFloralCluster(0.20, 0.014, 0.165, 0.62, shared.flowerMaterials[1], shared.flowerMaterials[3], 137);

    return g;
}

/**
 * Construit une oreille de chat réaliste (base large, galbe naturel, pointe douce arrondie).
 */
function createRealisticCatEarGeometry(disposables) {
    // Profil courbe légèrement creusé à l'avant
    const shape = new THREE.Shape();
    shape.moveTo(-0.022, 0);
    shape.quadraticCurveTo(-0.020, 0.032, -0.0055, 0.058);
    shape.quadraticCurveTo(0.0, 0.064, 0.0055, 0.058);
    shape.quadraticCurveTo(0.020, 0.032, 0.022, 0);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.009,
        bevelEnabled: true,
        bevelThickness: 0.0045,
        bevelSize: 0.0035,
        bevelSegments: 3,
        curveSegments: 10
    });

    // Effile l'épaisseur vers la pointe et incurve légèrement le pavillon vers l'avant
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i) - 0.0045;
        const hNorm = THREE.MathUtils.clamp(y / 0.064, 0, 1);
        const zTaper = z * (1.0 - hNorm * 0.62);
        const cupCurve = (x * x) * 14.0 * (1.0 - hNorm * 0.45);
        pos.setZ(i, zTaper + cupCurve);
    }
    geo.computeVertexNormals();
    return registerGeo(disposables, geo);
}

/**
 * Construit le petit chat noir réaliste (petite cravate de poils blancs STRICTEMENT
 * sous le menton) + sa fonction `update(catState)` fluide 60 fps.
 */
export function buildAnnecyBlackCat(disposables, maxAnisotropy = 4) {
    const fadeEntries = [];
    const registerFadeMat = (mat, baseOpacity = 1.0, alwaysTransparent = false) => {
        registerMat(disposables, mat);
        fadeEntries.push({ mat, baseOpacity, alwaysTransparent });
        return mat;
    };

    const furTextures = createBlackFurTextures(disposables, maxAnisotropy);
    const cravateTex = createWhiteCravateTexture(disposables);
    const eyeTex = createCatEyeTexture(disposables);
    const shadowTex = createContactShadowTexture(disposables);

    // Pelage noir lustré soyeux (réagit à la lumière dorée & rose sans brillance plastique)
    const blackFurMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0xFFFFFF,
        map: furTextures.map,
        bumpMap: furTextures.bumpMap,
        bumpScale: 0.0042,
        roughness: 0.48,
        metalness: 0.06
    }), 1.0, false);

    // Intérieur des oreilles (gris-mauve sombre naturel chez un chat noir)
    const innerEarMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0x3A292E,
        roughness: 0.82,
        metalness: 0.02
    }), 1.0, false);

    // Truffe noire satinée
    const noseMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0x261E22,
        roughness: 0.24,
        metalness: 0.08
    }), 1.0, false);

    // Petits poils blancs localisés UNIQUEMENT sous le menton (cravate blanche fine)
    const whiteCravateMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0xFBF6EC,
        map: cravateTex,
        transparent: true,
        alphaTest: 0.05,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
    }), 1.0, true);

    const whiteTuftSolidMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0xF5EFE4,
        roughness: 0.84,
        metalness: 0.0
    }), 1.0, false);

    // Yeux félins ambre-vert réalistes
    const eyeMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0xFFFFFF,
        map: eyeTex,
        emissive: new THREE.Color(0x4E3A10),
        emissiveIntensity: 0.22,
        roughness: 0.10,
        metalness: 0.06
    }), 1.0, false);

    // Moustaches très fines
    const whiskerMat = registerFadeMat(new THREE.MeshStandardMaterial({
        color: 0x6F696E,
        transparent: true,
        opacity: 0.62,
        roughness: 0.40,
        metalness: 0.12
    }), 0.62, true);

    // Ombre douce au contact de la pierre
    const shadowMat = registerFadeMat(new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.86,
        depthWrite: false
    }), 0.86, true);

    // =========================================================================
    // HIÉRARCHIE ARTICULÉE (~0.35m assis — proportions félines élégantes & naturelles)
    // =========================================================================
    const root = new THREE.Group();
    root.name = 'annecy_black_cat';
    root.visible = true;

    // 1. Ombre douce bien ancrée sur la pierre sous le chat et sa queue
    const shadowDisc = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(0.30, 0.34)),
        shadowMat
    );
    shadowDisc.rotation.x = -Math.PI * 0.5;
    shadowDisc.position.set(0.015, 0.004, -0.005);
    root.add(shadowDisc);

    const bodyAnchor = new THREE.Group();
    root.add(bodyAnchor);

    // 2. Arrière-train assis doux et arrondi (posé bien à plat sur la pierre)
    const rumpMesh = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.076, 22, 16)),
        blackFurMat
    );
    rumpMesh.scale.set(0.96, 1.06, 1.24);
    rumpMesh.position.set(0, 0.074, -0.058);
    rumpMesh.castShadow = true;
    rumpMesh.receiveShadow = true;
    bodyAnchor.add(rumpMesh);

    // Cuisses arrière repliées & pattes arrière noires bien posées sur la pierre
    const thighGeo = registerGeo(disposables, new THREE.SphereGeometry(0.056, 16, 12));
    const hindPawGeo = registerGeo(disposables, new THREE.SphereGeometry(0.022, 12, 8));

    [-1, 1].forEach((side) => {
        const thigh = new THREE.Mesh(thighGeo, blackFurMat);
        thigh.scale.set(0.68, 1.08, 1.22);
        thigh.position.set(side * 0.056, 0.058, -0.044);
        thigh.rotation.set(0.24, side * 0.14, -side * 0.10);
        thigh.castShadow = true;
        bodyAnchor.add(thigh);

        const hindPaw = new THREE.Mesh(hindPawGeo, blackFurMat);
        hindPaw.scale.set(0.86, 0.50, 1.42);
        hindPaw.position.set(side * 0.056, 0.011, 0.016);
        bodyAnchor.add(hindPaw);
    });

    // 3. Queue noire effilée en 3 segments articulés :
    //    enroulée gracieusement sur le côté droit (-X local -> côté intérieur du rebord)
    //    pour rester 100 % VISIBLE dans le cadre mobile sans jamais être coupée à gauche !
    const tailBasePivot = new THREE.Group();
    tailBasePivot.position.set(-0.024, 0.028, -0.126);
    bodyAnchor.add(tailBasePivot);

    const tailCurve1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.052, -0.008, -0.016),
        new THREE.Vector3(-0.094, -0.010, 0.034)
    ]);
    const tailSeg1 = new THREE.Mesh(
        registerGeo(disposables, createTaperedOrganicTubeGeometry(tailCurve1, {
            tubularSegments: 12,
            radialSegments: 10,
            radiusXFn: (t) => THREE.MathUtils.lerp(0.017, 0.0145, t),
            roundStart: true,
            roundEnd: false
        })),
        blackFurMat
    );
    tailSeg1.castShadow = true;
    tailBasePivot.add(tailSeg1);

    const tailMidPivot = new THREE.Group();
    tailMidPivot.position.set(-0.094, -0.010, 0.034);
    tailBasePivot.add(tailMidPivot);

    const tailCurve2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.022, 0.004, 0.062),
        new THREE.Vector3(0.012, 0.018, 0.118)
    ]);
    const tailSeg2 = new THREE.Mesh(
        registerGeo(disposables, createTaperedOrganicTubeGeometry(tailCurve2, {
            tubularSegments: 12,
            radialSegments: 10,
            radiusXFn: (t) => THREE.MathUtils.lerp(0.0145, 0.012, t),
            roundStart: false,
            roundEnd: false
        })),
        blackFurMat
    );
    tailSeg2.castShadow = true;
    tailMidPivot.add(tailSeg2);

    const tailTipPivot = new THREE.Group();
    tailTipPivot.position.set(0.012, 0.018, 0.118);
    tailMidPivot.add(tailTipPivot);

    const tailCurve3 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.036, 0.028, 0.044),
        new THREE.Vector3(0.066, 0.072, 0.056)
    ]);
    const tailSeg3 = new THREE.Mesh(
        registerGeo(disposables, createTaperedOrganicTubeGeometry(tailCurve3, {
            tubularSegments: 12,
            radialSegments: 10,
            radiusXFn: (t) => THREE.MathUtils.lerp(0.012, 0.0075, t),
            roundStart: false,
            roundEnd: true
        })),
        blackFurMat
    );
    tailTipPivot.add(tailSeg3);

    // 4. Corps félin principal d'un seul tenant (dos courbé naturel -> poitrail -> base du cou)
    //    ZÉRO arête, ZÉRO bout ouvert : courbe continue de la croupe jusqu'aux épaules !
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.072, -0.045);
    bodyAnchor.add(torsoPivot);

    const torsoCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.006, -0.026),
        new THREE.Vector3(0, 0.052, 0.006),
        new THREE.Vector3(0, 0.118, 0.044),
        new THREE.Vector3(0, 0.172, 0.068),
        new THREE.Vector3(0, 0.205, 0.074)
    ]);
    const torsoGeo = registerGeo(disposables, createTaperedOrganicTubeGeometry(torsoCurve, {
        tubularSegments: 24,
        radialSegments: 20,
        radiusXFn: (t) => {
            // Large aux hanches, légèrement affiné à la taille, galbé aux épaules, fin au cou
            if (t < 0.35) return THREE.MathUtils.lerp(0.066, 0.058, t / 0.35);
            if (t < 0.72) return THREE.MathUtils.lerp(0.058, 0.051, (t - 0.35) / 0.37);
            return THREE.MathUtils.lerp(0.051, 0.036, (t - 0.72) / 0.28);
        },
        radiusYFn: (t) => {
            // Profil sagittal légèrement plus profond au poitrail
            if (t < 0.30) return THREE.MathUtils.lerp(0.076, 0.069, t / 0.30);
            if (t < 0.70) return THREE.MathUtils.lerp(0.069, 0.058, (t - 0.30) / 0.40);
            return THREE.MathUtils.lerp(0.058, 0.042, (t - 0.70) / 0.30);
        },
        roundStart: true,
        roundEnd: true
    }));
    const torsoMesh = new THREE.Mesh(torsoGeo, blackFurMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoPivot.add(torsoMesh);

    // 5. Pattes avant élégantes & courbées (fondues dans les épaules sans aucune couture visible)
    const frontLegsGroup = new THREE.Group();
    bodyAnchor.add(frontLegsGroup);

    const frontLegCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.178, -0.042),
        new THREE.Vector3(0, 0.118, -0.016),
        new THREE.Vector3(0, 0.054, -0.002),
        new THREE.Vector3(0, 0.011, 0.010)
    ]);
    const frontLegGeo = registerGeo(disposables, createTaperedOrganicTubeGeometry(frontLegCurve, {
        tubularSegments: 16,
        radialSegments: 12,
        radiusXFn: (t) => THREE.MathUtils.lerp(0.026, 0.0135, t),
        radiusYFn: (t) => THREE.MathUtils.lerp(0.029, 0.0145, t),
        roundStart: true,
        roundEnd: true
    }));
    const frontPawGeo = registerGeo(disposables, new THREE.SphereGeometry(0.0185, 12, 8));

    const frontLegPivots = [];
    [-1, 1].forEach((side) => {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.026, 0.0, 0.056);

        const leg = new THREE.Mesh(frontLegGeo, blackFurMat);
        leg.castShadow = true;
        legPivot.add(leg);

        const paw = new THREE.Mesh(frontPawGeo, blackFurMat);
        paw.scale.set(0.92, 0.56, 1.32);
        paw.position.set(0, 0.010, 0.018);
        legPivot.add(paw);

        frontLegsGroup.add(legPivot);
        frontLegPivots.push(legPivot);
    });

    // 6. Cou souple & Tête féline articulée (transition naturelle sans rétrécissement artificiel)
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.184, 0.068);
    torsoPivot.add(neckPivot);

    const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.022, -0.006),
        new THREE.Vector3(0, 0.018, 0.004),
        new THREE.Vector3(0, 0.052, 0.010)
    ]);
    const neckMesh = new THREE.Mesh(
        registerGeo(disposables, createTaperedOrganicTubeGeometry(neckCurve, {
            tubularSegments: 12,
            radialSegments: 14,
            radiusXFn: (t) => THREE.MathUtils.lerp(0.044, 0.034, t),
            radiusYFn: (t) => THREE.MathUtils.lerp(0.045, 0.036, t),
            roundStart: true,
            roundEnd: true
        })),
        blackFurMat
    );
    neckMesh.castShadow = true;
    neckPivot.add(neckMesh);

    // =========================================================================
    // PETITE CRAVATE DE POILS BLANCS LOCALISÉE STRICTEMENT SOUS LE MENTON
    // (et nulle part ailleurs sur tout le corps du chat !)
    // =========================================================================
    const cravateGroup = new THREE.Group();
    cravateGroup.position.set(0, 0.016, 0.041);
    cravateGroup.rotation.x = 0.12;
    neckPivot.add(cravateGroup);

    // Petit volume doux en forme de goutte / nœud juste sous le menton
    const cravateCore = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.017, 12, 10)),
        whiteTuftSolidMat
    );
    cravateCore.scale.set(0.76, 1.15, 0.30);
    cravateCore.position.set(0, 0.004, -0.002);
    cravateGroup.add(cravateCore);

    // Fine pointe de petite cravate qui s'effile délicatement sous le menton
    const cravateTip = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.012, 0.030, 10)),
        whiteTuftSolidMat
    );
    cravateTip.rotation.x = Math.PI;
    cravateTip.scale.set(0.88, 1.0, 0.30);
    cravateTip.position.set(0, -0.017, 0.0005);
    cravateGroup.add(cravateTip);

    // Voile courbé de petits poils blancs effilés par-dessus
    const cravatePlaneGeo = registerGeo(disposables, new THREE.PlaneGeometry(0.035, 0.054, 4, 4));
    const cravPos = cravatePlaneGeo.attributes.position;
    for (let i = 0; i < cravPos.count; i++) {
        const px = cravPos.getX(i);
        const py = cravPos.getY(i);
        cravPos.setZ(i, -px * px * 5.6 - py * py * 0.8);
    }
    cravatePlaneGeo.computeVertexNormals();
    const cravateFeather = new THREE.Mesh(cravatePlaneGeo, whiteCravateMat);
    cravateFeather.position.set(0, -0.006, 0.0055);
    cravateGroup.add(cravateFeather);

    // =========================================================================
    // TÊTE FÉLINE RÉALISTE (crâne doux, museau affiné, yeux amande, oreilles galbées)
    // =========================================================================
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.052, 0.015);
    neckPivot.add(headPivot);

    // Crâne félin organique (largeur naturelle aux pommettes, profil doux)
    const cranium = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.051, 22, 18)),
        blackFurMat
    );
    cranium.scale.set(1.06, 0.92, 1.06);
    cranium.castShadow = true;
    headPivot.add(cranium);

    // Joues fines fondues dans le crâne
    const cheekGeo = registerGeo(disposables, new THREE.SphereGeometry(0.029, 14, 10));
    [-1, 1].forEach((side) => {
        const cheek = new THREE.Mesh(cheekGeo, blackFurMat);
        cheek.scale.set(0.95, 0.78, 0.92);
        cheek.position.set(side * 0.028, -0.013, 0.020);
        headPivot.add(cheek);
    });

    // Arête nasale douce et museau félin délicat
    const snout = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.023, 14, 12)),
        blackFurMat
    );
    snout.scale.set(0.92, 0.76, 1.18);
    snout.position.set(0, -0.011, 0.044);
    headPivot.add(snout);

    const whiskerPadGeo = registerGeo(disposables, new THREE.SphereGeometry(0.014, 10, 8));
    [-1, 1].forEach((side) => {
        const pad = new THREE.Mesh(whiskerPadGeo, blackFurMat);
        pad.scale.set(1.04, 0.84, 1.05);
        pad.position.set(side * 0.0125, -0.017, 0.052);
        headPivot.add(pad);
    });

    // Menton noir fin (au-dessus de la petite cravate blanche)
    const chin = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.014, 10, 8)),
        blackFurMat
    );
    chin.scale.set(1.04, 0.62, 0.94);
    chin.position.set(0, -0.027, 0.045);
    headPivot.add(chin);

    // Micro-touffe blanche rattachée exactement sous la pointe du menton
    const underChinWisp = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.0105, 10, 8)),
        whiteTuftSolidMat
    );
    underChinWisp.scale.set(0.90, 0.48, 0.70);
    underChinWisp.position.set(0, -0.034, 0.035);
    headPivot.add(underChinWisp);

    // Truffe triangulaire noire satinée
    const nose = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.0072, 0.008, 3)),
        noseMat
    );
    nose.rotation.x = Math.PI * 0.56;
    nose.rotation.z = Math.PI;
    nose.position.set(0, -0.009, 0.067);
    headPivot.add(nose);

    // Yeux félins en amande (enfoncés naturellement dans les orbites, paupières mobiles)
    const eyeBallGeo = registerGeo(disposables, new THREE.SphereGeometry(0.0118, 16, 12));
    const upperLidGeo = registerGeo(
        disposables,
        new THREE.SphereGeometry(0.0132, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
    );
    const lowerLidGeo = registerGeo(
        disposables,
        new THREE.SphereGeometry(0.0130, 12, 8, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46)
    );

    const upperLids = [];
    const lowerLids = [];
    [-1, 1].forEach((side) => {
        const eyeSocket = new THREE.Group();
        eyeSocket.position.set(side * 0.0225, 0.006, 0.0435);
        eyeSocket.rotation.y = side * 0.28;
        eyeSocket.rotation.z = -side * 0.12;
        headPivot.add(eyeSocket);

        const eyeball = new THREE.Mesh(eyeBallGeo, eyeMat);
        eyeball.rotation.y = -Math.PI * 0.5;
        eyeball.scale.set(1.06, 0.88, 0.82);
        eyeSocket.add(eyeball);

        const uLid = new THREE.Mesh(upperLidGeo, blackFurMat);
        uLid.rotation.x = -0.58;
        eyeSocket.add(uLid);
        upperLids.push(uLid);

        const lLid = new THREE.Mesh(lowerLidGeo, blackFurMat);
        lLid.rotation.x = 0.40;
        eyeSocket.add(lLid);
        lowerLids.push(lLid);
    });

    // Oreilles réalistes courbées à bout adouci (articulées aux cloches)
    const earOuterGeo = createRealisticCatEarGeometry(disposables);
    const earInnerGeo = registerGeo(disposables, new THREE.ConeGeometry(0.012, 0.038, 8));

    const buildEar = (side) => {
        const earPivot = new THREE.Group();
        earPivot.position.set(side * 0.032, 0.036, -0.004);
        earPivot.rotation.set(0.12, side * 0.18, -side * 0.24);

        const earOuter = new THREE.Mesh(earOuterGeo, blackFurMat);
        earOuter.castShadow = true;
        earPivot.add(earOuter);

        const earInner = new THREE.Mesh(earInnerGeo, innerEarMat);
        earInner.position.set(0, 0.024, 0.0055);
        earInner.scale.set(1.05, 1.0, 0.18);
        earPivot.add(earInner);

        headPivot.add(earPivot);
        return earPivot;
    };

    const earPivotL = buildEar(1);
    const earPivotR = buildEar(-1);

    // Moustaches très fines (3 de chaque côté)
    [-1, 1].forEach((side) => {
        for (let w = 0; w < 3; w++) {
            const yOff = -0.014 - w * 0.004;
            const spreadY = (1 - w) * 0.007 - 0.004;
            const len = 0.048 + (w === 1 ? 0.010 : 0);
            const curve = new THREE.CatmullRomCurve3([
                new THREE.Vector3(side * 0.020, yOff, 0.052),
                new THREE.Vector3(side * (0.020 + len * 0.55), yOff + spreadY * 0.35, 0.053),
                new THREE.Vector3(side * (0.020 + len), yOff + spreadY - 0.006, 0.044)
            ]);
            const whisker = new THREE.Mesh(
                registerGeo(disposables, new THREE.TubeGeometry(curve, 6, 0.00062, 4, false)),
                whiskerMat
            );
            headPivot.add(whisker);
        }
    });

    // Mise à jour 60 fps : petits mouvements naturels d'un vrai chat assis (transform uniquement)
    function update(catState) {
        if (!catState) return;
        root.visible = catState.visible !== false;

        const breath = catState.breath ?? 0.5;
        const shift = catState.postureShift ?? 0;
        const yawTotal = (catState.headYawRad ?? 0) * 1.65;

        // 1. Respiration calme et très léger accompagnement des épaules quand la tête tourne
        //    (les pattes avant restent 100 % posées et immobiles sur la pierre, comme un vrai chat)
        torsoPivot.rotation.y = yawTotal * 0.14;
        torsoPivot.rotation.x = -(breath - 0.5) * 0.015 + shift * 0.028;
        torsoPivot.rotation.z = (catState.headRollRad ?? 0) * 0.16;
        torsoPivot.position.y = 0.072 + (breath - 0.5) * 0.0022 - shift * 0.002;
        torsoPivot.position.z = -0.045 + shift * 0.003;
        torsoPivot.scale.set(
            1 + (breath - 0.5) * 0.016,
            1 + (breath - 0.5) * 0.008,
            1 + (breath - 0.5) * 0.014
        );

        // 2. Regards naturels & pauses calmes (cou + tête répartis de façon organique)
        neckPivot.rotation.y = yawTotal * 0.34;
        neckPivot.rotation.x = -(catState.headPitchRad ?? 0) * 0.35;

        headPivot.rotation.y = yawTotal * 0.52;
        headPivot.rotation.x = -(catState.headPitchRad ?? 0) * 0.65;
        headPivot.rotation.z = (catState.headRollRad ?? 0) * 0.84;

        // 3. Clignements d'yeux félins lents & regard apaisé dans la lumière dorée
        const lidClose = Math.max(catState.blinkAmount ?? 0, catState.relaxedSquint ?? 0.08);
        const upperAngle = THREE.MathUtils.lerp(-0.58, 0.18, lidClose);
        const lowerAngle = THREE.MathUtils.lerp(0.40, -0.04, catState.blinkAmount ?? 0);
        for (let i = 0; i < upperLids.length; i++) {
            upperLids[i].rotation.x = upperAngle;
            lowerLids[i].rotation.x = lowerAngle;
        }

        // 4. Oreilles indépendantes (écoute tranquille + micro-frémissement vif d'une oreille)
        const twitchR = catState.earTwitchRight ?? 0;
        earPivotL.rotation.y = 0.18 + (catState.earSwivelLeft ?? 0);
        earPivotL.rotation.z = -0.24 - Math.abs(catState.earSwivelLeft ?? 0) * 0.18;
        earPivotR.rotation.y = -0.18 + (catState.earSwivelRight ?? 0);
        earPivotR.rotation.z = 0.24 + twitchR * 0.24 + Math.abs(catState.earSwivelRight ?? 0) * 0.14;

        // 5. Queue féline naturelle : base calme, extrémité qui s'enroule par petites vagues paresseuses
        tailBasePivot.rotation.y = (catState.tailBaseDrift ?? 0);
        tailBasePivot.rotation.x = 0;
        tailBasePivot.rotation.z = 0;
        tailMidPivot.rotation.y = (catState.tailWave ?? 0) * 0.65;
        tailMidPivot.rotation.x = 0;
        tailTipPivot.rotation.y = (catState.tailTipWave ?? 0) * 0.92;
        tailTipPivot.rotation.z = (catState.tailTipWave ?? 0) * 0.34;
    }

    return {
        group: root,
        update
    };
}
