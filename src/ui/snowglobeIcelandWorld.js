import * as THREE from 'three';

/**
 * Monde 4 de « La Boule en Vacances » : L'Islande (Escarpement de Skógafoss & Massifs Volcaniques)
 *
 * Diorama 360° contenu strictement dans la sphère de cristal (rayon R = 1.62) :
 *   - Géologie islandaise réaliste (zéro cônes « patate », zéro paroi lisse) :
 *       · Plage de sable noir volcanique & prairie côtière de mousse vert émeraude
 *       · Escarpement basaltique en plateau vert (façon Skógafoss) coupé par une vraie gorge
 *       · Vallée glaciaire ouverte au-dessus de la cascade laissant voir la rivière d'altitude
 *       · Massifs volcaniques anguleux, stratifiés & asymétriques à gauche et à droite,
 *         avec ciel largement dégagé pour les aurores boréales
 *   - Grande cascade islandaise majestueuse & dégagée :
 *       · Crête d'eau arrondie basculant depuis la rivière du plateau supérieur
 *       · Double nappe parabolique 3D large + filet secondaire sur gradin de basalte
 *       · Orgues basaltiques hexagonales encastrées sur les flancs de la gorge
 *       · Surface d'eau unifiée (bassin d'impact bouillonnant -> rivière glaciaire -> lagon géothermal)
 *   - Petite église islandaise blanche au toit rouge vif & fenêtres chaudes
 *   - Alexis & Clara en explorateurs d'Islande (parka verte + parka jaune iconique)
 *   - Aurores boréales 3D émeraude-cyan-violet dansant librement au-dessus des crêtes
 */

function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
}

/**
 * Bruit de crête anguleux multi-octaves pour sculpter des arêtes volcaniques
 * naturelles (type fjords & hauts plateaux d'Islande).
 */
function volcanicRidgeNoise(x, z) {
    const a = 1 - Math.abs(Math.sin(x * 2.7 + z * 1.6 + 0.5));
    const b = 1 - Math.abs(Math.sin(x * -4.1 + z * 3.4 + 2.1));
    const c = 1 - Math.abs(Math.sin(x * 7.2 + z * -5.8 + 0.9));
    return a * a * 0.54 + b * b * 0.30 + c * 0.16;
}

const BOWL_RIM_Y = -0.445;

/**
 * Hauteur géologique continue du paysage d'Islande en tout point (x, z),
 * raccordée de manière 100 % étanche au bord du bol inférieur sur 360°.
 */
function icelandHeightAt(x, z, capRadius = 1.465) {
    const r = Math.hypot(x, z);

    // 1. Plaine côtière de sable noir & prairie de mousse au premier plan
    let h = BOWL_RIM_Y + Math.sin(x * 2.5 + 0.4) * Math.cos(z * 2.3 - 0.2) * 0.016;

    // Butte de mousse naturelle à gauche pour la petite église islandaise (-0.62, 0.24)
    const churchKnoll = Math.exp(-((x + 0.62) * (x + 0.62) * 1.15 + (z - 0.24) * (z - 0.24) * 1.25) * 4.5) * 0.115;
    h += churchKnoll;

    // 2. Escarpement basaltique en plateau (style Skógafoss) au milieu-arrière
    const gorgeIndent = Math.exp(-Math.pow((x - 0.24) / 0.24, 2)) * 0.13;
    const cliffLineZ = -0.20 - Math.sin(x * 1.7 - 0.2) * 0.045 - gorgeIndent;
    const cliffT = smoothstep(cliffLineZ + 0.075, cliffLineZ - 0.095, z);

    // Plateau supérieur plat et verdoyant autour de y ≈ +0.105
    const plateauHeight = 0.55 + Math.sin(x * 3.4 + z * 2.1) * 0.016;
    h += cliffT * plateauHeight;

    // 3. Massifs volcaniques anguleux & asymétriques encadrant la vallée glaciaire ouverte
    const ridge = volcanicRidgeNoise(x * 1.30, z * 1.30);
    const crag = volcanicRidgeNoise(x * 2.9 - 1.1, z * 2.9 + 0.7);

    // Massif principal stratifié à l'arrière-gauche (sommet ~+0.72, bien inscrit dans la sphère)
    const lx = (x + 0.44) * 1.12;
    const lz = (z + 0.54) * 1.26;
    const leftMassif = Math.exp(-(lx * lx + lz * lz) * 3.6) * (0.44 + ridge * 0.30);

    // Épaulement crénelé intermédiaire à gauche
    const l2x = (x + 0.78) * 1.45;
    const l2z = (z + 0.24) * 1.45;
    const leftShoulder = Math.exp(-(l2x * l2x + l2z * l2z) * 4.4) * (0.24 + crag * 0.12);

    // Massif volcanique secondaire à l'arrière-droite (sommet ~+0.55)
    const rx = (x - 0.68) * 1.24;
    const rz = (z + 0.46) * 1.30;
    const rightMassif = Math.exp(-(rx * rx + rz * rz) * 4.0) * (0.32 + ridge * 0.22);

    // Crête lointaine basse tout au fond derrière la vallée supérieure
    const bx = (x - 0.12) * 1.05;
    const bz = (z + 0.86) * 1.75;
    const farBackRidge = Math.exp(-(bx * bx + bz * bz) * 3.8) * (0.20 + ridge * 0.14);

    let massifAdd = leftMassif + leftShoulder + rightMassif + farBackRidge;

    // Gradins basaltiques horizontaux (strates volcaniques islandaises)
    if (massifAdd > 0.03) {
        const strata = Math.sin(massifAdd * 30.0) * 0.016;
        massifAdd += strata + (crag - 0.5) * 0.035 * Math.min(1, massifAdd * 2.2);
    }

    // Dégagement net de la vallée glaciaire supérieure autour de x ≈ 0.24
    const valleyOpenMask = 1 - Math.exp(-Math.pow((x - 0.24) / 0.28, 2)) * smoothstep(-0.96, -0.38, z) * 0.84;
    h += massifAdd * valleyOpenMask;

    // 4. Lit de la rivière d'altitude creusé dans le plateau vert jusqu'à la lèvre de la cascade
    const upperRiverX = 0.24 - Math.max(0, -z - 0.34) * 0.16;
    const upperRiverZone = smoothstep(-0.28, -0.38, z) * smoothstep(-0.92, -0.52, z);
    const upperRiverCut = Math.exp(-Math.pow((x - upperRiverX) / 0.16, 2)) * upperRiverZone * 0.11;
    h -= upperRiverCut;

    // 5. Bassin dégagé au pied de la cascade (0.24, -0.14)
    const plungeCut = Math.exp(-((x - 0.24) * (x - 0.24) * 0.95 + (z + 0.14) * (z + 0.14) * 1.25) * 13.5) * 0.125;
    h -= plungeCut;

    // 6. Lit continu de la rivière reliant le bassin de la cascade au lagon géothermal (0.46, 0.30)
    if (z > -0.19 && z < 0.38) {
        const t = (z + 0.19) / 0.57;
        const riverCenterX = 0.24 + t * 0.22 + Math.sin(t * Math.PI) * 0.04;
        const riverWidth = 0.155 - Math.sin(t * Math.PI) * 0.025;
        const riverCut = Math.exp(-Math.pow((x - riverCenterX) / riverWidth, 2)) * 0.092 *
            smoothstep(-0.19, -0.08, z) * smoothstep(0.38, 0.24, z);
        h -= riverCut;
    }

    // 7. Bassin du lagon géothermal (Blue Lagoon) à l'avant-droite (0.46, 0.30)
    const lagoonCut = Math.exp(-((x - 0.46) * (x - 0.46) * 1.05 + (z - 0.30) * (z - 0.30) * 1.28) * 9.2) * 0.13;
    h -= lagoonCut;

    // 8. Raccord 100 % étanche sur 360° au bord supérieur du bol sphérique (zéro jour ni lévitation vu de dos !)
    const outerSkirt = smoothstep(capRadius * 0.72, capRadius * 0.975, r);
    h = h * (1 - outerSkirt) + BOWL_RIM_Y * outerSkirt;

    return h;
}

