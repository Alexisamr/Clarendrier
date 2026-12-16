/**
 * ============================================================================
 * LA BOULE À NEIGE DES VACANCES EN 3D (JOUR 18 · THREE.JS)
 * - Exploration libre 360° au doigt / à la souris (OrbitControls fluide)
 * - Diorama hivernal 3D complet + dôme en cristal PBR + socle noyer & laiton
 * - Interface volontairement ultra-épurée autour de la boule (+ mode zen)
 * - Son de célesta extrêmement discret
 * ============================================================================
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
    SNOWGLOBE_TOTAL_STAGES,
    SNOWGLOBE_AUDIO_CONFIG,
    SNOWGLOBE_3D_DOME_RADIUS,
    createSnowglobeSession,
    getSnowglobeStageInfo,
    applySnowglobeShake,
    selectUnlockedStage,
    createSnowParticles3D,
    stepSnowParticles3D
} from '../logic/snowglobeLogic.js';
import { buildSnowglobe3D } from './snowglobe3DScene.js';
import {
    clamp,
    createOrResumeAudioContext,
    closeAudioContextSafely
} from '../utils/helpers.js';
import { stopActiveGame, markGameWon } from '../logic/state.js';

const STAGE_CHIMES = [
    [523.25, 659.25],
    [587.33, 739.99, 880.0],
    [659.25, 783.99, 987.77],
    [523.25, 659.25, 783.99, 1046.5, 1318.51]
];

let activeSnowglobeCleanup = null;

function detectSoftwareWebGL() {
    try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
        return true;
    }
}

export function closeFullscreenSnowglobe() {
    if (activeSnowglobeCleanup) {
        activeSnowglobeCleanup();
        activeSnowglobeCleanup = null;
    }
}

export function launchFullscreenSnowglobe(item) {
    stopActiveGame();
    closeFullscreenSnowglobe();

    const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();

    // Overlay plein écran épuré : la scène 3D occupe 100 % du viewport
    const overlay = document.createElement('div');
    overlay.className = 'fs-snowglobe-overlay';
    overlay.id = 'fs-snowglobe-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'La Boule à Neige des Vacances en 3D');

    overlay.innerHTML = `
        <div class="snowglobe-viewport" id="snowglobe-viewport"></div>
        <button type="button" class="snowglobe-zen-toggle" id="snowglobe-zen-toggle" aria-expanded="true">Masquer le texte</button>
        <button type="button" class="snowglobe-close-btn" id="snowglobe-close-btn" aria-label="Fermer">&times;</button>
        <div class="snowglobe-hud" id="snowglobe-hud">
            <div class="snowglobe-hud-body" id="snowglobe-hud-body">
                <div class="snowglobe-copy-block" id="snowglobe-copy-block">
                    <h2 class="snowglobe-title" id="snowglobe-title"></h2>
                    <p class="snowglobe-body" id="snowglobe-body"></p>
                </div>
                <div class="snowglobe-controls-row">
                    <div class="snowglobe-steps" id="snowglobe-steps" role="group" aria-label="Étapes des vacances">
                        <button type="button" class="snowglobe-step-btn" data-step="1" aria-label="Étape 1" disabled>1</button>
                        <button type="button" class="snowglobe-step-btn" data-step="2" aria-label="Étape 2" disabled>2</button>
                        <button type="button" class="snowglobe-step-btn" data-step="3" aria-label="Étape 3" disabled>3</button>
                        <button type="button" class="snowglobe-step-btn" data-step="4" aria-label="Étape 4" disabled>4</button>
                    </div>
                    <button type="button" class="snowglobe-shake-btn" id="snowglobe-shake-btn">Secouer la boule</button>
                    <button type="button" class="snowglobe-done-btn" id="snowglobe-done-btn" hidden>Fermer</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const viewportEl = overlay.querySelector('#snowglobe-viewport');
    const closeBtn = overlay.querySelector('#snowglobe-close-btn');
    const hudEl = overlay.querySelector('#snowglobe-hud');
    const zenToggleBtn = overlay.querySelector('#snowglobe-zen-toggle');
    const copyBlock = overlay.querySelector('#snowglobe-copy-block');
    const titleEl = overlay.querySelector('#snowglobe-title');
    const bodyEl = overlay.querySelector('#snowglobe-body');
    const stepButtons = Array.from(overlay.querySelectorAll('.snowglobe-step-btn'));
    const shakeBtn = overlay.querySelector('#snowglobe-shake-btn');
    const doneBtn = overlay.querySelector('#snowglobe-done-btn');

    let session = createSnowglobeSession();
    let isZenHidden = false;
    const snowParticles3D = createSnowParticles3D(
        prefersReducedMotion ? 110 : 280,
        SNOWGLOBE_3D_DOME_RADIUS,
        18122026
    );

    // =========================================================================
    // INITIALISATION THREE.JS (STUDIO PBR + ROOM ENVIRONMENT + ORBIT CONTROLS)
    // =========================================================================
    const scene = new THREE.Scene();

    const width0 = Math.max(300, window.innerWidth || 1280);
    const height0 = Math.max(300, window.innerHeight || 800);
    const aspect0 = width0 / height0;

    const camera = new THREE.PerspectiveCamera(34, aspect0, 0.1, 60);

    function computeIdealFraming(w, h) {
        const aspect = w / h;
        const isPortrait = h > w;
        const vFovRad = THREE.MathUtils.degToRad(camera.fov);
        const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
        // Garde toute la boule + socle + ombre au-dessus du texte bas sur desktop ET mobile
        const distForHeight = (isPortrait ? 3.25 : 2.95) / Math.tan(vFovRad / 2);
        const distForWidth = 2.15 / Math.tan(hFovRad / 2);
        const dist = Math.max(distForHeight, distForWidth);
        const targetY = isPortrait ? -1.05 : -0.82;
        return { dist, targetY };
    }

    const framing0 = computeIdealFraming(width0, height0);
    const initialDir = new THREE.Vector3(0.08, 0.16, 1).normalize();
    camera.position.set(
        initialDir.x * framing0.dist,
        framing0.targetY + initialDir.y * framing0.dist,
        initialDir.z * framing0.dist
    );

    const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width0, height0);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.className = 'snowglobe-canvas';
    renderer.domElement.id = 'snowglobe-canvas';
    renderer.domElement.dataset.testid = 'snowglobe-canvas';
    viewportEl.appendChild(renderer.domElement);

    // Environnement studio procédural (indispensable pour le laiton brossé et le verre)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Éclairage studio 3 points chaud / froid équilibré (met en valeur les lumières chaudes du chalet)
    const hemiLight = new THREE.HemisphereLight('#A8CCC2', '#17231C', 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFEDD2', 1.38);
    keyLight.position.set(3.8, 6.2, 4.6);
    if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 1024;
        keyLight.shadow.mapSize.height = 1024;
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 16;
        const d = 2.6;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#92D2BD', 0.92);
    rimLight.position.set(-4.5, 3.2, -4.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#F3D7A5', 0.36);
    fillLight.position.set(-3.2, 1.4, 3.8);
    scene.add(fillLight);

    // Construction du diorama 3D de la boule à neige
    const globe3D = buildSnowglobe3D({ renderer, isSoftwareGl, snowParticles3D });
    scene.add(globe3D.root);

    // Contrôles orbitaux fluides type Blender (1 doigt = tourner à 360°, pincer = zoom)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, framing0.targetY, 0);
    controls.enablePan = false;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.minDistance = 4.2;
    controls.maxDistance = Math.max(16, framing0.dist * 1.45);
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI * 0.54;
    controls.rotateSpeed = 0.82;
    controls.zoomSpeed = 0.78;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.42;
    controls.update();

    const onControlsStart = () => {
        // Dès que Clara tourne manuellement la boule, on lui laisse 100 % la main
        controls.autoRotate = false;
    };
    controls.addEventListener('start', onControlsStart);

    if (!isSoftwareGl) {
        renderer.compile(scene, camera);
    }

    // États animés (lumières progressives + balancement physique de la boule)
    let chaletGlow = 0;
    let treeGlow = 0;
    let auroraGlow = 0;
    let heartGlow = 0;
    let tiltZ = 0;
    let tiltZVel = 0;
    let tiltX = 0;
    let tiltXVel = 0;
    let swirlDir = 1;
    let elapsedTime = 0;
    let lastAzimuth = controls.getAzimuthalAngle();

    // Audio Web Audio ultra-discret (célesta / harpe douce)
    let audioCtx = null;
    let copySwitchTimer = null;

    function playStageChime(stageIndex) {
        audioCtx = createOrResumeAudioContext(audioCtx);
        if (!audioCtx) return;
        try {
            const notes = STAGE_CHIMES[clamp(stageIndex - 1, 0, STAGE_CHIMES.length - 1)];
            const isFinale = stageIndex >= SNOWGLOBE_TOTAL_STAGES;
            const peak = isFinale ? SNOWGLOBE_AUDIO_CONFIG.FINALE_PEAK_VOL : SNOWGLOBE_AUDIO_CONFIG.CHIME_PEAK_VOL;
            const tail = isFinale ? 1.15 : 0.72;

            notes.forEach((freq, idx) => {
                const start = audioCtx.currentTime + idx * 0.085;
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, start);

                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.linearRampToValueAtTime(peak, start + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + tail);

                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(start);
                osc.stop(start + tail + 0.04);
            });
        } catch {
            // Ignore si l'audio est bloqué
        }
    }

    function playSoftSwirlTick() {
        audioCtx = createOrResumeAudioContext(audioCtx);
        if (!audioCtx) return;
        try {
            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(760 + Math.random() * 140, now);
            osc.frequency.exponentialRampToValueAtTime(1120, now + 0.08);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(SNOWGLOBE_AUDIO_CONFIG.SWIRL_GAIN, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.16);
        } catch {
            // Ignore
        }
    }

    function syncDataAttributes() {
        overlay.dataset.stage = String(session.stage);
        overlay.dataset.viewingStage = String(session.viewingStage);
        overlay.dataset.completed = session.completed ? 'true' : 'false';
        overlay.dataset.uiHidden = isZenHidden ? 'true' : 'false';
    }

    function renderCopy(animate = false) {
        const info = getSnowglobeStageInfo(session.viewingStage);
        const applyText = () => {
            titleEl.textContent = info.title;
            bodyEl.textContent = info.body;
            shakeBtn.textContent = getSnowglobeStageInfo(session.stage).actionLabel;
            doneBtn.hidden = !session.completed;

            stepButtons.forEach((btn) => {
                const stepNum = Number(btn.dataset.step);
                const unlocked = stepNum <= session.stage;
                const active = stepNum === session.viewingStage;
                btn.disabled = !unlocked;
                btn.classList.toggle('is-unlocked', unlocked);
                btn.classList.toggle('is-active', active);
                btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            syncDataAttributes();
        };

        if (animate && !prefersReducedMotion) {
            if (copySwitchTimer) clearTimeout(copySwitchTimer);
            copyBlock.classList.add('is-switching');
            copySwitchTimer = setTimeout(() => {
                applyText();
                copyBlock.classList.remove('is-switching');
                copySwitchTimer = null;
            }, 130);
        } else {
            applyText();
        }
    }

    function triggerShake(impulse = 1, dirOverride = null) {
        const nowMs = performance.now();
        swirlDir = dirOverride !== null ? (dirOverride < 0 ? -1 : 1) : -swirlDir;
        const clamped = clamp(impulse, 0.5, 1.5);
        tiltZVel += swirlDir * (prefersReducedMotion ? 0.25 : 2.2 * clamped);
        tiltXVel += (prefersReducedMotion ? 0.1 : 0.75 * clamped);

        const res = applySnowglobeShake(session, nowMs, impulse);
        session = res.nextState;

        if (res.advanced) {
            playStageChime(session.stage);
            if (navigator.vibrate) navigator.vibrate(10);
            if (res.justCompleted && item && item.day) {
                markGameWon(item.day);
            }
            renderCopy(true);
        } else {
            playSoftSwirlTick();
            syncDataAttributes();
        }
    }

    // =========================================================================
    // REDIMENSIONNEMENT RESPONSIVE (DESKTOP + MOBILE PORTRAIT)
    // =========================================================================
    const onResize = () => {
        const w = Math.max(300, window.innerWidth || 1280);
        const h = Math.max(300, window.innerHeight || 800);
        const framing = computeIdealFraming(w, h);

        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);

        const dir = camera.position.clone().sub(controls.target);
        if (dir.lengthSq() < 0.0001) dir.set(0.08, 0.16, 1);
        dir.normalize();

        controls.target.set(0, framing.targetY, 0);
        controls.maxDistance = Math.max(16, framing.dist * 1.45);
        camera.position.copy(controls.target).addScaledVector(dir, framing.dist);
        controls.update();
        renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    // =========================================================================
    // ÉVÉNEMENTS INTERFACE & CAPTEUR DE SECOUSSE MOBILE
    // =========================================================================
    const onShakeClick = () => triggerShake(1.05);
    shakeBtn.addEventListener('click', onShakeClick);

    const onZenToggle = () => {
        isZenHidden = !isZenHidden;
        hudEl.classList.toggle('is-collapsed', isZenHidden);
        zenToggleBtn.textContent = isZenHidden ? 'Afficher le texte' : 'Masquer le texte';
        zenToggleBtn.setAttribute('aria-expanded', isZenHidden ? 'false' : 'true');
        syncDataAttributes();
    };
    zenToggleBtn.addEventListener('click', onZenToggle);

    const stepHandlers = stepButtons.map((btn) => {
        const handler = () => {
            const target = Number(btn.dataset.step);
            const next = selectUnlockedStage(session, target);
            if (next.viewingStage !== session.viewingStage) {
                session = next;
                renderCopy(true);
            }
        };
        btn.addEventListener('click', handler);
        return { btn, handler };
    });

    // Détection douce si Clara secoue son téléphone (sans popup intrusive)
    let lastMotionShakeAt = 0;
    const onDeviceMotion = (e) => {
        const acc = e.accelerationIncludingGravity;
        if (!acc) return;
        const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
        const now = performance.now();
        if (mag > 19.5 && now - lastMotionShakeAt > 780) {
            lastMotionShakeAt = now;
            triggerShake(1.25);
        }
    };
    if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
        window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    }

    // =========================================================================
    // BOUCLE DE RENDU 3D (60FPS GPU / PACÉE PROPREMENT SUR SOFTWARE WEBGL)
    // =========================================================================
    let disposed = false;
    let rafId = 0;
    let syncTimerId = 0;
    let lastTs = performance.now();

    function scheduleNextSoftwareFrame(cb) {
        const gl = renderer.getContext();
        if (gl && typeof gl.fenceSync === 'function') {
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            const poll = () => {
                if (disposed) {
                    if (sync) gl.deleteSync(sync);
                    return;
                }
                const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
                if (status === gl.UNSIGNALED) {
                    syncTimerId = window.setTimeout(poll, 5);
                } else {
                    if (sync) gl.deleteSync(sync);
                    syncTimerId = window.setTimeout(cb, 80);
                }
            };
            syncTimerId = window.setTimeout(poll, 5);
        } else {
            syncTimerId = window.setTimeout(cb, 90);
        }
    }

    function tick(now) {
        if (disposed) return;
        const currentTs = typeof now === 'number' ? now : performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (currentTs - lastTs) / 1000));
        lastTs = currentTs;
        elapsedTime += dt;

        controls.update();

        // Calcule la vitesse orbitale pour faire légèrement tourbillonner la neige quand on tourne la boule
        const currAzimuth = controls.getAzimuthalAngle();
        let dAz = currAzimuth - lastAzimuth;
        if (dAz > Math.PI) dAz -= Math.PI * 2;
        if (dAz < -Math.PI) dAz += Math.PI * 2;
        lastAzimuth = currAzimuth;
        const orbitImpulse = clamp(dAz / dt, -2.2, 2.2);

        // Transitions douces des illuminations (chalet, sapin, aurore, cœur)
        const stageInfo = getSnowglobeStageInfo(session.stage);
        const lerpRate = 1 - Math.exp(-3.4 * dt);
        chaletGlow += ((stageInfo.chaletLit ? 1 : 0) - chaletGlow) * lerpRate;
        treeGlow += ((stageInfo.treeLit ? 1 : 0) - treeGlow) * lerpRate;
        auroraGlow += ((stageInfo.auroraLit ? 1 : 0) - auroraGlow) * lerpRate;
        heartGlow += ((stageInfo.heartLit ? 1 : 0) - heartGlow) * lerpRate;

        // Ressort amorti doux pour le balancement physique lors des secousses
        tiltZVel += (-26 * tiltZ - 4.8 * tiltZVel) * dt;
        tiltZ = clamp(tiltZ + tiltZVel * dt, -0.22, 0.22);
        tiltXVel += (-28 * tiltX - 5.2 * tiltXVel) * dt;
        tiltX = clamp(tiltX + tiltXVel * dt, -0.14, 0.14);

        // Physique 3D des flocons à l'intérieur du dôme sphérique
        session.shakeEnergy = stepSnowParticles3D(
            snowParticles3D,
            dt,
            session.shakeEnergy,
            swirlDir,
            SNOWGLOBE_3D_DOME_RADIUS,
            orbitImpulse
        );

        const plaqueLabel = session.completed
            ? 'VACANCES · CLARA'
            : `18 DÉC · ${session.stage} / ${SNOWGLOBE_TOTAL_STAGES}`;

        globe3D.updateFrame({
            elapsedTime,
            chaletGlow,
            treeGlow,
            auroraGlow,
            heartGlow,
            tiltZ,
            tiltX,
            plaqueLabel
        });

        renderer.render(scene, camera);

        if (isSoftwareGl) {
            scheduleNextSoftwareFrame(() => tick(performance.now()));
        } else {
            rafId = requestAnimationFrame(tick);
        }
    }

    const cleanup = () => {
        if (disposed) return;
        disposed = true;

        if (rafId) cancelAnimationFrame(rafId);
        if (syncTimerId) clearTimeout(syncTimerId);
        if (copySwitchTimer) clearTimeout(copySwitchTimer);

        window.removeEventListener('resize', onResize);
        window.removeEventListener('devicemotion', onDeviceMotion);
        controls.removeEventListener('start', onControlsStart);
        shakeBtn.removeEventListener('click', onShakeClick);
        zenToggleBtn.removeEventListener('click', onZenToggle);
        stepHandlers.forEach(({ btn, handler }) => btn.removeEventListener('click', handler));
        closeBtn.removeEventListener('click', handleClose);
        doneBtn.removeEventListener('click', handleClose);

        controls.dispose();
        globe3D.dispose();
        envTarget.dispose();
        renderer.dispose();
        closeAudioContextSafely(audioCtx);
        audioCtx = null;

        if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
        }
    };

    const handleClose = () => {
        closeFullscreenSnowglobe();
    };

    closeBtn.addEventListener('click', handleClose);
    doneBtn.addEventListener('click', handleClose);

    activeSnowglobeCleanup = cleanup;
    renderCopy(false);

    requestAnimationFrame(() => {
        if (!disposed) overlay.classList.add('active');
    });
    tick(performance.now());
}
