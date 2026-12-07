/**
 * ============================================================================
 * ANIMATION JOUR 8 — BALADE À VIEIL ANNECY AU LEVER DU SOLEIL (THREE.JS 3D)
 * ============================================================================
 * Chargée en différé uniquement à l'ouverture de la case 8.
 * Modifiable facilement :
 *   - Texte de fin : ANNECY_MESSAGE ci-dessous
 *   - Durée / points de passage : src/logic/annecyWalkLogic.js
 *   - Décors 3D / façades / Palais de l'Isle : src/ui/annecySceneBuilder.js
 *   - Ambiance sonore procédurale : src/ui/annecyAudio.js
 */

import * as THREE from 'three';
import '../../styles/intro-annecy.css';

import { setThemeColor, resetThemeColor } from '../utils/helpers.js';
import { computeAnnecyFrameState, computeResponsiveFovDeg } from '../logic/annecyWalkLogic.js';
import { buildAnnecyWorld } from './annecySceneBuilder.js';
import { prewarmAnnecyTextures } from './annecyEnvironment.js';
import { createAnnecySoundscape } from './annecyAudio.js';

export const ANNECY_MESSAGE = "Tout simplement tellement impatient d'aller voir le vieux Annecy à tes côtés que je l'ai recréé en 3D pour toi 😘";

let activeAnnecyCleanup = null;

export function prewarmAnnecyAssets() {
    try {
        prewarmAnnecyTextures(2);
    } catch {
        // Ignore si canvas indisponible
    }
}

