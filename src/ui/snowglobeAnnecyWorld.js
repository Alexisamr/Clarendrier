import * as THREE from 'three';

/**
 * Monde 2 de « La Boule en Vacances » : Mini Vieil Annecy & Lac d'Annecy (Été)
 *
 * Diorama 360° contenu strictement dans la sphère de cristal (rayon R = 1.62) :
 *   - Lac d'Annecy turquoise-émeraude animé + canal du Thiou
 *   - Palais de l'Île emblématique en proue de pierre sur son îlot au milieu du canal
 *   - Maisons pastel du Vieil Annecy (ocre, terracotta, corail, crème, sauge) avec arcades,
 *     volets colorés, toits de tuiles et jardinières de géraniums
 *   - Pont en pierre en arche (Pont des Amours / Perrière) & lanternes vert Annecy
 *   - Pelouse du Pâquier, petit ponton en bois, barque qui tangue doucement & voiliers miniatures
 *   - Montagnes alpines verdoyantes d'été (Mont Veyrier / Roc de Chère) à l'arrière-plan
 *   - Alexis & Clara en tenue d'été au bord de l'eau
 */

function createCobbleCanvasTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#B8AE9C';
    ctx.fillRect(0, 0, 256, 256);

    for (let row = 0; row < 16; row++) {
        const y = row * 16;
        const offset = (row % 2) * 10;
        for (let col = -1; col < 14; col++) {
            const x = col * 20 + offset;
            const shade = 158 + ((row * 17 + col * 31) % 34);
            ctx.fillStyle = `rgb(${shade + 8}, ${shade + 2}, ${shade - 10})`;
            ctx.fillRect(x + 1, y + 1, 18, 14);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
}

function createAnnecyWaterMaterial(maxRadius) {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: {
            uTime: { value: 0 },
            uMaxR: { value: maxRadius }
        },
        vertexShader: `
            varying vec3 vLocalPos;
            varying vec2 vUv;
            void main() {
                vLocalPos = position;
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform float uMaxR;
            varying vec3 vLocalPos;
            varying vec2 vUv;

            void main() {
                float r = length(vLocalPos.xz);
                if (r > uMaxR) discard;

                vec2 p = vLocalPos.xz * 4.2;
                float w1 = sin(p.x * 2.1 + uTime * 1.45 + cos(p.y * 1.6)) * 0.5 + 0.5;
                float w2 = sin(p.y * 2.8 - uTime * 1.15 + sin(p.x * 2.2)) * 0.5 + 0.5;
                float ripple = w1 * 0.55 + w2 * 0.45;

                // Dégradé turquoise lumineux (eau pure du lac d'Annecy)
                vec3 shallowTurq = vec3(0.16, 0.78, 0.74);
                vec3 deepLagoon = vec3(0.06, 0.48, 0.62);
                vec3 sunGlint = vec3(0.95, 0.99, 0.94);

                float depthMix = smoothstep(0.18, 1.05, length(vLocalPos.xz - vec2(0.42, 0.28)));
                vec3 col = mix(shallowTurq, deepLagoon, depthMix * 0.68);
                col += vec3(0.05, 0.10, 0.08) * ripple;

                // Scintillements solaires subtils sur les vagues
                float sparkle = smoothstep(0.84, 0.98, ripple * (0.65 + 0.35 * sin(p.x * 5.0 - p.y * 4.0 + uTime * 2.1)));
                col = mix(col, sunGlint, sparkle * 0.55);

                // Légère écume douce près du bord du globe
                float edge = smoothstep(uMaxR - 0.08, uMaxR, r);
                col = mix(col, vec3(0.56, 0.88, 0.86), edge * 0.35);

                gl_FragColor = vec4(col, 0.93);
            }
        `
    });
}

