import test from 'node:test';
import assert from 'node:assert/strict';
import {
    ANNECY_TIMELINE,
    FINALE_WATERFOWL_SPECS,
    computeAnnecyFrameState,
    computeResponsiveFovDeg,
    sampleFinaleWaterfowlPose
} from './annecyWalkLogic.js';

test('Annecy timeline covers ~47s across all 4 narrative phases cleanly', () => {
    const start = computeAnnecyFrameState(0);
    const quay = computeAnnecyFrameState(15.0);
    const arcadeBridge = computeAnnecyFrameState(27.5);
    const finale = computeAnnecyFrameState(43.2);
    const end = computeAnnecyFrameState(ANNECY_TIMELINE.TOTAL_DURATION);

    assert.equal(start.phase, 'indoor');
    assert.equal(quay.phase, 'canal_sunrise');
    assert.equal(arcadeBridge.phase, 'bridge_palais');
    assert.equal(finale.phase, 'finale');

    assert.equal(start.isComplete, false);
    assert.equal(end.isComplete, true);
    assert.equal(end.overlayOpacity, 0);
    assert.equal(end.isPassingThrough, true);
});

test('Wooden door opens outward cleanly with no threshold dazzle halo', () => {
    const closed = computeAnnecyFrameState(0.5);
    const opening = computeAnnecyFrameState(2.3);
    const crossing = computeAnnecyFrameState(ANNECY_TIMELINE.DAZZLE_PEAK);
    const outside = computeAnnecyFrameState(8.5);

    assert.equal(closed.doorAngleRad, 0);
    assert.ok(opening.doorAngleRad > 0.5 && opening.doorAngleRad < 1.82);
    assert.ok(crossing.doorAngleRad > 1.75);
    assert.equal(closed.thresholdDazzle, 0);
    assert.equal(opening.thresholdDazzle, 0);
    assert.equal(crossing.thresholdDazzle, 0);
    assert.equal(outside.thresholdDazzle, 0);
});

test('Camera opens facing canal (+X), leans down to watch ducks, turns left down street, admires restaurant on left under arcade, then finishes facing Palais', () => {
    const indoor = computeAnnecyFrameState(0);
    const exitingDoor = computeAnnecyFrameState(4.5);
    const watchingDucks = computeAnnecyFrameState(9.6);
    const walkingStreet = computeAnnecyFrameState(18.5);
    const admiringResto = computeAnnecyFrameState(28.0);
    const bridgeApex = computeAnnecyFrameState(37.2);
    const stoppedA = computeAnnecyFrameState(43.5);
    const stoppedB = computeAnnecyFrameState(46.0);

    // Départ intérieur face au canal (+X) et aux maisons d'en face
    assert.ok(indoor.cameraPosition.x < -7.0);
    assert.ok(indoor.cameraLookAt.x > indoor.cameraPosition.x + 2.0);
    assert.ok(exitingDoor.cameraLookAt.x > 4.0);

    // Avancée jusqu'au bord du fleuve et penchement léger vers l'eau et les canards
    assert.ok(watchingDucks.cameraPosition.x > -2.3 && watchingDucks.cameraPosition.x < -1.3);
    assert.ok(watchingDucks.cameraPosition.y < exitingDoor.cameraPosition.y);
    assert.ok(watchingDucks.cameraLookAt.y < 0.6);
    assert.ok(watchingDucks.walkActivity < 0.2);

    // Relèvement et virage à gauche (-Z) dans l'axe de la rue
    assert.ok(walkingStreet.cameraPosition.y > watchingDucks.cameraPosition.y + 0.08);
    assert.ok(walkingStreet.cameraLookAt.z < walkingStreet.cameraPosition.z - 12);

    // Sous l'arcade voûtée : léger ralentissement et regard tourné vers le petit restaurant à gauche (-X)
    assert.ok(admiringResto.cameraPosition.z < -13 && admiringResto.cameraPosition.z > -19);
    assert.ok(admiringResto.cameraLookAt.x < admiringResto.cameraPosition.x - 1.5);
    assert.ok(admiringResto.walkActivity < 0.65);

    // Montée douce sur la bosse du pont de pierre puis arrêt calme face au Palais
    assert.ok(bridgeApex.cameraPosition.y > walkingStreet.cameraPosition.y + 0.4);
    assert.ok(stoppedA.cameraPosition.y < bridgeApex.cameraPosition.y - 0.3);
    assert.equal(stoppedA.walkActivity, 0);
    assert.ok(Math.abs(stoppedA.cameraPosition.x - stoppedB.cameraPosition.x) < 0.001);
    assert.ok(Math.abs(stoppedA.cameraPosition.z - stoppedB.cameraPosition.z) < 0.001);
});

