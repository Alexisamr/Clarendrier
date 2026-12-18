/**
 * ============================================================================
 * EXPÉRIENCE 3D JOUR 18 — LA BOULE EN VACANCES (THREE.JS + ORBITCONTROLS)
 * - Scène épurée, quasi sans texte : la boule en cristal 3D occupe tout l'écran.
 * - Exploration fluide à 360° au doigt (OrbitControls avec inertie type Blender).
 * - Plus on fait bouger / agiter la boule au doigt (ou en secouant le téléphone),
 *   plus les particules tourbillonnent jusqu'à transformer l'intérieur en 4 lieux :
 *     0 : Hiver (chalet enneigé)
 *     1 : Annecy (mini Vieil Annecy & lac turquoise en été)
 *     2 : Vignemale (grand massif en été & petit refuge face à la montagne)
 *     3 : Islande (falaises de basalte, cascade, lagon géothermal, aurores & avatars)
 * - Compatible GPU matériel & WebGL logiciel (SwiftShader) sans fuite mémoire.
 * ============================================================================
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { markGameWon } from '../logic/state.js';
import {
    VACATION_GLOBE_WORLDS,
    SNOWGLOBE_3D_DOME_RADIUS,
    SNOWGLOBE_AUDIO_CONFIG,
    VACATION_COMPLETION_MESSAGE,
    getVacationWorldInfo,
    createVacationGlobeSession,
    accumulateGlobeAgitation,
    stepVacationGlobeMorph,
    selectVacationWorld,
    createSnowParticles3D,
    stepSnowParticles3D
} from '../logic/snowglobeLogic.js';
import { buildSnowglobe3D } from './snowglobe3DScene.js';

let activeCleanup = null;

// Palettes d'éclairage studio équilibrées par monde (contrastes riches, zéro surexposition)
const WORLD_LIGHT_PRESETS = [
    // 0 — Hiver : nuit alpine féerique + chaleur du chalet
    {
        hemiSky: new THREE.Color('#BBD6F0'),
        hemiGround: new THREE.Color('#231710'),
        hemiIntensity: 0.72,
        keyColor: new THREE.Color('#FFEED2'),
        keyIntensity: 1.38,
        keyPos: new THREE.Vector3(3.6, 5.0, 4.2),
        rimColor: new THREE.Color('#86C0FA'),
        rimIntensity: 0.78,
        fillColor: new THREE.Color('#FFCA92'),
        fillIntensity: 0.44,
        exposure: 1.0
    },
    // 1 — Annecy (Été) : soleil d'été chaud révélant tuiles terracotta, façades pastel & lac turquoise
    {
        hemiSky: new THREE.Color('#BDE7FF'),
        hemiGround: new THREE.Color('#2B5B4E'),
        hemiIntensity: 0.72,
        keyColor: new THREE.Color('#FFF0D4'),
        keyIntensity: 1.32,
        keyPos: new THREE.Vector3(4.2, 5.4, 3.8),
        rimColor: new THREE.Color('#6FDAD4'),
        rimIntensity: 0.52,
        fillColor: new THREE.Color('#F5DCAC'),
        fillIntensity: 0.34,
        exposure: 0.94
    },
    // 2 — Vignemale (Été) : lumière claire des Pyrénées sculptant les arêtes de granit & le glacier
    {
        hemiSky: new THREE.Color('#C4E2FF'),
        hemiGround: new THREE.Color('#2A4628'),
        hemiIntensity: 0.68,
        keyColor: new THREE.Color('#FFF3DD'),
        keyIntensity: 1.36,
        keyPos: new THREE.Vector3(4.4, 5.2, 3.4),
        rimColor: new THREE.Color('#8CC5FA'),
        rimIntensity: 0.58,
        fillColor: new THREE.Color('#E8D3A8'),
        fillIntensity: 0.32,
        exposure: 0.94
    },
    // 3 — Islande : crépuscule arctique émeraude mettant en valeur basalte, mousse, cascade & aurores
    {
        hemiSky: new THREE.Color('#A8E6DC'),
        hemiGround: new THREE.Color('#1E2C24'),
        hemiIntensity: 0.72,
        keyColor: new THREE.Color('#EAF6FF'),
        keyIntensity: 1.24,
        keyPos: new THREE.Vector3(3.8, 5.2, 4.0),
        rimColor: new THREE.Color('#56F0C2'),
        rimIntensity: 0.80,
        fillColor: new THREE.Color('#B4D4F8'),
        fillIntensity: 0.38,
        exposure: 0.98
    }
];

function createGlobeAudio() {
    let ctx = null;

    function ensureContext() {
        if (!ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            ctx = new AudioCtx();
        }
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        return ctx;
    }

    function playSwirl(intensity = 0.6) {
        const audio = ensureContext();
        if (!audio) return;
        const now = audio.currentTime;
        const duration = 0.42;
        const bufferSize = Math.floor(audio.sampleRate * duration);
        const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
        }

        const noise = audio.createBufferSource();
        noise.buffer = buffer;

        const filter = audio.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(3400, now + duration);
        filter.Q.value = 1.9;

        const gain = audio.createGain();
        const peak = Math.min(SNOWGLOBE_AUDIO_CONFIG.SWIRL_GAIN, SNOWGLOBE_AUDIO_CONFIG.SWIRL_GAIN * (0.5 + intensity * 0.5));
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audio.destination);
        noise.start(now);
        noise.stop(now + duration + 0.02);
    }

    function playWorldChime(worldIndex) {
        const audio = ensureContext();
        if (!audio) return;
        const now = audio.currentTime;

        const chords = [
            [523.25, 659.25, 783.99],                   // Hiver : Do Maj doux
            [587.33, 739.99, 880.0, 1174.66],           // Annecy : Ré Maj lumineux
            [659.25, 783.99, 987.77, 1318.51],          // Vignemale : Mi / Sol aérien
            [523.25, 659.25, 783.99, 987.77, 1174.66]   // Islande : Do Maj9 boréal cristallin
        ];
        const notes = chords[worldIndex % chords.length];

        notes.forEach((freq, idx) => {
            const osc = audio.createOscillator();
            const gain = audio.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.085);

            const t0 = now + idx * 0.085;
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(SNOWGLOBE_AUDIO_CONFIG.CHIME_PEAK_VOL, t0 + 0.035);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);

            osc.connect(gain);
            gain.connect(audio.destination);
            osc.start(t0);
            osc.stop(t0 + 0.76);
        });
    }

    function dispose() {
        if (ctx) {
            ctx.close().catch(() => {});
            ctx = null;
        }
    }

    return { playSwirl, playWorldChime, dispose };
}

export function closeFullscreenSnowglobe() {
    if (activeCleanup) {
        const fn = activeCleanup;
        activeCleanup = null;
        fn();
    }
}

export function launchFullscreenSnowglobe(item) {
    closeFullscreenSnowglobe();

    const overlay = document.createElement('div');
    overlay.className = 'fs-snowglobe-overlay';
    overlay.id = 'fs-snowglobe-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', item.gameTitle || 'La Boule Vacance');
    overlay.dataset.world = 'winter';
    overlay.dataset.discovered = '1';
    overlay.dataset.agitation = '0';

    const dotsMarkup = VACATION_GLOBE_WORLDS.map(
        (w) => `<button type="button" class="snowglobe-dot" data-world-index="${w.index}" aria-label="${w.label}" disabled></button>`
    ).join('');

    overlay.innerHTML = `
        <div class="snowglobe-viewport" id="snowglobe-viewport"></div>
        <button type="button" class="snowglobe-close-btn" id="snowglobe-close-btn" aria-label="Fermer">&times;</button>
        <div class="snowglobe-completion-note" id="snowglobe-completion-note" role="status" aria-live="polite" aria-hidden="true">
            <p class="snowglobe-completion-text" id="snowglobe-completion-text"></p>
            <button type="button" class="snowglobe-completion-dismiss" id="snowglobe-completion-dismiss" aria-label="Masquer le message">&times;</button>
        </div>
        <div class="snowglobe-minimal-hud" id="snowglobe-hud">
            <div class="snowglobe-agitation-track" id="snowglobe-agitation-track" aria-hidden="true">
                <div class="snowglobe-agitation-fill" id="snowglobe-agitation-fill"></div>
            </div>
            <div class="snowglobe-world-label" id="snowglobe-world-label">Hiver</div>
            <div class="snowglobe-dots" id="snowglobe-dots" role="group" aria-label="Destinations">
                ${dotsMarkup}
            </div>
            <div class="snowglobe-whisper-hint" id="snowglobe-whisper-hint">Secoue-moi !</div>
        </div>
    `;

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    const viewportEl = overlay.querySelector('#snowglobe-viewport');
    const closeBtn = overlay.querySelector('#snowglobe-close-btn');
    const completionNoteEl = overlay.querySelector('#snowglobe-completion-note');
    const completionTextEl = overlay.querySelector('#snowglobe-completion-text');
    const completionDismissBtn = overlay.querySelector('#snowglobe-completion-dismiss');
    const agitationTrack = overlay.querySelector('#snowglobe-agitation-track');
    const agitationFill = overlay.querySelector('#snowglobe-agitation-fill');
    const worldLabelEl = overlay.querySelector('#snowglobe-world-label');
    const dotButtons = Array.from(overlay.querySelectorAll('.snowglobe-dot'));

    completionTextEl.textContent = VACATION_COMPLETION_MESSAGE;
    completionDismissBtn.addEventListener('click', () => {
        completionNoteEl.classList.remove('is-visible');
        completionNoteEl.setAttribute('aria-hidden', 'true');
    });

    const audio = createGlobeAudio();

    // =========================================================================
    // INITIALISATION THREE.JS (STUDIO CRISTAL 360° + COMPATIBILITÉ SWIFTSHADER)
    // =========================================================================
    let isSoftwareGl = false;
    try {
        const probe = document.createElement('canvas');
        const glProbe = probe.getContext('webgl2') || probe.getContext('webgl');
        const dbg = glProbe?.getExtension('WEBGL_debug_renderer_info');
        const rendererName = dbg ? String(glProbe.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
        isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererName);
    } catch {
        isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance'
    });
    const isCompactMobile = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = WORLD_LIGHT_PRESETS[0].exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = isCompactMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // Ombres recalculées uniquement quand le décor change ou s'incline (0 ms pendant la rotation 360°)
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.className = 'snowglobe-canvas';
    renderer.domElement.id = 'snowglobe-canvas';
    renderer.domElement.dataset.testid = 'snowglobe-canvas';
    viewportEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.38;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);

    // Éclairage studio 3 points interpolé dynamiquement selon le monde (Hiver / Annecy / Vignemale)
    const hemiLight = new THREE.HemisphereLight(
        WORLD_LIGHT_PRESETS[0].hemiSky.clone(),
        WORLD_LIGHT_PRESETS[0].hemiGround.clone(),
        WORLD_LIGHT_PRESETS[0].hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
        WORLD_LIGHT_PRESETS[0].keyColor.clone(),
        WORLD_LIGHT_PRESETS[0].keyIntensity
    );
    keyLight.position.copy(WORLD_LIGHT_PRESETS[0].keyPos);
    keyLight.castShadow = !isSoftwareGl;
    const shadowSize = isCompactMobile ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 2.0;
    keyLight.shadow.camera.far = 12.5;
    keyLight.shadow.camera.left = -2.0;
    keyLight.shadow.camera.right = 2.0;
    keyLight.shadow.camera.top = 2.0;
    keyLight.shadow.camera.bottom = -2.0;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
        WORLD_LIGHT_PRESETS[0].rimColor.clone(),
        WORLD_LIGHT_PRESETS[0].rimIntensity
    );
    rimLight.position.set(-4.2, 2.8, -3.4);
    scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(
        WORLD_LIGHT_PRESETS[0].fillColor.clone(),
        WORLD_LIGHT_PRESETS[0].fillIntensity
    );
    warmFill.position.set(1.8, -1.6, 3.2);
    scene.add(warmFill);

    // Contrôles orbitaux fluides type Blender (1 doigt = rotation 360°, pinch = zoom)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.rotateSpeed = 0.92;
    controls.zoomSpeed = 0.72;
    controls.minPolarAngle = Math.PI * 0.28;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.36;

    // État logique pur + particules 3D
    let state = createVacationGlobeSession();
    const particleCount = isSoftwareGl ? 170 : 280;
    const snowParticles3D = createSnowParticles3D(particleCount, SNOWGLOBE_3D_DOME_RADIUS, 1812);

    const globe3D = buildSnowglobe3D({
        renderer,
        isSoftwareGl,
        snowParticles3D
    });
    scene.add(globe3D.root);

    const tmpOffset = new THREE.Vector3();

    function applyResponsiveFraming() {
        const w = Math.max(240, viewportEl.clientWidth || window.innerWidth);
        const h = Math.max(240, viewportEl.clientHeight || window.innerHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();

        // Calcule la distance idéale à partir du FOV vertical ET horizontal pour que la boule
        // + son socle tiennent entièrement avec des marges respirantes sur mobile ET desktop
        const vHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const hHalf = vHalf * camera.aspect;
        const distForWidth = 1.98 / Math.max(0.1, hHalf);
        const distForHeight = 2.62 / Math.max(0.1, vHalf);
        const baseDist = Math.max(7.45, distForWidth, distForHeight);
        const isPortrait = h > w * 1.05;
        const targetY = isPortrait ? -0.34 : -0.52;

        controls.target.set(0, targetY, 0);
        controls.minDistance = baseDist * 0.68;
        controls.maxDistance = baseDist * 1.48;

        if (!camera.userData.positioned) {
            camera.position.set(0.55, targetY + baseDist * 0.22, baseDist);
            camera.userData.positioned = true;
        } else {
            tmpOffset.copy(camera.position).sub(controls.target);
            const currLen = tmpOffset.length();
            if (currLen > 0.01) {
                tmpOffset.setLength(baseDist);
                camera.position.copy(controls.target).add(tmpOffset);
            }
        }
        controls.update();
    }

    let lastAgitationVisual = -1;
    let lastTrackActive = false;

    function updateAgitationHud() {
        const clamped = Math.min(1, Math.max(0, state.agitation));
        const trackActive = clamped > 0.05 || state.morphing;
        if (trackActive !== lastTrackActive) {
            lastTrackActive = trackActive;
            agitationTrack.classList.toggle('is-active', trackActive);
        }
        if (Math.abs(clamped - lastAgitationVisual) > 0.004) {
            lastAgitationVisual = clamped;
            agitationFill.style.transform = `scaleX(${clamped.toFixed(3)})`;
            overlay.dataset.agitation = clamped.toFixed(2);
        }
    }

    function renderMinimalHud() {
        const info = getVacationWorldInfo(state.worldIndex);
        overlay.dataset.world = info.id;
        overlay.dataset.discovered = String(state.discoveredWorlds.length);

        if (worldLabelEl.textContent !== info.label) {
            worldLabelEl.textContent = info.label;
            worldLabelEl.classList.remove('is-popping');
            void worldLabelEl.offsetWidth;
            worldLabelEl.classList.add('is-popping');
        }

        dotButtons.forEach((btn, idx) => {
            const discovered = state.discoveredWorlds.includes(idx);
            const active = state.worldIndex === idx;
            btn.disabled = !discovered;
            btn.classList.toggle('is-discovered', discovered);
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        updateAgitationHud();
    }

    // Pastilles discrètes pour revisiter un monde déjà découvert
    dotButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.worldIndex);
            const res = selectVacationWorld(state, idx, performance.now());
            if (res.started) {
                state = res.nextState;
                audio.playSwirl(1.0);
                renderMinimalHud();
            }
        });
    });

    // Interactions pointeur : ralentit l'auto-rotate + distingue exploration 360° et vraie secousse
    let isPointerActive = false;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let lastPtrMoveTime = 0;
    let lastPtrDirX = 0;
    let pointerMotionBuffer = 0;
    let pointerMotionDir = 0;
    let pointerReversalBuffer = 0;
    let resumeAutoRotateTimer = null;
    let lastSwirlSoundAt = 0;

    const onControlStart = () => {
        controls.autoRotate = false;
        if (resumeAutoRotateTimer) {
            clearTimeout(resumeAutoRotateTimer);
            resumeAutoRotateTimer = null;
        }
    };

    const onControlEnd = () => {
        if (resumeAutoRotateTimer) clearTimeout(resumeAutoRotateTimer);
        resumeAutoRotateTimer = setTimeout(() => {
            controls.autoRotate = true;
        }, 4200);
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    const onPointerDown = (e) => {
        isPointerActive = true;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        lastPtrMoveTime = performance.now();
        lastPtrDirX = 0;
    };

    const onPointerMove = (e) => {
        if (!isPointerActive) return;
        const now = performance.now();
        const dx = e.clientX - lastPtrX;
        const dy = e.clientY - lastPtrY;
        const dtMove = Math.max(4, now - lastPtrMoveTime);
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        lastPtrMoveTime = now;

        const distPx = Math.hypot(dx, dy);
        if (distPx > 1.5) {
            const refSpan = Math.max(280, Math.min(window.innerWidth, window.innerHeight));
            pointerMotionBuffer += (distPx / refSpan) * 2.15;

            if (Math.abs(dx) > 6) {
                const dirX = Math.sign(dx);
                const pxPerSec = (Math.abs(dx) / dtMove) * 1000;
                // Ne compte une inversion de secousse que si le geste est vraiment vif
                if (lastPtrDirX !== 0 && dirX !== lastPtrDirX && pxPerSec > 480) {
                    pointerReversalBuffer += 1;
                }
                lastPtrDirX = dirX;
                pointerMotionDir = dirX;
            }
        }
    };

    const onPointerUp = () => {
        isPointerActive = false;
        lastPtrDirX = 0;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });

    // Accéléromètre mobile (vrai geste de secousse physique du téléphone)
    let lastAccel = null;
    let deviceShakeBuffer = 0;
    let deviceShakeReversals = 0;
    const onDeviceMotion = (e) => {
        const acc = e.accelerationIncludingGravity;
        if (!acc || acc.x == null || acc.y == null || acc.z == null) return;
        if (lastAccel) {
            const delta = Math.abs(acc.x - lastAccel.x) + Math.abs(acc.y - lastAccel.y) + Math.abs(acc.z - lastAccel.z);
            if (delta > 16) {
                deviceShakeBuffer += Math.min(0.65, (delta - 13) * 0.035);
                deviceShakeReversals += 1;
            }
        }
        lastAccel = { x: acc.x, y: acc.y, z: acc.z };
    };
    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });

    const onResize = () => {
        applyResponsiveFraming();
        if (!destroyed) renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize, { passive: true });

    // =========================================================================
    // BOUCLE D'ANIMATION 60 FPS (SANS ALLOCATIONS PAR FRAME)
    // =========================================================================
    let rafId = null;
    let destroyed = false;
    let lastTime = performance.now();
    let elapsedTime = 0;
    let lastAzimuth = controls.getAzimuthalAngle();
    let lastPolar = controls.getPolarAngle();
    let swirlDir = 1;
    let tiltZ = 0;
    let tiltX = 0;
    let tiltVelZ = 0;
    let tiltVelX = 0;
    let markedWon = false;
    let completionNoteTimer = null;

    // Préconstruction douce en arrière-plan d'Annecy, du Vignemale puis de l'Islande (zéro lag au clic ni au morph)
    const prewarmTimer1 = setTimeout(() => {
        if (!destroyed) globe3D.prewarmWorld(1);
    }, 140);
    const prewarmTimer2 = setTimeout(() => {
        if (!destroyed) globe3D.prewarmWorld(2);
    }, 340);
    const prewarmTimer3 = setTimeout(() => {
        if (!destroyed) globe3D.prewarmWorld(3);
    }, 560);

    const glCtx = renderer.getContext();
    let pendingFence = null;
    const afterDraw = (cb) => {
        if (isSoftwareGl && glCtx instanceof WebGL2RenderingContext && glCtx.fenceSync) {
            if (pendingFence) glCtx.deleteSync(pendingFence);
            pendingFence = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
            glCtx.flush();
            const poll = () => {
                if (destroyed) return;
                if (pendingFence && glCtx.getSyncParameter(pendingFence, glCtx.SYNC_STATUS) === glCtx.UNSIGNALED) {
                    rafId = requestAnimationFrame(poll);
                } else {
                    if (pendingFence) {
                        glCtx.deleteSync(pendingFence);
                        pendingFence = null;
                    }
                    rafId = requestAnimationFrame(cb);
                }
            };
            rafId = requestAnimationFrame(poll);
        } else {
            rafId = requestAnimationFrame(cb);
        }
    };

    applyResponsiveFraming();
    renderMinimalHud();

    // Rendu synchrone immédiat de la frame 0 (évite tout écran vide à l'ouverture)
    globe3D.updateFrame({
        elapsedTime: 0,
        worldIndex: state.worldIndex,
        agitation: 0,
        burstIntensity: 0,
        dioramaScale: 1,
        tiltZ: 0,
        tiltX: 0,
        plaqueLabel: getVacationWorldInfo(state.worldIndex).plaque
    });
    renderer.render(scene, camera);

    requestAnimationFrame(() => {
        if (!destroyed) overlay.classList.add('active');
    });

    function tick(now) {
        if (destroyed) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsedTime += dt;

        controls.update();

        // Mesure du mouvement réel (caméra 3D + vitesse du doigt + accéléromètre)
        const currAz = controls.getAzimuthalAngle();
        const currPol = controls.getPolarAngle();
        let dAz = currAz - lastAzimuth;
        if (dAz > Math.PI) dAz -= Math.PI * 2;
        if (dAz < -Math.PI) dAz += Math.PI * 2;
        const dPol = currPol - lastPolar;
        lastAzimuth = currAz;
        lastPolar = currPol;

        // Ignore le très lent auto-rotate passif pour l'agitation
        const userOrbitDelta = controls.autoRotate ? 0 : (Math.abs(dAz) + Math.abs(dPol) * 0.75);
        const totalMotion = Math.max(userOrbitDelta, pointerMotionBuffer) + deviceShakeBuffer;
        const totalReversals = pointerReversalBuffer + deviceShakeReversals;
        const activeDir = pointerMotionDir !== 0 ? pointerMotionDir : (Math.abs(dAz) > 0.004 ? Math.sign(dAz) : 0);

        pointerMotionBuffer = 0;
        pointerMotionDir = 0;
        pointerReversalBuffer = 0;
        deviceShakeBuffer = 0;
        deviceShakeReversals = 0;

        if (activeDir !== 0) swirlDir = activeDir;

        // Accumule l'agitation : tourner librement autour reste stable, secouer fort charge -> morph !
        const prevAgitation = state.agitation;
        const agRes = accumulateGlobeAgitation(state, totalMotion, activeDir, dt, now, totalReversals);
        state = agRes.nextState;

        if (agRes.morphStarted) {
            audio.playSwirl(1.0);
            tiltVelZ += swirlDir * 2.1;
            tiltVelX += 0.95;
        } else if (state.agitation > prevAgitation + 0.01 && state.agitation > 0.3 && (now - lastSwirlSoundAt) > 650) {
            lastSwirlSoundAt = now;
            audio.playSwirl(state.agitation * 0.75);
        }

        // Légère réactivité physique de la boule proportionnelle à l'agitation
        if (totalMotion > 0.025 && (state.agitation > 0.02 || totalReversals > 0)) {
            const kick = Math.min(0.85, totalMotion * 3.8);
            tiltVelZ += activeDir * kick * (0.35 + state.agitation * 0.85);
            tiltVelX += Math.sin(elapsedTime * 11) * kick * 0.3;
        }

        // Avance l'éventuelle métamorphose vers le monde suivant
        const morphRes = stepVacationGlobeMorph(state, dt);
        state = morphRes.nextState;

        if (morphRes.worldSwapped) {
            audio.playWorldChime(state.worldIndex);
            if (!markedWon) {
                markedWon = true;
                markGameWon(item.day);
            }
            if (morphRes.justCompletedAll) {
                overlay.dataset.completed = 'true';
                if (completionNoteTimer) clearTimeout(completionNoteTimer);
                completionNoteTimer = setTimeout(() => {
                    if (!destroyed) {
                        completionNoteEl.classList.add('is-visible');
                        completionNoteEl.setAttribute('aria-hidden', 'false');
                    }
                }, 480);
            }
            if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
            renderMinimalHud();
        } else {
            updateAgitationHud();
        }

        // Physique de ressort élastique pour l'inclinaison de la boule
        const springK = 26;
        const springDamp = 6.2;
        tiltVelZ += (-springK * tiltZ - springDamp * tiltVelZ) * dt;
        tiltVelX += (-springK * tiltX - springDamp * tiltVelX) * dt;
        tiltZ = Math.max(-0.14, Math.min(0.14, tiltZ + tiltVelZ * dt));
        tiltX = Math.max(-0.09, Math.min(0.09, tiltX + tiltVelX * dt));

        // Met à jour la shadow map uniquement si le diorama bouge ou s'incline (0 ms en orbite normale)
        if (renderer.shadowMap.enabled && (morphRes.dioramaScale !== 1 || Math.abs(tiltZ) + Math.abs(tiltX) > 0.004)) {
            renderer.shadowMap.needsUpdate = true;
        }

        // Physique 3D des particules (flocons en Hiver / éclats solaires dorés à Annecy & Vignemale)
        const currentWorld = getVacationWorldInfo(state.worldIndex);
        const orbitImpulse = Math.max(-2.4, Math.min(2.4, dAz * 26));
        const swirlEnergy = Math.max(state.shakeEnergy, state.agitation * 1.35 + morphRes.burstIntensity * 1.9);
        state = {
            ...state,
            shakeEnergy: stepSnowParticles3D(
                snowParticles3D,
                dt,
                swirlEnergy,
                swirlDir,
                SNOWGLOBE_3D_DOME_RADIUS,
                orbitImpulse,
                currentWorld.season
            )
        };

        // Interpolation fluide de l'éclairage studio vers la saison active
        const preset = WORLD_LIGHT_PRESETS[state.worldIndex];
        const lightLerp = Math.min(1, dt * 3.4);
        hemiLight.color.lerp(preset.hemiSky, lightLerp);
        hemiLight.groundColor.lerp(preset.hemiGround, lightLerp);
        hemiLight.intensity += (preset.hemiIntensity - hemiLight.intensity) * lightLerp;

        keyLight.color.lerp(preset.keyColor, lightLerp);
        keyLight.intensity += (preset.keyIntensity - keyLight.intensity) * lightLerp;
        keyLight.position.lerp(preset.keyPos, lightLerp);

        rimLight.color.lerp(preset.rimColor, lightLerp);
        rimLight.intensity += (preset.rimIntensity - rimLight.intensity) * lightLerp;

        warmFill.color.lerp(preset.fillColor, lightLerp);
        warmFill.intensity += (preset.fillIntensity - warmFill.intensity) * lightLerp;

        renderer.toneMappingExposure += (preset.exposure - renderer.toneMappingExposure) * lightLerp;

        globe3D.updateFrame({
            elapsedTime,
            worldIndex: state.worldIndex,
            agitation: state.agitation,
            burstIntensity: morphRes.burstIntensity,
            dioramaScale: morphRes.dioramaScale,
            tiltZ,
            tiltX,
            plaqueLabel: currentWorld.plaque
        });

        renderer.render(scene, camera);
        afterDraw(tick);
    }

    afterDraw(tick);

    const handleClose = () => closeFullscreenSnowglobe();
    closeBtn.addEventListener('click', handleClose);

    activeCleanup = () => {
        destroyed = true;
        clearTimeout(prewarmTimer1);
        clearTimeout(prewarmTimer2);
        clearTimeout(prewarmTimer3);
        if (completionNoteTimer) clearTimeout(completionNoteTimer);
        if (rafId) cancelAnimationFrame(rafId);
        if (resumeAutoRotateTimer) clearTimeout(resumeAutoRotateTimer);
        if (pendingFence && glCtx instanceof WebGL2RenderingContext && glCtx.deleteSync) {
            glCtx.deleteSync(pendingFence);
            pendingFence = null;
        }

        window.removeEventListener('resize', onResize);
        window.removeEventListener('devicemotion', onDeviceMotion);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('end', onControlEnd);

        controls.dispose();
        globe3D.dispose();
        envRT.dispose();
        pmrem.dispose();
        renderer.dispose();
        audio.dispose();

        overlay.classList.remove('active');
        document.body.style.overflow = '';
        setTimeout(() => {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 240);
    };
}
