/**
 * ============================================================================
 * CONSTRUCTEUR DE SCÈNE 3D — VIEIL ANNECY AU LEVER DU SOLEIL (THREE.JS)
 * ============================================================================
 * Architecture savoyarde détaillée & 100 % procédurale (0 média externe, 0 avatar) :
 *   - Entrée chaleureuse d'une maison ancienne (poutres, rayon d'aube, porte chêne)
 *   - Maisons savoyardes riches : chaînages d'angle, corniches, fenêtres à croisillons
 *     en retrait, volets persiennes, stores de cafés, lucarnes, balcons & géraniums
 *   - Arcade voûtée à clés de voûte & lanternes suspendues
 *   - Pont de pierre en dos d'âne à voussoirs, parapets moulurés & jardinières
 *   - Palais de l'Isle détaillé (proue calcaire à chaînages, soubassement à gradin,
 *     tourelle à corbeaux concentriques, flèche conique & croix en fer forgé)
 *   - Mobilier fin : garde-corps à anneaux d'Annecy, lanternes vertes, vélos à rayons,
 *     saules/feuillages organiques, cygnes & canards avec sillages sur l'eau
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
    createAnnecyTextures,
    createMorningSkyMaterial,
    buildAlpineBackdropAndLake,
    createCanalWaterMaterial,
    buildMorningMistRibbons
} from './annecyEnvironment.js';
import {
    buildCatBalconyLedge,
    buildAnnecyBlackCat
} from './annecyCatBuilder.js';
import {
    FINALE_WATERFOWL_SPECS,
    sampleFinaleWaterfowlPose
} from '../logic/annecyWalkLogic.js';

function registerMat(disposables, mat) {
    disposables.materials.push(mat);
    return mat;
}
function registerGeo(disposables, geo) {
    disposables.geometries.push(geo);
    return geo;
}

/**
 * Normalise les coordonnées UV d'une ExtrudeGeometry (générées en mètres bruts par Three.js)
 * afin d'éviter la compression en micro-briques / micro-tuiles quand la texture a déjà un repeat.
 */
function scaleGeometryUVs(geo, su, sv = su) {
    const uv = geo.attributes.uv;
    if (!uv) return geo;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
    return geo;
}

/**
 * Projette des UV proportionnels aux dimensions réelles (en mètres) sur les 6 faces
 * d'une BoxGeometry : élimine toute pierre, brique, planche ou pavé étiré / écrasé.
 */
function applyBoxWorldUVs(geo, w, h, d, metersPerUnitU, metersPerUnitV = metersPerUnitU) {
    const uv = geo.attributes.uv;
    const norm = geo.attributes.normal;
    if (!uv || !norm) return geo;
    for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        let su;
        let sv;
        if (nx > 0.5) {
            su = d / metersPerUnitU;
            sv = h / metersPerUnitV;
        } else if (ny > 0.5) {
            su = w / metersPerUnitU;
            sv = d / metersPerUnitV;
        } else {
            su = w / metersPerUnitU;
            sv = h / metersPerUnitV;
        }
        uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
    return geo;
}

/* -------------------------------------------------------------------------
   1. ÉLÉMENTS ARCHITECTURAUX & VÉGÉTAUX ORGANIQUES (ZÉRO SPHÈRE "PATATE")
   ------------------------------------------------------------------------- */
function buildFlowerBox(width, shared, disposables, seed = 1) {
    const g = new THREE.Group();

    const trough = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width, 0.16, 0.21)),
        shared.materials.terracottaPot
    );
    g.add(trough);

    const lip = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width + 0.04, 0.035, 0.24)),
        shared.materials.terracottaPot
    );
    lip.position.y = 0.075;
    g.add(lip);

    const bloomMatA = shared.flowerMaterials[Math.abs(seed) % shared.flowerMaterials.length];
    const bloomMatB = shared.flowerMaterials[Math.abs(seed + 2) % shared.flowerMaterials.length];
    const clusters = Math.max(4, Math.floor(width / 0.19));

    for (let i = 0; i < clusters; i++) {
        const t = i / Math.max(1, clusters - 1);
        const fx = -width * 0.42 + t * width * 0.84;
        const leafMat = (i + seed) % 2 === 0 ? shared.materials.foliageMid : shared.materials.foliageLight;

        // Touffe de feuillage facettée qui déborde naturellement vers l'avant
        const leaf = new THREE.Mesh(shared.geos.leafTuft, leafMat);
        leaf.position.set(fx, 0.11 + ((i * 7 + seed) % 3) * 0.015, 0.03 + (i % 2) * 0.03);
        leaf.scale.set(1.25, 0.78, 1.15);
        leaf.rotation.set(0.25 * (i % 3), i * 1.1, (i % 2 === 0 ? 1 : -1) * 0.2);
        g.add(leaf);

        // Feuillage retombant légèrement devant la jardinière
        if (i % 2 === 0) {
            const drape = new THREE.Mesh(shared.geos.leafTuft, shared.materials.foliageDark);
            drape.position.set(fx + 0.02, 0.02, 0.12);
            drape.scale.set(0.85, 0.95, 0.65);
            drape.rotation.set(0.4, i * 0.8, 0.2);
            g.add(drape);
        }

        // Grappes de fleurs variées (géraniums d'Annecy)
        for (let b = 0; b < 2; b++) {
            const bloom = new THREE.Mesh(shared.geos.bloomTiny, b === 0 ? bloomMatA : bloomMatB);
            const bx = fx + (b === 0 ? -0.045 : 0.045);
            const by = 0.19 + ((i + b + seed) % 3) * 0.024;
            const bz = 0.06 + (b === 0 ? 0.04 : -0.02);
            bloom.position.set(bx, by, bz);
            bloom.scale.setScalar(0.85 + ((i + b) % 3) * 0.18);
            g.add(bloom);
        }
    }
    return g;
}

function buildWroughtIronBalcony(width, shared, disposables) {
    const g = new THREE.Group();

    // Dalle en pierre + moulure de soutien
    const slab = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width + 0.08, 0.09, 0.50)),
        shared.materials.creamTrim
    );
    g.add(slab);

    // Corbeaux de soutien sous le balcon
    const corbelGeo = shared.geos.smallCorbel;
    [-width * 0.38, width * 0.38].forEach((cx) => {
        const c = new THREE.Mesh(corbelGeo, shared.materials.creamTrim);
        c.position.set(cx, -0.09, 0.04);
        g.add(c);
    });

    // Mains courantes haute et basse
    const railTop = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width, 0.036, 0.036)),
        shared.materials.darkIron
    );
    railTop.position.set(0, 0.72, 0.22);
    g.add(railTop);

    const railMid = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width, 0.024, 0.024)),
        shared.materials.darkIron
    );
    railMid.position.set(0, 0.57, 0.22);
    g.add(railMid);

    // Retours latéraux
    const sideRailGeo = registerGeo(disposables, new THREE.BoxGeometry(0.03, 0.03, 0.44));
    [-width * 0.5, width * 0.5].forEach((sx) => {
        const sr = new THREE.Mesh(sideRailGeo, shared.materials.darkIron);
        sr.position.set(sx, 0.72, 0);
        g.add(sr);
    });

    // Barreaux fins + anneaux décoratifs savoyards
    const count = Math.max(6, Math.floor(width * 5));
    for (let i = 0; i < count; i++) {
        const px = -width * 0.48 + (i / (count - 1)) * width * 0.96;
        const post = new THREE.Mesh(shared.geos.balconyPost, shared.materials.darkIron);
        post.position.set(px, 0.36, 0.22);
        g.add(post);

        if (i < count - 1) {
            const ring = new THREE.Mesh(shared.geos.railRing, shared.materials.darkIron);
            ring.position.set(px + (width * 0.96) / (count - 1) * 0.5, 0.645, 0.22);
            g.add(ring);
        }
    }

    return g;
}

function buildCafeAwning(width, colorHex, shared, disposables) {
    const g = new THREE.Group();
    const mat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.86,
        metalness: 0.02
    }));

    // Toile inclinée du store
    const slope = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width, 0.045, 1.15)),
        mat
    );
    slope.rotation.x = 0.34;
    slope.position.set(0, 0, 0.52);
    slope.castShadow = true;
    g.add(slope);

    // Lambrequin frontal (bordure verticale)
    const valance = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(width, 0.22, 0.04)),
        mat
    );
    valance.position.set(0, -0.28, 1.06);
    g.add(valance);

    // Bras métalliques courts et rentrés SOUS la toile (ne coupent jamais devant les portes voisines)
    [-width * 0.44, width * 0.44].forEach((ax) => {
        const arm = new THREE.Mesh(shared.geos.awningArm, shared.materials.darkIron);
        arm.scale.y = 0.66;
        arm.position.set(ax, -0.22, 0.36);
        arm.rotation.x = Math.PI * 0.5 - 0.44;
        g.add(arm);
    });

    return g;
}

function buildSavoyardHouse(spec, shared, disposables, animatedWindows) {
    const {
        w, h, d,
        facadeColor,
        shutterColor,
        litProbability = 0.4,
        hasBalcony = true,
        hasFlowerBoxes = true,
        awningColor = null,
        hasDormer = false,
        seed = 1
    } = spec;

    const group = new THREE.Group();
    const plasterMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: facadeColor,
        map: shared.textures.plaster,
        bumpMap: shared.textures.plasterBump,
        bumpScale: 0.018,
        roughness: 0.84,
        metalness: 0.02
    }));

    // 1. Soubassement en pierre de taille + corniche moulurée séparant le rez-de-chaussée
    const plinthH = 2.35;
    const plinth = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(w + 0.08, plinthH, d + 0.08)), w + 0.08, plinthH, d + 0.08, 4.3),
        shared.materials.limestone
    );
    plinth.position.y = plinthH * 0.5;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    const beltCourse = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(w + 0.22, 0.16, d + 0.22)),
        shared.materials.creamTrim
    );
    beltCourse.position.y = plinthH + 0.04;
    group.add(beltCourse);

    // Corps principal crépi savoyard (grain uniforme quelle que soit la largeur/hauteur de la maison)
    const bodyH = h - plinthH;
    const body = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(w, bodyH, d)), w, bodyH, d, 8.0, 12.0),
        plasterMat
    );
    body.position.y = plinthH + bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Corniche de couronnement sous la toiture
    const topCornice = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(w + 0.24, 0.18, d + 0.26)),
        shared.materials.creamTrim
    );
    topCornice.position.y = h - 0.09;
    group.add(topCornice);

    // Chaînages d'angle en pierre calcaire (signature architecturale d'Annecy)
    const quoinCount = Math.floor(bodyH / 0.72);
    for (let q = 0; q < quoinCount; q++) {
        const qy = plinthH + 0.42 + q * 0.72;
        if (qy > h - 0.35) break;
        const longX = q % 2 === 0;
        const qw = longX ? 0.44 : 0.26;
        const qMeshL = new THREE.Mesh(shared.geos.quoinUnit, shared.materials.creamTrim);
        qMeshL.scale.set(qw, 0.34, 0.22);
        qMeshL.position.set(-w * 0.5 + qw * 0.5 - 0.02, qy, d * 0.5 - 0.02);
        group.add(qMeshL);

        const qMeshR = new THREE.Mesh(shared.geos.quoinUnit, shared.materials.creamTrim);
        qMeshR.scale.set(qw, 0.34, 0.22);
        qMeshR.position.set(w * 0.5 - qw * 0.5 + 0.02, qy, d * 0.5 - 0.02);
        group.add(qMeshR);
    }

    // 2. Portes / arcades du rez-de-chaussée + store de café éventuel
    const doorsCount = Math.max(1, Math.min(3, Math.floor(w / 2.6)));
    for (let dc = 0; dc < doorsCount; dc++) {
        const dx = (dc - (doorsCount - 1) * 0.5) * (w / (doorsCount + 0.45));
        const dz = d * 0.5 + 0.05;

        const doorFrame = new THREE.Mesh(shared.geos.groundArchFrame, shared.materials.creamTrim);
        doorFrame.position.set(dx, 1.08, dz);
        group.add(doorFrame);

        const doorLeaf = new THREE.Mesh(shared.geos.groundDoorLeaf, shared.materials.groundDoorMat);
        doorLeaf.position.set(dx, 1.04, dz + 0.03);
        group.add(doorLeaf);
    }

    if (awningColor && w >= 4.5) {
        const awning = buildCafeAwning(Math.min(w - 1.1, 4.6), awningColor, shared, disposables);
        awning.position.set(0, 2.38, d * 0.5 + 0.06);
        group.add(awning);
    }

    // 3. Toiture savoyarde débordante à tuiles écailles + chevrons bois + cheminée + lucarne
    const roofPitchH = 2.25 + (seed % 3) * 0.45;
    const roofOverhang = 0.55;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-(d * 0.5 + roofOverhang), 0);
    roofShape.lineTo(0, roofPitchH);
    roofShape.lineTo(d * 0.5 + roofOverhang, 0);
    roofShape.closePath();

    const roofGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(roofShape, {
        depth: w + 0.44,
        bevelEnabled: false
    })), 0.16, 0.16);
    roofGeo.rotateY(Math.PI * 0.5);
    roofGeo.translate(-(w + 0.44) * 0.5, h - 0.04, 0);
    const roof = new THREE.Mesh(roofGeo, shared.materials.roof);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    // Poutres / chevrons apparents sous l'avant-toit côté canal
    const rafterCount = Math.max(4, Math.floor(w / 1.15));
    for (let r = 0; r < rafterCount; r++) {
        const rx = -w * 0.44 + (r / Math.max(1, rafterCount - 1)) * w * 0.88;
        const rafter = new THREE.Mesh(shared.geos.rafterTail, shared.materials.darkWood);
        rafter.position.set(rx, h - 0.14, d * 0.5 + 0.24);
        group.add(rafter);
    }

    // Cheminée en pierre + deux mitrons en terre cuite
    const chimX = (seed % 2 === 0 ? 1 : -1) * w * 0.24;
    const chimZ = -d * 0.12;
    const chimney = new THREE.Mesh(shared.geos.chimneyBody, shared.materials.limestone);
    chimney.position.set(chimX, h + roofPitchH * 0.68, chimZ);
    group.add(chimney);

    [-0.14, 0.14].forEach((ox) => {
        const pot = new THREE.Mesh(shared.geos.chimneyPot, shared.materials.terracottaPot);
        pot.position.set(chimX + ox, h + roofPitchH * 0.68 + 0.92, chimZ);
        group.add(pot);
    });

    // Lucarne savoyarde sur le toit pour varier la ligne d'horizon
    if (hasDormer && w >= 5.5) {
        const dormer = new THREE.Group();
        dormer.position.set(0, h + 0.68, d * 0.28);
        const dBox = new THREE.Mesh(shared.geos.dormerBody, shared.materials.creamTrim);
        dormer.add(dBox);
        const dPane = new THREE.Mesh(shared.geos.dormerPane, shared.materials.skyGlass);
        dPane.position.set(0, 0, 0.47);
        dormer.add(dPane);
        const dRoof = new THREE.Mesh(shared.geos.dormerRoof, shared.materials.roof);
        dRoof.position.set(0, 0.82, 0.04);
        dRoof.rotation.y = Math.PI * 0.25;
        dormer.add(dRoof);
        group.add(dormer);
    }

    // 4. Fenêtres en retrait à croisillons blancs, appuis pierre, persiennes & balcons
    const shutterMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: shutterColor,
        roughness: 0.72,
        metalness: 0.04
    }));

    const floors = Math.max(2, Math.floor((h - plinthH - 0.8) / 2.52));
    const cols = Math.max(2, Math.floor(w / 2.05));
    const winW = 0.82;
    const winH = 1.38;

    for (let fl = 0; fl < floors; fl++) {
        const wy = plinthH + 1.38 + fl * 2.48;
        if (wy + 0.85 > h) break;

        for (let col = 0; col < cols; col++) {
            const wx = (col - (cols - 1) * 0.5) * (w / (cols + 0.42));
            const wz = d * 0.5 + 0.02;

            // Encadrement en pierre mouluré + linteau + appui de fenêtre
            const frame = new THREE.Mesh(shared.geos.winFrame, shared.materials.creamTrim);
            frame.position.set(wx, wy, wz);
            group.add(frame);

            const sill = new THREE.Mesh(shared.geos.winSill, shared.materials.creamTrim);
            sill.position.set(wx, wy - winH * 0.5 - 0.07, wz + 0.07);
            group.add(sill);

            // Vitrage texturé (voilages, reflets rosés & petits carreaux — devant l'encadrement pour être pleinement visible)
            const isLit = ((seed * 19 + fl * 7 + col * 11) % 10) / 10 < litProbability;
            const paneMat = isLit ? shared.materials.litWindowGlass : shared.materials.skyGlass;
            const pane = new THREE.Mesh(shared.geos.winPane, paneMat);
            pane.position.set(wx, wy, wz + 0.053);
            group.add(pane);

            // Croisillons blancs (petits carreaux français)
            const mullV = new THREE.Mesh(shared.geos.mullionV, shared.materials.whiteWood);
            mullV.position.set(wx, wy, wz + 0.062);
            group.add(mullV);

            const mullH = new THREE.Mesh(shared.geos.mullionH, shared.materials.whiteWood);
            mullH.position.set(wx, wy + 0.08, wz + 0.062);
            group.add(mullH);

            // Volets persiennes entrouverts avec relief
            const shL = new THREE.Mesh(shared.geos.shutterLeaf, shutterMat);
            shL.position.set(wx - winW * 0.5 - 0.22, wy, wz + 0.055);
            shL.rotation.y = 0.14;
            group.add(shL);

            const shR = new THREE.Mesh(shared.geos.shutterLeaf, shutterMat);
            shR.position.set(wx + winW * 0.5 + 0.22, wy, wz + 0.055);
            shR.rotation.y = -0.14;
            group.add(shR);

            // Balcons en fer forgé & jardinières fleuries
            if (hasBalcony && fl === 0 && (col % 2 === 0 || cols === 2)) {
                const balc = buildWroughtIronBalcony(winW + 0.52, shared, disposables);
                balc.position.set(wx, wy - winH * 0.5 - 0.06, wz + 0.22);
                group.add(balc);
                if (hasFlowerBoxes && (col + seed) % 2 === 0) {
                    const fb = buildFlowerBox(0.84, shared, disposables, seed + fl + col + 3);
                    fb.position.set(wx, wy - winH * 0.5 + 0.54, wz + 0.44);
                    group.add(fb);
                }
            } else if (hasFlowerBoxes && ((fl + col + seed) % 2 === 0)) {
                const fbox = buildFlowerBox(0.86, shared, disposables, seed + fl + col);
                fbox.position.set(wx, wy - winH * 0.5 - 0.03, wz + 0.16);
                group.add(fbox);
            }
        }
    }

    return group;
}

