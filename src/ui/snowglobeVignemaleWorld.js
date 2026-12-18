import * as THREE from 'three';

/**
 * Monde 3 de « La Boule en Vacances » : Le Vignemale en Été & son Petit Refuge
 *
 * Diorama 360° contenu strictement dans la sphère de cristal (rayon R = 1.62) :
 *   - Massif monumental du Vignemale (Pique Longue + crêtes & cirque granitique)
 *     s'élevant très haut dans la boule, avec névés / glacier d'Ossoue lumineux en altitude
 *   - Prairies alpines d'été vert émeraude, fleurs sauvages, mélèzes, blocs de granit
 *   - Petit lac glaciaire (laquet turquoise) au creux du vallon
 *   - Sentier GR10, cairn en pierres & poteau balisé rouge/blanc
 *   - Petit refuge de montagne en pierre & ardoise avec volets rouge/blanc et terrasse bois
 *     orienté directement FACE au grand massif du Vignemale
 *   - Alexis & Clara en randonneurs d'été (avec sacs à dos) admirant la montagne
 */

function createRefugeStoneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#8F8D86';
    ctx.fillRect(0, 0, 256, 256);

    for (let row = 0; row < 14; row++) {
        const y = row * 18.5;
        let x = (row % 2) * -14;
        while (x < 256) {
            const w = 22 + ((row * 19 + Math.floor(x) * 7) % 24);
            const h = 15;
            const lum = 122 + ((row * 29 + Math.floor(x) * 13) % 44);
            const warm = ((row + Math.floor(x)) % 3 === 0) ? 7 : 0;
            ctx.fillStyle = `rgb(${lum + warm}, ${lum + warm - 2}, ${lum - 6})`;
            ctx.fillRect(x + 1.5, y + 1.5, w - 3, h - 2);
            x += w;
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1.5);
    return tex;
}

function createTarnWaterMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: {
            uTime: { value: 0 }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
                vec2 c = vUv - 0.5;
                float r = length(c);
                float ripple = sin(c.x * 26.0 + uTime * 1.6) * cos(c.y * 22.0 - uTime * 1.3) * 0.5 + 0.5;
                vec3 edgeCol = vec3(0.24, 0.74, 0.78);
                vec3 deepCol = vec3(0.11, 0.44, 0.62);
                vec3 col = mix(deepCol, edgeCol, smoothstep(0.08, 0.48, r));
                col += vec3(0.08, 0.12, 0.14) * ripple;
                gl_FragColor = vec4(col, 0.90);
            }
        `
    });
}

function meadowHeightAt(x, z) {
    const r = Math.hypot(x, z);
    const knoll = Math.exp(-((x + 0.34) * (x + 0.34) + (z - 0.60) * (z - 0.60)) * 3.8) * 0.11;
    const tarnDip = -Math.exp(-((x - 0.18) * (x - 0.18) + (z - 0.14) * (z - 0.14)) * 9.5) * 0.11;
    const foothills = Math.max(0, -z - 0.08) * 0.24;
    const softUndulation = Math.sin(x * 2.4 + 0.4) * Math.cos(z * 2.1) * 0.032;
    const edgeLift = Math.max(0, r - 1.1) * 0.04;
    return -0.44 + knoll + tarnDip + foothills + softUndulation + edgeLift;
}

/**
 * Construit le massif imposant du Vignemale (Pique Longue + crêtes latérales + glacier d'Ossoue)
 * qui domine majestueusement la moitié arrière de la boule.
 */
function buildVignemaleMassif(innerR, shadowEnabled) {
    const massif = new THREE.Group();

    const ridges = [
        // Pique Longue — sommet central monumental s'élevant très haut dans la boule !
        { x: -0.02, z: -0.46, baseY: -0.46, r: 0.76, h: 1.72, segs: 9, seed: 1.2, hasGlacier: true },
        // Clot de la Hount — épaule ouest acérée
        { x: -0.58, z: -0.44, baseY: -0.46, r: 0.56, h: 1.32, segs: 8, seed: 2.7, hasGlacier: true },
        // Petit Vignemale & Pointe Chausenque — épaule est majestueuse
        { x: 0.56, z: -0.42, baseY: -0.46, r: 0.58, h: 1.38, segs: 8, seed: 4.1, hasGlacier: true },
        // Contrefort arrière gauche
        { x: -0.34, z: -0.78, baseY: -0.46, r: 0.54, h: 1.24, segs: 7, seed: 5.5, hasGlacier: false },
        // Contrefort arrière droit
        { x: 0.34, z: -0.76, baseY: -0.46, r: 0.54, h: 1.28, segs: 7, seed: 6.8, hasGlacier: false },
        // Éperon rocheux avant-droit encadrant le vallon
        { x: 0.86, z: -0.10, baseY: -0.46, r: 0.42, h: 0.82, segs: 7, seed: 3.3, hasGlacier: false },
        // Éperon rocheux avant-gauche
        { x: -0.88, z: -0.12, baseY: -0.46, r: 0.40, h: 0.76, segs: 7, seed: 7.4, hasGlacier: false }
    ];

    const cMeadow = new THREE.Color('#2F6930');
    const cScree = new THREE.Color('#5A5C58');
    const cGranite = new THREE.Color('#3B414D');
    const cSunlitRock = new THREE.Color('#6E706B');
    const cGlacier = new THREE.Color('#DDEEFF');
    const tmp = new THREE.Color();

    for (const pk of ridges) {
        const geo = new THREE.ConeGeometry(pk.r, pk.h, pk.segs, 7);
        const pos = geo.attributes.position;
        const colors = [];

        for (let i = 0; i < pos.count; i++) {
            let vx = pos.getX(i);
            let vy = pos.getY(i);
            let vz = pos.getZ(i);

            const hNorm = (vy + pk.h * 0.5) / pk.h; // 0 = base, 1 = sommet
            const angle = Math.atan2(vz, vx);

            // Arêtes granitiques sculptées typiques des Pyrénées
            const ridgeWave = Math.sin(angle * 3.0 + pk.seed) * 0.14 + Math.cos(angle * 5.0 - pk.seed * 1.4) * 0.06;
            const crag = (1 - hNorm * 0.78) * (ridgeWave + Math.sin(vy * 9.5 + angle * 2.0) * 0.045);

            vx *= 1 + crag;
            vz *= 1 + crag * 0.92;

            // Légère inclinaison pyramidale vers l'arrière pour dégager le haut du dôme
            vz -= hNorm * 0.08;

            // Confinement sphérique strict dans la boule de cristal (marge 0.065)
            const centerY = pk.baseY + pk.h * 0.5;
            const wx = pk.x + vx;
            const wy = centerY + vy;
            const wz = pk.z + vz;
            const dist = Math.hypot(wx, wy, wz);
            const maxAllowed = innerR - 0.065;
            if (dist > maxAllowed) {
                const s = maxAllowed / dist;
                pos.setXYZ(i, wx * s - pk.x, wy * s - centerY, wz * s - pk.z);
            } else {
                pos.setXYZ(i, vx, vy, vz);
            }

            // Coloration authentique d'ÉTÉ pyrénéen : prairie verte en bas -> éboulis ->
            // grand massif de granit sombre & crêtes ensoleillées + légers névés d'altitude dans les creux
            const inCouloir = Math.sin(angle * 3.0 + pk.seed + 1.1) > 0.58 && vz > -0.05;
            if (hNorm < 0.20) {
                tmp.lerpColors(cMeadow, cScree, hNorm / 0.20);
            } else if (hNorm < 0.62) {
                const rockShade = 0.5 + 0.5 * Math.sin(angle * 2.0 + pk.seed);
                tmp.lerpColors(cGranite, cSunlitRock, rockShade * 0.52);
                if (pk.hasGlacier && hNorm > 0.46 && inCouloir) {
                    tmp.lerp(cGlacier, 0.52);
                }
            } else {
                const rockShade = 0.5 + 0.5 * Math.cos(angle * 3.0 + hNorm * 4.0);
                tmp.lerpColors(cGranite, cSunlitRock, 0.30 + rockShade * 0.48);
                if (pk.hasGlacier && inCouloir && hNorm < 0.88) {
                    tmp.lerp(cGlacier, 0.62);
                }
            }
            colors.push(tmp.r, tmp.g, tmp.b);
        }

        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();

        const mesh = new THREE.Mesh(
            geo,
            new THREE.MeshStandardMaterial({
                vertexColors: true,
                roughness: 0.90,
                metalness: 0.04,
                flatShading: true
            })
        );
        mesh.position.set(pk.x, pk.baseY + pk.h * 0.5, pk.z);
        mesh.castShadow = shadowEnabled;
        mesh.receiveShadow = shadowEnabled;
        massif.add(mesh);
    }

    return massif;
}

/**
 * Construit le petit refuge pyrénéen en pierre & ardoise avec terrasse panoramique,
 * volets rouge & blanc et cheminée fumante, orienté face au Vignemale.
 */
function buildMountainRefuge(mats, shadowEnabled) {
    const g = new THREE.Group();

    // Socle pierre ancré dans la prairie
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.25), mats.graniteDark);
    plinth.position.y = 0.03;
    plinth.receiveShadow = shadowEnabled;
    g.add(plinth);

    // Murs en pierre du refuge
    const walls = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.19, 0.22), mats.refugeStone);
    walls.position.y = 0.16;
    walls.castShadow = shadowEnabled;
    walls.receiveShadow = shadowEnabled;
    g.add(walls);

    // Toit pentu en ardoise pyrénéenne (ExtrudeGeometry)
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.195, 0);
    roofShape.lineTo(0, 0.145);
    roofShape.lineTo(0.195, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.275, bevelEnabled: false });
    roofGeo.translate(0, 0, -0.1375);
    const roof = new THREE.Mesh(roofGeo, mats.slateRoof);
    roof.position.y = 0.248;
    roof.castShadow = shadowEnabled;
    g.add(roof);

    // Poutre faîtière en bois
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.285), mats.warmWood);
    ridgeBeam.position.set(0, 0.392, 0);
    g.add(ridgeBeam);

    // Petite cheminée en pierre
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.10, 0.044), mats.graniteDark);
    chimney.position.set(0.09, 0.38, -0.05);
    g.add(chimney);

    // Porte en bois chaleureuse + fenêtres lumineuses + volets rouge/blanc (côté +Z = face au Vignemale!)
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.098, 0.012), mats.warmWood);
    door.position.set(-0.06, 0.125, 0.112);
    g.add(door);

    const winPositions = [
        { x: 0.065, y: 0.155, z: 0.112, rotY: 0 },
        { x: 0, y: 0.285, z: 0.112, rotY: 0 },
        { x: 0.152, y: 0.155, z: 0, rotY: Math.PI * 0.5 },
        { x: -0.152, y: 0.155, z: 0, rotY: -Math.PI * 0.5 }
    ];
    for (let i = 0; i < winPositions.length; i++) {
        const w = winPositions[i];
        const wg = new THREE.Group();
        wg.position.set(w.x, w.y, w.z);
        wg.rotation.y = w.rotY;

        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.01), mats.refugeWindow);
        wg.add(pane);

        // Volets rouge et blanc emblématiques des refuges de montagne
        if (i !== 1) {
            for (const sx of [-1, 1]) {
                const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.05, 0.008), mats.shutterRed);
                shutter.position.set(sx * 0.034, 0, 0.002);
                wg.add(shutter);
                const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.014, 0.009), mats.shutterWhite);
                stripe.position.set(sx * 0.034, 0, 0.003);
                wg.add(stripe);
            }
        }
        g.add(wg);
    }

    // Terrasse panoramique en bois face au Vignemale (+Z)
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.022, 0.14), mats.terraceWood);
    terrace.position.set(0, 0.072, 0.18);
    terrace.receiveShadow = shadowEnabled;
    g.add(terrace);

    // Pilier de terrasse
    for (const px of [-0.145, 0.145]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.08, 6), mats.warmWood);
        post.position.set(px, 0.035, 0.235);
        g.add(post);
    }

    // Table de pique-nique alpine sur la terrasse
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.01, 0.048), mats.terraceWood);
    tableTop.position.set(0.085, 0.115, 0.185);
    g.add(tableTop);
    for (const tx of [0.055, 0.115]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.038, 0.042), mats.warmWood);
        leg.position.set(tx, 0.094, 0.185);
        g.add(leg);
    }

    // Volutes discrètes de fumée de cheminée
    const smokePuffs = [];
    for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(
            new THREE.SphereGeometry(0.022, 8, 6),
            new THREE.MeshBasicMaterial({ color: '#F3F7FB', transparent: true, opacity: 0.28, depthWrite: false })
        );
        puff.position.set(0.09, 0.45 + i * 0.05, -0.05);
        g.add(puff);
        smokePuffs.push(puff);
    }

    return { group: g, smokePuffs };
}

function buildAlpineConifer(mats, scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013 * scale, 0.02 * scale, 0.09 * scale, 6),
        mats.warmWood
    );
    trunk.position.y = 0.045 * scale;
    g.add(trunk);

    const tiers = [
        { y: 0.11, r: 0.085, h: 0.13 },
        { y: 0.19, r: 0.066, h: 0.12 },
        { y: 0.26, r: 0.044, h: 0.10 }
    ];
    for (const t of tiers) {
        const cone = new THREE.Mesh(
            new THREE.ConeGeometry(t.r * scale, t.h * scale, 7),
            mats.alpinePine
        );
        cone.position.y = t.y * scale;
        g.add(cone);
    }
    return g;
}

function buildHikingCouple(mats) {
    const g = new THREE.Group();

    const makeHiker = (xOffset, scaleH, topMat, pantsMat, hairMat, packMat, isClara) => {
        const p = new THREE.Group();
        p.position.x = xOffset;

        for (const lx of [-0.016, 0.016]) {
            const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.012, 0.011, 0.09 * scaleH, 7),
                pantsMat
            );
            leg.position.set(lx, 0.045 * scaleH, 0);
            p.add(leg);
        }

        const torso = new THREE.Mesh(
            new THREE.CylinderGeometry(0.027, 0.034, 0.094 * scaleH, 10),
            topMat
        );
        torso.position.y = 0.13 * scaleH;
        p.add(torso);

        // Petit sac à dos de randonnée pyrénéenne !
        const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.072 * scaleH, 0.028), packMat);
        backpack.position.set(0, 0.135 * scaleH, -0.032);
        p.add(backpack);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), mats.skin);
        head.position.y = 0.208 * scaleH;
        p.add(head);

        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.0365, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
            hairMat
        );
        hair.position.set(0, 0.215 * scaleH, -0.003);
        p.add(hair);

        if (isClara) {
            const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.024, 0.064, 8), hairMat);
            longHair.position.set(0, 0.178 * scaleH, -0.014);
            p.add(longHair);
        }

        return p;
    };

    const alexis = makeHiker(-0.04, 1.04, mats.alexisGreen, mats.alexisPants, mats.alexisHair, mats.packNavy, false);
    const clara = makeHiker(0.04, 0.96, mats.claraYellow, mats.claraPants, mats.claraHair, mats.packCoral, true);
    g.add(alexis, clara);

    return g;
}

/**
 * Construit le diorama complet 360° « Le Vignemale en Été & son Petit Refuge ».
 */
export function buildVignemaleWorld(R, shadowEnabled) {
    const group = new THREE.Group();
    const innerR = R * 0.945;

    const stoneTex = createRefugeStoneTexture();
    const tarnMat = createTarnWaterMaterial();

    const mats = {
        bowlUnder: new THREE.MeshStandardMaterial({ color: '#39553B', roughness: 0.85, metalness: 0.03 }),
        refugeStone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, metalness: 0.03 }),
        graniteDark: new THREE.MeshStandardMaterial({ color: '#61666E', roughness: 0.9, flatShading: true }),
        graniteLight: new THREE.MeshStandardMaterial({ color: '#8A8D92', roughness: 0.88, flatShading: true }),
        slateRoof: new THREE.MeshStandardMaterial({ color: '#303742', roughness: 0.72, metalness: 0.1 }),
        warmWood: new THREE.MeshStandardMaterial({ color: '#6B472D', roughness: 0.82 }),
        terraceWood: new THREE.MeshStandardMaterial({ color: '#9D6E46', roughness: 0.78 }),
        shutterRed: new THREE.MeshStandardMaterial({ color: '#BA3333', roughness: 0.65 }),
        shutterWhite: new THREE.MeshStandardMaterial({ color: '#F6F3EA', roughness: 0.68 }),
        refugeWindow: new THREE.MeshStandardMaterial({
            color: '#FFE09B',
            emissive: '#FFAE4D',
            emissiveIntensity: 1.05,
            roughness: 0.25
        }),
        alpinePine: new THREE.MeshStandardMaterial({ color: '#2F653A', roughness: 0.86 }),
        trailOchre: new THREE.MeshStandardMaterial({ color: '#C2AA80', roughness: 0.94 }),
        flowerYellow: new THREE.MeshStandardMaterial({ color: '#F8D448', roughness: 0.7 }),
        flowerViolet: new THREE.MeshStandardMaterial({ color: '#A988E6', roughness: 0.7 }),
        flowerWhite: new THREE.MeshStandardMaterial({ color: '#FAF8F2', roughness: 0.7 }),
        skin: new THREE.MeshStandardMaterial({ color: '#F0C5A2', roughness: 0.72 }),
        alexisGreen: new THREE.MeshStandardMaterial({ color: '#2D6B48', roughness: 0.75 }),
        alexisPants: new THREE.MeshStandardMaterial({ color: '#5D564C', roughness: 0.84 }),
        alexisHair: new THREE.MeshStandardMaterial({ color: '#3B281E', roughness: 0.85 }),
        claraYellow: new THREE.MeshStandardMaterial({ color: '#F2C94C', roughness: 0.72 }),
        claraPants: new THREE.MeshStandardMaterial({ color: '#F4F1E8', roughness: 0.78 }),
        claraHair: new THREE.MeshStandardMaterial({ color: '#2E1E17', roughness: 0.82 }),
        packNavy: new THREE.MeshStandardMaterial({ color: '#2C4968', roughness: 0.75 }),
        packCoral: new THREE.MeshStandardMaterial({ color: '#C9565A', roughness: 0.75 })
    };

    // 1. Bol inférieur sphérique jointif sans fente autour du bord
    const bowlGeo = new THREE.SphereGeometry(innerR, 44, 24, 0, Math.PI * 2, Math.PI * 0.578, Math.PI * 0.422);
    const bowlMesh = new THREE.Mesh(bowlGeo, mats.bowlUnder);
    bowlMesh.receiveShadow = shadowEnabled;
    group.add(bowlMesh);

    // 2. Prairie alpine d'été sculptée (avec dégradé vert émeraude & sentier)
    const capRadius = Math.sqrt(Math.max(0.1, innerR * innerR - 0.38 * 0.38));
    const meadowGeo = new THREE.CircleGeometry(capRadius, 48, 0, Math.PI * 2);
    // Subdiviser légèrement via anneaux pour une topographie douce
    const ringGeo = new THREE.PlaneGeometry(capRadius * 2, capRadius * 2, 34, 34);
    ringGeo.rotateX(-Math.PI * 0.5);
    const pos = ringGeo.attributes.position;
    const colors = [];
    const cLush = new THREE.Color('#2F6C30');
    const cSunGrass = new THREE.Color('#4D8E3E');
    const cTrail = new THREE.Color('#9C8662');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let z = pos.getZ(i);
        const r = Math.hypot(x, z);
        if (r > capRadius) {
            const s = capRadius / r;
            x *= s;
            z *= s;
        }
        const y = meadowHeightAt(x, z);
        pos.setXYZ(i, x, y, z);

        // Petit sentier GR10 serpentant devant le refuge vers le vallon
        const trailCenterX = -0.10 + Math.sin(z * 2.5) * 0.22;
        const distTrail = Math.abs(x - trailCenterX);
        const onTrail = z > 0.08 && z < 1.05 && distTrail < 0.075;

        if (onTrail) {
            tmp.copy(cTrail);
        } else {
            const sunMix = Math.max(0, Math.min(1, 0.45 + Math.sin(x * 3.1 + z * 2.4) * 0.35));
            tmp.lerpColors(cLush, cSunGrass, sunMix);
        }
        colors.push(tmp.r, tmp.g, tmp.b);
    }
    ringGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    ringGeo.computeVertexNormals();
    meadowGeo.dispose();

    const meadowMesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 })
    );
    meadowMesh.receiveShadow = shadowEnabled;
    group.add(meadowMesh);

    // 3. Petit laquet glaciaire turquoise entre le refuge et la face du Vignemale
    const tarnGeo = new THREE.CircleGeometry(0.25, 24);
    tarnGeo.rotateX(-Math.PI * 0.5);
    tarnGeo.scale(1.22, 1, 0.85);
    const tarnMesh = new THREE.Mesh(tarnGeo, tarnMat);
    tarnMesh.position.set(0.18, -0.455, 0.14);
    group.add(tarnMesh);

    // 4. LE GRAND VIGNEMALE EN ÉTÉ (massif sculptural dominant toute la moitié arrière)
    const vignetteMassif = buildVignemaleMassif(innerR, shadowEnabled);
    group.add(vignetteMassif);

    // 5. LE PETIT REFUGE DE MONTAGNE — ORIENTÉ DIRECTEMENT FACE AU VIGNEMALE !
    const refugePos = { x: -0.34, z: 0.62 };
    const { group: refugeGroup, smokePuffs } = buildMountainRefuge(mats, shadowEnabled);
    refugeGroup.position.set(refugePos.x, meadowHeightAt(refugePos.x, refugePos.z) - 0.015, refugePos.z);
    // Face +Z du refuge (porte, volets & terrasse bois) orientée droit vers la Pique Longue (-0.02, -0.46)
    const angleToVignemale = Math.atan2(-0.02 - refugePos.x, -0.46 - refugePos.z);
    refugeGroup.rotation.y = angleToVignemale;
    group.add(refugeGroup);

    // 6. Alexis & Clara en randonneurs d'été devant le refuge, face au Vignemale !
    const couplePos = { x: -0.10, z: 0.56 };
    const couple = buildHikingCouple(mats);
    couple.position.set(couplePos.x, meadowHeightAt(couplePos.x, couplePos.z) - 0.008, couplePos.z);
    couple.rotation.y = Math.atan2(-0.02 - couplePos.x, -0.46 - couplePos.z);
    group.add(couple);

    // 7. Cairn en pierres + poteau GR10 rouge/blanc près du sentier
    const cairnPos = { x: 0.16, z: 0.64 };
    const cairnY = meadowHeightAt(cairnPos.x, cairnPos.z);
    const cairnRadii = [0.034, 0.026, 0.019, 0.013];
    let cy = cairnY + 0.01;
    for (let i = 0; i < cairnRadii.length; i++) {
        const stone = new THREE.Mesh(
            new THREE.DodecahedronGeometry(cairnRadii[i], 0),
            i % 2 === 0 ? mats.graniteLight : mats.graniteDark
        );
        stone.scale.set(1.25, 0.62, 1.15);
        stone.position.set(cairnPos.x, cy, cairnPos.z);
        cy += cairnRadii[i] * 0.95;
        group.add(stone);
    }

    // Poteau balisé GR10 à gauche du refuge
    const signPos = { x: -0.62, z: 0.44 };
    const signY = meadowHeightAt(signPos.x, signPos.z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.16, 6), mats.warmWood);
    post.position.set(signPos.x, signY + 0.08, signPos.z);
    group.add(post);
    const blazeRed = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.015, 0.024), mats.shutterRed);
    blazeRed.position.set(signPos.x, signY + 0.125, signPos.z);
    group.add(blazeRed);
    const blazeWhite = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.015, 0.024), mats.shutterWhite);
    blazeWhite.position.set(signPos.x, signY + 0.142, signPos.z);
    group.add(blazeWhite);

    // 8. Blocs de granit pyrénéens & sapins/mélèzes d'altitude
    const boulders = [
        { x: 0.46, z: 0.24, s: 0.075 },
        { x: 0.62, z: 0.48, s: 0.065 },
        { x: -0.74, z: 0.24, s: 0.08 },
        { x: -0.02, z: 0.02, s: 0.055 },
        { x: 0.36, z: 0.78, s: 0.06 },
        { x: -0.52, z: 0.86, s: 0.055 }
    ];
    for (let i = 0; i < boulders.length; i++) {
        const b = boulders[i];
        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(b.s, 0),
            i % 2 === 0 ? mats.graniteDark : mats.graniteLight
        );
        rock.scale.set(1.3, 0.78, 1.05);
        rock.position.set(b.x, meadowHeightAt(b.x, b.z) + b.s * 0.28, b.z);
        rock.rotation.set(i * 0.5, i * 1.1, 0);
        group.add(rock);
    }

    const conifers = [
        { x: -0.82, z: 0.48, s: 0.92 },
        { x: -0.72, z: 0.68, s: 0.78 },
        { x: 0.78, z: 0.38, s: 0.96 },
        { x: 0.66, z: 0.64, s: 0.82 },
        { x: 0.88, z: 0.16, s: 0.84 },
        { x: -0.94, z: 0.22, s: 0.76 }
    ];
    for (const cf of conifers) {
        const tree = buildAlpineConifer(mats, cf.s);
        tree.position.set(cf.x, meadowHeightAt(cf.x, cf.z) - 0.015, cf.z);
        group.add(tree);
    }

    // 9. Petites fleurs sauvages d'été parsemées dans la prairie
    const flowerCoords = [
        [-0.50, 0.38], [-0.42, 0.82], [-0.14, 0.86], [0.06, 0.78],
        [0.28, 0.56], [0.46, 0.62], [0.54, 0.36], [-0.22, 0.34],
        [0.08, 0.42], [0.34, 0.86], [-0.66, 0.58], [0.58, 0.18]
    ];
    const flowerMats = [mats.flowerYellow, mats.flowerViolet, mats.flowerWhite];
    const flowerGeo = new THREE.SphereGeometry(0.014, 6, 5);
    for (let i = 0; i < flowerCoords.length; i++) {
        const [fx, fz] = flowerCoords[i];
        const f = new THREE.Mesh(flowerGeo, flowerMats[i % flowerMats.length]);
        f.position.set(fx, meadowHeightAt(fx, fz) + 0.014, fz);
        group.add(f);
    }

    function update(elapsedTime) {
        tarnMat.uniforms.uTime.value = elapsedTime;

        // Douce fumée qui s'élève de la cheminée du refuge
        for (let i = 0; i < smokePuffs.length; i++) {
            const puff = smokePuffs[i];
            const cycle = (elapsedTime * 0.28 + i * 0.33) % 1;
            puff.position.set(
                0.09 + Math.sin(cycle * 4.5 + i) * 0.025,
                0.44 + cycle * 0.22,
                -0.05 + Math.cos(cycle * 3.8 + i) * 0.02
            );
            puff.scale.setScalar(0.55 + cycle * 1.15);
            puff.material.opacity = (1 - cycle) * 0.28;
        }
    }

    function dispose() {
        stoneTex.dispose();
        tarnMat.dispose();
    }

    return { group, update, dispose };
}
