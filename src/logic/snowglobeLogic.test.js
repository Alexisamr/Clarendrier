import test from 'node:test';
import assert from 'node:assert/strict';
import {
    VACATION_GLOBE_WORLDS,
    VACATION_WORLD_COUNT,
    GLOBE_GENTLE_SPEED_THRESHOLD,
    GLOBE_MORPH_COOLDOWN_MS,
    GLOBE_MORPH_DURATION_S,
    SNOWGLOBE_AUDIO_CONFIG,
    SNOWGLOBE_3D_DOME_RADIUS,
    VACATION_COMPLETION_MESSAGE,
    getVacationWorldInfo,
    createVacationGlobeSession,
    accumulateGlobeAgitation,
    stepVacationGlobeMorph,
    selectVacationWorld,
    createSnowParticles3D,
    stepSnowParticles3D
} from './snowglobeLogic.js';

test('vacation globe defines 4 distinct destinations (Hiver, Annecy, Vignemale, Islande) with discreet audio and zero spoilers', () => {
    assert.equal(VACATION_WORLD_COUNT, 4);
    assert.deepEqual(
        VACATION_GLOBE_WORLDS.map((w) => w.id),
        ['winter', 'annecy', 'vignemale', 'iceland']
    );
    assert.equal(getVacationWorldInfo(0).label, 'Hiver');
    assert.equal(getVacationWorldInfo(1).label, 'Annecy');
    assert.equal(getVacationWorldInfo(2).label, 'Vignemale');
    assert.equal(getVacationWorldInfo(3).label, 'Islande');
    assert.equal(getVacationWorldInfo(4).id, 'winter');

    assert.ok(SNOWGLOBE_AUDIO_CONFIG.SWIRL_GAIN <= 0.015);
    assert.ok(SNOWGLOBE_AUDIO_CONFIG.CHIME_PEAK_VOL <= 0.018);
    assert.ok(SNOWGLOBE_AUDIO_CONFIG.FINALE_PEAK_VOL <= 0.018);

    const allCopy = `${VACATION_GLOBE_WORLDS.map((w) => `${w.label} ${w.plaque}`).join(' ')} ${VACATION_COMPLETION_MESSAGE}`;
    assert.doesNotMatch(allCopy, /jbl|lego|paulette|paullette|bracelet/i);
    assert.equal(
        VACATION_COMPLETION_MESSAGE,
        'Tu les auras bien mérité ces vacances ... Bon courage pour ta dernière journée de cours ce soir tu fête ça comme il se doit !'
    );
});

test('normal 360 exploration (even brisk full turns) keeps interior stable without accidental world switch', () => {
    let state = createVacationGlobeSession();
    const dt = 1 / 60;

    // 1. Exploration douce
    const gentleDelta = GLOBE_GENTLE_SPEED_THRESHOLD * 0.65 * dt;
    for (let i = 0; i < 180; i++) {
        const res = accumulateGlobeAgitation(state, gentleDelta, 1, dt, 1000 + i * 16);
        assert.equal(res.morphStarted, false);
        state = res.nextState;
    }
    assert.equal(state.worldIndex, 0);
    assert.equal(state.agitation, 0);

    // 2. Deux tours complets rapides dans un même sens pour inspecter le décor à 360° (4*PI rad sur 2.4s)
    const briskSingleTurnDelta = (Math.PI * 4) / 144;
    for (let i = 0; i < 144; i++) {
        const res = accumulateGlobeAgitation(state, briskSingleTurnDelta, 1, dt, 4000 + i * 16);
        assert.equal(res.morphStarted, false, 'Normal 360 inspection turn must not trigger a world swap');
        state = res.nextState;
    }
    assert.equal(state.worldIndex, 0);
    assert.equal(state.morphing, false);
    assert.ok(state.agitation < 0.7, `Single-direction browsing should stay well below morph threshold (got ${state.agitation})`);
    assert.equal(state.hasInteracted, true);
});