/**
 * Version allégée et 100 % cohérente des maisons savoyardes pour les plans en perspective
 * derrière le Palais de l'Isle (mêmes crépis, toits de tuiles, volets et fenêtres,
 * coût GPU réduit pour garder 60 fps sur mobile).
 */
function buildDistantSavoyardHouse(spec, shared, disposables) {
    const {
        w, h, d,
        facadeColor,
        shutterColor,
        gableSide = 0, // -1 : fenêtres aussi sur pignon -X ; +1 : sur pignon +X ; 0 : façade +Z seule
        seed = 1
    } = spec;

    const group = new THREE.Group();
    const plasterMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: facadeColor,
        map: shared.textures.plaster,
        roughness: 0.86,
        metalness: 0.02
    }));
    const shutterMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: shutterColor,
        roughness: 0.74,
        metalness: 0.03
    }));

    // Soubassement pierre + bandeau
    const plinthH = Math.min(2.2, h * 0.24);
    const plinth = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(w + 0.08, plinthH, d + 0.08)), w + 0.08, plinthH, d + 0.08, 4.3),
        shared.materials.limestone
    );
    plinth.position.y = plinthH * 0.5;
    group.add(plinth);

    const belt = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(w + 0.18, 0.14, d + 0.18)),
        shared.materials.creamTrim
    );
    belt.position.y = plinthH + 0.04;
    group.add(belt);

    // Corps crépi + corniche
    const bodyH = h - plinthH;
    const body = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(w, bodyH, d)), w, bodyH, d, 8.0, 12.0),
        plasterMat
    );
    body.position.y = plinthH + bodyH * 0.5;
    group.add(body);

    const cornice = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(w + 0.22, 0.16, d + 0.22)),
        shared.materials.creamTrim
    );
    cornice.position.y = h - 0.08;
    group.add(cornice);

    // Toit savoyard en tuiles + cheminée
    const roofPitchH = 1.9 + (seed % 3) * 0.42;
    const roofOverhang = 0.44;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-(d * 0.5 + roofOverhang), 0);
    roofShape.lineTo(0, roofPitchH);
    roofShape.lineTo(d * 0.5 + roofOverhang, 0);
    roofShape.closePath();

    const roofGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(roofShape, {
        depth: w + 0.36,
        bevelEnabled: false
    })), 0.16, 0.16);
    roofGeo.rotateY(Math.PI * 0.5);
    roofGeo.translate(-(w + 0.36) * 0.5, h - 0.04, 0);
    group.add(new THREE.Mesh(roofGeo, shared.materials.roof));

    const chimney = new THREE.Mesh(shared.geos.chimneyBody, shared.materials.limestone);
    chimney.position.set((seed % 2 === 0 ? 1 : -1) * w * 0.22, h + roofPitchH * 0.65, -d * 0.1);
    group.add(chimney);

    // Fenêtres + volets sur la façade principale (+Z)
    const floors = Math.max(2, Math.floor((h - plinthH - 0.7) / 2.45));
    const cols = Math.max(2, Math.min(3, Math.floor(w / 1.95)));
    for (let fl = 0; fl < floors; fl++) {
        const wy = plinthH + 1.32 + fl * 2.42;
        if (wy + 0.75 > h) break;

        for (let col = 0; col < cols; col++) {
            const wx = (col - (cols - 1) * 0.5) * (w / (cols + 0.4));
            const wz = d * 0.5 + 0.03;

            const pane = new THREE.Mesh(shared.geos.winPane, shared.materials.skyGlass);
            pane.position.set(wx, wy, wz);
            group.add(pane);

            const sill = new THREE.Mesh(shared.geos.winSill, shared.materials.creamTrim);
            sill.position.set(wx, wy - 0.72, wz + 0.04);
            group.add(sill);

            const shL = new THREE.Mesh(shared.geos.shutterLeaf, shutterMat);
            shL.position.set(wx - 0.56, wy, wz + 0.02);
            group.add(shL);

            const shR = new THREE.Mesh(shared.geos.shutterLeaf, shutterMat);
            shR.position.set(wx + 0.56, wy, wz + 0.02);
            group.add(shR);
        }

        // Fenêtres discrètes sur le mur pignon orienté vers la caméra (évite tout mur aveugle)
        if (gableSide !== 0) {
            const gx = gableSide * (w * 0.5 + 0.03);
            const gRotY = gableSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
            [-d * 0.20, d * 0.20].forEach((gz) => {
                const gp = new THREE.Mesh(shared.geos.winPane, shared.materials.skyGlass);
                gp.position.set(gx, wy, gz);
                gp.rotation.y = gRotY;
                group.add(gp);

                const gs = new THREE.Mesh(shared.geos.winSill, shared.materials.creamTrim);
                gs.position.set(gx + gableSide * 0.03, wy - 0.72, gz);
                gs.rotation.y = gRotY;
                group.add(gs);
            });
        }
    }

    return group;
}

function buildLantern(shared, disposables, emissiveWindows) {
    const g = new THREE.Group();

    // Base moulurée vert Annecy
    const plinth = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.10, 0.15, 0.55, 8)),
        shared.materials.annecyGreenIron
    );
    plinth.position.y = 0.275;
    g.add(plinth);

    const post = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.048, 0.082, 2.38, 10)),
        shared.materials.annecyGreenIron
    );
    post.position.y = 1.72;
    g.add(post);

    const collar = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.13, 0.075, 0.16, 8)),
        shared.materials.annecyGreenIron
    );
    collar.position.y = 2.94;
    g.add(collar);

    const bulbMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: 0xFFF0C8,
        emissive: new THREE.Color(0xFFC164),
        emissiveIntensity: 1.65,
        roughness: 0.22
    }));
    emissiveWindows.push(bulbMat);

    const glassCage = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.17, 0.11, 0.36, 6)),
        bulbMat
    );
    glassCage.position.y = 3.18;
    g.add(glassCage);

    const cap = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.24, 0.24, 6)),
        shared.materials.annecyGreenIron
    );
    cap.position.y = 3.46;
    g.add(cap);

    const finial = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.01, 0.025, 0.18, 6)),
        shared.materials.annecyGreenIron
    );
    finial.position.y = 3.65;
    g.add(finial);

    return g;
}

function buildBicycle(shared, disposables, frameColorHex = 0x2F5870) {
    const g = new THREE.Group();
    const frameMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: frameColorHex,
        roughness: 0.32,
        metalness: 0.58
    }));

    const buildWheel = (xPos) => {
        const wg = new THREE.Group();
        wg.position.set(xPos, 0.34, 0);
        wg.add(new THREE.Mesh(shared.geos.bikeTire, shared.materials.darkRubber));
        wg.add(new THREE.Mesh(shared.geos.bikeRim, shared.materials.chromeMetal));
        for (let s = 0; s < 4; s++) {
            const spoke = new THREE.Mesh(shared.geos.bikeSpoke, shared.materials.chromeMetal);
            spoke.rotation.z = (s * Math.PI) / 4;
            wg.add(spoke);
        }
        return wg;
    };

    g.add(buildWheel(-0.52));
    g.add(buildWheel(0.52));

    // Cadre diamant fin en tubes
    const addTube = (pA, pB, radius = 0.016, mat = frameMat) => {
        const dir = new THREE.Vector3().subVectors(pB, pA);
        const len = dir.length();
        const cyl = new THREE.Mesh(
            registerGeo(disposables, new THREE.CylinderGeometry(radius, radius, len, 6)),
            mat
        );
        cyl.position.copy(pA).addScaledVector(dir, 0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        g.add(cyl);
    };

    const rearAxle = new THREE.Vector3(-0.52, 0.34, 0);
    const crank = new THREE.Vector3(-0.08, 0.32, 0);
    const seatTop = new THREE.Vector3(-0.24, 0.78, 0);
    const headTop = new THREE.Vector3(0.36, 0.78, 0);
    const frontAxle = new THREE.Vector3(0.52, 0.34, 0);

    addTube(rearAxle, crank, 0.013);
    addTube(rearAxle, seatTop, 0.013);
    addTube(crank, seatTop, 0.017);
    addTube(crank, headTop, 0.017);
    addTube(seatTop, headTop, 0.016);
    addTube(headTop, frontAxle, 0.015);
    addTube(headTop, new THREE.Vector3(0.34, 0.90, 0), 0.015, shared.materials.chromeMetal);

    // Guidon + poignées
    const handlebar = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.013, 0.013, 0.44, 6)),
        shared.materials.chromeMetal
    );
    handlebar.position.set(0.32, 0.90, 0);
    handlebar.rotation.x = Math.PI * 0.5;
    g.add(handlebar);

    // Selle en cuir
    const saddle = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.24, 0.055, 0.12)),
        shared.materials.leather
    );
    saddle.position.set(-0.26, 0.83, 0);
    g.add(saddle);

    return g;
}

function buildWoodenBench(shared, disposables) {
    const g = new THREE.Group();
    const plankGeo = registerGeo(disposables, new THREE.BoxGeometry(1.62, 0.05, 0.16));
    const legGeo = registerGeo(disposables, new THREE.BoxGeometry(0.075, 0.44, 0.44));

    const backSupportGeo = registerGeo(disposables, new THREE.BoxGeometry(0.055, 0.54, 0.045));
    [-0.64, 0.64].forEach((lx) => {
        const leg = new THREE.Mesh(legGeo, shared.materials.annecyGreenIron);
        leg.position.set(lx, 0.22, 0);
        g.add(leg);

        // Montant métallique inclinant et reliant solidement le dossier aux pieds du banc
        const backSupport = new THREE.Mesh(backSupportGeo, shared.materials.annecyGreenIron);
        backSupport.position.set(lx, 0.67, -0.22);
        backSupport.rotation.x = -0.18;
        g.add(backSupport);
    });

    [0.12, -0.08].forEach((sz) => {
        const seat = new THREE.Mesh(plankGeo, shared.materials.oakWood);
        seat.position.set(0, 0.46, sz);
        g.add(seat);
    });

    [0.68, 0.86].forEach((by) => {
        const back = new THREE.Mesh(plankGeo, shared.materials.oakWood);
        back.position.set(0, by, -0.19 - (by - 0.68) * 0.18);
        back.rotation.x = -0.18;
        g.add(back);
    });

    return g;
}

function buildOrganicTree(shared, disposables, { leanDir = -1, scale = 1.0, seed = 1 } = {}) {
    const g = new THREE.Group();
    g.scale.setScalar(scale);

    // Tronc courbé organique (TubeGeometry) + 2 branches maîtresses
    const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanDir * 0.18, 1.05, 0.08),
        new THREE.Vector3(leanDir * 0.46, 2.25, -0.05),
        new THREE.Vector3(leanDir * 0.62, 3.05, 0.08)
    ]);
    const trunk = new THREE.Mesh(
        registerGeo(disposables, new THREE.TubeGeometry(trunkCurve, 10, 0.13, 7, false)),
        shared.materials.darkWood
    );
    trunk.castShadow = true;
    g.add(trunk);

    const branchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(leanDir * 0.30, 1.65, 0.02),
        new THREE.Vector3(leanDir * 0.75, 2.15, 0.45),
        new THREE.Vector3(leanDir * 1.05, 2.35, 0.65)
    ]);
    const branch = new THREE.Mesh(
        registerGeo(disposables, new THREE.TubeGeometry(branchCurve, 8, 0.075, 6, false)),
        shared.materials.darkWood
    );
    g.add(branch);

    // Houppier organique dense et nuancé (grappes fines en 3 teintes pour un rendu feuillu réaliste)
    const canopyClusters = [
        { x: leanDir * 0.50, y: 3.12, z: 0.02, r: 0.58, m: shared.materials.foliageMid },
        { x: leanDir * 0.92, y: 2.68, z: 0.44, r: 0.52, m: shared.materials.foliageDark },
        { x: leanDir * 0.16, y: 2.86, z: -0.48, r: 0.54, m: shared.materials.foliageDark },
        { x: leanDir * 0.78, y: 2.22, z: -0.30, r: 0.48, m: shared.materials.foliageDark },
        { x: leanDir * 0.34, y: 3.52, z: 0.24, r: 0.46, m: shared.materials.foliageLight },
        { x: leanDir * 1.12, y: 2.08, z: 0.14, r: 0.42, m: shared.materials.foliageMid },
        { x: leanDir * 0.64, y: 2.58, z: -0.60, r: 0.44, m: shared.materials.foliageMid },
        { x: leanDir * 0.74, y: 3.24, z: -0.22, r: 0.44, m: shared.materials.foliageLight },
        { x: leanDir * 0.38, y: 2.42, z: 0.48, r: 0.46, m: shared.materials.foliageDark }
    ];

    canopyClusters.forEach((c, idx) => {
        const mesh = new THREE.Mesh(shared.geos.treeCanopyCluster, c.m);
        mesh.position.set(c.x, c.y, c.z);
        mesh.scale.set(c.r * 1.16, c.r * 0.84, c.r * 1.06);
        mesh.rotation.set(idx * 0.7 + seed, idx * 1.3, idx * 0.5);
        mesh.castShadow = true;
        g.add(mesh);
    });

    return g;
}

function buildSwan(shared, disposables) {
    const g = new THREE.Group();
    const whiteMat = shared.materials.swanWhite;

    const body = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.24, 14, 10)),
        whiteMat
    );
    body.scale.set(0.84, 0.64, 1.52);
    body.position.y = 0.09;
    g.add(body);

    [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(
            registerGeo(disposables, new THREE.SphereGeometry(0.19, 10, 8)),
            whiteMat
        );
        wing.scale.set(0.32, 0.66, 1.42);
        wing.position.set(side * 0.15, 0.18, -0.05);
        wing.rotation.z = -side * 0.24;
        g.add(wing);
    });

    const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.15, 0.26),
        new THREE.Vector3(0, 0.42, 0.35),
        new THREE.Vector3(0, 0.58, 0.27),
        new THREE.Vector3(0, 0.54, 0.39)
    ]);
    const neck = new THREE.Mesh(
        registerGeo(disposables, new THREE.TubeGeometry(neckCurve, 14, 0.044, 8, false)),
        whiteMat
    );
    g.add(neck);

    const beak = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.030, 0.10, 6)),
        shared.materials.beakOrange
    );
    beak.rotation.x = Math.PI * 0.56;
    beak.position.set(0, 0.52, 0.45);
    g.add(beak);

    // Fin sillage circulaire sur l'eau
    const wake = new THREE.Mesh(shared.geos.waterWake, shared.materials.waterWake);
    wake.rotation.x = -Math.PI * 0.5;
    wake.position.set(0, 0.02, -0.08);
    g.add(wake);

    return g;
}