function detectSoftwareWebGL() {
    try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

function getSoundIconSvg(muted) {
    if (muted) {
        return `
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z"/>
                <line x1="22" y1="9" x2="16" y2="15"/>
                <line x1="16" y1="9" x2="22" y2="15"/>
            </svg>
        `;
    }
    return `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M11 5L6 9H2v6h4l5 4V5z"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
        </svg>
    `;
}

export function lancerIntroAnnecy({ onCovered, onComplete, audioContext = null, musicBufferPromise = null } = {}) {
    if (activeAnnecyCleanup) {
        activeAnnecyCleanup();
        activeAnnecyCleanup = null;
    }

    // 1. Structure DOM autonome de l'animation
    const overlay = document.createElement('div');
    overlay.className = 'intro-annecy-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', "Balade au coucher de soleil dans le Vieil Annecy");
    overlay.dataset.annecyPhase = 'indoor';
    overlay.dataset.annecyProgress = '0';
    overlay.dataset.annecyAudio = 'idle';

    overlay.innerHTML = `
        <div class="intro-annecy-canvas-mount" data-role="mount" data-testid="annecy-canvas-mount"></div>
        <div class="intro-annecy-message-wrap" aria-live="polite">
            <p class="intro-annecy-message" data-role="message">${ANNECY_MESSAGE}</p>
        </div>
        <div class="intro-annecy-veil" data-role="veil"></div>
        <div class="intro-annecy-controls">
            <button type="button" class="intro-annecy-btn intro-annecy-btn--sound" data-role="sound-btn" aria-label="Couper ou réactiver le son" aria-pressed="false">
                ${getSoundIconSvg(false)}
            </button>
            <button type="button" class="intro-annecy-btn intro-annecy-btn--skip" data-role="skip-btn" aria-label="Passer l'animation">
                Passer
            </button>
        </div>
    `;

    document.body.appendChild(overlay);
    setThemeColor('#7B4874');

    const mountEl = overlay.querySelector('[data-role="mount"]');
    const messageEl = overlay.querySelector('[data-role="message"]');
    const veilEl = overlay.querySelector('[data-role="veil"]');
    const soundBtn = overlay.querySelector('[data-role="sound-btn"]');
    const skipBtn = overlay.querySelector('[data-role="skip-btn"]');

    // 2. Renderer Three.js optimisé mobile (sans surcoût PMREM, DPR plafonné à 1.5, ombres allégées)
    const isSoftwareGl = detectSoftwareWebGL();
    const isCompactViewport = Math.min(window.innerWidth || 390, window.innerHeight || 844) <= 820;
    const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = !isSoftwareGl;
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7B4874');

    const initW = window.innerWidth || 390;
    const initH = window.innerHeight || 844;
    const initAspect = initW / Math.max(1, initH);
    const camera = new THREE.PerspectiveCamera(
        computeResponsiveFovDeg(initAspect),
        initAspect,
        0.1,
        500
    );

    const maxAnisotropy = isSoftwareGl ? 1 : Math.min(2, renderer.capabilities.getMaxAnisotropy());
    const world = buildAnnecyWorld(scene, maxAnisotropy, {
        shadowMapSize: isCompactViewport ? 512 : 768
    });
    world.setCastShadows(!isSoftwareGl);

    if (!isSoftwareGl) {
        renderer.compile(scene, camera);
    }

    function handleResize() {
        const w = window.innerWidth || 390;
        const h = window.innerHeight || 844;
        const aspect = w / Math.max(1, h);
        camera.fov = computeResponsiveFovDeg(aspect);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }
    handleResize();

    // 3. Musique « Evergreen » & ambiance douce synchronisées à l'ouverture de la porte
    const soundscape = createAnnecySoundscape();
    soundscape.startImmediate(audioContext, musicBufferPromise);
    overlay.dataset.annecyAudio = soundscape.getState();

    function handleFallbackResume(e) {
        if (e.target instanceof Element && e.target.closest('[data-role="sound-btn"], [data-role="skip-btn"]')) {
            return;
        }
        soundscape.resumeIfNeeded();
        overlay.dataset.annecyAudio = soundscape.getState();
    }

    soundBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const muted = soundscape.toggleMuted();
        soundBtn.innerHTML = getSoundIconSvg(muted);
        soundBtn.classList.toggle('is-muted', muted);
        soundBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
        overlay.dataset.annecyAudio = soundscape.getState();
    });

    overlay.addEventListener('pointerdown', handleFallbackResume, { passive: true });
    window.addEventListener('resize', handleResize);

    // 4. Boucle de rendu & nettoyage garanti
    let isFinished = false;
    let isSkippingOut = false;
    let hasNotifiedCovered = false;
    let rafId = null;
    let timerId = null;
    let prevTickMs = performance.now();
    let elapsedSec = 0;
    let manualSeekMode = false;
    let skipFadeStartMs = 0;
    let lastPhase = '';

    const _camPos = new THREE.Vector3();
    const _camLook = new THREE.Vector3();

    function notifyCoveredOnce() {
        if (hasNotifiedCovered) return;
        hasNotifiedCovered = true;
        if (typeof onCovered === 'function') onCovered();
    }

    function cancelScheduledFrame() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
    }

    function cleanup() {
        if (isFinished) return;
        isFinished = true;
        cancelScheduledFrame();
        overlay.removeEventListener('pointerdown', handleFallbackResume);
        window.removeEventListener('resize', handleResize);
        activeAnnecyCleanup = null;

        soundscape.dispose();
        world.dispose();
        renderer.dispose();
        overlay.remove();
        resetThemeColor();
    }

    function finishIntro() {
        if (isFinished) return;
        notifyCoveredOnce();
        cleanup();
        if (typeof onComplete === 'function') {
            onComplete();
        }
    }

    function triggerSkipFade() {
        if (isFinished || isSkippingOut) return;
        isSkippingOut = true;
        skipFadeStartMs = performance.now();
        soundscape.fadeOutQuick(0.38);
        overlay.classList.add('is-passing-through');
        overlay.style.transition = 'opacity 0.42s ease-out';
        overlay.style.opacity = '0';
        window.setTimeout(() => {
            if (!isFinished) {
                finishIntro();
            }
        }, 430);
    }

    skipBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerSkipFade();
    });

    activeAnnecyCleanup = cleanup;

    // Écouteur interne discret (sans UI) pour inspecter une frame précise lors des tests
    overlay.addEventListener('annecy:seek', (e) => {
        const target = Number(e?.detail?.time);
        if (Number.isFinite(target)) {
            manualSeekMode = true;
            elapsedSec = target;
            applyFrame(elapsedSec);
            renderer.render(scene, camera);
        }
    });

    function applyFrame(tSec) {
        const frame = computeAnnecyFrameState(tSec);

        if (frame.elapsed >= 0.65) {
            notifyCoveredOnce();
        }

        if (frame.isPassingThrough) {
            overlay.classList.add('is-passing-through');
        }

        _camPos.set(frame.cameraPosition.x, frame.cameraPosition.y, frame.cameraPosition.z);
        _camLook.set(frame.cameraLookAt.x, frame.cameraLookAt.y, frame.cameraLookAt.z);
        camera.position.copy(_camPos);
        camera.lookAt(_camLook);
        camera.rotateZ(frame.cameraRollRad);

        world.updateScene(frame, camera);
        soundscape.updateWithFrame(frame);

        veilEl.style.opacity = frame.finalVeilOpacity.toFixed(3);

        messageEl.style.opacity = frame.messageOpacity.toFixed(3);
        const msgLift = (1 - frame.messageOpacity) * 8;
        messageEl.style.transform = `translate3d(0, ${msgLift.toFixed(2)}px, 0)`;

        if (!isSkippingOut && frame.elapsed > 0.75) {
            overlay.style.transition = 'none';
            overlay.style.opacity = frame.overlayOpacity.toFixed(3);
        }

        if (frame.phase !== lastPhase) {
            lastPhase = frame.phase;
            overlay.dataset.annecyPhase = frame.phase;
        }
        overlay.dataset.annecyProgress = frame.progress.toFixed(3);
        overlay.dataset.annecyAudio = soundscape.getState();

        return frame;
    }

    // Pacing GPU (rAF) vs Software WebGL (fenceSync + 80ms)
    function afterDraw(cb) {
        try {
            const gl = renderer.getContext();
            const sync = gl.fenceSync && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            if (!sync) {
                timerId = window.setTimeout(cb, 80);
                return;
            }
            gl.flush();
            const poll = () => {
                if (isFinished) {
                    gl.deleteSync(sync);
                    return;
                }
                const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
                if (state === gl.UNSIGNALED) {
                    timerId = window.setTimeout(poll, 5);
                } else {
                    gl.deleteSync(sync);
                    timerId = window.setTimeout(cb, 80);
                }
            };
            timerId = window.setTimeout(poll, 5);
        } catch {
            timerId = window.setTimeout(cb, 80);
        }
    }

    let renderFrameCount = 0;

    function tick() {
        if (isFinished) return;

        const now = performance.now();
        const dt = document.hidden ? 0 : Math.min(0.12, Math.max(0.001, (now - prevTickMs) * 0.001));
        prevTickMs = now;

        if (!manualSeekMode) {
            elapsedSec += dt;
        }

        const frame = applyFrame(elapsedSec);
        renderFrameCount += 1;
        if (!isSoftwareGl) {
            const shadowStride = frame.elapsed < 4.5 ? 4 : 12;
            if (renderFrameCount % shadowStride === 0) {
                renderer.shadowMap.needsUpdate = true;
            }
        }
        renderer.render(scene, camera);

        if (isSkippingOut && now - skipFadeStartMs >= 440) {
            finishIntro();
            return;
        }

        if (!manualSeekMode && frame.isComplete) {
            finishIntro();
            return;
        }

        if (isSoftwareGl) {
            afterDraw(tick);
        } else {
            rafId = requestAnimationFrame(tick);
        }
    }

    requestAnimationFrame(() => {
        if (!isFinished) {
            overlay.classList.add('is-visible');
        }
    });

    // Premier rendu immédiat + lancement boucle
    applyFrame(0);
    renderer.render(scene, camera);
    overlay.dataset.annecyDrawCalls = String(renderer.info.render.calls);
    if (isSoftwareGl) {
        afterDraw(tick);
    } else {
        rafId = requestAnimationFrame(tick);
    }
}