/**
 * Texture procédurale de strates volcaniques pour enrichir la roche basaltique.
 */
function createBasaltRockTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 4) {
        const band = 228 + Math.floor(Math.sin(y * 0.26) * 15 + Math.cos(y * 0.65) * 8);
        ctx.fillStyle = `rgb(${band},${band},${band})`;
        ctx.fillRect(0, y, 256, 4);
    }
    for (let i = 0; i < 360; i++) {
        const x = (i * 79) % 256;
        const y = (i * 131) % 256;
        const v = 204 + ((i * 31) % 44);
        ctx.fillStyle = `rgba(${v},${v},${v},0.32)`;
        ctx.fillRect(x, y, 5 + (i % 5), 2 + (i % 3));
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.0, 3.0);
    return tex;
}

/**
 * Shader d'eau unifiée pour la vallée :
 *   - Eau glaciaire bleu-sarcelle profonde + anneaux d'écume vive à l'impact de la cascade (0.26, -0.15)
 *   - Courant doux et naturel le long de la rivière
 *   - Transition organique vers le bleu laiteux géothermal du Blue Lagoon (0.48, 0.30)
 * Aucune coupure rectangulaire ni motif rayé artificiel !
 */
function createUnifiedValleyWaterMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: {
            uTime: { value: 0 }
        },
        vertexShader: `
            varying vec3 vWorldPos;
            void main() {
                vWorldPos = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            varying vec3 vWorldPos;

            void main() {
                vec2 p = vWorldPos.xz;

                // Distance au point d'impact de la cascade (0.24, -0.14)
                float dPlunge = length((p - vec2(0.24, -0.14)) * vec2(0.95, 1.15));
                // Distance au centre du lagon géothermal (0.46, 0.30)
                float dLagoon = length((p - vec2(0.46, 0.30)) * vec2(1.0, 1.12));

                // Transition douce entre eau glaciaire profonde (cascade/rivière) et bleu laiteux géothermal (lagon)
                float lagoonMix = smoothstep(0.46, 0.14, dLagoon);

                // Ondulations organiques douces qui s'écoulent de la cascade vers le lagon
                float w1 = sin(p.x * 26.0 + p.y * 18.0 - uTime * 2.1) * 0.5 + 0.5;
                float w2 = cos(p.x * 19.0 - p.y * 31.0 + uTime * 2.8) * 0.5 + 0.5;
                float ripple = w1 * 0.55 + w2 * 0.45;

                vec3 glacialDeep = vec3(0.10, 0.44, 0.58);
                vec3 glacialLight = vec3(0.24, 0.72, 0.84);
                vec3 lagoonMilky = vec3(0.46, 0.91, 0.95);
                vec3 auroraTint = vec3(0.22, 0.94, 0.74);

                vec3 baseWater = mix(glacialDeep, glacialLight, ripple * 0.55 + smoothstep(0.32, 0.08, dPlunge) * 0.35);
                vec3 col = mix(baseWater, lagoonMilky, lagoonMix * 0.86);
                col += vec3(0.06, 0.10, 0.12) * ripple;
                col = mix(col, auroraTint, 0.10 * (0.5 + 0.5 * sin(uTime * 0.85 + p.x * 5.0)));

                // Écume blanche bouillonnante + ondes concentriques autour de l'impact de la cascade
                float waveRings = sin(dPlunge * 38.0 - uTime * 5.2 + sin(p.x * 18.0) * 0.6) * 0.5 + 0.5;
                float impactCore = smoothstep(0.16, 0.02, dPlunge);
                float impactRipples = smoothstep(0.29, 0.10, dPlunge) * smoothstep(0.56, 0.94, waveRings) * 0.55;
                float foam = clamp(impactCore * 0.92 + impactRipples, 0.0, 1.0);
                col = mix(col, vec3(0.96, 0.99, 1.0), foam);

                gl_FragColor = vec4(col, 0.94);
            }
        `
    });
}