function buildDuck(shared, disposables, variant = 'drake') {
    const g = new THREE.Group();
    const isDuckling = variant === 'duckling';
    const isHen = variant === 'hen';

    const bodyMat = isDuckling
        ? shared.materials.ducklingDown
        : isHen
            ? shared.materials.duckHenBody
            : shared.materials.duckDrakeBody;
    const wingMat = isDuckling
        ? shared.materials.ducklingDown
        : isHen
            ? shared.materials.duckHenWing
            : shared.materials.duckDrakeWing;
    const headMat = isDuckling
        ? shared.materials.ducklingDown
        : isHen
            ? shared.materials.duckHenBody
            : shared.materials.duckHead;
    const billMat = isDuckling
        ? shared.materials.duckBillDark
        : isHen
            ? shared.materials.beakOrange
            : shared.materials.duckBillYellow;

    const s = isDuckling ? 0.56 : 1.22;

    // 1. Corps fuselé en barque (silhouette réaliste de colvert posé sur l'eau)
    const body = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.155, 16, 12)),
        bodyMat
    );
    body.scale.set(0.86 * s, 0.62 * s, 1.56 * s);
    body.position.set(0, 0.055 * s, 0);
    g.add(body);

    // 2. Poitrail bombé (marron châtaigne chez le mâle)
    const breast = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.118, 12, 10)),
        isDuckling ? bodyMat : (isHen ? shared.materials.duckHenBody : shared.materials.duckDrakeBreast)
    );
    breast.scale.set(0.92 * s, 0.78 * s, 0.88 * s);
    breast.position.set(0, 0.072 * s, 0.135 * s);
    g.add(breast);

    // 3. Ailes repliées sculptées + miroir bleu irisé (spéculum typique du colvert)
    [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(
            registerGeo(disposables, new THREE.SphereGeometry(0.125, 12, 10)),
            wingMat
        );
        wing.scale.set(0.32 * s, 0.54 * s, 1.38 * s);
        wing.position.set(side * 0.108 * s, 0.088 * s, -0.025 * s);
        wing.rotation.set(0.08, side * 0.10, -side * 0.22);
        g.add(wing);

        if (!isDuckling) {
            const speculum = new THREE.Mesh(
                registerGeo(disposables, new THREE.BoxGeometry(0.018 * s, 0.036 * s, 0.092 * s)),
                shared.materials.duckSpeculumBlue
            );
            speculum.position.set(side * 0.136 * s, 0.082 * s, -0.045 * s);
            speculum.rotation.y = side * 0.08;
            g.add(speculum);
        }
    });

    // 4. Queue relevée effilée (+ petite plume bouclée sombre chez le mâle)
    const tail = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.068 * s, 0.16 * s, 8)),
        isDuckling ? bodyMat : shared.materials.duckTailDark
    );
    tail.rotation.x = -Math.PI * 0.36;
    tail.position.set(0, 0.095 * s, -0.22 * s);
    g.add(tail);

    // 5. Cou gracieusement courbé + collier blanc du colvert mâle
    const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.095 * s, 0.155 * s),
        new THREE.Vector3(0, 0.175 * s, 0.185 * s),
        new THREE.Vector3(0, 0.225 * s, 0.165 * s)
    ]);
    const neck = new THREE.Mesh(
        registerGeo(disposables, new THREE.TubeGeometry(neckCurve, 10, 0.042 * s, 8, false)),
        isDuckling ? bodyMat : (isHen ? shared.materials.duckHenBody : shared.materials.duckHead)
    );
    g.add(neck);

    if (!isDuckling && !isHen) {
        const collar = new THREE.Mesh(
            registerGeo(disposables, new THREE.TorusGeometry(0.045 * s, 0.010 * s, 6, 14)),
            shared.materials.swanWhite
        );
        collar.rotation.x = Math.PI * 0.46;
        collar.position.set(0, 0.145 * s, 0.175 * s);
        g.add(collar);
    }

    // 6. Tête animable (léger balancement naturel en nageant) + yeux brillants + bec plat de canard
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.235 * s, 0.178 * s);

    const head = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.066 * s, 14, 10)),
        headMat
    );
    head.scale.set(0.92, 0.88, 1.16);
    headGroup.add(head);

    // Bec large et aplati (vraie silhouette de canard, pas un cône pointu)
    const bill = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.036 * s, 10, 8)),
        billMat
    );
    bill.scale.set(0.88, 0.40, 1.75);
    bill.position.set(0, -0.010 * s, 0.088 * s);
    headGroup.add(bill);

    const billTip = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.014 * s, 8, 6)),
        shared.materials.duckBillDark
    );
    billTip.scale.set(1.1, 0.5, 0.9);
    billTip.position.set(0, -0.012 * s, 0.146 * s);
    headGroup.add(billTip);

    // Deux yeux noirs brillants
    const eyeGeo = registerGeo(disposables, new THREE.SphereGeometry(0.011 * s, 8, 6));
    [-1, 1].forEach((side) => {
        const eye = new THREE.Mesh(eyeGeo, shared.materials.duckEye);
        eye.position.set(side * 0.052 * s, 0.014 * s, 0.026 * s);
        headGroup.add(eye);
    });

    g.add(headGroup);
    g.userData.headGroup = headGroup;

    // 7. Sillage en V texturé délicat qui glisse à la surface de l'eau
    const wake = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(0.82 * s, 1.18 * s)),
        shared.materials.duckWakeMat
    );
    wake.rotation.x = -Math.PI * 0.5;
    wake.position.set(0, 0.018, -0.18 * s);
    g.add(wake);

    return g;
}

/* -------------------------------------------------------------------------
   2. MONUMENTS EMBLÉMATIQUES : MAISON D'ENTRÉE, ARCADE & RESTO, PONT & PALAIS
   ------------------------------------------------------------------------- */
function buildCottageInterior(shared, disposables, animatedWindows) {
    // Maison positionnée dans le rang rive gauche (z=5.50, x=-9.9 -> -5.35)
    // La porte donne directement vers le canal (+X) et les maisons de la rive d'en face !
    const group = new THREE.Group();
    const floorY = 1.25;
    const cz = 5.50;

    // 1. Parquet en chêne de l'entrée (+0.025m pour éviter tout Z-fighting avec le quai)
    const floor = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(4.65, 0.16, 4.02)),
        shared.materials.oakWood
    );
    floor.position.set(-7.62, floorY - 0.055, cz);
    floor.receiveShadow = true;
    group.add(floor);

    // 2. Plafond chaleureux & poutres apparentes en chêne
    const ceiling = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(4.75, 0.18, 4.12)),
        shared.materials.warmPlasterInterior
    );
    ceiling.position.set(-7.62, 3.92, cz);
    group.add(ceiling);

    const beamGeo = registerGeo(disposables, new THREE.BoxGeometry(0.22, 0.19, 3.92));
    for (let bx = -9.15; bx <= -5.95; bx += 1.05) {
        const beam = new THREE.Mesh(beamGeo, shared.materials.oakWood);
        beam.position.set(bx, 3.74, cz);
        group.add(beam);
    }

    // 3. Murs intérieurs (mur du fond -X, mur droit +Z avec console & applique, plinthes bois)
    const backWall = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.26, 2.78, 4.10)),
        shared.materials.warmPlasterInterior
    );
    backWall.position.set(-9.92, 2.64, cz);
    group.add(backWall);

    const rightWall = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(4.75, 2.78, 0.24)),
        shared.materials.warmPlasterInterior
    );
    rightWall.position.set(-7.62, 2.64, cz + 1.92);
    group.add(rightWall);

    const baseboardR = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(4.55, 0.16, 0.06)),
        shared.materials.darkWood
    );
    baseboardR.position.set(-7.62, floorY + 0.10, cz + 1.79);
    group.add(baseboardR);

    // 4. Mur gauche (-Z) percé d'une fenêtre à croisillons laissant passer la lueur rosée du coucher
    const leftWallFront = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.38, 2.78, 0.26)),
        shared.materials.warmPlasterInterior
    );
    leftWallFront.position.set(-6.02, 2.64, cz - 1.92);
    group.add(leftWallFront);

    const leftWallBack = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.78, 2.78, 0.26)),
        shared.materials.warmPlasterInterior
    );
    leftWallBack.position.set(-9.05, 2.64, cz - 1.92);
    group.add(leftWallBack);

    const leftWallBelowWin = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.68, 0.85, 0.26)),
        shared.materials.warmPlasterInterior
    );
    leftWallBelowWin.position.set(-7.42, 1.67, cz - 1.92);
    group.add(leftWallBelowWin);

    const leftWallAboveWin = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.68, 0.65, 0.26)),
        shared.materials.warmPlasterInterior
    );
    leftWallAboveWin.position.set(-7.42, 3.65, cz - 1.92);
    group.add(leftWallAboveWin);

    const dawnWindowGlass = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(1.50, 1.25)),
        shared.materials.dawnWindowGlass
    );
    dawnWindowGlass.position.set(-7.42, 2.72, cz - 1.80);
    group.add(dawnWindowGlass);

    const inMullV = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.05, 1.25, 0.05)),
        shared.materials.darkWood
    );
    inMullV.position.set(-7.42, 2.72, cz - 1.76);
    group.add(inMullV);

    const inMullH = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.50, 0.05, 0.05)),
        shared.materials.darkWood
    );
    inMullH.position.set(-7.42, 2.72, cz - 1.76);
    group.add(inMullH);

    // Console d'entrée en chêne + vase en grès + applique murale chaude côté droit (+Z)
    const consoleTable = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(1.05, 0.78, 0.38)),
        shared.materials.oakWood
    );
    consoleTable.position.set(-7.32, floorY + 0.39, cz + 1.60);
    group.add(consoleTable);

    const vase = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.06, 0.10, 0.28, 10)),
        shared.materials.creamTrim
    );
    vase.position.set(-7.52, floorY + 0.92, cz + 1.60);
    group.add(vase);

    const sconceGlow = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.10, 10, 8)),
        shared.materials.indoorCandleGlow
    );
    sconceGlow.position.set(-6.72, 2.68, cz + 1.74);
    group.add(sconceGlow);

    // 5. Façade avant donnant sur le quai & le canal (+X à x=-5.35) avec jambages en pierre (UV à l'échelle réelle)
    const jambGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.38, 2.78, 1.38)), 0.38, 2.78, 1.38, 4.3);
    const jambL = new THREE.Mesh(jambGeo, shared.materials.limestone);
    jambL.position.set(-5.35, 2.64, cz - 1.32);
    group.add(jambL);

    const jambR = new THREE.Mesh(jambGeo, shared.materials.limestone);
    jambR.position.set(-5.35, 2.64, cz + 1.32);
    group.add(jambR);

    const lintel = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.42, 0.56, 4.04)), 0.42, 0.56, 4.04, 4.3),
        shared.materials.limestone
    );
    lintel.position.set(-5.35, 3.78, cz);
    group.add(lintel);

    // Étages savoyards authentiques au-dessus de la maison de départ (intégré à la rangée rive gauche)
    const upperHouse = buildSavoyardHouse({
        w: 4.1,
        h: 7.2,
        d: 4.6,
        facadeColor: 0xE6A763,
        shutterColor: 0x527464,
        litProbability: 0.4,
        hasBalcony: true,
        hasFlowerBoxes: true,
        seed: 3
    }, shared, disposables, animatedWindows);
    upperHouse.rotation.y = Math.PI * 0.5;
    upperHouse.position.set(-7.60, 4.00, cz);
    group.add(upperHouse);

    // Seuil en pierre & chêne au ras du sol (zéro espace flottant sous la porte fermée)
    const doorThreshold = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.42, 0.045, 1.38)),
        shared.materials.darkWood
    );
    doorThreshold.position.set(-5.34, floorY + 0.015, cz);
    group.add(doorThreshold);

    // Fine lueur rosée douce qui filtre au sol sous la porte en bois (s'efface en ouvrant)
    const underDoorCrack = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(1.36, 1.05)),
        shared.materials.underDoorLight
    );
    underDoorCrack.rotation.x = -Math.PI * 0.5;
    underDoorCrack.rotation.z = -Math.PI * 0.5;
    underDoorCrack.position.set(-5.86, floorY + 0.032, cz);
    group.add(underDoorCrack);

    // 6. Vieille porte en chêne pivotante donnant vers le canal (+X), charnière côté nord (z = cz - 0.63)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-5.33, floorY + 0.02, cz - 0.63);

    const doorPanel = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.08, 2.25, 1.26)),
        shared.materials.oakWood
    );
    doorPanel.position.set(0, 1.125, 0.63);
    doorPanel.castShadow = true;
    doorPivot.add(doorPanel);

    const trimVertGeo = registerGeo(disposables, new THREE.BoxGeometry(0.11, 2.18, 0.11));
    [0.08, 0.63, 1.18].forEach((tz) => {
        const st = new THREE.Mesh(trimVertGeo, shared.materials.darkWood);
        st.position.set(0, 1.11, tz);
        doorPivot.add(st);
    });
    const trimHorizGeo = registerGeo(disposables, new THREE.BoxGeometry(0.11, 0.11, 1.22));
    [0.10, 1.05, 2.12].forEach((ty) => {
        const rail = new THREE.Mesh(trimHorizGeo, shared.materials.darkWood);
        rail.position.set(0, ty, 0.63);
        doorPivot.add(rail);
    });

    const strapGeo = registerGeo(disposables, new THREE.BoxGeometry(0.125, 0.06, 0.66));
    [1.75, 0.45].forEach((sy) => {
        const strap = new THREE.Mesh(strapGeo, shared.materials.darkIron);
        strap.position.set(0, sy, 0.34);
        doorPivot.add(strap);
    });

    const handlePlate = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.02, 0.24, 0.065)),
        shared.materials.brass
    );
    handlePlate.position.set(-0.055, 1.02, 1.10);
    doorPivot.add(handlePlate);

    const handle = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(0.046, 10, 8)),
        shared.materials.brass
    );
    handle.position.set(-0.09, 1.02, 1.10);
    doorPivot.add(handle);

    group.add(doorPivot);
    return { group, doorPivot };
}