test('Walk speed stays calm and steady across the whole stroll with zero sudden acceleration surges', () => {
    const dt = 0.1;
    let maxSpeed = 0;
    let maxAccel = 0;
    let prevSpeed = null;

    for (let t = 0; t <= ANNECY_TIMELINE.TOTAL_DURATION - dt; t += dt) {
        const a = computeAnnecyFrameState(t).cameraPosition;
        const b = computeAnnecyFrameState(t + dt).cameraPosition;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const horizSpeed = Math.hypot(dx, dz) / dt;
        if (horizSpeed > maxSpeed) maxSpeed = horizSpeed;
        if (prevSpeed !== null) {
            const accel = Math.abs(horizSpeed - prevSpeed) / dt;
            if (accel > maxAccel) maxAccel = accel;
        }
        prevSpeed = horizSpeed;
    }

    assert.ok(maxSpeed <= 1.72, `Expected calm max speed <= 1.72 m/s, got ${maxSpeed.toFixed(2)} m/s`);
    assert.ok(maxAccel <= 1.75, `Expected smooth acceleration <= 1.75 m/s^2, got ${maxAccel.toFixed(2)} m/s^2`);
});

test('Sunset progression clears mist, dims lit windows, and holds final message comfortably readable for 15 seconds at stop', () => {
    const start = computeAnnecyFrameState(1.0);
    const mid = computeAnnecyFrameState(22.0);
    const finalMsgStart = computeAnnecyFrameState(45.0);
    const finalMsgHold = computeAnnecyFrameState(59.6);

    assert.ok(start.sunElevationDeg < mid.sunElevationDeg);
    assert.ok(start.fogDensity > mid.fogDensity);
    assert.ok(start.windowGlow > mid.windowGlow);
    assert.ok(finalMsgStart.windowGlow < 0.05);

    assert.equal(start.messageOpacity, 0);
    assert.equal(mid.messageOpacity, 0);
    assert.ok(finalMsgStart.messageOpacity > 0.98);
    assert.ok(finalMsgHold.messageOpacity > 0.98);
});

test('Responsive FOV widens cleanly on mobile portrait viewports while capping cleanly', () => {
    const portraitFov = computeResponsiveFovDeg(390 / 844);
    const desktopFov = computeResponsiveFovDeg(1440 / 900);

    assert.ok(portraitFov > desktopFov);
    assert.ok(portraitFov <= 72);
    assert.equal(desktopFov, 52);
});