function createUpperHighlandRiverMaterial() {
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
                // Courant doux vers la lèvre de la cascade (vUv.y : 1 -> 0)
                float f1 = sin(vUv.y * 22.0 + uTime * 4.4 + sin(vUv.x * 8.0)) * 0.5 + 0.5;
                float f2 = cos(vUv.x * 16.0 + vUv.y * 15.0 + uTime * 3.1) * 0.5 + 0.5;
                float flow = f1 * 0.6 + f2 * 0.4;
                // Accélération écumeuse juste avant le rebord de la cascade (vUv.y proche de 0)
                float lipWhite = smoothstep(0.28, 0.0, vUv.y);
                float edgeMask = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);

                vec3 glacial = vec3(0.18, 0.62, 0.78);
                vec3 bright = vec3(0.58, 0.90, 0.96);
                vec3 col = mix(glacial, bright, flow * 0.65);
                col = mix(col, vec3(0.95, 0.99, 1.0), clamp(lipWhite * 0.75 + smoothstep(0.75, 0.98, flow) * 0.30, 0.0, 1.0));
                gl_FragColor = vec4(col, edgeMask * 0.94);
            }
        `
    });
}

function createWaterfallSheetMaterial(isOuterVeil = false) {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
            uTime: { value: 0 },
            uVeil: { value: isOuterVeil ? 1.0 : 0.0 }
        },
        vertexShader: `
            uniform float uTime;
            uniform float uVeil;
            varying vec2 vUv;
            void main() {
                vUv = uv;
                vec3 p = position;
                float fallT = 1.0 - uv.y;
                p.z += sin(uv.x * 14.0 + uv.y * 10.0 + uTime * 5.8) * 0.005 * fallT * (1.0 + uVeil * 0.8);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform float uVeil;
            varying vec2 vUv;
            void main() {
                // Filaments verticaux fins et naturels (eau qui accélère vers le bas : vUv.y 1 -> 0)
                float s1 = sin(vUv.x * 38.0 + sin(vUv.y * 10.0 + uTime * 5.2) * 1.1) * 0.5 + 0.5;
                float s2 = sin(vUv.x * 74.0 + vUv.y * 24.0 + uTime * 9.0) * 0.5 + 0.5;
                float s3 = sin(vUv.x * 22.0 + vUv.y * 15.0 + uTime * 6.4) * 0.5 + 0.5;
                float filaments = s1 * 0.45 + s2 * 0.35 + s3 * 0.20;

                // Crête blanche dense en haut + panache aéré intense en bas
                float lipFoam = smoothstep(0.84, 1.0, vUv.y);
                float baseFoam = smoothstep(0.28, 0.0, vUv.y);
                float aerated = clamp(lipFoam * 0.78 + baseFoam * 0.94 + smoothstep(0.38, 0.86, filaments) * 0.65, 0.0, 1.0);

                vec3 glacialBlue = vec3(0.34, 0.78, 0.92);
                vec3 foamWhite = vec3(0.96, 0.99, 1.0);
                vec3 auroraTint = vec3(0.54, 0.96, 0.88);

                vec3 col = mix(glacialBlue, foamWhite, aerated);
                col = mix(col, auroraTint, 0.08 * (1.0 - aerated));

                float jitter = sin(vUv.y * 16.0 + uTime * 4.8) * 0.025;
                float sideMask = smoothstep(0.0, 0.14 + jitter, vUv.x) * smoothstep(1.0, 0.86 - jitter, vUv.x);
                float alpha = sideMask * (uVeil > 0.5 ? (0.30 + aerated * 0.32) : (0.82 + aerated * 0.16));
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
}

function createIcelandAuroraMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 }
        },
        vertexShader: `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
                vUv = uv;
                vec3 p = position;
                float sway = sin(uv.x * 8.5 + uTime * 0.95) * 0.055 + cos(uv.x * 13.0 - uTime * 0.7) * 0.025;
                p.z += sway;
                p.y += sin(uv.x * 5.0 + uTime * 0.65) * 0.035;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
                float curtain = sin(vUv.x * 20.0 + uTime * 1.1) * 0.35 + sin(vUv.x * 34.0 - uTime * 0.8) * 0.25 + 0.55;
                float vertFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.24, vUv.y);
                float horizFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

                vec3 emerald = vec3(0.14, 0.98, 0.62);
                vec3 cyan = vec3(0.18, 0.84, 0.98);
                vec3 violet = vec3(0.62, 0.36, 0.98);

                vec3 col = mix(emerald, cyan, smoothstep(0.25, 0.65, vUv.y));
                col = mix(col, violet, smoothstep(0.62, 0.98, vUv.y));

                float alpha = clamp(curtain * vertFade * horizFade * 0.74, 0.0, 0.82);
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
}

/**
 * Construit le terrain volcanique facetté haute résolution (84 × 84) :
 *   - `flatShading: true` donne aux falaises et crêtes un vrai relief rocheux cristallin
 *     (fini l'aspect « pâte à modeler » ou cônes patate !)
 *   - Coloration géologique selon l'altitude et la pente réelle :
 *       · Falaises abruptes -> basalte sombre stratifié (#1C222B / #323C4A)
 *       · Plateaux & pentes douces -> mousse vert émeraude & toundra olive typiques d'Islande
 *       · Hauts creux rocheux -> fines veines de neige glaciaire naturelles
 *       · Avant-plan & rives -> sable noir volcanique
 */
function buildSculptedIcelandTerrain(innerR, capRadius, basaltTex, shadowEnabled) {
    const segs = 84;
    const geo = new THREE.PlaneGeometry(capRadius * 2, capRadius * 2, segs, segs);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = [];

    const cBlackSand = new THREE.Color('#191E25');
    const cWetBasalt = new THREE.Color('#1D242E');
    const cBasaltSlate = new THREE.Color('#35404E');
    const cMossDeep = new THREE.Color('#335E24');
    const cMossVelvet = new THREE.Color('#568534');
    const cTundraOlive = new THREE.Color('#6C7E36');
    const cGlacierSnow = new THREE.Color('#D8EBF8');
    const tmp = new THREE.Color();

    const eps = 0.032;
    const maxAllowed = innerR - 0.055;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let z = pos.getZ(i);
        const r = Math.hypot(x, z);
        const clampedToRim = r >= capRadius * 0.992;
        if (r > capRadius) {
            const s = capRadius / r;
            x *= s;
            z *= s;
        }

        let y = clampedToRim ? BOWL_RIM_Y - 0.002 : icelandHeightAt(x, z, capRadius);

        const dist3 = Math.hypot(x, y, z);
        if (!clampedToRim && dist3 > maxAllowed) {
            const s = maxAllowed / dist3;
            x *= s;
            y *= s;
            z *= s;
        }
        pos.setXYZ(i, x, y, z);

        const dhx = (icelandHeightAt(x + eps, z, capRadius) - icelandHeightAt(x - eps, z, capRadius)) / (2 * eps);
        const dhz = (icelandHeightAt(x, z + eps, capRadius) - icelandHeightAt(x, z - eps, capRadius)) / (2 * eps);
        const slope = Math.hypot(dhx, dhz);

        const distLagoon = Math.hypot((x - 0.46) * 1.05, (z - 0.30) * 1.25);
        const distPlunge = Math.hypot(x - 0.24, z + 0.14);
        const onBlackBeach = z > 0.65 || distLagoon < 0.44 || distPlunge < 0.28;

        const strataWave = 0.5 + 0.5 * Math.sin(y * 32.0 + x * 2.2);
        const mossPatch = 0.5 + 0.5 * Math.sin(x * 3.8 - z * 3.1 + Math.cos(x * 6.5) * 0.45);

        if (onBlackBeach && y < -0.36) {
            const sandVar = 0.5 + 0.5 * Math.sin(x * 8.0 + z * 6.5);
            tmp.lerpColors(cBlackSand, cWetBasalt, sandVar * 0.60);
        } else if (slope > 0.92) {
            // Falaises volcaniques sombres stratifiées
            tmp.lerpColors(cWetBasalt, cBasaltSlate, strataWave * 0.72);
            if (slope < 1.32 && strataWave > 0.65 && y < 0.34) {
                tmp.lerp(cMossDeep, 0.32);
            }
        } else if (y > 0.24) {
            // Hauts plateaux & crêtes volcaniques : alternance mousse rase, basalte & névés dans les creux
            tmp.lerpColors(cWetBasalt, cBasaltSlate, strataWave * 0.62);
            const mossAlt = smoothstep(0.56, 0.20, y) * smoothstep(0.95, 0.25, slope);
            tmp.lerp(cMossVelvet, mossAlt * 0.78);
            tmp.lerp(cTundraOlive, mossAlt * 0.25);

            const gullyNoise = Math.sin(x * 5.8 + z * 5.2) * Math.cos(x * 2.8 - z * 4.4);
            const snowFactor = smoothstep(0.32, 0.62, y) * smoothstep(0.80, 0.20, slope) * smoothstep(-0.18, 0.42, gullyNoise);
            tmp.lerp(cGlacierSnow, Math.min(0.84, snowFactor * 0.92));
        } else {
            // Plateau vert au-dessus de la falaise (y ≈ +0.10) & prairies côtières
            tmp.lerpColors(cMossDeep, cMossVelvet, mossPatch);
            if (y > -0.05) {
                // Mousse particulièrement fraîche et vive sur le plateau de Skógafoss
                tmp.lerp(cTundraOlive, 0.22 * mossPatch);
            }
            const rockMix = smoothstep(0.58, 0.96, slope);
            tmp.lerp(cWetBasalt, rockMix * 0.76);
        }

        colors.push(tmp.r, tmp.g, tmp.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: basaltTex,
        roughness: 0.90,
        metalness: 0.04,
        flatShading: true
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = shadowEnabled;
    mesh.receiveShadow = shadowEnabled;
    return mesh;
}

/**
 * Construit la grande cascade islandaise (façon Skógafoss / Svartifoss) :
 *   - Rivière glaciaire visible sur le plateau vert supérieur qui roule sur la corniche
 *   - Large nappe d'eau parabolique 3D à crête arrondie + voile d'écume + filet latéral
 *   - Orgues basaltiques hexagonales encastrées sur les flancs gauche & droit de la gorge
 *     (dégageant complètement la vue de face sur l'impact dans le bassin !)
 */
function buildSkogafossWaterfall(mats, waterfallCoreMat, waterfallVeilMat, upperRiverMat, shadowEnabled) {
    const g = new THREE.Group();

    const lipX = 0.24;
    const lipY = 0.095;
    const lipZ = -0.325;
    const poolY = -0.468;
    const poolZ = -0.14;

    // 1. Orgues basaltiques hexagonales encastrées proprement sur les deux parois latérales de la gorge
    const gorgeColumns = [
        // Paroi gauche de la gorge
        { x: -0.02, z: -0.30, r: 0.056, topY: 0.11 },
        { x: 0.04, z: -0.34, r: 0.058, topY: 0.12 },
        { x: 0.02, z: -0.23, r: 0.050, topY: 0.01 },
        { x: -0.06, z: -0.24, r: 0.054, topY: -0.04 },
        // Paroi sombre immédiatement derrière la lame d'eau
        { x: 0.14, z: -0.39, r: 0.072, topY: 0.09 },
        { x: 0.24, z: -0.40, r: 0.076, topY: 0.09 },
        { x: 0.34, z: -0.39, r: 0.072, topY: 0.09 },
        // Paroi droite de la gorge
        { x: 0.43, z: -0.33, r: 0.058, topY: 0.12 },
        { x: 0.49, z: -0.27, r: 0.056, topY: 0.08 },
        { x: 0.44, z: -0.23, r: 0.050, topY: -0.01 },
        { x: 0.52, z: -0.20, r: 0.048, topY: -0.08 }
    ];

    const colBaseY = -0.50;
    for (let i = 0; i < gorgeColumns.length; i++) {
        const c = gorgeColumns[i];
        const colH = Math.max(0.18, c.topY - colBaseY);
        const colGeo = new THREE.CylinderGeometry(c.r, c.r * 1.04, colH, 6);
        const colMesh = new THREE.Mesh(colGeo, i % 3 === 0 ? mats.basaltLight : mats.basaltDark);
        colMesh.position.set(c.x, colBaseY + colH * 0.5, c.z);
        colMesh.rotation.y = (i % 2) * (Math.PI / 6);
        colMesh.castShadow = shadowEnabled;
        colMesh.receiveShadow = shadowEnabled;
        g.add(colMesh);

        if (c.topY > 0.06 && Math.abs(c.x - lipX) > 0.16) {
            const moss = new THREE.Mesh(
                new THREE.CylinderGeometry(c.r * 0.90, c.r * 1.02, 0.032, 6),
                mats.mossBright
            );
            moss.position.set(c.x, c.topY + 0.01, c.z);
            moss.rotation.y = colMesh.rotation.y;
            g.add(moss);
        }
    }

    // 2. Rivière glaciaire visible sur le plateau vert supérieur qui s'avance jusqu'à la crête
    const upperRiverGeo = new THREE.PlaneGeometry(0.30, 0.44, 8, 12);
    const urPos = upperRiverGeo.attributes.position;
    for (let i = 0; i < urPos.count; i++) {
        const lx = urPos.getX(i); // -0.15..+0.15
        const ly = urPos.getY(i); // +0.22 = amont -> -0.22 = lèvre
        const t = Math.max(0, Math.min(1, (0.22 - ly) / 0.44)); // 0 amont -> 1 lèvre
        const wz = -0.74 + t * (lipZ + 0.74);
        const wx = lipX - (1 - t) * 0.07 + lx * (0.78 + t * 0.24);
        const wy = lipY + (1 - t) * 0.030 - Math.pow(t, 5.0) * 0.012;
        urPos.setXYZ(i, wx, wy, wz);
    }
    upperRiverGeo.computeVertexNormals();
    const upperRiverMesh = new THREE.Mesh(upperRiverGeo, upperRiverMat);
    g.add(upperRiverMesh);

    // 3. Helper pour une nappe de cascade 3D à crête arrondie + chute parabolique naturelle
    const buildCascadingSheet = (widthTop, widthBottom, zOffset, xOffset, heightDrop, material) => {
        const segX = 14;
        const segY = 22;
        const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
        const pos = geo.attributes.position;

        for (let i = 0; i < pos.count; i++) {
            const u = pos.getX(i); // -0.5..+0.5
            const v = pos.getY(i); // +0.5 en haut -> -0.5 en bas
            const t = Math.max(0, Math.min(1, 0.5 - v)); // 0 = crête sur plateau -> 1 = immersion dans le bassin

            const curW = widthTop * (1 - t) + widthBottom * t;
            const archZ = Math.cos(u * Math.PI) * 0.026;
            const wx = lipX + xOffset + u * curW;

            // Profil réaliste : arrondi fluide au basculement sur la lèvre (t < 0.12) puis chute parabolique
            const wy = lipY - Math.pow(t, 1.52) * heightDrop;
            const wz = lipZ + zOffset + archZ + t * 0.14 + Math.pow(t, 1.8) * 0.05;

            pos.setXYZ(i, wx, wy, wz);
        }
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, material);
    };

    const dropH = lipY - poolY + 0.025;
    const mainFall = buildCascadingSheet(0.30, 0.36, 0.0, 0.0, dropH, waterfallCoreMat);
    const outerVeil = buildCascadingSheet(0.32, 0.42, 0.020, 0.0, dropH, waterfallVeilMat);
    // Filet latéral discret sur le rebord droit
    const sideTrickle = buildCascadingSheet(0.055, 0.078, -0.004, 0.175, dropH * 0.95, waterfallVeilMat);
    g.add(mainFall, outerVeil, sideTrickle);

    // 4. Panache de brume fraîche animé au pied de la cascade
    const mistPuffs = [];
    for (let i = 0; i < 7; i++) {
        const puff = new THREE.Mesh(
            new THREE.SphereGeometry(0.056, 8, 6),
            new THREE.MeshBasicMaterial({
                color: '#E8FBFF',
                transparent: true,
                opacity: 0.28,
                depthWrite: false
            })
        );
        puff.userData = {
            baseX: lipX - 0.14 + (i / 6) * 0.28,
            baseZ: poolZ + 0.01 + (i % 2) * 0.04,
            offset: i / 7
        };
        puff.position.set(puff.userData.baseX, poolY + 0.04, puff.userData.baseZ);
        g.add(puff);
        mistPuffs.push(puff);
    }

    return { group: g, mistPuffs };
}

/**
 * Construit la petite église islandaise emblématique (murs blancs, toit rouge vif, clocher),
 * perchée sur la colline de mousse volcanique.
 */
function buildIcelandicChurch(mats, shadowEnabled) {
    const g = new THREE.Group();

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.19), mats.basaltDark);
    plinth.position.y = 0.024;
    plinth.receiveShadow = shadowEnabled;
    g.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.15, 0.16), mats.churchWhite);
    body.position.y = 0.125;
    body.castShadow = shadowEnabled;
    body.receiveShadow = shadowEnabled;
    g.add(body);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.102, 0);
    roofShape.lineTo(0, 0.125);
    roofShape.lineTo(0.102, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.255, bevelEnabled: false });
    roofGeo.translate(0, 0, -0.1275);
    roofGeo.rotateY(Math.PI * 0.5);
    const roof = new THREE.Mesh(roofGeo, mats.churchRedRoof);
    roof.position.y = 0.198;
    roof.castShadow = shadowEnabled;
    g.add(roof);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.11, 0.062), mats.churchWhite);
    tower.position.set(0.072, 0.29, 0);
    tower.castShadow = shadowEnabled;
    g.add(tower);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.115, 4), mats.churchRedRoof);
    spire.position.set(0.072, 0.398, 0);
    spire.rotation.y = Math.PI * 0.25;
    spire.castShadow = shadowEnabled;
    g.add(spire);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.042, 0.007), mats.warmGold);
    crossV.position.set(0.072, 0.472, 0);
    g.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.026), mats.warmGold);
    crossH.position.set(0.072, 0.478, 0);
    g.add(crossH);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.076, 0.042), mats.churchRedRoof);
    door.position.set(0.116, 0.095, 0);
    g.add(door);

    const winOffsets = [
        { x: -0.05, y: 0.125, z: 0.082, rotY: 0 },
        { x: 0.035, y: 0.125, z: 0.082, rotY: 0 },
        { x: -0.05, y: 0.125, z: -0.082, rotY: Math.PI },
        { x: 0.035, y: 0.125, z: -0.082, rotY: Math.PI }
    ];
    for (const w of winOffsets) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.052, 0.008), mats.warmWindow);
        pane.position.set(w.x, w.y, w.z);
        pane.rotation.y = w.rotY;
        g.add(pane);
    }

    return g;
}

/**
 * Construit les deux avatars d'Alexis & Clara en tenue d'exploration d'Islande :
 *   - Alexis : parka nordique vert sapin, bonnet bleu nuit, écharpe dorée & sac à dos
 *   - Clara : parka jaune moutarde iconique d'Islande, longs cheveux bruns, bonnet bordeaux & écharpe crème
 */
function buildIcelandCouple(mats, shadowEnabled) {
    const g = new THREE.Group();

    const makeExplorer = ({
        xOffset,
        scaleH,
        parkaMat,
        pantsMat,
        hairMat,
        beanieMat,
        scarfMat,
        packMat,
        isClara
    }) => {
        const p = new THREE.Group();
        p.position.x = xOffset;

        for (const lx of [-0.021, 0.021]) {
            const boot = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.026, 0.042), mats.bootDark);
            boot.position.set(lx, 0.013, 0.006);
            p.add(boot);

            const leg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.016, 0.014, 0.105 * scaleH, 8),
                pantsMat
            );
            leg.position.set(lx, 0.066 * scaleH, 0);
            leg.castShadow = shadowEnabled;
            p.add(leg);
        }

        const parka = new THREE.Mesh(
            new THREE.CylinderGeometry(0.038, 0.052, 0.138 * scaleH, 10),
            parkaMat
        );
        parka.position.y = 0.172 * scaleH;
        parka.castShadow = shadowEnabled;
        p.add(parka);

        const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.098 * scaleH, 7), parkaMat);
        leftArm.position.set(-0.050, 0.17 * scaleH, 0.005);
        leftArm.rotation.z = isClara ? -0.26 : 0.16;
        p.add(leftArm);

        const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.098 * scaleH, 7), parkaMat);
        rightArm.position.set(0.050, 0.17 * scaleH, 0.005);
        rightArm.rotation.z = isClara ? -0.16 : 0.26;
        p.add(rightArm);

        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.013, 7, 14), scarfMat);
        scarf.rotation.x = Math.PI * 0.5;
        scarf.position.y = 0.244 * scaleH;
        p.add(scarf);

        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.088 * scaleH, 0.034), packMat);
        pack.position.set(0, 0.178 * scaleH, -0.046);
        p.add(pack);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), mats.skin);
        head.position.y = 0.286 * scaleH;
        head.castShadow = shadowEnabled;
        p.add(head);

        for (const ex of [-0.014, 0.014]) {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), mats.eyeDark);
            eye.position.set(ex, 0.287 * scaleH, 0.041);
            p.add(eye);
        }

        if (isClara) {
            const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.096, 10), hairMat);
            longHair.position.set(0, 0.244 * scaleH, -0.014);
            p.add(longHair);
            for (const sx of [-0.036, 0.036]) {
                const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.072, 6), hairMat);
                strand.position.set(sx, 0.262 * scaleH, 0.012);
                p.add(strand);
            }
        } else {
            const hairRim = new THREE.Mesh(
                new THREE.SphereGeometry(0.0475, 10, 8, 0, Math.PI * 2, 0.34, Math.PI * 0.34),
                hairMat
            );
            hairRim.position.set(0, 0.288 * scaleH, -0.004);
            p.add(hairRim);
        }

        const beanie = new THREE.Mesh(
            new THREE.SphereGeometry(0.049, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
            beanieMat
        );
        beanie.position.set(0, 0.300 * scaleH, -0.002);
        p.add(beanie);

        const pompon = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), scarfMat);
        pompon.position.set(0, 0.350 * scaleH, -0.004);
        p.add(pompon);

        return p;
    };

    const alexis = makeExplorer({
        xOffset: -0.058,
        scaleH: 1.08,
        parkaMat: mats.alexisParka,
        pantsMat: mats.darkPants,
        hairMat: mats.alexisHair,
        beanieMat: mats.alexisBeanie,
        scarfMat: mats.alexisScarf,
        packMat: mats.packNavy,
        isClara: false
    });

    const clara = makeExplorer({
        xOffset: 0.058,
        scaleH: 1.00,
        parkaMat: mats.claraParka,
        pantsMat: mats.darkPants,
        hairMat: mats.claraHair,
        beanieMat: mats.claraBeanie,
        scarfMat: mats.claraScarf,
        packMat: mats.packCoral,
        isClara: true
    });

    g.add(alexis, clara);
    return g;
}

/**
 * Construit le ruban d'aurore boréale 3D courbé dans le ciel dégagé au-dessus des montagnes.
 */
function buildIcelandAuroraArch(innerR, auroraMat) {
    const group = new THREE.Group();

    const makeRibbon = (radius, yBase, height, arcStart, arcLen) => {
        const segX = 36;
        const segY = 8;
        const geo = new THREE.PlaneGeometry(1, height, segX, segY);
        const pos = geo.attributes.position;

        for (let i = 0; i < pos.count; i++) {
            const u = pos.getX(i) + 0.5;
            const v = pos.getY(i);
            const angle = arcStart + u * arcLen;
            const waveR = radius + Math.sin(u * Math.PI * 2.4) * 0.14;
            const wx = Math.sin(angle) * waveR;
            const wz = -Math.cos(angle) * waveR;
            const wy = yBase + v + Math.sin(u * Math.PI) * 0.16;

            const dist = Math.hypot(wx, wy, wz);
            const maxAllowed = innerR - 0.13;
            if (dist > maxAllowed) {
                const s = maxAllowed / dist;
                pos.setXYZ(i, wx * s, wy * s, wz * s);
            } else {
                pos.setXYZ(i, wx, wy, wz);
            }
        }
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, auroraMat);
        mesh.renderOrder = 6;
        return mesh;
    };

    const mainArch = makeRibbon(0.84, 0.84, 0.42, -Math.PI * 0.58, Math.PI * 1.16);
    const secondArch = makeRibbon(0.58, 0.98, 0.34, -Math.PI * 0.42, Math.PI * 0.88);
    group.add(mainArch, secondArch);
    return group;
}

/**
 * Construit le diorama complet 360° « L'Islande ».
 */
export function buildIcelandWorld(R, shadowEnabled) {
    const group = new THREE.Group();
    const innerR = R * 0.945;
    const bowlPhiStart = Math.acos(BOWL_RIM_Y / innerR);
    const bowlPhiLength = Math.PI - bowlPhiStart;
    const capRadius = Math.sqrt(Math.max(0.1, innerR * innerR - BOWL_RIM_Y * BOWL_RIM_Y));

    const basaltTex = createBasaltRockTexture();
    const valleyWaterMat = createUnifiedValleyWaterMaterial();
    const upperRiverMat = createUpperHighlandRiverMaterial();
    const waterfallCoreMat = createWaterfallSheetMaterial(false);
    const waterfallVeilMat = createWaterfallSheetMaterial(true);
    const auroraMat = createIcelandAuroraMaterial();

    const mats = {
        bowlUnder: new THREE.MeshStandardMaterial({ color: '#192028', roughness: 0.88, metalness: 0.05 }),
        basaltDark: new THREE.MeshStandardMaterial({ color: '#1E242E', roughness: 0.88, metalness: 0.06, flatShading: true }),
        basaltLight: new THREE.MeshStandardMaterial({ color: '#343F4D', roughness: 0.84, metalness: 0.06, flatShading: true }),
        mossBright: new THREE.MeshStandardMaterial({ color: '#4E7D30', roughness: 0.92, flatShading: true }),
        churchWhite: new THREE.MeshStandardMaterial({ color: '#F3F5F2', roughness: 0.72 }),
        churchRedRoof: new THREE.MeshStandardMaterial({ color: '#C4352F', roughness: 0.62, metalness: 0.08 }),
        warmGold: new THREE.MeshStandardMaterial({ color: '#F0C96A', roughness: 0.35, metalness: 0.72 }),
        warmWindow: new THREE.MeshStandardMaterial({
            color: '#FFE39E',
            emissive: '#FFAE42',
            emissiveIntensity: 1.8,
            roughness: 0.22
        }),
        boardwalkWood: new THREE.MeshStandardMaterial({ color: '#6E5540', roughness: 0.86 }),
        lupineViolet: new THREE.MeshStandardMaterial({ color: '#8A6BE0', roughness: 0.76 }),
        lupineLilac: new THREE.MeshStandardMaterial({ color: '#B496F5', roughness: 0.74 }),
        skin: new THREE.MeshStandardMaterial({ color: '#F0C5A2', roughness: 0.72 }),
        eyeDark: new THREE.MeshStandardMaterial({ color: '#1B1716', roughness: 0.35 }),
        bootDark: new THREE.MeshStandardMaterial({ color: '#2B2420', roughness: 0.85 }),
        darkPants: new THREE.MeshStandardMaterial({ color: '#242E3B', roughness: 0.84 }),
        alexisParka: new THREE.MeshStandardMaterial({ color: '#226046', roughness: 0.72 }),
        alexisHair: new THREE.MeshStandardMaterial({ color: '#3B281E', roughness: 0.84 }),
        alexisBeanie: new THREE.MeshStandardMaterial({ color: '#223854', roughness: 0.82 }),
        alexisScarf: new THREE.MeshStandardMaterial({ color: '#DDA754', roughness: 0.82 }),
        claraParka: new THREE.MeshStandardMaterial({ color: '#F4C438', roughness: 0.68 }),
        claraHair: new THREE.MeshStandardMaterial({ color: '#2C1D16', roughness: 0.82 }),
        claraBeanie: new THREE.MeshStandardMaterial({ color: '#B5383E', roughness: 0.80 }),
        claraScarf: new THREE.MeshStandardMaterial({ color: '#F6EFE0', roughness: 0.80 }),
        packNavy: new THREE.MeshStandardMaterial({ color: '#253D58', roughness: 0.78 }),
        packCoral: new THREE.MeshStandardMaterial({ color: '#C65359', roughness: 0.78 })
    };

    // 1. Bol inférieur sphérique raccordé mathématiquement à BOWL_RIM_Y (zéro jour sur 360°!)
    const bowlGeo = new THREE.SphereGeometry(innerR, 44, 24, 0, Math.PI * 2, bowlPhiStart, bowlPhiLength);
    const bowlMesh = new THREE.Mesh(bowlGeo, mats.bowlUnder);
    bowlMesh.receiveShadow = shadowEnabled;
    group.add(bowlMesh);

    // 2. Terrain volcanique facetté haute résolution (escarpement Skógafoss, vallée ouverte & massifs stratifiés)
    const terrainMesh = buildSculptedIcelandTerrain(innerR, capRadius, basaltTex, shadowEnabled);
    group.add(terrainMesh);

    // 3. Surface d'eau unifiée dans le lit creusé : bassin d'impact + rivière glaciaire + lagon géothermal
    const waterPlaneGeo = new THREE.PlaneGeometry(1.18, 1.02, 24, 24);
    waterPlaneGeo.rotateX(-Math.PI * 0.5);
    const waterPlane = new THREE.Mesh(waterPlaneGeo, valleyWaterMat);
    waterPlane.position.set(0.35, -0.464, 0.14);
    group.add(waterPlane);

    // 4. Grande cascade islandaise de Skógafoss dans sa gorge basaltique
    const { group: waterfallGroup, mistPuffs } = buildSkogafossWaterfall(
        mats,
        waterfallCoreMat,
        waterfallVeilMat,
        upperRiverMat,
        shadowEnabled
    );
    group.add(waterfallGroup);

    // Vapeur géothermale douce s'élevant du lagon bleu
    const steamPuffs = [];
    for (let i = 0; i < 6; i++) {
        const puff = new THREE.Mesh(
            new THREE.SphereGeometry(0.054, 8, 6),
            new THREE.MeshBasicMaterial({
                color: '#DCF9FF',
                transparent: true,
                opacity: 0.22,
                depthWrite: false
            })
        );
        const angle = (i / 6) * Math.PI * 2;
        puff.userData = {
            baseX: 0.48 + Math.cos(angle) * 0.14,
            baseZ: 0.30 + Math.sin(angle) * 0.12,
            offset: i / 6
        };
        puff.position.set(puff.userData.baseX, -0.40, puff.userData.baseZ);
        group.add(puff);
        steamPuffs.push(puff);
    }

    // 5. Petite église islandaise blanche au toit rouge vif (sur la colline de mousse à gauche)
    const churchPos = { x: -0.64, z: 0.24 };
    const church = buildIcelandicChurch(mats, shadowEnabled);
    church.position.set(churchPos.x, icelandHeightAt(churchPos.x, churchPos.z) - 0.018, churchPos.z);
    church.rotation.y = 0.50;
    group.add(church);

    // 6. Passerelle nordique en bois menant vers le lagon
    for (let i = 0; i < 5; i++) {
        const px = -0.14 + i * 0.066;
        const pz = 0.45 - i * 0.022;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.012, 0.115), mats.boardwalkWood);
        plank.position.set(px, icelandHeightAt(px, pz) + 0.012, pz);
        plank.rotation.y = 0.30;
        group.add(plank);
    }

    // 7. ALEXIS & CLARA EN EXPLORATEURS D'ISLANDE (conservés intacts au premier plan central)
    const couplePos = { x: -0.10, z: 0.56 };
    const couple = buildIcelandCouple(mats, shadowEnabled);
    couple.position.set(couplePos.x, icelandHeightAt(couplePos.x, couplePos.z) - 0.006, couplePos.z);
    couple.rotation.y = 0.12;
    group.add(couple);

    // 8. Blocs de basalte sur les BERGES latérales (vue de face sur la cascade 100 % dégagée !)
    const lavaRocks = [
        // Flancs latéraux du bassin de la cascade (ne masquent jamais le pied de la chute)
        { x: -0.02, z: -0.12, s: 0.062 },
        { x: 0.52, z: -0.12, s: 0.064 },
        { x: 0.08, z: 0.04, s: 0.046 },
        { x: 0.54, z: 0.04, s: 0.052 },
        // Pourtour du lagon géothermal
        { x: 0.80, z: 0.38, s: 0.070 },
        { x: 0.76, z: 0.14, s: 0.062 },
        { x: 0.18, z: 0.48, s: 0.048 },
        { x: 0.52, z: 0.64, s: 0.064 },
        { x: 0.26, z: 0.68, s: 0.048 },
        // Plage noire & colline de l'église
        { x: -0.34, z: 0.76, s: 0.060 },
        { x: -0.80, z: 0.54, s: 0.068 },
        { x: 0.02, z: 0.88, s: 0.046 },
        { x: -0.54, z: 0.72, s: 0.054 }
    ];
    for (let i = 0; i < lavaRocks.length; i++) {
        const b = lavaRocks[i];
        const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(b.s, 0),
            i % 2 === 0 ? mats.basaltDark : mats.basaltLight
        );
        rock.scale.set(1.26, 0.64, 1.06);
        rock.position.set(b.x, icelandHeightAt(b.x, b.z) + b.s * 0.18, b.z);
        rock.rotation.set(i * 0.4, i * 1.2, 0);
        group.add(rock);
    }

    // Mini orgues basaltiques de bord de mer (façon Reynisfjara) à l'avant-droit
    const shorePillars = [
        { x: 0.88, z: 0.24, h: 0.19, r: 0.038 },
        { x: 0.94, z: 0.16, h: 0.26, r: 0.040 },
        { x: 0.86, z: 0.12, h: 0.15, r: 0.035 }
    ];
    for (const sp of shorePillars) {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(sp.r, sp.r * 1.05, sp.h, 6), mats.basaltDark);
        pil.position.set(sp.x, icelandHeightAt(sp.x, sp.z) + sp.h * 0.38, sp.z);
        group.add(pil);
    }

    // 9. Touffes de lupins mauves d'Islande
    const lupineCoords = [
        [-0.38, 0.38], [-0.42, 0.44], [-0.32, 0.56], [-0.48, 0.52],
        [-0.76, 0.38], [-0.70, 0.46], [-0.28, 0.16], [-0.46, 0.02],
        [0.02, 0.74], [-0.18, 0.76]
    ];
    const lupineGeo = new THREE.ConeGeometry(0.017, 0.072, 6);
    for (let i = 0; i < lupineCoords.length; i++) {
        const [lx, lz] = lupineCoords[i];
        const spike = new THREE.Mesh(lupineGeo, i % 2 === 0 ? mats.lupineViolet : mats.lupineLilac);
        spike.position.set(lx, icelandHeightAt(lx, lz) + 0.032, lz);
        spike.rotation.z = (i % 3 - 1) * 0.12;
        group.add(spike);
    }

    // 10. Grandes Aurores Boréales 3D dansant librement dans le ciel dégagé
    const auroraArch = buildIcelandAuroraArch(innerR, auroraMat);
    group.add(auroraArch);

    // Lueurs douces des aurores & du lagon géothermal
    const auroraLight = new THREE.PointLight('#4BF2B5', 1.45, 2.8, 2);
    auroraLight.position.set(0.0, 0.96, -0.18);
    group.add(auroraLight);

    const lagoonLight = new THREE.PointLight('#66EBF5', 1.15, 1.8, 2);
    lagoonLight.position.set(0.48, -0.18, 0.30);
    group.add(lagoonLight);

    function update(elapsedTime) {
        valleyWaterMat.uniforms.uTime.value = elapsedTime;
        upperRiverMat.uniforms.uTime.value = elapsedTime;
        waterfallCoreMat.uniforms.uTime.value = elapsedTime;
        waterfallVeilMat.uniforms.uTime.value = elapsedTime;
        auroraMat.uniforms.uTime.value = elapsedTime;

        auroraLight.intensity = 1.35 + Math.sin(elapsedTime * 1.4) * 0.24;

        for (let i = 0; i < steamPuffs.length; i++) {
            const p = steamPuffs[i];
            const cycle = (elapsedTime * 0.24 + p.userData.offset) % 1;
            p.position.set(
                p.userData.baseX + Math.sin(cycle * 4.2 + i) * 0.035,
                -0.42 + cycle * 0.26,
                p.userData.baseZ + Math.cos(cycle * 3.6 + i) * 0.03
            );
            p.scale.setScalar(0.65 + cycle * 1.10);
            p.material.opacity = Math.sin(cycle * Math.PI) * 0.22;
        }

        for (let i = 0; i < mistPuffs.length; i++) {
            const m = mistPuffs[i];
            const cycle = (elapsedTime * 0.42 + m.userData.offset) % 1;
            m.position.set(
                m.userData.baseX + Math.sin(cycle * 5.0 + i) * 0.03,
                -0.44 + cycle * 0.16,
                m.userData.baseZ + cycle * 0.06
            );
            m.scale.setScalar(0.65 + cycle * 1.0);
            m.material.opacity = Math.sin(cycle * Math.PI) * 0.28;
        }
    }

    function dispose() {
        basaltTex.dispose();
        valleyWaterMat.dispose();
        upperRiverMat.dispose();
        waterfallCoreMat.dispose();
        waterfallVeilMat.dispose();
        auroraMat.dispose();
    }

    return { group, update, dispose };
}