function buildArcadeSavoyardRestaurant(shared, disposables) {
    // Petit restaurant typique du Vieil Annecy ("L'Auberge du Thiou") sous le côté gauche de l'arcade
    // Remplace l'ancien bloc sombre plat tout en laissant les arches côté canal 100 % intactes.
    const g = new THREE.Group();
    const floorY = 1.25;
    const zCenter = -15.90;

    // 1. Salle intérieure chaleureuse en retrait (visible à travers les grandes vitrines bois)
    const interiorBack = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.24, 3.65, 7.8)),
        shared.materials.restoInteriorWall
    );
    interiorBack.position.set(-7.35, 3.08, zCenter);
    g.add(interiorBack);

    const sideWallGeo = registerGeo(disposables, new THREE.BoxGeometry(2.35, 3.65, 0.24));
    [-12.05, -19.75].forEach((sz) => {
        const sw = new THREE.Mesh(sideWallGeo, shared.materials.restoInteriorWall);
        sw.position.set(-6.22, 3.08, sz);
        g.add(sw);
    });

    const interiorFloor = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(2.35, 0.10, 7.6)), 2.35, 0.10, 7.6, 1.6),
        shared.materials.oakWood
    );
    interiorFloor.position.set(-6.22, floorY - 0.02, zCenter);
    g.add(interiorFloor);

    const interiorCeiling = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(2.35, 0.14, 7.6)),
        shared.materials.darkWood
    );
    interiorCeiling.position.set(-6.22, 4.66, zCenter);
    g.add(interiorCeiling);

    // Lambris bois chaleureux au fond de la salle + étagère à vins
    const wainscot = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.10, 1.15, 7.5)), 0.10, 1.15, 7.5, 1.6),
        shared.materials.oakWood
    );
    wainscot.position.set(-7.18, floorY + 0.58, zCenter);
    g.add(wainscot);

    const wineShelf = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.26, 0.06, 2.2)),
        shared.materials.darkWood
    );
    wineShelf.position.set(-7.08, floorY + 1.72, zCenter);
    g.add(wineShelf);

    const bottleGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.026, 0.032, 0.24, 7));
    for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(bottleGeo, shared.materials.restoBottleGreen);
        b.position.set(-7.06, floorY + 1.87, zCenter - 0.90 + i * 0.30);
        g.add(b);
    }

    // Cadres savoyards & poutres apparentes sur le mur du fond (pour une salle chaleureuse vue de dehors)
    const frameGeo = registerGeo(disposables, new THREE.BoxGeometry(0.06, 0.74, 0.96));
    const matGeo = registerGeo(disposables, new THREE.BoxGeometry(0.07, 0.58, 0.80));
    const artColors = [0xC97D5D, 0x5B7D8C, 0xB88B4A];
    [-13.95, -17.85].forEach((fz, idx) => {
        const frame = new THREE.Mesh(frameGeo, shared.materials.darkWood);
        frame.position.set(-7.18, floorY + 1.88, fz);
        g.add(frame);
        const artMat = registerMat(disposables, new THREE.MeshStandardMaterial({
            color: artColors[idx % artColors.length],
            roughness: 0.78
        }));
        const art = new THREE.Mesh(matGeo, artMat);
        art.position.set(-7.16, floorY + 1.88, fz);
        g.add(art);
    });
    const innerBeamGeo = registerGeo(disposables, new THREE.BoxGeometry(2.25, 0.16, 0.16));
    [-13.0, -14.9, -16.9, -18.8].forEach((bz) => {
        const ib = new THREE.Mesh(innerBeamGeo, shared.materials.darkWood);
        ib.position.set(-6.22, 4.52, bz);
        g.add(ib);
    });

    // 3 suspensions lumineuses en laiton chaud à l'intérieur + tables nappées vichy visibles depuis dehors
    const cordGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.010, 0.010, 0.95, 6));
    const shadeGeo = registerGeo(disposables, new THREE.ConeGeometry(0.18, 0.16, 10, 1, true));
    const bulbGeo = registerGeo(disposables, new THREE.SphereGeometry(0.068, 10, 8));
    const tableTopGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.42, 0.42, 0.05, 14));
    const tableClothGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.435, 0.46, 0.18, 14));
    const tableLegGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.036, 0.045, 0.72, 8));
    const candleGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.032, 0.036, 0.11, 8));
    const chairSeatGeo = registerGeo(disposables, new THREE.BoxGeometry(0.36, 0.05, 0.36));
    const chairBackGeo = registerGeo(disposables, new THREE.BoxGeometry(0.36, 0.44, 0.05));
    const chairLegGeo = registerGeo(disposables, new THREE.BoxGeometry(0.034, 0.44, 0.034));

    const addChairWithLegs = (cx, cz, backDir, seatMat, frameMat, scaleXZ = 1.0) => {
        const seat = new THREE.Mesh(chairSeatGeo, seatMat);
        seat.scale.set(scaleXZ, 1, scaleXZ);
        seat.position.set(cx, floorY + 0.44, cz);
        g.add(seat);

        const back = new THREE.Mesh(chairBackGeo, frameMat);
        back.scale.set(scaleXZ, 0.94, 1);
        back.position.set(cx, floorY + 0.67, cz + backDir * 0.15 * scaleXZ);
        g.add(back);

        const legOff = 0.145 * scaleXZ;
        [[-legOff, -legOff], [legOff, -legOff], [-legOff, legOff], [legOff, legOff]].forEach(([ox, oz]) => {
            const cLeg = new THREE.Mesh(chairLegGeo, frameMat);
            cLeg.position.set(cx + ox, floorY + 0.22, cz + oz);
            g.add(cLeg);
        });
    };

    [-13.95, -15.90, -17.85].forEach((tz) => {
        // Suspension chaude
        const cord = new THREE.Mesh(cordGeo, shared.materials.darkIron);
        cord.position.set(-6.15, 4.15, tz);
        g.add(cord);
        const shade = new THREE.Mesh(shadeGeo, shared.materials.brass);
        shade.position.set(-6.15, 3.66, tz);
        g.add(shade);
        const bulb = new THREE.Mesh(bulbGeo, shared.materials.restoWarmLamp);
        bulb.position.set(-6.15, 3.59, tz);
        g.add(bulb);

        // Table intérieure garnie visible à travers la vitrine
        const leg = new THREE.Mesh(tableLegGeo, shared.materials.darkIron);
        leg.position.set(-6.18, floorY + 0.36, tz);
        g.add(leg);
        const cloth = new THREE.Mesh(tableClothGeo, shared.materials.ginghamCloth);
        cloth.position.set(-6.18, floorY + 0.67, tz);
        g.add(cloth);
        const candle = new THREE.Mesh(candleGeo, shared.materials.restoWarmLamp);
        candle.position.set(-6.18, floorY + 0.81, tz);
        g.add(candle);
        const bottle = new THREE.Mesh(bottleGeo, shared.materials.restoBottleGreen);
        bottle.position.set(-6.05, floorY + 0.87, tz + 0.14);
        g.add(bottle);

        // Chaises en bois avec 4 vrais pieds autour de la table
        [-0.52, 0.52].forEach((dz) => {
            addChairWithLegs(-6.18, tz + dz, Math.sign(dz), shared.materials.oakWood, shared.materials.oakWood, 1.0);
        });
    });

    // 2. Façade traditionnelle savoyarde du restaurant (x = -5.18) : soubassements pierre sous vitrines uniquement
    //    (laisse l'entrée centrale 100 % dégagée jusqu'à la marche de porte !)
    const sidePlinthGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.28, 0.72, 3.12)), 0.28, 0.72, 3.12, 4.3);
    [-13.68, -18.12].forEach((pz) => {
        const plinth = new THREE.Mesh(sidePlinthGeo, shared.materials.limestone);
        plinth.position.set(-5.22, floorY + 0.36, pz);
        g.add(plinth);
    });

    // Piliers en bois vert savoyard encadrant les 2 grandes vitrines & la porte centrale
    const pilasterZ = [-12.15, -15.22, -16.58, -19.65];
    const pilasterGeo = registerGeo(disposables, new THREE.BoxGeometry(0.26, 2.80, 0.30));
    pilasterZ.forEach((pz) => {
        const p = new THREE.Mesh(pilasterGeo, shared.materials.restoWoodGreen);
        p.position.set(-5.16, floorY + 1.88, pz);
        g.add(p);
    });

    // Bandeau haut en bois + enseigne peinte "L'AUBERGE DU THIOU"
    const fascia = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.26, 0.86, 7.92)),
        shared.materials.restoWoodGreen
    );
    fascia.position.set(-5.16, 4.08, zCenter);
    g.add(fascia);

    const signBoard = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(4.65, 0.70)),
        shared.materials.restoSignMat
    );
    signBoard.rotation.y = Math.PI * 0.5;
    signBoard.position.set(-5.01, 4.06, zCenter);
    g.add(signBoard);

    // 3 petites appliques en laiton à abat-jour conique qui éclairent l'enseigne (bien accrochées au bandeau)
    const spotHoodGeo = registerGeo(disposables, new THREE.ConeGeometry(0.082, 0.085, 8));
    [-14.1, -15.9, -17.7].forEach((lz) => {
        const arm = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.26, 0.028, 0.028)),
            shared.materials.darkIron
        );
        arm.position.set(-4.94, 4.44, lz);
        g.add(arm);
        const hood = new THREE.Mesh(spotHoodGeo, shared.materials.brass);
        hood.position.set(-4.81, 4.42, lz);
        hood.rotation.z = -0.32;
        g.add(hood);
        const spot = new THREE.Mesh(
            registerGeo(disposables, new THREE.SphereGeometry(0.036, 8, 6)),
            shared.materials.restoWarmLamp
        );
        spot.position.set(-4.82, 4.38, lz);
        g.add(spot);
    });

    // Deux grandes vitrines vitrées à petits bois (transparentes -> on admire l'intérieur chaud !)
    const glassGeo = registerGeo(disposables, new THREE.PlaneGeometry(2.76, 1.96));
    const mullVGeo = registerGeo(disposables, new THREE.BoxGeometry(0.05, 1.98, 0.05));
    const mullHGeo = registerGeo(disposables, new THREE.BoxGeometry(0.05, 0.05, 2.78));
    [-13.68, -18.12].forEach((vz) => {
        const glass = new THREE.Mesh(glassGeo, shared.materials.restoWindowGlass);
        glass.rotation.y = Math.PI * 0.5;
        glass.position.set(-5.18, floorY + 1.66, vz);
        g.add(glass);

        [-0.92, 0, 0.92].forEach((oz) => {
            const mv = new THREE.Mesh(mullVGeo, shared.materials.restoWoodGreen);
            mv.position.set(-5.14, floorY + 1.66, vz + oz);
            g.add(mv);
        });
        [1.15, 2.15].forEach((my) => {
            const mh = new THREE.Mesh(mullHGeo, shared.materials.restoWoodGreen);
            mh.position.set(-5.14, floorY + my, vz);
            g.add(mh);
        });

        // Petit store bordeaux savoyard court au-dessus de chaque vitrine
        const awning = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.58, 0.04, 2.86)),
            shared.materials.restoBurgundy
        );
        awning.rotation.z = -0.34;
        awning.position.set(-4.84, 3.68, vz);
        g.add(awning);

        const valance = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.04, 0.18, 2.86)),
            shared.materials.restoBurgundy
        );
        valance.position.set(-4.56, 3.52, vz);
        g.add(valance);
    });

    // Porte d'entrée centrale complète en bois savoyard & chêne vitré descendant jusqu'à la marche
    const doorStep = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.32, 0.08, 1.24)),
        shared.materials.creamTrim
    );
    doorStep.position.set(-5.02, floorY + 0.04, zCenter);
    g.add(doorStep);

    // Cadre complet de porte (montants + traverse haute + panneau bas chêne mouluré)
    const doorStileGeo = registerGeo(disposables, new THREE.BoxGeometry(0.10, 2.34, 0.11));
    [-0.50, 0.50].forEach((oz) => {
        const stile = new THREE.Mesh(doorStileGeo, shared.materials.oakWood);
        stile.position.set(-5.22, floorY + 1.21, zCenter + oz);
        g.add(stile);
    });
    const doorTopRail = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.10, 0.12, 1.12)),
        shared.materials.oakWood
    );
    doorTopRail.position.set(-5.22, floorY + 2.32, zCenter);
    g.add(doorTopRail);

    const doorLower = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.09, 0.94, 1.06)),
        shared.materials.oakWood
    );
    doorLower.position.set(-5.22, floorY + 0.52, zCenter);
    g.add(doorLower);

    const doorGlass = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(0.88, 1.28)),
        shared.materials.restoWindowGlass
    );
    doorGlass.rotation.y = Math.PI * 0.5;
    doorGlass.position.set(-5.20, floorY + 1.62, zCenter);
    g.add(doorGlass);

    // Petits bois fins sur la vitre de la porte + poignée verticale laiton solidement fixée au montant
    const doorMullV = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.04, 1.28, 0.035)),
        shared.materials.oakWood
    );
    doorMullV.position.set(-5.19, floorY + 1.62, zCenter);
    g.add(doorMullV);
    const doorMullH = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.04, 0.035, 0.92)),
        shared.materials.oakWood
    );
    doorMullH.position.set(-5.19, floorY + 1.62, zCenter);
    g.add(doorMullH);

    const doorHandle = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8)),
        shared.materials.brass
    );
    doorHandle.position.set(-5.14, floorY + 1.06, zCenter + 0.45);
    g.add(doorHandle);

    // 3. Ardoise de menu typique sur chevalet à pieds posés au sol (zéro flottement)
    const easel = new THREE.Group();
    easel.position.set(-4.68, floorY, zCenter + 0.96);
    easel.rotation.y = Math.PI * 0.5 + 0.36;

    const easelFrame = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.56, 0.88, 0.045)),
        shared.materials.oakWood
    );
    easelFrame.position.set(0, 0.56, 0);
    easelFrame.rotation.x = -0.14;
    easel.add(easelFrame);

    // Deux pieds avant prolongeant le chevalet jusque sur les pavés (y = 0)
    const easelLegGeo = registerGeo(disposables, new THREE.BoxGeometry(0.055, 0.28, 0.045));
    [-0.24, 0.24].forEach((lx) => {
        const eLeg = new THREE.Mesh(easelLegGeo, shared.materials.oakWood);
        eLeg.position.set(lx, 0.13, 0.06);
        eLeg.rotation.x = -0.14;
        easel.add(eLeg);
    });

    const menuFace = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(0.48, 0.78)),
        shared.materials.restoMenuMat
    );
    menuFace.position.set(0, 0.56, 0.026);
    menuFace.rotation.x = -0.14;
    easel.add(menuFace);

    const backProp = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.46, 0.92, 0.035)),
        shared.materials.oakWood
    );
    backProp.position.set(0, 0.44, -0.20);
    backProp.rotation.x = 0.24;
    easel.add(backProp);
    g.add(easel);

    // 4. Deux petites tables de terrasse de bistrot collées à la vitrine + chaises à 4 pieds & pots de fleurs
    [-13.55, -18.10].forEach((tz, idx) => {
        const bistroX = -4.60;
        const ped = new THREE.Mesh(tableLegGeo, shared.materials.darkIron);
        ped.position.set(bistroX, floorY + 0.35, tz);
        g.add(ped);

        const base = new THREE.Mesh(
            registerGeo(disposables, new THREE.CylinderGeometry(0.22, 0.25, 0.04, 10)),
            shared.materials.darkIron
        );
        base.position.set(bistroX, floorY + 0.02, tz);
        g.add(base);

        const top = new THREE.Mesh(tableTopGeo, shared.materials.ginghamCloth);
        top.scale.set(0.82, 1, 0.82);
        top.position.set(bistroX, floorY + 0.72, tz);
        g.add(top);

        const skirt = new THREE.Mesh(tableClothGeo, shared.materials.ginghamCloth);
        skirt.scale.set(0.82, 0.75, 0.82);
        skirt.position.set(bistroX, floorY + 0.65, tz);
        g.add(skirt);

        const lamp = new THREE.Mesh(candleGeo, shared.materials.restoWarmLamp);
        lamp.position.set(bistroX, floorY + 0.80, tz);
        g.add(lamp);

        // 2 petites chaises de bistrot avec 4 pieds en fer forgé posés sur les pavés
        [-0.46, 0.46].forEach((dz) => {
            addChairWithLegs(bistroX + 0.05, tz + dz, Math.sign(dz), shared.materials.oakWood, shared.materials.darkIron, 0.86);
        });

        // Jardinière fleurie en terre cuite au pied des piliers
        const fb = buildFlowerBox(0.82, shared, disposables, 42 + idx * 5);
        fb.rotation.y = Math.PI * 0.5;
        fb.position.set(-4.88, floorY + 0.09, tz + (idx === 0 ? 1.15 : -1.15));
        g.add(fb);
    });

    // 5. Lanterne d'enseigne suspendue en fer forgé à l'entrée du restaurant
    const bracket = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.68, 0.035, 0.035)),
        shared.materials.darkIron
    );
    bracket.position.set(-4.72, 3.85, -12.70);
    g.add(bracket);

    const hangLantern = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.09, 0.07, 0.24, 6)),
        shared.materials.restoWarmLamp
    );
    hangLantern.position.set(-4.46, 3.68, -12.70);
    g.add(hangLantern);

    const lanternCap = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.13, 0.11, 6)),
        shared.materials.darkIron
    );
    lanternCap.position.set(-4.46, 3.84, -12.70);
    g.add(lanternCap);

    return g;
}

function buildVaultedArcade(shared, disposables, animatedWindows) {
    const group = new THREE.Group();

    // Côté gauche sous la maison : petit restaurant typique d'Annecy-le-Vieux observable de dehors
    group.add(buildArcadeSavoyardRestaurant(shared, disposables));

    // Piliers en pierre avec bases & chapiteaux moulurés côté canal (UV à l'échelle réelle)
    const pillarZ = [-12.3, -15.9, -19.5];
    const pillarGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.50, 2.15, 0.54)), 0.50, 2.15, 0.54, 4.3);
    const capGeo = registerGeo(disposables, new THREE.BoxGeometry(0.64, 0.16, 0.68));

    pillarZ.forEach((pz) => {
        const pillar = new THREE.Mesh(pillarGeo, shared.materials.limestone);
        pillar.position.set(-1.62, 2.32, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        group.add(pillar);

        const base = new THREE.Mesh(capGeo, shared.materials.creamTrim);
        base.position.set(-1.62, 1.33, pz);
        group.add(base);

        const cap = new THREE.Mesh(capGeo, shared.materials.creamTrim);
        cap.position.set(-1.62, 3.36, pz);
        group.add(cap);
    });

    // Arches cintrées en pierre dans le BON sens (voûte vers le haut, vue dégagée sur le canal et la rive d'en face)
    const archSpan = 3.60;
    const archRadius = 1.38;
    const archShape = new THREE.Shape();
    archShape.moveTo(-archSpan * 0.5, 0);
    archShape.lineTo(-archSpan * 0.5, 1.56);
    archShape.lineTo(archSpan * 0.5, 1.56);
    archShape.lineTo(archSpan * 0.5, 0);
    archShape.lineTo(archRadius, 0);
    archShape.absarc(0, 0, archRadius, 0, Math.PI, false);
    archShape.closePath();

    const archGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(archShape, {
        depth: 0.48,
        bevelEnabled: false,
        curveSegments: 22
    })), 0.235, 0.235);
    archGeo.rotateY(Math.PI * 0.5);

    const keystoneGeo = registerGeo(disposables, new THREE.BoxGeometry(0.56, 0.24, 0.24));
    [-14.1, -17.7].forEach((centerZ) => {
        const arch = new THREE.Mesh(archGeo, shared.materials.limestone);
        arch.position.set(-1.86, 3.40, centerZ);
        arch.castShadow = true;
        group.add(arch);

        const key = new THREE.Mesh(keystoneGeo, shared.materials.creamTrim);
        key.position.set(-1.62, 4.82, centerZ);
        group.add(key);
    });

    // Plafond & poutres sous l'arcade (alignés au-dessus du sommet des arches, pierre non étirée)
    const ceiling = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(4.15, 0.26, 8.2)), 4.15, 0.26, 8.2, 4.3),
        shared.materials.limestone
    );
    ceiling.position.set(-3.48, 4.86, -15.9);
    ceiling.castShadow = true;
    ceiling.receiveShadow = true;
    group.add(ceiling);

    for (let bz = -12.6; bz >= -19.2; bz -= 1.65) {
        const beam = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(3.85, 0.14, 0.18)),
            shared.materials.darkWood
        );
        beam.position.set(-3.45, 4.68, bz);
        group.add(beam);
    }

    // Immeuble coloré savoyard posé sur l'arcade
    const upperStory = buildSavoyardHouse({
        w: 7.9,
        h: 7.8,
        d: 4.1,
        facadeColor: 0xE6A186,
        shutterColor: 0x5B7B68,
        litProbability: 0.35,
        hasBalcony: true,
        hasFlowerBoxes: true,
        hasDormer: true,
        seed: 14
    }, shared, disposables, animatedWindows);
    upperStory.rotation.y = Math.PI * 0.5;
    upperStory.position.set(-3.48, 4.95, -15.9);
    group.add(upperStory);

    // Fenêtres savoyardes + volets + jardinières sur le mur pignon sud (+Z) face au promeneur qui approche l'arcade
    const southShutterMat = registerMat(disposables, new THREE.MeshStandardMaterial({
        color: 0x5B7B68,
        roughness: 0.72,
        metalness: 0.04
    }));
    const southWinZ = -11.93;
    [
        { y: 8.68, x: -4.32, lit: false, flowers: true, seed: 81 },
        { y: 8.68, x: -2.64, lit: true, flowers: true, seed: 82 },
        { y: 11.16, x: -4.32, lit: true, flowers: false, seed: 83 },
        { y: 11.16, x: -2.64, lit: false, flowers: true, seed: 84 }
    ].forEach((sw) => {
        const frame = new THREE.Mesh(shared.geos.winFrame, shared.materials.creamTrim);
        frame.position.set(sw.x, sw.y, southWinZ);
        group.add(frame);

        const sill = new THREE.Mesh(shared.geos.winSill, shared.materials.creamTrim);
        sill.position.set(sw.x, sw.y - 0.76, southWinZ + 0.07);
        group.add(sill);

        const pane = new THREE.Mesh(
            shared.geos.winPane,
            sw.lit ? shared.materials.litWindowGlass : shared.materials.skyGlass
        );
        pane.position.set(sw.x, sw.y, southWinZ + 0.053);
        group.add(pane);

        const mullV = new THREE.Mesh(shared.geos.mullionV, shared.materials.whiteWood);
        mullV.position.set(sw.x, sw.y, southWinZ + 0.062);
        group.add(mullV);

        const mullH = new THREE.Mesh(shared.geos.mullionH, shared.materials.whiteWood);
        mullH.position.set(sw.x, sw.y + 0.08, southWinZ + 0.062);
        group.add(mullH);

        const shL = new THREE.Mesh(shared.geos.shutterLeaf, southShutterMat);
        shL.position.set(sw.x - 0.63, sw.y, southWinZ + 0.055);
        shL.rotation.y = 0.14;
        group.add(shL);

        const shR = new THREE.Mesh(shared.geos.shutterLeaf, southShutterMat);
        shR.position.set(sw.x + 0.63, sw.y, southWinZ + 0.055);
        shR.rotation.y = -0.14;
        group.add(shR);

        if (sw.flowers) {
            const fb = buildFlowerBox(0.84, shared, disposables, sw.seed);
            fb.position.set(sw.x, sw.y - 0.72, southWinZ + 0.16);
            group.add(fb);
        }
    });

    return group;
}