test('Audio envelope starts softly indoors, blooms with birds & water as door nearly finishes opening, and fades smoothly over final 5s to silence', () => {
    const indoors = computeAnnecyFrameState(1.0).audioEnvelope;
    const midDoor = computeAnnecyFrameState(2.2).audioEnvelope;
    const doorNearlyDone = computeAnnecyFrameState(3.2).audioEnvelope;
    const outsideWalk = computeAnnecyFrameState(12.0).audioEnvelope;
    const fadeStart = computeAnnecyFrameState(ANNECY_TIMELINE.AUDIO_FADE_OUT_START).audioEnvelope;
    const fadeMid = computeAnnecyFrameState(ANNECY_TIMELINE.TOTAL_DURATION - 2.5).audioEnvelope;
    const fadeEnd = computeAnnecyFrameState(ANNECY_TIMELINE.TOTAL_DURATION).audioEnvelope;

    // 5-second exact fade-out window
    assert.equal(
        Number((ANNECY_TIMELINE.TOTAL_DURATION - ANNECY_TIMELINE.AUDIO_FADE_OUT_START).toFixed(2)),
        5.0
    );

    // Indoors: soft music, muffled filter, no outdoor birds/water yet
    assert.ok(indoors.musicGain > 0.06 && indoors.musicGain < 0.14);
    assert.ok(indoors.musicLowpassHz < 1600);
    assert.equal(indoors.outdoorAmbience, 0);
    assert.equal(indoors.waterGain, 0);
    assert.equal(indoors.birdsEnabled, false);

    // Half-open door: outdoor ambience still hasn't really started
    assert.equal(midDoor.birdsEnabled, false);

    // Door nearly finished opening: music blooms & outdoor ambience kicks in
    assert.ok(doorNearlyDone.musicGain > indoors.musicGain + 0.10);
    assert.ok(doorNearlyDone.outdoorAmbience > 0.5);
    assert.equal(doorNearlyDone.birdsEnabled, true);

    // Full outdoor walk: gentle comfortable music & steady soft water/birds
    assert.ok(outsideWalk.musicGain > 0.32 && outsideWalk.musicGain <= 0.40);
    assert.ok(outsideWalk.musicLowpassHz >= 19500);
    assert.ok(outsideWalk.waterGain > 0.04 && outsideWalk.waterGain < 0.10);
    assert.equal(outsideWalk.birdsEnabled, true);

    // 5-second fade-out: starts full at 57.2s, halfway at 59.7s, complete silence (0) at 62.2s
    assert.ok(fadeStart.endFade > 0.99);
    assert.ok(fadeMid.endFade > 0.40 && fadeMid.endFade < 0.60);
    assert.ok(fadeMid.musicGain < outsideWalk.musicGain * 0.6);
    assert.equal(fadeEnd.endFade, 0);
    assert.equal(fadeEnd.musicGain, 0);
    assert.equal(fadeEnd.waterGain, 0);
    assert.equal(fadeEnd.birdsGain, 0);
    assert.equal(fadeEnd.birdsEnabled, false);
});

test('Black cat is present from the start and performs natural seated feline micro-movements', () => {
    const start = computeAnnecyFrameState(0.0).catState;
    const approach = computeAnnecyFrameState(38.0).catState;
    const greetingYou = computeAnnecyFrameState(44.0).catState;
    const slowBlink = computeAnnecyFrameState(44.6).catState;
    const watchingCanal = computeAnnecyFrameState(50.0).catState;
    const earListen = computeAnnecyFrameState(51.82).catState;
    const earTwitch = computeAnnecyFrameState(55.38).catState;
    const endHold = computeAnnecyFrameState(61.5).catState;

    // Déjà présent et pleinement visible dès le début jusqu'à la fin (aucun pop-in / fondu)
    assert.equal(start.visible, true);
    assert.equal(start.opacity, 1);
    assert.equal(approach.visible, true);
    assert.equal(approach.opacity, 1);
    assert.equal(endHold.visible, true);
    assert.equal(endHold.opacity, 1);

    // Regards naturels avec pauses : te regarde brièvement à ton arrivée puis se repose face au canal
    assert.ok(greetingYou.headYawRad < approach.headYawRad - 0.25);
    assert.ok(greetingYou.headRollRad > 0.04);
    assert.ok(watchingCanal.headYawRad > greetingYou.headYawRad + 0.35);

    // Clignement félin lent et affectueux
    assert.ok(slowBlink.blinkAmount > 0.95);

    // Mouvements d'oreilles indépendants (écoute lointaine & petit frémissement vif)
    assert.ok(earListen.earSwivelLeft > 0.25);
    assert.ok(earTwitch.earTwitchRight > 0.9);
    assert.ok(Math.abs(earTwitch.earSwivelRight) > 0.28);

    // Base de la queue calme et bout de queue plus expressif
    const tailTipPeak = computeAnnecyFrameState(44.3).catState;
    assert.ok(Math.abs(tailTipPeak.tailTipWave) > Math.abs(tailTipPeak.tailBaseDrift) * 2);
});