function buildSummerTree(mats, scale = 1, isCypress = false) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015 * scale, 0.024 * scale, 0.14 * scale, 7),
        mats.bark
    );
    trunk.position.y = 0.07 * scale;
    g.add(trunk);

    if (isCypress) {
        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(0.055 * scale, 0.30 * scale, 8),
            mats.cypressGreen
        );
        crown.position.y = 0.22 * scale;
        g.add(crown);
    } else {
        const offsets = [
            [0, 0.17, 0, 0.085, mats.leafBright],
            [-0.045, 0.15, 0.03, 0.062, mats.leafMid],
            [0.045, 0.16, -0.025, 0.064, mats.leafMid],
            [0.01, 0.22, 0.01, 0.058, mats.leafBright]
        ];
        for (const [ox, oy, oz, rad, mat] of offsets) {
            const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * scale, 1), mat);
            puff.position.set(ox * scale, oy * scale, oz * scale);
            g.add(puff);
        }
    }
    return g;
}

function buildAnnecyTownhouse(mats, {
    width = 0.24,
    height = 0.36,
    depth = 0.22,
    wallMat,
    roofMat,
    shutterMat,
    hasArcade = true,
    hasFlowers = true
}) {
    const g = new THREE.Group();

    // Corps principal
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
    body.position.y = height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Socle pierre calcaire
    const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.01, 0.075, depth + 0.01),
        mats.limestone
    );
    plinth.position.y = 0.038;
    g.add(plinth);

    // Arcade du rez-de-chaussée (signature du Vieil Annecy)
    if (hasArcade) {
        const archVoid = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.44, 0.085, 0.014),
            mats.arcadeShadow
        );
        archVoid.position.set(0, 0.046, depth * 0.5 + 0.005);
        g.add(archVoid);
    }

    // Toit en pente de tuiles savoyardes (prisme triangulaire)
    const roofH = Math.max(0.10, width * 0.46);
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-width * 0.55, 0);
    roofShape.lineTo(0, roofH);
    roofShape.lineTo(width * 0.55, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
        depth: depth + 0.035,
        bevelEnabled: false
    });
    roofGeo.translate(0, 0, -(depth + 0.035) * 0.5);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = height - 0.004;
    roof.castShadow = true;
    g.add(roof);

    // Petite cheminée
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.07, 0.036), mats.limestone);
    chimney.position.set(width * 0.24, height + roofH * 0.58, -depth * 0.12);
    g.add(chimney);

    // Fenêtres + volets colorés sur la façade avant
    const floors = height > 0.34 ? 2 : 1;
    const cols = width > 0.22 ? 2 : 1;
    for (let f = 0; f < floors; f++) {
        const wy = 0.145 + f * 0.12;
        if (wy > height - 0.05) continue;
        for (let c = 0; c < cols; c++) {
            const wx = cols === 1 ? 0 : (c === 0 ? -width * 0.23 : width * 0.23);
            const pane = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.056, 0.01), mats.windowGlass);
            pane.position.set(wx, wy, depth * 0.5 + 0.003);
            g.add(pane);

            // Volets ouverts de chaque côté
            for (const side of [-1, 1]) {
                const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.058, 0.009), shutterMat);
                shutter.position.set(wx + side * 0.031, wy, depth * 0.5 + 0.004);
                g.add(shutter);
            }

            // Jardinière fleurie au premier étage
            if (hasFlowers && f === 0) {
                const box = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.018), mats.flowerGreen);
                box.position.set(wx, wy - 0.033, depth * 0.5 + 0.01);
                g.add(box);
                const bloom = new THREE.Mesh(
                    new THREE.SphereGeometry(0.013, 6, 5),
                    (c + f) % 2 === 0 ? mats.geraniumRed : mats.geraniumPink
                );
                bloom.scale.set(1.6, 0.85, 0.8);
                bloom.position.set(wx, wy - 0.023, depth * 0.5 + 0.012);
                g.add(bloom);
            }
        }
    }

    return g;
}