function buildStoneBridge(shared, disposables) {
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(-0.80, 0, -25.85);
    bridgeGroup.rotation.y = -0.378;

    const length = 10.4;
    const width = 3.5;

    const bridgeProfile = new THREE.Shape();
    bridgeProfile.moveTo(-length * 0.5, -0.45);
    bridgeProfile.lineTo(-length * 0.5, 1.28);
    const steps = 18;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const lx = -length * 0.5 + t * length;
        const archLift = Math.sin(t * Math.PI) * 0.60;
        bridgeProfile.lineTo(lx, 1.27 + archLift);
    }
    bridgeProfile.lineTo(length * 0.5, -0.45);
    bridgeProfile.lineTo(3.45, -0.45);
    bridgeProfile.absarc(2.05, -0.15, 1.35, 0, Math.PI, false);
    bridgeProfile.lineTo(0.45, -0.45);
    bridgeProfile.lineTo(-0.45, -0.45);
    bridgeProfile.absarc(-2.05, -0.15, 1.35, 0, Math.PI, false);
    bridgeProfile.lineTo(-length * 0.5, -0.45);
    bridgeProfile.closePath();

    const deckGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(bridgeProfile, {
        depth: width,
        bevelEnabled: false,
        curveSegments: 18
    })), 0.235, 0.235);
    deckGeo.rotateY(Math.PI * 0.5);
    deckGeo.translate(-width * 0.5, 0, 0);

    const masonry = new THREE.Mesh(deckGeo, shared.materials.limestone);
    masonry.castShadow = true;
    masonry.receiveShadow = true;
    bridgeGroup.add(masonry);

    // Tablier pavé continu et lisse en dos d'âne (échelle de pavés strictement identique aux quais)
    const cobbleSegs = 24;
    const deckW = width - 0.52;
    const cobbleGeo = registerGeo(disposables, new THREE.PlaneGeometry(deckW, length * 0.99, 1, cobbleSegs));
    cobbleGeo.rotateX(-Math.PI * 0.5);
    const cPos = cobbleGeo.attributes.position;
    const cUv = cobbleGeo.attributes.uv;
    for (let i = 0; i < cPos.count; i++) {
        const lz = cPos.getZ(i);
        const t = THREE.MathUtils.clamp((lz + length * 0.5) / length, 0, 1);
        cPos.setY(i, 1.30 + Math.sin(t * Math.PI) * 0.60);
        cUv.setXY(i, cUv.getX(i) * (deckW / 2.08), t * (length / 2.08));
    }
    cobbleGeo.computeVertexNormals();
    const cobbleDeck = new THREE.Mesh(cobbleGeo, shared.materials.cobbleBridge);
    cobbleDeck.receiveShadow = true;
    bridgeGroup.add(cobbleDeck);

    // Parapets courbes continus en pierre + chaperons lisses (UV pierre à l'échelle réelle, zéro micro-briques)
    const buildContinuousParapet = (height, thickness, yOffset, mat, scaleStoneUV = false) => {
        const shape = new THREE.Shape();
        const segs = 24;
        for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            const lx = -length * 0.495 + t * length * 0.99;
            const ly = 1.27 + Math.sin(t * Math.PI) * 0.60 + yOffset;
            if (i === 0) shape.moveTo(lx, ly);
            else shape.lineTo(lx, ly);
        }
        for (let i = segs; i >= 0; i--) {
            const t = i / segs;
            const lx = -length * 0.495 + t * length * 0.99;
            const ly = 1.27 + Math.sin(t * Math.PI) * 0.60 + yOffset + height;
            shape.lineTo(lx, ly);
        }
        shape.closePath();

        const geo = registerGeo(disposables, new THREE.ExtrudeGeometry(shape, {
            depth: thickness,
            bevelEnabled: false
        }));
        if (scaleStoneUV) scaleGeometryUVs(geo, 0.235, 0.235);
        geo.rotateY(Math.PI * 0.5);
        geo.translate(-thickness * 0.5, 0, 0);
        return new THREE.Mesh(geo, mat);
    };

    [-width * 0.5 + 0.16, width * 0.5 - 0.16].forEach((px, sideIdx) => {
        const wall = buildContinuousParapet(0.74, 0.28, -0.02, shared.materials.limestone, true);
        wall.position.x = px;
        wall.castShadow = true;
        wall.receiveShadow = true;
        bridgeGroup.add(wall);

        const cap = buildContinuousParapet(0.09, 0.36, 0.71, shared.materials.creamTrim);
        cap.position.x = px;
        cap.receiveShadow = true;
        bridgeGroup.add(cap);

        // Jardinières solidement posées SUR le chaperon en pierre du parapet (zéro pot flottant dans le vide)
        [0.24, 0.50, 0.76].forEach((t, idx) => {
            const lz = -length * 0.48 + t * length * 0.96;
            const ly = 1.27 + Math.sin(t * Math.PI) * 0.60 + 0.87;
            const fb = buildFlowerBox(0.92, shared, disposables, idx * 3 + sideIdx * 5 + 2);
            fb.rotation.y = Math.PI * 0.5;
            fb.position.set(px, ly, lz);
            bridgeGroup.add(fb);
        });
    });

    return bridgeGroup;
}

function buildPalaisDeLIsle(shared, disposables) {
    // Fidèle à la photo de référence : proue robuste en calcaire chaud patiné, soubassement à gradin,
    // toiture à deux pans + croupe ajustée sans débord carré, tourelle à corbeaux, flèche & croix ouvragée
    const group = new THREE.Group();
    group.position.set(0.35, 0, -50.8);

    const prowShape = new THREE.Shape();
    prowShape.moveTo(0, 5.85);      // Pointe effilée de la proue côté pont
    prowShape.lineTo(2.95, -1.45);  // Flanc droit élargi (proportions fidèles à la photo 2)
    prowShape.lineTo(2.60, -6.40);  // Poupe droite
    prowShape.lineTo(-2.68, -6.40); // Poupe gauche
    prowShape.lineTo(-2.95, -1.45); // Flanc gauche
    prowShape.closePath();

    // 1. Soubassement en pierre immergé + gradin calcaire au ras de l'eau (UV pierre normalisés)
    const baseGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(prowShape, {
        depth: 1.48,
        bevelEnabled: false
    })), 0.235, 0.235);
    baseGeo.rotateX(Math.PI * 0.5);
    baseGeo.translate(0, 0.96, 0);
    const baseMesh = new THREE.Mesh(baseGeo, shared.materials.limestonePlinth);
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const stepCollarGeo = registerGeo(disposables, new THREE.ExtrudeGeometry(prowShape, {
        depth: 0.20,
        bevelEnabled: false
    }));
    stepCollarGeo.rotateX(Math.PI * 0.5);
    stepCollarGeo.translate(0, 1.08, 0);
    stepCollarGeo.scale(1.015, 1.0, 1.015);
    const stepCollar = new THREE.Mesh(stepCollarGeo, shared.materials.creamTrim);
    group.add(stepCollar);

    // 2. Corps principal en calcaire ocre-crème patiné (UV normalisés à l'échelle de la tourelle)
    const wallGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(prowShape, {
        depth: 5.50,
        bevelEnabled: false
    })), 0.235, 0.235);
    wallGeo.rotateX(Math.PI * 0.5);
    wallGeo.translate(0, 6.55, 0);
    wallGeo.scale(0.95, 1.0, 0.95);
    const wallMesh = new THREE.Mesh(wallGeo, shared.materials.palaisStone);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);

    // Subtils chaînages d'angle affleurants sur l'arête de proue
    for (let q = 0; q < 6; q++) {
        const qy = 1.48 + q * 0.48;
        const quoin = new THREE.Mesh(shared.geos.quoinUnit, shared.materials.limestone);
        quoin.scale.set(q % 2 === 0 ? 0.42 : 0.30, 0.30, 0.34);
        quoin.position.set(0, qy, 5.42);
        group.add(quoin);
    }

    // 3. Toiture sur mesure épousant exactement la proue triangulaire (zéro coin carré qui dépasse !)
    const eaveY = 6.42;
    const ridgeY = 9.75;
    const roofVerts = new Float32Array([
        // Pente avant-gauche (proue -> faîtage avant -> flanc gauche : normale extérieure -X, +Y, +Z)
        0.0, eaveY, 5.95,     0.0, ridgeY, 1.85,   -3.12, eaveY, -1.55,
        // Pente avant-droite (proue -> flanc droit -> faîtage avant : normale extérieure +X, +Y, +Z)
        0.0, eaveY, 5.95,     3.12, eaveY, -1.55,   0.0, ridgeY, 1.85,
        // Pan latéral gauche (normale extérieure -X, +Y)
        -3.12, eaveY, -1.55,  0.0, ridgeY, -5.80,  -2.80, eaveY, -6.55,
        -3.12, eaveY, -1.55,  0.0, ridgeY, 1.85,    0.0, ridgeY, -5.80,
        // Pan latéral droit (normale extérieure +X, +Y)
        3.12, eaveY, -1.55,   0.0, ridgeY, -5.80,   0.0, ridgeY, 1.85,
        3.12, eaveY, -1.55,   2.80, eaveY, -6.55,   0.0, ridgeY, -5.80,
        // Croupe arrière (normale extérieure +Y, -Z)
        -2.80, eaveY, -6.55,  0.0, ridgeY, -5.80,   2.80, eaveY, -6.55
    ]);
    const roofUvs = new Float32Array([
        0.5, 0, 0.35, 1, 0, 0,
        0.5, 0, 1, 0, 0.65, 1,
        0, 0, 1, 1, 1, 0,
        0, 0, 0, 1, 1, 1,
        0, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1,
        0, 0, 0.5, 1, 1, 0
    ]);
    const customRoofGeo = registerGeo(disposables, new THREE.BufferGeometry());
    customRoofGeo.setAttribute('position', new THREE.BufferAttribute(roofVerts, 3));
    customRoofGeo.setAttribute('uv', new THREE.BufferAttribute(roofUvs, 2));
    customRoofGeo.computeVertexNormals();
    const customRoof = new THREE.Mesh(customRoofGeo, shared.materials.roof);
    customRoof.castShadow = true;
    customRoof.receiveShadow = true;
    group.add(customRoof);

    // Tourelle arrière secondaire du Palais de l'Isle
    const backTower = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.95, 1.04, 7.6, 8)),
        shared.materials.palaisStone
    );
    backTower.position.set(-1.55, 4.8, -5.75);
    group.add(backTower);

    const backSpire = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(1.18, 2.75, 8)),
        shared.materials.roof
    );
    backSpire.position.set(-1.55, 9.95, -5.75);
    group.add(backSpire);

    // 4. Tourelle cylindrique en encorbellement sur la proue + 3 corbeaux + flèche conique
    const turretX = 0.0;
    const turretZ = 5.32;

    [
        { rTop: 0.78, rBot: 0.62, y: 4.52, h: 0.28 },
        { rTop: 0.64, rBot: 0.46, y: 4.24, h: 0.28 },
        { rTop: 0.48, rBot: 0.24, y: 3.98, h: 0.28 }
    ].forEach((ring) => {
        const m = new THREE.Mesh(
            registerGeo(disposables, new THREE.CylinderGeometry(ring.rTop, ring.rBot, ring.h, 16)),
            shared.materials.creamTrim
        );
        m.position.set(turretX, ring.y, turretZ);
        group.add(m);
    });

    const turretBody = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.76, 0.75, 3.25, 18)),
        shared.materials.palaisStone
    );
    turretBody.position.set(turretX, 6.28, turretZ);
    turretBody.castShadow = true;
    group.add(turretBody);

    const turretCornice = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.84, 0.78, 0.16, 18)),
        shared.materials.creamTrim
    );
    turretCornice.position.set(turretX, 7.94, turretZ);
    group.add(turretCornice);

    // Deux fenêtres rectangulaires superposées sur la tourelle (photo 2)
    const turretWinFrameGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.36, 0.78, 0.12)), 0.36, 0.78, 0.12, 4.3);
    [5.62, 7.02].forEach((wy) => {
        const tf = new THREE.Mesh(turretWinFrameGeo, shared.materials.limestone);
        tf.position.set(turretX, wy, turretZ + 0.72);
        group.add(tf);

        const tp = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.24, 0.64, 0.14)),
            shared.materials.darkWood
        );
        tp.position.set(turretX, wy, turretZ + 0.73);
        group.add(tp);
    });

    const spire = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.90, 3.45, 18)),
        shared.materials.roof
    );
    spire.position.set(turretX, 9.72, turretZ);
    spire.castShadow = true;
    group.add(spire);

    const spireTip = new THREE.Mesh(
        registerGeo(disposables, new THREE.ConeGeometry(0.10, 0.42, 8)),
        shared.materials.darkIron
    );
    spireTip.position.set(turretX, 11.60, turretZ);
    group.add(spireTip);

    // Croix ouvragée en fer forgé SOLIDEMENT ancrée sur l'arête centrale du faîtage (x = 0.0, y = 9.75)
    const crossX = 0.0;
    const crossZ = 0.45;
    const crossBase = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.08, 0.13, 0.24, 8)),
        shared.materials.darkIron
    );
    crossBase.position.set(crossX, 9.78, crossZ);
    group.add(crossBase);

    const crossVert = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.032, 0.042, 1.96, 6)),
        shared.materials.darkIron
    );
    crossVert.position.set(crossX, 10.48, crossZ); // enracinée de y=9.50 (dans le toit) jusqu'à y=11.46
    group.add(crossVert);

    const crossHoriz = new THREE.Mesh(
        registerGeo(disposables, new THREE.CylinderGeometry(0.028, 0.028, 0.92, 6)),
        shared.materials.darkIron
    );
    crossHoriz.rotation.z = Math.PI * 0.5;
    crossHoriz.position.set(crossX, 10.98, crossZ);
    group.add(crossHoriz);

    // Fenêtres médiévales alignées EXACTEMENT dans le plan des murs inclinés de la proue & des flancs
    const archWinFrameGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.48, 0.96, 0.12)), 0.48, 0.96, 0.12, 4.3);
    const archWinDarkGeo = registerGeo(disposables, new THREE.BoxGeometry(0.34, 0.80, 0.14));
    [
        [-1.40, 4.10, 2.08, -1.187],
        [-2.70, 4.10, -3.40, -Math.PI * 0.5],
        [1.40, 4.10, 2.08, 1.187],
        [2.70, 4.10, -3.40, Math.PI * 0.5]
    ].forEach(([sx, sy, sz, rotY]) => {
        const wf = new THREE.Mesh(archWinFrameGeo, shared.materials.limestone);
        wf.position.set(sx, sy, sz);
        wf.rotation.y = rotY;
        group.add(wf);

        const wd = new THREE.Mesh(archWinDarkGeo, shared.materials.darkGlass);
        wd.position.set(sx, sy, sz);
        wd.rotation.y = rotY;
        group.add(wd);
    });

    return group;
}

/* -------------------------------------------------------------------------
   3. ASSEMBLAGE COMPLET DE LA SCÈNE VIEIL ANNECY
   ------------------------------------------------------------------------- */
