import test from 'node:test';
import assert from 'node:assert/strict';
import {
    FERRET_PHASES,
    FERRET_DUNE_CONFIG,
    createInitialDuneState,
    computeSunsetState,
    computeDescentMotion,
    computeDuneGeometry,
    shouldSpawnDescentEntity,
    stepDunePhase
} from './ferretDuneLogic.js';

test('progresses cleanly through ascent -> crest -> descent -> splashdown -> won', () => {
    const state = createInitialDuneState();
    assert.equal(state.phase, FERRET_PHASES.ASCENT);
    assert.equal(state.slopePitch, 0);

    // Simulate losing 1 heart during ascent and reaching 100% altitude
    state.lives = 2;
    const ascentEvents = stepDunePhase(state, 1.0, { ascentClimbSpeed: 105 });
    assert.equal(ascentEvents.justEnteredCrest, true);
    assert.equal(ascentEvents.healedHeart, true);
    assert.equal(state.phase, FERRET_PHASES.CREST);
    assert.equal(state.lives, 3);
    assert.ok(state.timeLeft > FERRET_DUNE_CONFIG.TOTAL_ASCENT_TIME_SEC);

    // Mid-crest should pitch terrain smoothly between 0 and 1
    stepDunePhase(state, FERRET_DUNE_CONFIG.CREST_DURATION_SEC * 0.5);
    assert.equal(state.phase, FERRET_PHASES.CREST);
    assert.ok(state.slopePitch > 0.2 && state.slopePitch < 0.8);

    // Finish crest -> enters descent with slopePitch === 1
    const crestEvents = stepDunePhase(state, FERRET_DUNE_CONFIG.CREST_DURATION_SEC * 0.6);
    assert.equal(crestEvents.justEnteredDescent, true);
    assert.equal(state.phase, FERRET_PHASES.DESCENT);
    assert.equal(state.slopePitch, 1);
    assert.equal(state.descentProgress, 0);

    // Advance descent all the way to the ocean edge
    let splashTriggered = false;
    for (let i = 0; i < 400 && !splashTriggered; i++) {
        const ev = stepDunePhase(state, 0.1);
        if (ev.justEnteredSplash) {
            splashTriggered = true;
        }
    }
    assert.equal(splashTriggered, true);
    assert.equal(state.phase, FERRET_PHASES.SPLASHDOWN);
    assert.equal(state.descentProgress, 100);

    // Hold splashdown celebration until victory triggers
    const midSplash = stepDunePhase(state, FERRET_DUNE_CONFIG.SPLASH_DURATION_SEC * 0.5);
    assert.equal(midSplash.justFinishedWin, false);
    assert.equal(state.phase, FERRET_PHASES.SPLASHDOWN);

    const endSplash = stepDunePhase(state, FERRET_DUNE_CONFIG.SPLASH_DURATION_SEC * 0.6);
    assert.equal(endSplash.justFinishedWin, true);
    assert.equal(state.phase, FERRET_PHASES.WON);
});

test('computeSunsetState sets the sun progressively during crest and descent and holds golden-pink on splash', () => {
    const s = createInitialDuneState();
    const ascentStart = computeSunsetState(s);
    assert.ok(ascentStart.sunsetT < 0.1 && ascentStart.nightFade === 0);

    s.phase = FERRET_PHASES.CREST;
    s.crestProgress = 0.5;
    const midCrest = computeSunsetState(s);

    s.phase = FERRET_PHASES.DESCENT;
    s.descentProgress = 0;
    const descentStart = computeSunsetState(s);
    s.descentProgress = 85;
    const descentEnd = computeSunsetState(s);

    assert.ok(midCrest.sunsetT > ascentStart.sunsetT);
    assert.ok(descentStart.sunsetT >= midCrest.sunsetT);
    assert.ok(descentEnd.sunsetT > descentStart.sunsetT && descentEnd.sunsetT <= 0.95);
    assert.equal(descentEnd.nightFade, 0);

    s.phase = FERRET_PHASES.WON;
    const wonSun = computeSunsetState(s);
    assert.equal(wonSun.nightFade, 0);
    assert.ok(wonSun.sunsetT > 0.85);

    s.phase = FERRET_PHASES.LOST;
    s.lossReason = 'time';
    assert.equal(computeSunsetState(s).nightFade, 1);
});

test('computeDuneGeometry elevates horizon when pitching downward and advances shoreline to Clara feet', () => {
    const w = 390;
    const h = 844;
    const ascentGeom = computeDuneGeometry(w, h, 0, 0);
    const descentStartGeom = computeDuneGeometry(w, h, 1, 0);
    const descentWaterGeom = computeDuneGeometry(w, h, 1, 100);

    // Pitching over the crest raises horizonY higher on screen so the viewer looks down the slope
    assert.ok(descentStartGeom.horizonY < ascentGeom.horizonY);
    assert.ok(descentStartGeom.oceanVisibleHeight > ascentGeom.oceanVisibleHeight);

    // At 100% descent, shoreline reaches Clara's feet (playerY)
    assert.ok(descentWaterGeom.shorelineY >= descentWaterGeom.playerY);
    assert.ok(descentWaterGeom.shorelineY > descentStartGeom.shorelineY);
});

test('descent boost and stumble modifiers scale speed accurately and stop spawning near water', () => {
    const normal = computeDescentMotion(0, 0);
    const boosted = computeDescentMotion(1.2, 0);
    const stumbled = computeDescentMotion(0, 0.5);

    assert.ok(boosted.progressSpeed > normal.progressSpeed);
    assert.ok(boosted.scrollFactor > normal.scrollFactor);
    assert.ok(stumbled.progressSpeed < normal.progressSpeed);

    assert.equal(shouldSpawnDescentEntity(40), true);
    assert.equal(shouldSpawnDescentEntity(90), false);
});

test('time expiration triggers loss during ascent and descent without soft-locking', () => {
    const s1 = createInitialDuneState();
    s1.timeLeft = 0.2;
    const ev1 = stepDunePhase(s1, 0.5, { ascentClimbSpeed: 1 });
    assert.equal(ev1.justLost, true);
    assert.equal(ev1.lossReason, 'time');
    assert.equal(s1.phase, FERRET_PHASES.LOST);

    const s2 = createInitialDuneState();
    s2.phase = FERRET_PHASES.DESCENT;
    s2.slopePitch = 1;
    s2.timeLeft = 0.1;
    const ev2 = stepDunePhase(s2, 0.5);
    assert.equal(ev2.justLost, true);
    assert.equal(ev2.lossReason, 'time');
    assert.equal(s2.phase, FERRET_PHASES.LOST);
});