function buildPalaisDeLIsle(mats) {
    const g = new THREE.Group();

    // Îlot triangulaire en pierre qui fend l'eau turquoise du Thiou
    const prowShape = new THREE.Shape();
    prowShape.moveTo(0, 0.22);       // proue pointue vers le lac
    prowShape.lineTo(0.14, -0.05);
    prowShape.lineTo(0.11, -0.24);
    prowShape.lineTo(-0.11, -0.24);
    prowShape.lineTo(-0.14, -0.05);
    prowShape.closePath();

    const baseGeo = new THREE.ExtrudeGeometry(prowShape, { depth: 0.14, bevelEnabled: false });
    baseGeo.rotateX(Math.PI * 0.5);
    const baseMesh = new THREE.Mesh(baseGeo, mats.palaisStone);
    baseMesh.position.y = 0.08;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    g.add(baseMesh);

    // Corps principal médiéval
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(0, 0.185);
    bodyShape.lineTo(0.118, -0.04);
    bodyShape.lineTo(0.095, -0.21);
    bodyShape.lineTo(-0.095, -0.21);
    bodyShape.lineTo(-0.118, -0.04);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 0.18, bevelEnabled: false });
    bodyGeo.rotateX(Math.PI * 0.5);
    const bodyMesh = new THREE.Mesh(bodyGeo, mats.limestone);
    bodyMesh.position.y = 0.24;
    bodyMesh.castShadow = true;
    g.add(bodyMesh);

    // Toit ardoise pointu en proue
    const frontRoof = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.16, 4), mats.slateRoof);
    frontRoof.position.set(0, 0.315, 0.03);
    frontRoof.rotation.y = Math.PI * 0.25;
    frontRoof.scale.set(0.95, 1, 1.35);
    frontRoof.castShadow = true;
    g.add(frontRoof);

    // Tour arrière + clocheton emblématique
    const rearTower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.14), mats.palaisStone);
    rearTower.position.set(0, 0.18, -0.14);
    rearTower.castShadow = true;
    g.add(rearTower);

    const rearRoof = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.15, 4), mats.slateRoof);
    rearRoof.position.set(0, 0.37, -0.14);
    rearRoof.rotation.y = Math.PI * 0.25;
    g.add(rearRoof);

    // Petite tourelle / campanile
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.10, 6), mats.slateRoof);
    spire.position.set(0, 0.45, -0.04);
    g.add(spire);

    // Petites fenêtres médiévales sur les flancs
    for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.026), mats.windowGlass);
            win.position.set(side * 0.11, 0.16, -0.02 - i * 0.09);
            g.add(win);
        }
    }

    return g;
}

function buildArchedBridge(mats) {
    const g = new THREE.Group();

    // Tablier en pierre légèrement arqué
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.15), mats.limestone);
    deck.position.y = 0.095;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Deux piles latérales
    for (const sx of [-0.24, 0.24]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.155), mats.palaisStone);
        pier.position.set(sx, 0.02, 0);
        g.add(pier);
    }

    // Arc de voûte décoratif (demi-tore)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 8, 18, Math.PI), mats.limestone);
    arch.position.set(0, -0.01, 0);
    arch.scale.set(1.15, 0.55, 2.8);
    g.add(arch);

    // Garde-corps vert Annecy + jardinières fleuries
    for (const sz of [-0.068, 0.068]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.014, 0.012), mats.annecyGreenIron);
        rail.position.set(0, 0.175, sz);
        g.add(rail);

        for (let i = -2; i <= 2; i++) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.065, 6), mats.annecyGreenIron);
            post.position.set(i * 0.115, 0.145, sz);
            g.add(post);
        }

        // Deux jardinières de géraniums sur le pont
        for (const fx of [-0.12, 0.12]) {
            const flower = new THREE.Mesh(
                new THREE.SphereGeometry(0.018, 7, 5),
                fx < 0 ? mats.geraniumRed : mats.geraniumPink
            );
            flower.scale.set(1.9, 0.8, 0.9);
            flower.position.set(fx, 0.184, sz);
            g.add(flower);
        }
    }

    // Petite lanterne vert Annecy sur le pilier droit
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.16, 6), mats.annecyGreenIron);
    lampPost.position.set(0.24, 0.21, 0.068);
    g.add(lampPost);
    const lampHead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), mats.warmLamp);
    lampHead.position.set(0.24, 0.30, 0.068);
    g.add(lampHead);

    return g;
}