test('vigorous back-and-forth shaking builds energy and cycles smoothly through Hiver -> Annecy -> Vignemale -> Islande -> Hiver', () => {
    let state = createVacationGlobeSession();
    const dt = 1 / 60;
    let now = 2000;

    const agitateUntilMorph = () => {
        let started = false;
        let frames = 0;
        for (let i = 0; i < 240 && !started; i++) {
            now += 16;
            frames++;
            const dir = i % 8 < 4 ? 1 : -1;
            const res = accumulateGlobeAgitation(state, 0.11, dir, dt, now);
            state = res.nextState;
            started = res.morphStarted;
        }
        assert.equal(started, true, 'Vigorous sustained shaking should trigger world morph');
        assert.ok(frames >= 35, `World morph should require sustained vigorous shaking, not an instant swipe (took ${frames} frames)`);
        assert.equal(state.morphing, true);

        let swapped = false;
        let completedAll = false;
        const steps = Math.ceil(GLOBE_MORPH_DURATION_S / dt) + 5;
        for (let i = 0; i < steps; i++) {
            const step = stepVacationGlobeMorph(state, dt);
            state = step.nextState;
            if (step.worldSwapped) swapped = true;
            if (step.justCompletedAll) completedAll = true;
        }
        assert.equal(swapped, true);
        assert.equal(state.morphing, false);
        now += GLOBE_MORPH_COOLDOWN_MS + 100;
        return completedAll;
    };

    // 0 -> 1 (Annecy)
    const doneAfter1 = agitateUntilMorph();
    assert.equal(state.worldIndex, 1);
    assert.equal(doneAfter1, false);
    assert.deepEqual(state.discoveredWorlds, [0, 1]);

    // 1 -> 2 (Vignemale)
    const doneAfter2 = agitateUntilMorph();
    assert.equal(state.worldIndex, 2);
    assert.equal(doneAfter2, false);
    assert.deepEqual(state.discoveredWorlds, [0, 1, 2]);

    // 2 -> 3 (Islande)
    const doneAfter3 = agitateUntilMorph();
    assert.equal(state.worldIndex, 3);
    assert.equal(doneAfter3, true);
    assert.equal(state.completed, true);
    assert.deepEqual(state.discoveredWorlds, [0, 1, 2, 3]);

    // 3 -> 0 (retour Hiver)
    agitateUntilMorph();
    assert.equal(state.worldIndex, 0);

    // Sélection directe d'un monde découvert (ex: Islande)
    const sel = selectVacationWorld(state, 3, now + 500);
    assert.equal(sel.started, true);
    assert.equal(sel.nextState.pendingWorldIndex, 3);

    // Ignore un index hors borne
    const bad = selectVacationWorld(state, 9, now + 600);
    assert.equal(bad.started, false);
});

test('3D particles stay strictly inside crystal dome across winter snow and summer sparkle physics', () => {
    const r = SNOWGLOBE_3D_DOME_RADIUS;
    for (const season of ['winter', 'summer']) {
        const particles = createSnowParticles3D(180, r, 1812);
        assert.equal(particles.length, 180);

        let energy = 1.85;
        for (let frame = 0; frame < 240; frame++) {
            const orbitImpulse = frame < 40 ? 1.5 : -0.6;
            energy = stepSnowParticles3D(particles, 1 / 60, energy, frame % 2 === 0 ? 1 : -1, r, orbitImpulse, season);
            for (const p of particles) {
                const dist = Math.hypot(p.x, p.y, p.z);
                assert.ok(dist <= r * 0.92 + 1e-5, `${season} particle escaped sphere: dist=${dist}`);
                assert.ok(p.y >= -r * 0.24 - 1e-5, `${season} particle fell below floor: y=${p.y}`);
                assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
            }
        }
        assert.ok(energy < 0.35, `${season} swirl energy should decay smoothly`);
    }
});
