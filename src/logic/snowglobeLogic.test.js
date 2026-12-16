import test from 'node:test';
import assert from 'node:assert/strict';
import {
    SNOWGLOBE_TOTAL_STAGES,
    SNOWGLOBE_SHAKE_COOLDOWN_MS,
    SNOWGLOBE_DRAG_THRESHOLD,
    SNOWGLOBE_AUDIO_CONFIG,
    SNOWGLOBE_STAGES,
    createSnowglobeSession,
    getSnowglobeStageInfo,
    applySnowglobeShake,
    accumulateSnowglobeDrag,
    selectUnlockedStage,
    createSnowParticles,
    stepSnowParticles,
    SNOWGLOBE_3D_DOME_RADIUS,
    createSnowParticles3D,
    stepSnowParticles3D
} from './snowglobeLogic.js';

test('snowglobe defines 5 cohesive states (0..4) with discreet audio and zero spoilers for Days 19-24', () => {
    assert.equal(SNOWGLOBE_TOTAL_STAGES, 4);
    assert.equal(SNOWGLOBE_STAGES.length, 5);
    assert.ok(SNOWGLOBE_AUDIO_CONFIG.SWIRL_GAIN <= 0.015);
    assert.ok(SNOWGLOBE_AUDIO_CONFIG.CHIME_PEAK_VOL <= 0.018);
    assert.ok(SNOWGLOBE_AUDIO_CONFIG.FINALE_PEAK_VOL <= 0.018);

    const allCopy = SNOWGLOBE_STAGES.map((s) => `${s.kicker} ${s.title} ${s.body}`).join(' ');
    assert.doesNotMatch(allCopy, /jbl|lego|paulette|paullette|bracelet/i);
    assert.match(allCopy, /vacances/i);
    assert.match(allCopy, /Spider-Man/i);
    assert.match(allCopy, /Mystery Date/i);
    assert.match(allCopy, /Bonnes vacances mon cœur/i);
});

test('snowglobe shake progression advances 0 -> 4 with cooldown protection and unlocks review browsing', () => {
    let state = createSnowglobeSession();
    assert.equal(state.stage, 0);
    assert.equal(state.completed, false);

    // Shake 1 unlocks stage 1 (chalet lit)
    const s1 = applySnowglobeShake(state, 1000, 1);
    assert.equal(s1.advanced, true);
    assert.equal(s1.justCompleted, false);
    assert.equal(s1.nextState.stage, 1);
    assert.equal(getSnowglobeStageInfo(s1.nextState.stage).chaletLit, true);
    assert.equal(getSnowglobeStageInfo(s1.nextState.stage).treeLit, false);
    state = s1.nextState;

    // Immediate shake within cooldown adds swirl energy without skipping stage
    const tooFast = applySnowglobeShake(state, 1200, 1);
    assert.equal(tooFast.advanced, false);
    assert.equal(tooFast.nextState.stage, 1);
    assert.ok(tooFast.nextState.shakeEnergy > state.shakeEnergy);
    state = tooFast.nextState;

    // Shakes 2, 3, 4 after cooldown advance cleanly to completion
    const s2 = applySnowglobeShake(state, 1000 + SNOWGLOBE_SHAKE_COOLDOWN_MS, 1);
    assert.equal(s2.nextState.stage, 2);
    assert.equal(getSnowglobeStageInfo(2).treeLit, true);
    state = s2.nextState;

    const s3 = applySnowglobeShake(state, 1000 + SNOWGLOBE_SHAKE_COOLDOWN_MS * 2, 1);
    assert.equal(s3.nextState.stage, 3);
    assert.equal(getSnowglobeStageInfo(3).auroraLit, true);
    state = s3.nextState;

    const s4 = applySnowglobeShake(state, 1000 + SNOWGLOBE_SHAKE_COOLDOWN_MS * 3, 1);
    assert.equal(s4.advanced, true);
    assert.equal(s4.justCompleted, true);
    assert.equal(s4.nextState.stage, 4);
    assert.equal(s4.nextState.completed, true);
    assert.equal(getSnowglobeStageInfo(4).heartLit, true);
    state = s4.nextState;

    // Extra shake after completion swirls snow freely without exceeding stage 4
    const s5 = applySnowglobeShake(state, 1000 + SNOWGLOBE_SHAKE_COOLDOWN_MS * 4, 1);
    assert.equal(s5.advanced, false);
    assert.equal(s5.nextState.stage, 4);

    // Can browse unlocked chapters 1..4 and ignores out-of-range
    const viewed2 = selectUnlockedStage(state, 2);
    assert.equal(viewed2.viewingStage, 2);
    assert.equal(selectUnlockedStage(viewed2, 5).viewingStage, 2);
    assert.equal(selectUnlockedStage(viewed2, 0).viewingStage, 2);
});

test('accumulateSnowglobeDrag triggers a shake once drag threshold is reached', () => {
    let state = createSnowglobeSession();
    const partial = accumulateSnowglobeDrag(state, SNOWGLOBE_DRAG_THRESHOLD * 0.5, 2000);
    assert.equal(partial.advanced, false);
    assert.equal(partial.nextState.stage, 0);

    const crossed = accumulateSnowglobeDrag(partial.nextState, SNOWGLOBE_DRAG_THRESHOLD * 0.6, 2100);
    assert.equal(crossed.advanced, true);
    assert.equal(crossed.nextState.stage, 1);
    assert.equal(crossed.nextState.dragAccumulated, 0);
});

test('snow particles remain strictly inside the circular dome radius across intense swirls and settling', () => {
    const particles = createSnowParticles(120, 42);
    assert.equal(particles.length, 120);

    let energy = 1.6;
    for (let frame = 0; frame < 240; frame++) {
        const touch = frame % 30 < 10 ? { x: 0.25, y: -0.15 } : null;
        energy = stepSnowParticles(particles, 1 / 60, energy, frame % 2 === 0 ? 1 : -1, touch);
        for (const p of particles) {
            const dist = Math.hypot(p.x, p.y);
            assert.ok(dist <= 0.94 + 1e-6, `Particle escaped dome: dist=${dist}`);
            assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
        }
    }
    assert.ok(energy < 0.2, 'Shake energy should decay smoothly over time');
});

test('3D snow particles stay strictly inside spherical crystal dome across shakes and orbit impulses', () => {
    const r = SNOWGLOBE_3D_DOME_RADIUS;
    const particles = createSnowParticles3D(180, r, 1812);
    assert.equal(particles.length, 180);

    let energy = 1.65;
    for (let frame = 0; frame < 240; frame++) {
        const orbitImpulse = frame < 40 ? 1.4 : -0.6;
        energy = stepSnowParticles3D(particles, 1 / 60, energy, frame % 2 === 0 ? 1 : -1, r, orbitImpulse);
        for (const p of particles) {
            const dist = Math.hypot(p.x, p.y, p.z);
            assert.ok(dist <= r * 0.92 + 1e-5, `3D particle escaped crystal sphere: dist=${dist}`);
            assert.ok(p.y >= -r * 0.24 - 1e-5, `3D particle fell below snow floor: y=${p.y}`);
            assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
        }
    }
    assert.ok(energy < 0.2, '3D shake energy should settle smoothly');
});