function buildRowboat(mats) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.20, 10), mats.boatWood);
    hull.rotation.z = Math.PI * 0.5;
    hull.scale.set(0.55, 1, 0.85);
    g.add(hull);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.085), mats.boatCream);
    trim.position.y = 0.022;
    g.add(trim);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.01, 0.075), mats.bark);
    seat.position.y = 0.024;
    g.add(seat);
    return g;
}

function buildMiniSailboat(mats) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.046), mats.boatCream);
    hull.position.y = 0.012;
    g.add(hull);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), mats.bark);
    mast.position.set(0, 0.095, 0);
    g.add(mast);

    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0.085, 0.01);
    sailShape.lineTo(0.005, 0.14);
    sailShape.closePath();
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), mats.sailWhite);
    sail.position.set(0, 0.032, 0);
    g.add(sail);
    return g;
}

function buildSummerCouple(mats) {
    const g = new THREE.Group();

    const makePerson = (xOffset, scaleH, topMat, pantsMat, hairMat, isClara) => {
        const p = new THREE.Group();
        p.position.x = xOffset;

        // Jambes
        for (const lx of [-0.017, 0.017]) {
            const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.013, 0.012, 0.095 * scaleH, 7),
                pantsMat
            );
            leg.position.set(lx, 0.048 * scaleH, 0);
            p.add(leg);
        }

        // Buste été
        const torso = new THREE.Mesh(
            new THREE.CylinderGeometry(0.028, 0.035, 0.098 * scaleH, 10),
            topMat
        );
        torso.position.y = 0.135 * scaleH;
        torso.castShadow = true;
        p.add(torso);

        // Tête
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.skin);
        head.position.y = 0.215 * scaleH;
        head.castShadow = true;
        p.add(head);

        // Cheveux
        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.0385, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
            hairMat
        );
        hair.position.set(0, 0.222 * scaleH, -0.003);
        p.add(hair);

        if (isClara) {
            const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.072, 9), hairMat);
            longHair.position.set(0, 0.184 * scaleH, -0.015);
            p.add(longHair);
        }

        return p;
    };

    // Alexis (t-shirt vert forêt, pantalon beige-sable) & Clara (haut jaune solaire, pantalon blanc)
    const alexis = makePerson(-0.042, 1.04, mats.alexisGreen, mats.alexisPants, mats.alexisHair, false);
    const clara = makePerson(0.042, 0.96, mats.claraYellow, mats.claraPants, mats.claraHair, true);
    g.add(alexis, clara);

    return g;
}

/**
 * Construit le diorama complet 360° « Mini Annecy & Lac d'Annecy (Été) ».
 */