test('Finale waterfowl flock (2 swans + 3 ducks) all swim beak-first around Palais de l’Isle with zero teleportation or wall collisions', () => {
    assert.equal(FINALE_WATERFOWL_SPECS.length, 5);
    assert.equal(FINALE_WATERFOWL_SPECS.filter((s) => s.kind === 'swan').length, 2);
    assert.equal(FINALE_WATERFOWL_SPECS.filter((s) => s.kind === 'duck').length, 3);

    // Exact Palais de l'Isle stone plinth footprint in world coordinates (center x=0.35, z=-50.8)
    const palaisBoundsAtZ = (z) => {
        if (z > -44.95 || z < -57.20) return null;
        if (z >= -52.25) {
            const u = (-44.95 - z) / (-44.95 - (-52.25)); // 0 at prow tip -> 1 at widest flanks
            return { minX: 0.35 - 2.95 * u, maxX: 0.35 + 2.95 * u };
        }
        const u = (-52.25 - z) / (-52.25 - (-57.20));
        return {
            minX: 0.35 - (2.95 + (2.68 - 2.95) * u),
            maxX: 0.35 + (2.95 + (2.60 - 2.95) * u)
        };
    };

    const dt = 0.2;
    for (const spec of FINALE_WATERFOWL_SPECS) {
        let prev = null;
        for (let t = 34.0; t <= ANNECY_TIMELINE.TOTAL_DURATION; t += dt) {
            const pose = sampleFinaleWaterfowlPose(spec.id, t);

            // 1. Always advancing forward down the canal (-Z)
            assert.ok(pose.vz < -0.15, `${spec.id} at t=${t.toFixed(1)} should glide forward (-Z), got vz=${pose.vz.toFixed(3)}`);

            // 2. Exact beak-first alignment: forward local +Z rotated by yawRad matches velocity direction
            const forwardX = Math.sin(pose.yawRad);
            const forwardZ = Math.cos(pose.yawRad);
            const speed = Math.hypot(pose.vx, pose.vz);
            const dot = (forwardX * pose.vx + forwardZ * pose.vz) / speed;
            assert.ok(dot > 0.9999, `${spec.id} at t=${t.toFixed(1)} must face strictly forward (dot=${dot.toFixed(5)})`);

            // 3. No mid-finale teleports or jumps
            if (prev) {
                const stepDist = Math.hypot(pose.x - prev.x, pose.z - prev.z);
                assert.ok(stepDist < 0.45, `${spec.id} jumped ${stepDist.toFixed(2)}m at t=${t.toFixed(1)}`);
                assert.ok(pose.z < prev.z, `${spec.id} moved backward at t=${t.toFixed(1)}`);
            }

            // 4. Stays inside canal walls (-4.55 < x < 5.32) with comfortable margin
            const margin = spec.kind === 'swan' ? 0.55 : 0.40;
            assert.ok(pose.x > -4.55 + margin && pose.x < 5.32 - margin, `${spec.id} too close to quay wall at x=${pose.x.toFixed(2)}, z=${pose.z.toFixed(2)}`);

            // 5. Clears the Palais de l'Isle stone walls cleanly on both sides
            const hull = palaisBoundsAtZ(pose.z);
            if (hull) {
                const clearLeft = pose.x < hull.minX - margin;
                const clearRight = pose.x > hull.maxX + margin;
                assert.ok(
                    clearLeft || clearRight,
                    `${spec.id} collides with Palais wall at t=${t.toFixed(1)} (x=${pose.x.toFixed(2)}, z=${pose.z.toFixed(2)}, hull=[${hull.minX.toFixed(2)}, ${hull.maxX.toFixed(2)}])`
                );
            }

            prev = pose;
        }
    }
});