export function buildAnnecyWorld(scene, maxAnisotropy, { shadowMapSize = 512 } = {}) {
    const disposables = {
        geometries: [],
        materials: [],
        textures: []
    };

    // Textures procédurales mises en cache (réutilisées sans recréation lors d'un replay)
    const textures = createAnnecyTextures(maxAnisotropy);

    // Géométries partagées pour un haut niveau de détail à coût GPU minimal
    const geos = {
        quoinUnit: registerGeo(disposables, new THREE.BoxGeometry(1, 1, 1)),
        smallCorbel: registerGeo(disposables, new THREE.BoxGeometry(0.11, 0.16, 0.32)),
        balconyPost: registerGeo(disposables, new THREE.CylinderGeometry(0.013, 0.013, 0.72, 6)),
        railRing: registerGeo(disposables, new THREE.TorusGeometry(0.055, 0.011, 5, 10)),
        awningArm: registerGeo(disposables, new THREE.CylinderGeometry(0.015, 0.015, 1.05, 5)),
        groundArchFrame: registerGeo(disposables, new THREE.BoxGeometry(1.18, 2.04, 0.14)),
        groundDoorLeaf: registerGeo(disposables, new THREE.BoxGeometry(0.96, 1.92, 0.12)),
        rafterTail: registerGeo(disposables, new THREE.BoxGeometry(0.11, 0.13, 0.56)),
        chimneyBody: applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.68, 1.55, 0.62)), 0.68, 1.55, 0.62, 4.3),
        chimneyPot: registerGeo(disposables, new THREE.CylinderGeometry(0.08, 0.10, 0.34, 8)),
        dormerBody: registerGeo(disposables, new THREE.BoxGeometry(1.12, 1.18, 0.90)),
        dormerPane: registerGeo(disposables, new THREE.PlaneGeometry(0.64, 0.74)),
        dormerRoof: registerGeo(disposables, new THREE.ConeGeometry(0.98, 0.72, 4)),
        winFrame: registerGeo(disposables, new THREE.BoxGeometry(0.98, 1.54, 0.10)),
        winSill: registerGeo(disposables, new THREE.BoxGeometry(1.08, 0.10, 0.18)),
        winPane: registerGeo(disposables, new THREE.PlaneGeometry(0.80, 1.36)),
        mullionV: registerGeo(disposables, new THREE.BoxGeometry(0.04, 1.36, 0.03)),
        mullionH: registerGeo(disposables, new THREE.BoxGeometry(0.80, 0.04, 0.03)),
        shutterLeaf: registerGeo(disposables, new THREE.BoxGeometry(0.36, 1.38, 0.055)),
        leafTuft: registerGeo(disposables, new THREE.DodecahedronGeometry(0.11, 0)),
        bloomTiny: registerGeo(disposables, new THREE.DodecahedronGeometry(0.052, 0)),
        treeCanopyCluster: registerGeo(disposables, new THREE.IcosahedronGeometry(1.0, 1)),
        bikeTire: registerGeo(disposables, new THREE.TorusGeometry(0.32, 0.030, 8, 20)),
        bikeRim: registerGeo(disposables, new THREE.TorusGeometry(0.29, 0.012, 6, 18)),
        bikeSpoke: registerGeo(disposables, new THREE.CylinderGeometry(0.004, 0.004, 0.56, 4)),
        waterWake: registerGeo(disposables, new THREE.RingGeometry(0.30, 0.39, 18)),
        waterWakeSmall: registerGeo(disposables, new THREE.RingGeometry(0.18, 0.24, 14))
    };

    const animatedWindows = [];

    const shared = {
        textures,
        geos,
        materials: {
            cobble: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.cobbleColor,
                bumpMap: textures.cobbleBump,
                bumpScale: 0.04,
                roughness: 0.64,
                metalness: 0.05
            })),
            cobbleBridge: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.cobbleBridgeColor,
                bumpMap: textures.cobbleBridgeBump,
                bumpScale: 0.04,
                roughness: 0.64,
                metalness: 0.05
            })),
            limestone: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xDDD0BA,
                map: textures.limestone,
                bumpMap: textures.limestoneBump,
                bumpScale: 0.03,
                roughness: 0.86,
                metalness: 0.02
            })),
            palaisStone: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xD8BE9B,
                map: textures.limestone,
                bumpMap: textures.limestoneBump,
                bumpScale: 0.038,
                roughness: 0.84,
                metalness: 0.02
            })),
            limestonePlinth: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xA89B87,
                map: textures.limestone,
                bumpMap: textures.limestoneBump,
                bumpScale: 0.035,
                roughness: 0.90,
                metalness: 0.02
            })),
            roof: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.roofTiles,
                roughness: 0.84,
                metalness: 0.04
            })),
            oakWood: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.oakWood,
                roughness: 0.66,
                metalness: 0.05
            })),
            darkWood: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x3D2415,
                roughness: 0.74,
                metalness: 0.04
            })),
            whiteWood: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xF0EADF,
                roughness: 0.68,
                metalness: 0.02
            })),
            warmPlasterInterior: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xBBA48B,
                map: textures.plaster,
                roughness: 0.90,
                metalness: 0.02
            })),
            ochreHouse: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xD89B54,
                map: textures.plaster,
                roughness: 0.85,
                metalness: 0.02
            })),
            creamTrim: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xE2D7C3,
                roughness: 0.78,
                metalness: 0.02
            })),
            skyGlass: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFFFFFF,
                map: textures.windowGlassDay,
                roughness: 0.28,
                metalness: 0.14
            })),
            litWindowGlass: (() => {
                const mat = registerMat(disposables, new THREE.MeshStandardMaterial({
                    color: 0xFFFFFF,
                    map: textures.windowGlassWarm,
                    emissive: new THREE.Color(0xFFC878),
                    emissiveMap: textures.windowGlassWarm,
                    emissiveIntensity: 0.95,
                    roughness: 0.24,
                    metalness: 0.12
                }));
                animatedWindows.push(mat);
                return mat;
            })(),
            groundDoorMat: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFFFFFF,
                map: textures.groundDoorWood,
                roughness: 0.62,
                metalness: 0.06
            })),
            darkGlass: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFFFFFF,
                map: textures.windowGlassDay,
                roughness: 0.26,
                metalness: 0.14
            })),
            dawnWindowGlass: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xF29EC2,
                emissive: new THREE.Color(0xF59BC4),
                emissiveIntensity: 1.55,
                roughness: 0.18
            })),
            indoorCandleGlow: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFFE0A4,
                emissive: new THREE.Color(0xFFB352),
                emissiveIntensity: 2.1,
                roughness: 0.28
            })),
            underDoorLight: registerMat(disposables, new THREE.MeshBasicMaterial({
                map: textures.underDoorGlow,
                transparent: true,
                opacity: 0.36,
                depthWrite: false
            })),
            darkIron: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x272D32,
                roughness: 0.40,
                metalness: 0.72
            })),
            chromeMetal: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xC8CFD4,
                roughness: 0.24,
                metalness: 0.86
            })),
            annecyGreenIron: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x285649,
                roughness: 0.44,
                metalness: 0.48
            })),
            brass: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xE2BA66,
                roughness: 0.22,
                metalness: 0.88
            })),
            leather: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x623B24,
                roughness: 0.70,
                metalness: 0.05
            })),
            darkRubber: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x1D2024,
                roughness: 0.84,
                metalness: 0.05
            })),
            terracottaPot: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xB45C3E,
                roughness: 0.86,
                metalness: 0.02
            })),
            foliageLight: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x5B9449,
                roughness: 0.78,
                metalness: 0.02
            })),
            foliageMid: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x3F7A42,
                roughness: 0.82,
                metalness: 0.02
            })),
            foliageDark: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x2B5B34,
                roughness: 0.86,
                metalness: 0.02
            })),
            swanWhite: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFDFBF6,
                roughness: 0.44,
                metalness: 0.04
            })),
            duckBody: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x78634F,
                roughness: 0.72,
                metalness: 0.02
            })),
            duckDrakeBody: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xB8B0A4,
                roughness: 0.68,
                metalness: 0.03
            })),
            duckDrakeBreast: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x7A3D28,
                roughness: 0.70,
                metalness: 0.04
            })),
            duckDrakeWing: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x7A6C5C,
                roughness: 0.74,
                metalness: 0.03
            })),
            duckHenBody: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x9A7852,
                roughness: 0.76,
                metalness: 0.02
            })),
            duckHenWing: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x6F5135,
                roughness: 0.78,
                metalness: 0.02
            })),
            ducklingDown: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xDFB452,
                roughness: 0.85,
                metalness: 0.01
            })),
            duckHead: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x156B4E,
                roughness: 0.34,
                metalness: 0.24
            })),
            duckSpeculumBlue: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x2654A8,
                roughness: 0.32,
                metalness: 0.28
            })),
            duckTailDark: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x2B2825,
                roughness: 0.62,
                metalness: 0.08
            })),
            duckBillYellow: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xEAB938,
                roughness: 0.44,
                metalness: 0.05
            })),
            duckBillDark: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x3D3228,
                roughness: 0.56,
                metalness: 0.04
            })),
            duckEye: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x111214,
                roughness: 0.10,
                metalness: 0.15
            })),
            beakOrange: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xEE8A2B,
                roughness: 0.52,
                metalness: 0.04
            })),
            waterWake: registerMat(disposables, new THREE.MeshBasicMaterial({
                color: 0xEAF6FA,
                transparent: true,
                opacity: 0.32,
                depthWrite: false
            })),
            duckWakeMat: registerMat(disposables, new THREE.MeshBasicMaterial({
                map: textures.duckWake,
                transparent: true,
                opacity: 0.62,
                depthWrite: false
            })),
            restoWoodGreen: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x264436,
                roughness: 0.62,
                metalness: 0.05
            })),
            restoBurgundy: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x8A2D32,
                roughness: 0.80,
                metalness: 0.02
            })),
            restoInteriorWall: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xE6C392,
                emissive: new THREE.Color(0xA45C28),
                emissiveIntensity: 0.52,
                roughness: 0.86,
                metalness: 0.02
            })),
            restoWarmLamp: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFFF0C6,
                emissive: new THREE.Color(0xFFB452),
                emissiveIntensity: 2.35,
                roughness: 0.24
            })),
            restoWindowGlass: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xFFE8C4,
                transparent: true,
                opacity: 0.20,
                roughness: 0.12,
                metalness: 0.18,
                depthWrite: false
            })),
            restoBottleGreen: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0x234D2E,
                roughness: 0.22,
                metalness: 0.12
            })),
            ginghamCloth: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.ginghamCloth,
                roughness: 0.82,
                metalness: 0.02
            })),
            restoSignMat: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.restaurantSign,
                emissive: new THREE.Color(0xFFE0A4),
                emissiveMap: textures.restaurantSign,
                emissiveIntensity: 0.28,
                roughness: 0.54,
                metalness: 0.06
            })),
            restoMenuMat: registerMat(disposables, new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: textures.restaurantMenu,
                emissive: new THREE.Color(0xFFE6C0),
                emissiveMap: textures.restaurantMenu,
                emissiveIntensity: 0.18,
                roughness: 0.72,
                metalness: 0.02
            }))
        },
        flowerMaterials: [
            registerMat(disposables, new THREE.MeshStandardMaterial({ color: 0xDF3446, roughness: 0.62 })),
            registerMat(disposables, new THREE.MeshStandardMaterial({ color: 0xF57CA8, roughness: 0.62 })),
            registerMat(disposables, new THREE.MeshStandardMaterial({ color: 0xF8C63D, roughness: 0.62 })),
            registerMat(disposables, new THREE.MeshStandardMaterial({ color: 0xFFF7EC, roughness: 0.62 })),
            registerMat(disposables, new THREE.MeshStandardMaterial({ color: 0xEE6642, roughness: 0.62 }))
        ]
    };

    // 1. Dôme céleste matinal lumineux (suit la caméra, jamais clippé ni noir)
    const skyMat = registerMat(disposables, createMorningSkyMaterial());
    const skyDome = new THREE.Mesh(
        registerGeo(disposables, new THREE.SphereGeometry(340, 32, 20)),
        skyMat
    );
    skyDome.frustumCulled = false;
    scene.add(skyDome);

    // 2. Eau émeraude-turquoise du Thiou & ouverture sur le lac d'Annecy
    const waterMat = registerMat(disposables, createCanalWaterMaterial());
    const waterMesh = new THREE.Mesh(
        registerGeo(disposables, new THREE.PlaneGeometry(240, 220)),
        waterMat
    );
    waterMesh.rotation.x = -Math.PI * 0.5;
    waterMesh.position.set(0, 0, -82);
    scene.add(waterMesh);

    // 3. Quais pavés continus rive gauche & rive droite + terrasse panoramique complète face au Palais
    //    (UV monde à l'échelle réelle sur chaque quai & mur en pierre : zéro pavé ni brique étirés)
    const leftQuay = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(4.2, 1.8, 33.0)),
        shared.materials.cobble
    );
    leftQuay.position.set(-3.45, 0.35, -5.3);
    leftQuay.receiveShadow = true;
    scene.add(leftQuay);

    const quayWallL = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.46, 1.88, 33.2)), 0.46, 1.88, 33.2, 4.3),
        shared.materials.limestonePlinth
    );
    quayWallL.position.set(-1.35, 0.34, -5.3);
    scene.add(quayWallL);

    const quayCopingL = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.54, 0.11, 33.2)),
        shared.materials.creamTrim
    );
    quayCopingL.position.set(-1.35, 1.29, -5.3);
    scene.add(quayCopingL);

    // Prolongement continu du quai rive gauche derrière le pont & le Palais de l'Isle (z=-21.6 -> -92)
    // Ancrage solide de toutes les maisons rive gauche (pavés & pierre à l'échelle réelle)
    const leftQuayFar = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(16.0, 1.85, 70.6)), 16.0, 1.85, 70.6, 2.08),
        shared.materials.cobbleBridge
    );
    leftQuayFar.position.set(-12.65, 0.325, -56.9);
    leftQuayFar.receiveShadow = true;
    scene.add(leftQuayFar);

    const quayWallLFar = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.46, 1.92, 69.0)), 0.46, 1.92, 69.0, 4.3),
        shared.materials.limestonePlinth
    );
    quayWallLFar.position.set(-4.65, 0.32, -57.7);
    scene.add(quayWallLFar);

    const quayCopingLFar = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.54, 0.11, 69.0)),
        shared.materials.creamTrim
    );
    quayCopingLFar.position.set(-4.65, 1.29, -57.7);
    scene.add(quayCopingLFar);

    // Terrasse panoramique de fin de pont (pavés avec bumpMap à l'échelle des quais + murets pierre normalisés)
    const lookoutTerrace = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(4.2, 1.84, 4.4)), 4.2, 1.84, 4.4, 2.08),
        shared.materials.cobbleBridge
    );
    lookoutTerrace.position.set(1.25, 0.40, -31.9);
    lookoutTerrace.receiveShadow = true;
    scene.add(lookoutTerrace);

    const lookoutCurbFront = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(4.38, 1.88, 0.38)), 4.38, 1.88, 0.38, 4.3),
        shared.materials.limestonePlinth
    );
    lookoutCurbFront.position.set(1.25, 0.39, -34.02);
    scene.add(lookoutCurbFront);

    const lookoutCapFront = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(4.46, 0.10, 0.44)),
        shared.materials.creamTrim
    );
    lookoutCapFront.position.set(1.25, 1.35, -34.02);
    scene.add(lookoutCapFront);

    const sideCurbGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.36, 1.88, 4.38)), 0.36, 1.88, 4.38, 4.3);
    const sideCapGeo = registerGeo(disposables, new THREE.BoxGeometry(0.42, 0.10, 4.46));
    [-0.78, 3.28].forEach((sx) => {
        const sc = new THREE.Mesh(sideCurbGeo, shared.materials.limestonePlinth);
        sc.position.set(sx, 0.39, -32.0);
        scene.add(sc);

        const sp = new THREE.Mesh(sideCapGeo, shared.materials.creamTrim);
        sp.position.set(sx, 1.35, -32.0);
        scene.add(sp);
    });

    // Garde-corps d'Annecy en fer forgé (avec bande d'anneaux décoratifs comme sur photo 2)
    const buildRailingSegment = (x, y, z, len, rotY = 0, seed = 1, withFlowers = true, skipFlowerZRange = null) => {
        const rg = new THREE.Group();
        rg.position.set(x, y, z);
        rg.rotation.y = rotY;

        const barTop = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.052, 0.048, len)),
            shared.materials.annecyGreenIron
        );
        barTop.position.y = 0.88;
        rg.add(barTop);

        const barSub = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.032, 0.030, len)),
            shared.materials.annecyGreenIron
        );
        barSub.position.y = 0.72;
        rg.add(barSub);

        const barLow = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(0.032, 0.030, len)),
            shared.materials.annecyGreenIron
        );
        barLow.position.y = 0.14;
        rg.add(barLow);

        const postGeo = registerGeo(disposables, new THREE.CylinderGeometry(0.018, 0.018, 0.88, 6));
        const posts = Math.max(4, Math.floor(len * 2.1));
        for (let i = 0; i <= posts; i++) {
            const pz = -len * 0.5 + (i / posts) * len;
            const p = new THREE.Mesh(postGeo, shared.materials.annecyGreenIron);
            p.position.set(0, 0.44, pz);
            rg.add(p);

            if (i < posts) {
                const ring = new THREE.Mesh(shared.geos.railRing, shared.materials.annecyGreenIron);
                ring.rotation.y = Math.PI * 0.5;
                ring.position.set(0, 0.80, pz + len / (posts * 2));
                rg.add(ring);
            }
        }

        if (withFlowers) {
            const fbCount = Math.max(2, Math.floor(len / 2.2));
            for (let i = 0; i < fbCount; i++) {
                const localZ = -len * 0.38 + (i / Math.max(1, fbCount - 1)) * len * 0.76;
                const worldZ = z + localZ;
                if (skipFlowerZRange && worldZ >= skipFlowerZRange[0] && worldZ <= skipFlowerZRange[1]) {
                    continue;
                }
                const fb = buildFlowerBox(0.94, shared, disposables, seed + i * 3);
                fb.rotation.y = Math.PI * 0.5;
                fb.position.set(0.08, 0.86, localZ);
                rg.add(fb);
            }
        }
        return rg;
    };

    // Garde-corps rive gauche prolongé devant la porte de sortie (fenêtre dégagée z=4.4..6.6 pour admirer l'eau & les canards)
    scene.add(buildRailingSegment(-1.42, 1.30, -0.8, 21.4, 0, 3, true, [4.35, 6.65]));
    scene.add(buildRailingSegment(-4.68, 1.30, -40.2, 34.6, 0, 7));
    scene.add(buildRailingSegment(1.25, 1.35, -33.92, 4.1, Math.PI * 0.5, 9));
    scene.add(buildRailingSegment(-0.76, 1.35, -32.2, 3.4, 0, 15, false));
    scene.add(buildRailingSegment(3.26, 1.35, -32.2, 3.4, 0, 17, false));
    scene.add(buildRailingSegment(5.46, 1.30, -22.2, 70.6, 0, 11));

    // Quai rive droite continu du sud jusqu'au bout du quartier en perspective (z=+15.5 -> -92)
    const rightQuay = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(17.5, 1.85, 107.6)), 17.5, 1.85, 107.6, 2.08),
        shared.materials.cobbleBridge
    );
    rightQuay.position.set(14.3, 0.325, -38.4);
    rightQuay.receiveShadow = true;
    scene.add(rightQuay);

    const quayWallR = new THREE.Mesh(
        applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(0.46, 1.92, 107.6)), 0.46, 1.92, 107.6, 4.3),
        shared.materials.limestonePlinth
    );
    quayWallR.position.set(5.55, 0.32, -38.4);
    scene.add(quayWallR);

    const quayCopingR = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(0.54, 0.11, 107.6)),
        shared.materials.creamTrim
    );
    quayCopingR.position.set(5.55, 1.29, -38.4);
    scene.add(quayCopingR);

    // Arbres / feuillages organiques multi-branches ancrés sur les quais + lisière lacustre au loin
    [
        { x: 5.95, z: -13.8, lean: -1, scale: 1.05, seed: 2 },
        { x: 5.95, z: -34.2, lean: -1, scale: 1.18, seed: 5 },
        { x: -4.95, z: -29.8, lean: 1, scale: 1.02, seed: 8 },
        { x: -5.25, z: -89.5, lean: 1, scale: 1.35, seed: 12 },
        { x: 6.45, z: -89.8, lean: -1, scale: 1.40, seed: 15 }
    ].forEach((tr) => {
        const tree = buildOrganicTree(shared, disposables, {
            leanDir: tr.lean,
            scale: tr.scale,
            seed: tr.seed
        });
        tree.position.set(tr.x, 1.25, tr.z);
        scene.add(tree);
    });

    // 4. Maison de départ & vieille porte ouvrante orientée vers le canal (+X à z=5.50)
    const { group: cottageGroup, doorPivot } = buildCottageInterior(shared, disposables, animatedWindows);
    scene.add(cottageGroup);

    // 5. Maisons savoyardes colorées — rive gauche & rive droite (serrées sans fente vide)
    const leftFrontSpecs = [
        { z: 9.8, w: 4.8, h: 10.4, d: 4.6, facadeColor: 0xE5AB63, shutterColor: 0x567867, litProbability: 0.45, seed: 1 },
        { z: 0.6, w: 5.9, h: 11.2, d: 4.6, facadeColor: 0xF2C572, shutterColor: 0x4A6F62, litProbability: 0.5, awningColor: 0xC65B43, hasDormer: true, seed: 2 },
        { z: -5.5, w: 7.0, h: 12.0, d: 4.7, facadeColor: 0xF1BBB2, shutterColor: 0x8F4B43, litProbability: 0.45, awningColor: 0x2F6B60, seed: 5 },
        { z: -10.6, w: 3.6, h: 10.2, d: 4.4, facadeColor: 0x97C19E, shutterColor: 0xEFE4D2, litProbability: 0.4, seed: 7 }
    ];
    leftFrontSpecs.forEach((sp) => {
        const house = buildSavoyardHouse(sp, shared, disposables, animatedWindows);
        house.rotation.y = Math.PI * 0.5;
        house.position.set(-7.6, 1.25, sp.z);
        scene.add(house);
    });

    // Rive gauche de la sortie d'arcade jusqu'au Pont Perrière (comble le vide après l'arcade, ancrée sur quai y=1.25)
    const leftFarSpecs = [
        { z: -23.1, w: 6.8, h: 10.8, d: 4.9, facadeColor: 0xF2E4C8, shutterColor: 0x47687B, litProbability: 0.35, awningColor: 0xB84B3C, seed: 9 },
        { z: -29.0, w: 5.8, h: 12.0, d: 4.8, facadeColor: 0x96BF9D, shutterColor: 0xEFE4D2, litProbability: 0.30, hasDormer: true, seed: 10 },
        { z: -35.0, w: 6.9, h: 11.5, d: 5.0, facadeColor: 0xE2A35C, shutterColor: 0x3D5E72, litProbability: 0.35, awningColor: 0xD49A3A, hasDormer: true, seed: 11 },
        { z: -42.1, w: 7.8, h: 12.4, d: 5.2, facadeColor: 0xF0BDB4, shutterColor: 0x587966, litProbability: 0.30, awningColor: 0xB84B3C, seed: 13 },
        { z: -49.6, w: 7.7, h: 11.2, d: 5.0, facadeColor: 0xF1C571, shutterColor: 0x8E4A3E, litProbability: 0.25, hasDormer: true, seed: 17 },
        { z: -56.2, w: 6.2, h: 10.7, d: 4.9, facadeColor: 0xE8A18E, shutterColor: 0x4B6B5A, litProbability: 0.20, seed: 18 },
        { z: -62.2, w: 6.4, h: 11.4, d: 4.8, facadeColor: 0xE4AC62, shutterColor: 0x46687A, litProbability: 0.15, hasDormer: true, seed: 19 }
    ];
    leftFarSpecs.forEach((sp) => {
        const house = buildSavoyardHouse(sp, shared, disposables, animatedWindows);
        house.rotation.y = Math.PI * 0.5;
        house.position.set(-7.6, 1.25, sp.z);
        scene.add(house);
    });

    // Rive droite continue du sud (face à la porte d'entrée !) jusqu'après le Pont Perrière
    const rightSpecs = [
        { z: 11.9, w: 7.2, h: 10.8, d: 5.0, facadeColor: 0xF1C572, shutterColor: 0x4B6B5A, litProbability: 0.45, awningColor: 0xB84B3C, seed: 20 },
        { z: 4.5, w: 8.0, h: 11.4, d: 5.0, facadeColor: 0xEBA793, shutterColor: 0x557564, litProbability: 0.55, awningColor: 0x2C6B5F, hasDormer: true, seed: 21 },
        { z: -3.3, w: 8.0, h: 10.6, d: 5.0, facadeColor: 0xF3E8D4, shutterColor: 0x4A6D80, litProbability: 0.45, hasDormer: true, seed: 22 },
        { z: -11.1, w: 8.0, h: 12.5, d: 5.2, facadeColor: 0xF0C36E, shutterColor: 0x7A473E, litProbability: 0.4, awningColor: 0xC45940, seed: 23 },
        { z: -18.7, w: 7.6, h: 11.0, d: 5.0, facadeColor: 0x97C19E, shutterColor: 0xF2E8D8, litProbability: 0.35, seed: 24 },
        { z: -26.5, w: 8.4, h: 12.2, d: 5.2, facadeColor: 0xE2A45E, shutterColor: 0x4E6E64, litProbability: 0.3, awningColor: 0xD9A243, hasDormer: true, seed: 25 },
        { z: -34.7, w: 8.4, h: 11.2, d: 5.0, facadeColor: 0xF0BDB4, shutterColor: 0x5A7C8C, litProbability: 0.3, awningColor: 0x2B6A62, seed: 26 },
        { z: -42.9, w: 8.4, h: 12.6, d: 5.2, facadeColor: 0xF2C672, shutterColor: 0x8C4D43, litProbability: 0.25, hasDormer: true, seed: 27 },
        { z: -50.8, w: 7.8, h: 10.8, d: 5.0, facadeColor: 0xEAA692, shutterColor: 0x4B6B5A, litProbability: 0.2, seed: 28 },
        { z: -56.9, w: 5.0, h: 11.6, d: 4.8, facadeColor: 0x96BF9E, shutterColor: 0xEFE4D2, litProbability: 0.2, hasDormer: true, seed: 29 },
        { z: -62.4, w: 6.4, h: 11.2, d: 4.8, facadeColor: 0xF0B9AF, shutterColor: 0x587966, litProbability: 0.15, seed: 30 }
    ];
    rightSpecs.forEach((sp) => {
        const house = buildSavoyardHouse(sp, shared, disposables, animatedWindows);
        house.rotation.y = -Math.PI * 0.5;
        house.position.set(9.8, 1.25, sp.z);
        scene.add(house);
    });

    // 5b. Maisons du Vieil Annecy qui s'éloignent en perspective derrière le Palais de l'Isle
    //     (gauche & droite du canal + 2e rideau de toitures savoyardes pour combler tout vide)
    const distantCanalLeft = [
        { x: -7.5, z: -68.2, w: 6.2, h: 10.4, d: 4.6, facadeColor: 0xEBB6AD, shutterColor: 0x557564, gableSide: -1, seed: 41 },
        { x: -7.4, z: -73.8, w: 5.6, h: 9.8, d: 4.5, facadeColor: 0xEFE2CC, shutterColor: 0x486A7D, gableSide: -1, seed: 42 },
        { x: -7.3, z: -78.9, w: 5.2, h: 9.0, d: 4.4, facadeColor: 0x98BE9E, shutterColor: 0xEFE4D2, gableSide: -1, seed: 43 },
        { x: -7.2, z: -83.6, w: 4.8, h: 8.2, d: 4.2, facadeColor: 0xEBC06F, shutterColor: 0x8A4A3E, gableSide: -1, seed: 44 },
        { x: -7.1, z: -87.8, w: 4.4, h: 7.4, d: 4.0, facadeColor: 0xE39F8B, shutterColor: 0x4B6B5A, gableSide: -1, seed: 45 }
    ];
    distantCanalLeft.forEach((sp) => {
        const house = buildDistantSavoyardHouse(sp, shared, disposables);
        house.rotation.y = Math.PI * 0.5;
        house.position.set(sp.x, 1.25, sp.z);
        scene.add(house);
    });

    const distantCanalRight = [
        { x: 9.7, z: -68.4, w: 6.2, h: 10.4, d: 4.6, facadeColor: 0xE3A65E, shutterColor: 0x4C6D62, gableSide: 1, seed: 51 },
        { x: 9.6, z: -74.0, w: 5.6, h: 9.6, d: 4.5, facadeColor: 0xF0C674, shutterColor: 0x8C4D43, gableSide: 1, seed: 52 },
        { x: 9.5, z: -79.1, w: 5.2, h: 8.8, d: 4.4, facadeColor: 0xEFE3CE, shutterColor: 0x4A6D80, gableSide: 1, seed: 53 },
        { x: 9.4, z: -83.8, w: 4.8, h: 8.0, d: 4.2, facadeColor: 0xE6A08C, shutterColor: 0x557564, gableSide: 1, seed: 54 },
        { x: 9.3, z: -88.0, w: 4.4, h: 7.2, d: 4.0, facadeColor: 0x96BD9D, shutterColor: 0xEFE4D2, gableSide: 1, seed: 55 }
    ];
    distantCanalRight.forEach((sp) => {
        const house = buildDistantSavoyardHouse(sp, shared, disposables);
        house.rotation.y = -Math.PI * 0.5;
        house.position.set(sp.x, 1.25, sp.z);
        scene.add(house);
    });

    // Second rideau de maisons & toits de la vieille ville en arrière-plan gauche et droite
    // (comble parfaitement l'arrière-plan latéral sur portrait comme sur écran large)
    const distantQuarterSpecs = [
        // Flanc gauche (2e rang + 3e rang extérieur)
        { x: -12.6, z: -59.5, w: 6.6, h: 12.2, d: 5.0, rotY: 0.24, facadeColor: 0xE8A78D, shutterColor: 0x567867, seed: 61 },
        { x: -13.0, z: -66.5, w: 6.4, h: 11.4, d: 4.8, rotY: 0.20, facadeColor: 0xF1C572, shutterColor: 0x4A6D80, seed: 62 },
        { x: -13.2, z: -73.0, w: 6.0, h: 10.4, d: 4.6, rotY: 0.16, facadeColor: 0xEFE3CE, shutterColor: 0x8C4D43, seed: 63 },
        { x: -13.4, z: -79.2, w: 5.6, h: 9.4, d: 4.4, rotY: 0.12, facadeColor: 0xF0BDB4, shutterColor: 0x587966, seed: 64 },
        { x: -13.6, z: -84.8, w: 5.2, h: 8.2, d: 4.2, rotY: 0.10, facadeColor: 0x97C19E, shutterColor: 0xEFE4D2, seed: 65 },
        { x: -18.8, z: -64.0, w: 7.4, h: 11.8, d: 5.0, rotY: 0.18, facadeColor: 0xE3A65E, shutterColor: 0x4B6B5A, seed: 66 },
        { x: -19.2, z: -72.5, w: 7.0, h: 10.6, d: 4.8, rotY: 0.14, facadeColor: 0xEBB5AC, shutterColor: 0x4A6D80, seed: 67 },
        { x: -19.5, z: -80.5, w: 6.6, h: 9.2, d: 4.6, rotY: 0.10, facadeColor: 0xF2E5CF, shutterColor: 0x7A473E, seed: 68 },
        { x: -19.8, z: -87.5, w: 6.0, h: 8.0, d: 4.4, rotY: 0.08, facadeColor: 0xE6A18C, shutterColor: 0x557564, seed: 69 },

        // Flanc droit (2e rang + 3e rang extérieur)
        { x: 14.8, z: -59.8, w: 6.6, h: 12.0, d: 5.0, rotY: -0.24, facadeColor: 0xE4AC62, shutterColor: 0x4E6E64, seed: 71 },
        { x: 15.2, z: -66.8, w: 6.4, h: 11.2, d: 4.8, rotY: -0.20, facadeColor: 0xF0BDB4, shutterColor: 0x5A7C8C, seed: 72 },
        { x: 15.5, z: -73.2, w: 6.0, h: 10.2, d: 4.6, rotY: -0.16, facadeColor: 0xF1C571, shutterColor: 0x8E4A3E, seed: 73 },
        { x: 15.8, z: -79.4, w: 5.6, h: 9.2, d: 4.4, rotY: -0.12, facadeColor: 0xEFE3CE, shutterColor: 0x4B6B5A, seed: 74 },
        { x: 16.0, z: -85.0, w: 5.2, h: 8.0, d: 4.2, rotY: -0.10, facadeColor: 0xE8A18E, shutterColor: 0x557564, seed: 75 },
        { x: 21.0, z: -64.2, w: 7.4, h: 11.6, d: 5.0, rotY: -0.18, facadeColor: 0x97C19E, shutterColor: 0xEFE4D2, seed: 76 },
        { x: 21.4, z: -72.6, w: 7.0, h: 10.4, d: 4.8, rotY: -0.14, facadeColor: 0xE2A45E, shutterColor: 0x4A6D80, seed: 77 },
        { x: 21.7, z: -80.6, w: 6.6, h: 9.0, d: 4.6, rotY: -0.10, facadeColor: 0xF0BDB4, shutterColor: 0x7A473E, seed: 78 },
        { x: 22.0, z: -87.6, w: 6.0, h: 7.8, d: 4.4, rotY: -0.08, facadeColor: 0xF1C572, shutterColor: 0x4B6B5A, seed: 79 }
    ];
    distantQuarterSpecs.forEach((sp) => {
        const house = buildDistantSavoyardHouse(sp, shared, disposables);
        house.rotation.y = sp.rotY;
        house.position.set(sp.x, 1.25, sp.z);
        scene.add(house);
    });

    // 6. Arcade voûtée + Pont de pierre + Palais de l'Isle + Pont Perrière à 3 arches (calé entre les 2 quais)
    scene.add(buildVaultedArcade(shared, disposables, animatedWindows));
    scene.add(buildStoneBridge(shared, disposables));
    scene.add(buildPalaisDeLIsle(shared, disposables));

    const bgBridgeShape = new THREE.Shape();
    bgBridgeShape.moveTo(-6.2, -0.4);
    bgBridgeShape.lineTo(-6.2, 1.95);
    bgBridgeShape.lineTo(6.2, 1.95);
    bgBridgeShape.lineTo(6.2, -0.4);
    bgBridgeShape.lineTo(4.68, -0.4);
    bgBridgeShape.absarc(3.30, 0.15, 1.38, 0, Math.PI, false);
    bgBridgeShape.lineTo(1.38, -0.4);
    bgBridgeShape.absarc(0.0, 0.15, 1.38, 0, Math.PI, false);
    bgBridgeShape.lineTo(-1.92, -0.4);
    bgBridgeShape.absarc(-3.30, 0.15, 1.38, 0, Math.PI, false);
    bgBridgeShape.lineTo(-6.2, -0.4);
    bgBridgeShape.closePath();

    const bgBridgeGeo = scaleGeometryUVs(registerGeo(disposables, new THREE.ExtrudeGeometry(bgBridgeShape, {
        depth: 2.2,
        bevelEnabled: false,
        curveSegments: 16
    })), 0.235, 0.235);
    const bgBridge = new THREE.Mesh(bgBridgeGeo, shared.materials.limestone);
    bgBridge.position.set(0.45, 0, -59.5);
    scene.add(bgBridge);

    const bgBridgeCap = new THREE.Mesh(
        registerGeo(disposables, new THREE.BoxGeometry(12.6, 0.14, 2.38)),
        shared.materials.creamTrim
    );
    bgBridgeCap.position.set(0.45, 2.02, -58.4);
    scene.add(bgBridgeCap);

    // Parapets en pierre + jardinières & 2 lanternes sur le Pont Perrière (cohérent avec photo 1)
    const bgParapetWallGeo = applyBoxWorldUVs(registerGeo(disposables, new THREE.BoxGeometry(11.4, 0.66, 0.24)), 11.4, 0.66, 0.24, 4.3);
    [-57.32, -59.48].forEach((pz, pIdx) => {
        const pWall = new THREE.Mesh(bgParapetWallGeo, shared.materials.limestone);
        pWall.position.set(0.45, 2.38, pz);
        scene.add(pWall);

        const pCap = new THREE.Mesh(
            registerGeo(disposables, new THREE.BoxGeometry(11.5, 0.09, 0.32)),
            shared.materials.creamTrim
        );
        pCap.position.set(0.45, 2.74, pz);
        scene.add(pCap);

        if (pIdx === 0) {
            [-3.3, 0.0, 3.3].forEach((fx, fIdx) => {
                const fb = buildFlowerBox(1.05, shared, disposables, 31 + fIdx * 4);
                fb.position.set(0.45 + fx, 2.82, pz + 0.14);
                scene.add(fb);
            });
        }
    });

    [-4.35, 5.25].forEach((lx) => {
        const bl = buildLantern(shared, disposables, animatedWindows);
        bl.position.set(lx, 2.05, -57.55);
        scene.add(bl);
    });

    // 7. Mobilier urbain : lanternes vert Annecy, bancs et vélos à rayons appuyés
    [-0.8, -7.8, -20.5].forEach((lz) => {
        const l = buildLantern(shared, disposables, animatedWindows);
        l.position.set(-1.62, 1.25, lz);
        scene.add(l);
    });
    const terraceLantern = buildLantern(shared, disposables, animatedWindows);
    terraceLantern.position.set(2.95, 1.30, -33.7);
    scene.add(terraceLantern);

    const bench1 = buildWoodenBench(shared, disposables);
    bench1.rotation.y = Math.PI * 0.5;
    bench1.position.set(-4.68, 1.25, -4.8);
    scene.add(bench1);

    const bike1 = buildBicycle(shared, disposables, 0x2F5E78);
    bike1.rotation.y = Math.PI * 0.48;
    bike1.rotation.x = 0.08;
    bike1.position.set(-1.72, 1.25, 1.4);
    scene.add(bike1);

    const bike2 = buildBicycle(shared, disposables, 0x993E35);
    bike2.rotation.y = -0.14;
    bike2.rotation.x = -0.09;
    bike2.position.set(2.15, 1.30, -33.52);
    scene.add(bike2);

    // 8. Cygnes & belle famille de colverts glissant sur le canal du Thiou
    const waterfowl = [];
    const swan1 = buildSwan(shared, disposables);
    swan1.position.set(1.6, 0.0, -10.5);
    scene.add(swan1);
    waterfowl.push({ mesh: swan1, baseX: 1.6, baseZ: -10.5, speedZ: -0.32, swayAmp: 0.35, phase: 0.2, loopLen: 14.0 });

    // Famille de jolis canards (colverts mâles, femelle & 3 canetons) qui passent juste devant le garde-corps
    // au moment où la caméra se penche vers l'eau (t ≈ 6.5s -> 9.0s)
    [
        { x: 1.25, z: 6.75, spd: -0.24, ph: 0.4, variant: 'drake', sway: 0.18 },
        { x: 1.95, z: 7.45, spd: -0.25, ph: 1.1, variant: 'hen', sway: 0.20 },
        { x: 1.72, z: 7.98, spd: -0.25, ph: 1.7, variant: 'duckling', sway: 0.14 },
        { x: 2.18, z: 8.18, spd: -0.25, ph: 2.3, variant: 'duckling', sway: 0.14 },
        { x: 1.92, z: 8.48, spd: -0.25, ph: 2.9, variant: 'duckling', sway: 0.14 },
        { x: 2.75, z: 6.30, spd: -0.22, ph: 3.6, variant: 'drake', sway: 0.22 },
        { x: 2.85, z: -14.5, spd: -0.24, ph: 2.8, variant: 'drake', sway: 0.26 }
    ].forEach((d) => {
        const duck = buildDuck(shared, disposables, d.variant);
        duck.position.set(d.x, 0.0, d.z);
        scene.add(duck);
        waterfowl.push({
            mesh: duck,
            baseX: d.x,
            baseZ: d.z,
            speedZ: d.spd,
            swayAmp: d.sway,
            phase: d.ph,
            loopLen: 18.0
        });
    });

    // 8b. Groupe du final devant le Palais de l'Isle (couple de 2 cygnes à droite + trio de 3 colverts à gauche) :
    // suivent une spline douce C¹ autour de la proue, toujours orientés bec strictement dans le sens de marche
    FINALE_WATERFOWL_SPECS.forEach((spec, idx) => {
        const mesh = spec.kind === 'swan'
            ? buildSwan(shared, disposables)
            : buildDuck(shared, disposables, spec.variant);
        const initPose = sampleFinaleWaterfowlPose(idx, 32.0);
        mesh.position.set(initPose.x, initPose.y, initPose.z);
        mesh.rotation.y = initPose.yawRad;
        scene.add(mesh);
        waterfowl.push({
            mesh,
            phase: spec.phase,
            finaleIndex: idx
        });
    });

    // 9. Alpes 3D sculptées (Mont Veyrier / Parmelan / Tournette) + nappes de brume
    const { group: alpineGroup, mountainShaders } = buildAlpineBackdropAndLake(disposables);
    scene.add(alpineGroup);

    const morningMist = buildMorningMistRibbons(textures.mistPuff, disposables);
    scene.add(morningMist.group);

    // 9a. Rebord de balcon fleuri (statique -> fusionné) + petit chat noir à cravate blanche (articulé)
    const catBalconyLedge = buildCatBalconyLedge(shared, disposables);
    scene.add(catBalconyLedge);

    const balconyCat = buildAnnecyBlackCat(disposables, maxAnisotropy);
    balconyCat.group.position.set(0.59, 2.289, -33.84);
    balconyCat.group.rotation.y = 1.02;
    scene.add(balconyCat.group);

    // 9b. Fusion géométrique de tous les éléments statiques par matériau + statut d'ombre :
    //     réduit ~4 000 draw calls à ~70 draw calls à rendu visuel 100 % identique !
    const excludedRoots = new Set([
        skyDome,
        waterMesh,
        doorPivot,
        alpineGroup,
        morningMist.group,
        balconyCat.group,
        ...waterfowl.map((wf) => wf.mesh)
    ]);

    function isDescendantOfExcluded(obj) {
        let cur = obj;
        while (cur) {
            if (excludedRoots.has(cur)) return true;
            cur = cur.parent;
        }
        return false;
    }

    function normalizeGeometryForMerge(sourceGeo, matrixWorld) {
        const g = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
        g.applyMatrix4(matrixWorld);

        if (!g.attributes.normal) {
            g.computeVertexNormals();
        }
        if (!g.attributes.uv) {
            const count = g.attributes.position.count;
            g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
        }

        // Conserve exactement position, normal, uv pour garantir la compatibilité mergeGeometries
        for (const attrName of Object.keys(g.attributes)) {
            if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
                g.deleteAttribute(attrName);
            }
        }

        // Préserve l'orientation correcte des faces en cas de miroir (déterminant négatif)
        if (matrixWorld.determinant() < 0) {
            const pos = g.attributes.position;
            const norm = g.attributes.normal;
            const uv = g.attributes.uv;
            for (let i = 0; i < pos.count; i += 3) {
                const i1 = i + 1;
                const i2 = i + 2;

                const px = pos.getX(i1); const py = pos.getY(i1); const pz = pos.getZ(i1);
                pos.setXYZ(i1, pos.getX(i2), pos.getY(i2), pos.getZ(i2));
                pos.setXYZ(i2, px, py, pz);

                const nx = norm.getX(i1); const ny = norm.getY(i1); const nz = norm.getZ(i1);
                norm.setXYZ(i1, norm.getX(i2), norm.getY(i2), norm.getZ(i2));
                norm.setXYZ(i2, nx, ny, nz);

                const ux = uv.getX(i1); const uy = uv.getY(i1);
                uv.setXY(i1, uv.getX(i2), uv.getY(i2));
                uv.setXY(i2, ux, uy);
            }
        }

        return g;
    }

    scene.updateMatrixWorld(true);
    const matIds = new Map();
    let nextMatId = 1;
    const staticBuckets = new Map();

    scene.traverse((obj) => {
        if (!obj.isMesh || !obj.visible || !obj.geometry || !obj.material) return;
        if (Array.isArray(obj.material)) return;
        if (obj.material.transparent || obj.material.isShaderMaterial) return;
        if (obj.material === shared.materials.underDoorLight) return;
        if (!obj.geometry.attributes.position) return;
        if (isDescendantOfExcluded(obj)) return;

        let matId = matIds.get(obj.material);
        if (!matId) {
            matId = nextMatId++;
            matIds.set(obj.material, matId);
        }
        const key = `${matId}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
        let bucket = staticBuckets.get(key);
        if (!bucket) {
            bucket = {
                material: obj.material,
                castShadow: Boolean(obj.castShadow),
                receiveShadow: Boolean(obj.receiveShadow),
                meshes: []
            };
            staticBuckets.set(key, bucket);
        }
        bucket.meshes.push(obj);
    });

    const staticBatchGroup = new THREE.Group();
    staticBatchGroup.name = 'annecy_static_batches';

    staticBuckets.forEach((bucket) => {
        if (bucket.meshes.length < 2) return;
        const normalized = [];
        try {
            for (let i = 0; i < bucket.meshes.length; i++) {
                normalized.push(normalizeGeometryForMerge(bucket.meshes[i].geometry, bucket.meshes[i].matrixWorld));
            }
            const merged = mergeGeometries(normalized, false);
            if (merged) {
                registerGeo(disposables, merged);
                const mergedMesh = new THREE.Mesh(merged, bucket.material);
                mergedMesh.castShadow = bucket.castShadow;
                mergedMesh.receiveShadow = bucket.receiveShadow;
                staticBatchGroup.add(mergedMesh);

                for (let i = 0; i < bucket.meshes.length; i++) {
                    const m = bucket.meshes[i];
                    if (m.parent) m.parent.remove(m);
                }
            }
        } catch {
            // En cas de géométrie atypique, conserve les meshes d'origine intacts
        } finally {
            for (let i = 0; i < normalized.length; i++) {
                normalized[i].dispose();
            }
        }
    });

    scene.add(staticBatchGroup);

    // 10. Éclairage 3-points lumineux coucher de soleil rose & touche golden hour dorée + lueur chaude du restaurant
    const hemiLight = new THREE.HemisphereLight(0xF7B8D6, 0x9A7A68, 0.52);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xFFBD8C, 0.42);
    sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 170;
    sunLight.shadow.camera.left = -30;
    sunLight.shadow.camera.right = 30;
    sunLight.shadow.camera.top = 30;
    sunLight.shadow.camera.bottom = -30;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);
    sunLight.target.position.set(0, 3, -34);

    const rimSunLight = new THREE.DirectionalLight(0xFFA8A8, 0.48);
    rimSunLight.position.set(16, 16, -110);
    scene.add(rimSunLight);

    // Lumières intérieures recalées dans la maison de départ orientée vers le canal (z=5.50)
    const indoorWindowFill = new THREE.PointLight(0xF7B8A8, 3.5, 7.6, 1.7);
    indoorWindowFill.position.set(-7.35, 2.65, 4.15);
    scene.add(indoorWindowFill);

    const indoorCandleFill = new THREE.PointLight(0xFFC27A, 2.7, 6.6, 1.7);
    indoorCandleFill.position.set(-6.75, 2.55, 6.85);
    scene.add(indoorCandleFill);

    // Lueur chaude & accueillante du petit restaurant typique sous l'arcade (baigne les pavés & tables)
    const restoWarmLight = new THREE.PointLight(0xFFC06A, 3.0, 9.8, 1.6);
    restoWarmLight.position.set(-4.65, 2.95, -15.90);
    scene.add(restoWarmLight);

    // Brume atmosphérique rose-dorée de coucher de soleil (golden hour)
    const dawnFogColor = new THREE.Color('#E6B2B8');
    const mornFogColor = new THREE.Color('#F4C4BD');
    const activeFogColor = new THREE.Color('#E6B2B8');
    const fog = new THREE.FogExp2(activeFogColor.getHex(), 0.0102);
    scene.fog = fog;

    const bgDawn = new THREE.Color('#7B4874');
    const bgMorn = new THREE.Color('#A85B88');
    const bgScratch = new THREE.Color();

    const skySunDirScratch = new THREE.Vector3();
    const keySunDirScratch = new THREE.Vector3();
    const sunColorScratch = new THREE.Color();
    const earlySunColor = new THREE.Color('#FFBD8C');
    const brightSunColor = new THREE.Color('#FFD9A0');

    function updateScene(frame, camera) {
        if (camera) {
            skyDome.position.copy(camera.position);
        }

        // A. Porte en chêne qui s'ouvre vers l'extérieur du quai (+X) en se rabattant sur la gauche (-Z)
        doorPivot.rotation.y = frame.doorAngleRad;
        shared.materials.underDoorLight.opacity = 0.36 * (1 - Math.min(1, frame.doorOpenProgress * 2.2));

        // B. Soleil couchant rose au-dessus du col alpin
        const elevRad = THREE.MathUtils.degToRad(frame.sunElevationDeg);
        const skyAzimRad = THREE.MathUtils.degToRad(14.0);
        skySunDirScratch.set(
            Math.sin(skyAzimRad) * Math.cos(elevRad),
            Math.sin(elevRad),
            -Math.cos(skyAzimRad) * Math.cos(elevRad)
        ).normalize();

        const keyElev = THREE.MathUtils.lerp(18, 32, frame.sunriseProgress);
        const keyElevRad = THREE.MathUtils.degToRad(keyElev);
        const keyAzimRad = THREE.MathUtils.degToRad(56);
        keySunDirScratch.set(
            Math.sin(keyAzimRad) * Math.cos(keyElevRad),
            Math.sin(keyElevRad),
            Math.cos(keyAzimRad) * Math.cos(keyElevRad)
        ).normalize();

        const outsideEase = THREE.MathUtils.smoothstep(frame.elapsed, 2.0, 4.6);

        sunLight.position.set(
            keySunDirScratch.x * 68,
            keySunDirScratch.y * 68 + 4,
            keySunDirScratch.z * 68 - 22
        );
        sunLight.intensity = THREE.MathUtils.lerp(0.42, 2.55, Math.min(1, outsideEase * 0.72 + frame.sunriseProgress * 0.35));
        sunColorScratch.copy(earlySunColor).lerp(brightSunColor, frame.sunriseProgress);
        sunLight.color.copy(sunColorScratch);

        rimSunLight.intensity = THREE.MathUtils.lerp(0.28, 0.92, outsideEase);
        hemiLight.intensity = THREE.MathUtils.lerp(0.52, 1.18, Math.min(1, outsideEase * 0.78 + frame.sunriseProgress * 0.25));

        indoorWindowFill.intensity = THREE.MathUtils.lerp(3.5, 0.45, outsideEase);
        indoorCandleFill.intensity = THREE.MathUtils.lerp(2.7, 0.35, outsideEase);

        // C. Ciel coucher de soleil rose, Alpes 3D, eau du Thiou & brume légère
        bgScratch.copy(bgDawn).lerp(bgMorn, frame.sunriseProgress);
        scene.background.copy(bgScratch);

        skyMat.uniforms.uSunrise.value = frame.sunriseProgress;
        skyMat.uniforms.uTime.value = frame.elapsed;
        skyMat.uniforms.uSunDir.value.copy(skySunDirScratch);

        for (let i = 0; i < mountainShaders.length; i++) {
            mountainShaders[i].uniforms.uSunrise.value = frame.sunriseProgress;
            mountainShaders[i].uniforms.uSunDir.value.copy(keySunDirScratch);
        }

        activeFogColor.copy(dawnFogColor).lerp(mornFogColor, frame.sunriseProgress);
        fog.color.copy(activeFogColor);
        fog.density = frame.fogDensity;

        waterMat.uniforms.uTime.value = frame.elapsed;
        waterMat.uniforms.uSunrise.value = frame.sunriseProgress;
        waterMat.uniforms.uSunDir.value.copy(skySunDirScratch);
        waterMat.uniforms.uFogColor.value.copy(activeFogColor);
        waterMat.uniforms.uFogDensity.value = frame.fogDensity;

        morningMist.update(frame.elapsed, frame.sunriseProgress);

        for (let i = 0; i < animatedWindows.length; i++) {
            animatedWindows[i].emissiveIntensity = frame.windowGlow * 1.45;
        }

        // D. Cygnes & canards glissant doucement bec en avant avec petit mouvement de tête naturel
        for (let i = 0; i < waterfowl.length; i++) {
            const wf = waterfowl[i];
            if (typeof wf.finaleIndex === 'number') {
                const pose = sampleFinaleWaterfowlPose(wf.finaleIndex, frame.elapsed);
                wf.mesh.position.set(pose.x, pose.y, pose.z);
                wf.mesh.rotation.y = pose.yawRad;
            } else {
                const travel = (frame.elapsed * wf.speedZ) % wf.loopLen;
                const swayPhase = frame.elapsed * 0.48 + wf.phase;
                const vx = 0.48 * wf.swayAmp * Math.cos(swayPhase);
                wf.mesh.position.z = wf.baseZ + travel;
                wf.mesh.position.x = wf.baseX + Math.sin(swayPhase) * wf.swayAmp;
                wf.mesh.position.y = Math.sin(frame.elapsed * 2.1 + wf.phase) * 0.012;
                wf.mesh.rotation.y = Math.atan2(vx, wf.speedZ);
            }
            if (wf.mesh.userData.headGroup) {
                wf.mesh.userData.headGroup.rotation.x = Math.sin(frame.elapsed * 2.4 + wf.phase) * 0.08;
                wf.mesh.userData.headGroup.rotation.y = Math.sin(frame.elapsed * 1.15 + wf.phase * 1.7) * 0.16;
            }
        }

        // E. Petit chat noir réaliste (cravate blanche sous le menton) sur le balcon fleuri
        balconyCat.update(frame.catState);
    }

    function setCastShadows(enabled) {
        sunLight.castShadow = Boolean(enabled);
    }

    function dispose() {
        disposables.geometries.forEach((g) => g.dispose());
        disposables.materials.forEach((m) => m.dispose());
        disposables.textures.forEach((t) => t.dispose());
    }

    return {
        updateScene,
        setCastShadows,
        dispose
    };
}