export function buildAnnecyWorld(R, shadowEnabled) {
    const group = new THREE.Group();
    const innerR = R * 0.945;
    const waterY = -0.45;
    const quayY = -0.35;

    const cobbleTex = createCobbleCanvasTexture();

    const mats = {
        bowlUnder: new THREE.MeshStandardMaterial({ color: '#1F5A5D', roughness: 0.78, metalness: 0.05 }),
        limestone: new THREE.MeshStandardMaterial({ color: '#EAE0CE', roughness: 0.82, metalness: 0.03 }),
        palaisStone: new THREE.MeshStandardMaterial({ color: '#CBBFA9', roughness: 0.88, metalness: 0.02 }),
        cobble: new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.88, metalness: 0.02 }),
        arcadeShadow: new THREE.MeshStandardMaterial({ color: '#453A31', roughness: 0.95 }),
        slateRoof: new THREE.MeshStandardMaterial({ color: '#47505A', roughness: 0.72, metalness: 0.08 }),
        terracottaRoof: new THREE.MeshStandardMaterial({ color: '#B85A3F', roughness: 0.78 }),
        terracottaDark: new THREE.MeshStandardMaterial({ color: '#9D4933', roughness: 0.80 }),
        wallOchre: new THREE.MeshStandardMaterial({ color: '#E8B65C', roughness: 0.82 }),
        wallCoral: new THREE.MeshStandardMaterial({ color: '#DF8B72', roughness: 0.82 }),
        wallCream: new THREE.MeshStandardMaterial({ color: '#F3E7D0', roughness: 0.82 }),
        wallSage: new THREE.MeshStandardMaterial({ color: '#97B399', roughness: 0.84 }),
        wallTerracotta: new THREE.MeshStandardMaterial({ color: '#D67B5A', roughness: 0.82 }),
        wallHoney: new THREE.MeshStandardMaterial({ color: '#F0CF7B', roughness: 0.82 }),
        shutterGreen: new THREE.MeshStandardMaterial({ color: '#396853', roughness: 0.7 }),
        shutterBlue: new THREE.MeshStandardMaterial({ color: '#4E7B99', roughness: 0.7 }),
        shutterCream: new THREE.MeshStandardMaterial({ color: '#DFD2B8', roughness: 0.75 }),
        windowGlass: new THREE.MeshStandardMaterial({
            color: '#34586E',
            emissive: '#54849E',
            emissiveIntensity: 0.25,
            roughness: 0.2,
            metalness: 0.35
        }),
        annecyGreenIron: new THREE.MeshStandardMaterial({ color: '#244A3D', roughness: 0.45, metalness: 0.5 }),
        flowerGreen: new THREE.MeshStandardMaterial({ color: '#3D7A43', roughness: 0.85 }),
        geraniumRed: new THREE.MeshStandardMaterial({ color: '#E04451', roughness: 0.7 }),
        geraniumPink: new THREE.MeshStandardMaterial({ color: '#F286A0', roughness: 0.7 }),
        warmLamp: new THREE.MeshStandardMaterial({
            color: '#FFF1C8',
            emissive: '#FFD07A',
            emissiveIntensity: 0.9,
            roughness: 0.25
        }),
        grassBright: new THREE.MeshStandardMaterial({ color: '#5DA652', roughness: 0.86 }),
        grassDeep: new THREE.MeshStandardMaterial({ color: '#428342', roughness: 0.88 }),
        bark: new THREE.MeshStandardMaterial({ color: '#5E422E', roughness: 0.9 }),
        leafBright: new THREE.MeshStandardMaterial({ color: '#5FA84E', roughness: 0.82 }),
        leafMid: new THREE.MeshStandardMaterial({ color: '#448A42', roughness: 0.84 }),
        cypressGreen: new THREE.MeshStandardMaterial({ color: '#2F6840', roughness: 0.85 }),
        boatWood: new THREE.MeshStandardMaterial({ color: '#9E6138', roughness: 0.72 }),
        boatCream: new THREE.MeshStandardMaterial({ color: '#F5EFE2', roughness: 0.6 }),
        sailWhite: new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.55, side: THREE.DoubleSide }),
        skin: new THREE.MeshStandardMaterial({ color: '#F0C5A2', roughness: 0.72 }),
        alexisGreen: new THREE.MeshStandardMaterial({ color: '#2D6B48', roughness: 0.75 }),
        alexisPants: new THREE.MeshStandardMaterial({ color: '#C6B08E', roughness: 0.82 }),
        alexisHair: new THREE.MeshStandardMaterial({ color: '#3B281E', roughness: 0.85 }),
        claraYellow: new THREE.MeshStandardMaterial({ color: '#F2C94C', roughness: 0.72 }),
        claraPants: new THREE.MeshStandardMaterial({ color: '#F4F1E8', roughness: 0.78 }),
        claraHair: new THREE.MeshStandardMaterial({ color: '#2E1E17', roughness: 0.82 })
    };

    // 1. Bol inférieur sphérique (épouse parfaitement la base en noyer sans fente)
    const bowlGeo = new THREE.SphereGeometry(innerR, 44, 24, 0, Math.PI * 2, Math.PI * 0.585, Math.PI * 0.415);
    const bowlMesh = new THREE.Mesh(bowlGeo, mats.bowlUnder);
    bowlMesh.receiveShadow = shadowEnabled;
    group.add(bowlMesh);

    // 2. Plan d'eau turquoise du Lac d'Annecy & Canal du Thiou
    const lakeMaxR = Math.sqrt(Math.max(0.1, innerR * innerR - waterY * waterY)) - 0.015;
    const waterMat = createAnnecyWaterMaterial(lakeMaxR);
    const waterGeo = new THREE.CircleGeometry(lakeMaxR, 48);
    waterGeo.rotateX(-Math.PI * 0.5);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = waterY;
    group.add(waterMesh);

    // 3. Quai pavé du Vieil Annecy (rive gauche & fond-gauche)
    const quayShape = new THREE.Shape();
    quayShape.moveTo(-1.38, 0.55);
    quayShape.quadraticCurveTo(-0.72, 0.72, -0.34, 0.50);
    quayShape.quadraticCurveTo(-0.24, 0.16, -0.32, -0.22);
    quayShape.quadraticCurveTo(-0.36, -0.62, 0.02, -0.82);
    quayShape.quadraticCurveTo(0.28, -0.96, 0.24, -1.34);
    quayShape.absarc(0, 0, lakeMaxR - 0.02, -Math.PI * 0.44, Math.PI * 0.86, true);
    quayShape.closePath();

    const quayGeo = new THREE.ExtrudeGeometry(quayShape, { depth: 0.12, bevelEnabled: false });
    quayGeo.rotateX(Math.PI * 0.5);
    const quayMesh = new THREE.Mesh(quayGeo, mats.cobble);
    quayMesh.position.y = quayY;
    quayMesh.receiveShadow = shadowEnabled;
    group.add(quayMesh);

    // Bordure pierre claire le long du quai (bien rentrée dans la sphère)
    const leftQuayCurb = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.62), mats.limestone);
    leftQuayCurb.position.set(-0.33, quayY - 0.055, 0.04);
    leftQuayCurb.rotation.y = 0.06;
    group.add(leftQuayCurb);

    // 4. Pelouse du Pâquier (rive verte ensoleillée sur la droite & avant-droite)
    const parkShape = new THREE.Shape();
    parkShape.moveTo(0.26, 0.96);
    parkShape.quadraticCurveTo(0.55, 0.65, 0.88, 0.54);
    parkShape.quadraticCurveTo(1.16, 0.36, 1.36, 0.10);
    parkShape.absarc(0, 0, lakeMaxR - 0.02, 0.06, Math.PI * 0.42, false);
    parkShape.closePath();

    const parkGeo = new THREE.ExtrudeGeometry(parkShape, { depth: 0.11, bevelEnabled: false });
    parkGeo.rotateX(Math.PI * 0.5);
    const parkMesh = new THREE.Mesh(parkGeo, mats.grassBright);
    parkMesh.position.y = quayY - 0.01;
    parkMesh.receiveShadow = shadowEnabled;
    group.add(parkMesh);

    // 5. Rivage montagneux vert d'été à l'arrière-droite (Mont Veyrier / Semnoz)
    const mountainRange = new THREE.Group();
    const peakDefs = [
        { x: 0.58, z: -0.78, r: 0.62, h: 1.06, rot: 0.4 },
        { x: 0.08, z: -0.92, r: 0.56, h: 0.96, rot: 1.1 },
        { x: 0.96, z: -0.44, r: 0.48, h: 0.78, rot: 2.1 },
        { x: -0.48, z: -0.96, r: 0.52, h: 0.74, rot: 0.9 }
    ];

    for (const pk of peakDefs) {
        const coneGeo = new THREE.ConeGeometry(pk.r, pk.h, 7, 4);
        const pos = coneGeo.attributes.position;
        const colors = [];
        const cForest = new THREE.Color('#27592D');
        const cMeadow = new THREE.Color('#47803A');
        const cLimestone = new THREE.Color('#9A988E');
        const tmpCol = new THREE.Color();

        for (let i = 0; i < pos.count; i++) {
            let vx = pos.getX(i);
            let vy = pos.getY(i);
            let vz = pos.getZ(i);
            const hNorm = (vy + pk.h * 0.5) / pk.h;
            const jitter = (1 - hNorm) * 0.085;
            vx += Math.sin(vy * 8 + pk.rot + vz * 5) * jitter;
            vz += Math.cos(vy * 7 + pk.rot + vx * 5) * jitter;

            // Clamp strict dans la sphère de cristal
            const wx = pk.x + vx;
            const wy = waterY + pk.h * 0.42 + vy;
            const wz = pk.z + vz;
            const dist = Math.hypot(wx, wy, wz);
            if (dist > innerR - 0.06) {
                const s = (innerR - 0.06) / dist;
                pos.setXYZ(i, wx * s - pk.x, wy * s - (waterY + pk.h * 0.42), wz * s - pk.z);
            } else {
                pos.setXYZ(i, vx, vy, vz);
            }

            if (hNorm < 0.48) {
                tmpCol.lerpColors(cForest, cMeadow, hNorm / 0.48);
            } else {
                tmpCol.lerpColors(cMeadow, cLimestone, Math.min(1, (hNorm - 0.48) / 0.42));
            }
            colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
        }
        coneGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        coneGeo.computeVertexNormals();

        const mMesh = new THREE.Mesh(
            coneGeo,
            new THREE.MeshStandardMaterial({
                vertexColors: true,
                roughness: 0.88,
                metalness: 0.02,
                flatShading: true
            })
        );
        mMesh.position.set(pk.x, waterY + pk.h * 0.42, pk.z);
        mMesh.receiveShadow = shadowEnabled;
        mountainRange.add(mMesh);
    }
    group.add(mountainRange);

    // 6. Palais de l'Île (au cœur du canal débouchant sur le lac)
    const palais = buildPalaisDeLIsle(mats);
    palais.position.set(-0.02, waterY - 0.01, -0.10);
    palais.rotation.y = 0.28;
    group.add(palais);

    // 7. Maisons colorées du Vieil Annecy le long du quai
    const houses = [
        { x: -0.62, z: 0.34, rot: 1.38, w: 0.25, h: 0.38, d: 0.22, wall: mats.wallOchre, roof: mats.terracottaRoof, shutter: mats.shutterGreen },
        { x: -0.66, z: 0.06, rot: 1.54, w: 0.24, h: 0.44, d: 0.22, wall: mats.wallCoral, roof: mats.terracottaDark, shutter: mats.shutterCream },
        { x: -0.64, z: -0.22, rot: 1.66, w: 0.26, h: 0.36, d: 0.22, wall: mats.wallCream, roof: mats.terracottaRoof, shutter: mats.shutterBlue },
        { x: -0.54, z: -0.49, rot: 1.92, w: 0.24, h: 0.41, d: 0.20, wall: mats.wallHoney, roof: mats.terracottaDark, shutter: mats.shutterGreen },
        { x: -0.28, z: -0.68, rot: 2.38, w: 0.23, h: 0.34, d: 0.20, wall: mats.wallSage, roof: mats.terracottaRoof, shutter: mats.shutterCream },
        { x: -0.94, z: 0.16, rot: 1.48, w: 0.23, h: 0.33, d: 0.20, wall: mats.wallTerracotta, roof: mats.terracottaDark, shutter: mats.shutterCream },
        { x: -0.90, z: -0.15, rot: 1.64, w: 0.22, h: 0.37, d: 0.20, wall: mats.wallOchre, roof: mats.terracottaRoof, shutter: mats.shutterBlue }
    ];

    for (const h of houses) {
        const house = buildAnnecyTownhouse(mats, {
            width: h.w,
            height: h.h,
            depth: h.d,
            wallMat: h.wall,
            roofMat: h.roof,
            shutterMat: h.shutter
        });
        house.position.set(h.x, quayY - 0.01, h.z);
        house.rotation.y = h.rot;
        group.add(house);
    }

    // 8. Pont en pierre fleuri (Pont Perrière / Pont des Amours)
    const bridge = buildArchedBridge(mats);
    bridge.position.set(-0.04, waterY + 0.01, 0.34);
    bridge.rotation.y = -0.18;
    group.add(bridge);

    // 9. Petit ponton en bois + barque & voiliers sur le lac turquoise
    const pontoon = new THREE.Group();
    const deckPlank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.095), mats.boatWood);
    deckPlank.position.set(0.68, waterY + 0.045, 0.56);
    deckPlank.rotation.y = -0.58;
    pontoon.add(deckPlank);
    for (const px of [-0.1, 0.1]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 6), mats.bark);
        pile.position.set(0.68 + px * 0.84, waterY + 0.01, 0.56 + px * 0.55);
        pontoon.add(pile);
    }
    group.add(pontoon);

    const rowboat = buildRowboat(mats);
    rowboat.position.set(0.50, waterY + 0.015, 0.34);
    rowboat.rotation.y = 0.62;
    group.add(rowboat);

    const sailboat = buildMiniSailboat(mats);
    sailboat.position.set(0.56, waterY + 0.012, -0.14);
    sailboat.rotation.y = -0.45;
    group.add(sailboat);

    // 10. Arbres d'été & cyprès autour du lac et du Pâquier
    const trees = [
        { x: 0.92, z: 0.42, s: 1.05, cyp: false },
        { x: 1.08, z: 0.18, s: 0.92, cyp: true },
        { x: 0.72, z: 0.72, s: 0.96, cyp: false },
        { x: 0.48, z: 0.88, s: 0.84, cyp: true },
        { x: -0.84, z: 0.54, s: 0.88, cyp: false },
        { x: 0.22, z: -0.62, s: 0.82, cyp: true },
        { x: 0.86, z: -0.18, s: 0.88, cyp: false }
    ];
    for (const tr of trees) {
        const tree = buildSummerTree(mats, tr.s, tr.cyp);
        tree.position.set(tr.x, quayY - 0.02, tr.z);
        group.add(tree);
    }

    // 11. Alexis & Clara en été sur le quai près du pont face au lac turquoise
    const couple = buildSummerCouple(mats);
    couple.position.set(-0.36, quayY, 0.56);
    couple.rotation.y = 0.65;
    group.add(couple);

    function update(elapsedTime) {
        waterMat.uniforms.uTime.value = elapsedTime;

        // Doux tangage de la barque et du voilier sur le lac d'Annecy
        rowboat.position.y = waterY + 0.016 + Math.sin(elapsedTime * 1.7) * 0.008;
        rowboat.rotation.z = Math.sin(elapsedTime * 1.35) * 0.055;
        rowboat.rotation.x = Math.cos(elapsedTime * 1.1) * 0.035;

        sailboat.position.y = waterY + 0.012 + Math.sin(elapsedTime * 1.4 + 1.4) * 0.007;
        sailboat.rotation.z = Math.sin(elapsedTime * 1.2 + 0.8) * 0.05;
        sailboat.position.x = 0.56 + Math.sin(elapsedTime * 0.32) * 0.06;
    }

    function dispose() {
        cobbleTex.dispose();
        waterMat.dispose();
    }

    return { group, update, dispose };
}
