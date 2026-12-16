import test from 'node:test';
import assert from 'node:assert/strict';
import {
    WHEEL_SEGMENTS,
    WHEEL_AUDIO_CONFIG,
    MYSTERY_DATE_PRIZE_TEXT,
    INITIAL_TURNS,
    createWheelSessionState,
    resolveNextSpinOutcome,
    computeTargetSpinTrajectory,
    getSegmentUnderPointer,
    sampleSpinCurve,
    formatRemainingTurnsText,
    getRevealKickerText,
    getRevealStatusText
} from './luckyWheelLogic.js';

test('wheel contains 4 white, 2 green, and 2 red Mystery Date segments with zero Chasse au trésor', () => {
    const whites = WHEEL_SEGMENTS.filter((s) => s.colorType === 'white');
    const greens = WHEEL_SEGMENTS.filter((s) => s.colorType === 'green');
    const reds = WHEEL_SEGMENTS.filter((s) => s.colorType === 'red');

    assert.equal(WHEEL_SEGMENTS.length, 8);
    assert.equal(whites.length, 4);
    assert.equal(greens.length, 2);
    assert.equal(reds.length, 2);

    assert.deepEqual(
        whites.map((s) => s.prizeText.toLowerCase()).sort(),
        [
            '1 bisous',
            'surprise',
            "t'as encore le droit de rejouer (je suis vraiment sympa quand même)",
            'tu gagnes tout mon respect (a vie évidement)'
        ].sort()
    );

    assert.deepEqual(
        greens.map((s) => s.prizeText.toLowerCase()).sort(),
        [
            'attaque de bisous sur demande (une vrai de vrai)',
            "t'as le droit de rejouer"
        ].sort()
    );

    assert.equal(
        MYSTERY_DATE_PRIZE_TEXT,
        "Mystery date (tu choisis la date, je m'occupe du reste) (la journée va être folle hihi 😊)"
    );
    reds.forEach((seg) => {
        assert.equal(seg.prizeText, MYSTERY_DATE_PRIZE_TEXT);
    });
    assert.equal(
        WHEEL_SEGMENTS.some((s) => /chasse au tr/i.test(s.prizeText) || s.id === 'red_treasure'),
        false
    );
});

test('follows the exact 5-spin scripted sequence ending deterministically on Mystery Date with lightened reveal texts', () => {
    let state = createWheelSessionState();
    assert.equal(state.turnsRemaining, INITIAL_TURNS);
    assert.equal(state.turnsRemaining, 3);

    // Spin 1: white « tu gagnes tout mon respect », loses 1 turn -> 2 left
    const spin1 = resolveNextSpinOutcome(state, WHEEL_SEGMENTS);
    assert.equal(spin1.segment.id, 'white_respect');
    assert.equal(spin1.segment.colorType, 'white');
    assert.equal(spin1.nextState.turnsRemaining, 2);
    assert.equal(spin1.nextState.finished, false);
    assert.equal(getRevealKickerText(spin1.segment), '');
    assert.equal(getRevealStatusText(spin1.segment, spin1.nextState.turnsRemaining), 'Il te reste 2 tours');
    state = spin1.nextState;

    // Spin 2: green « t'as le droit de rejouer », keeps 2 turns
    const spin2 = resolveNextSpinOutcome(state, WHEEL_SEGMENTS);
    assert.equal(spin2.segment.id, 'green_replay');
    assert.equal(spin2.segment.colorType, 'green');
    assert.equal(spin2.nextState.turnsRemaining, 2);
    assert.equal(spin2.nextState.finished, false);
    assert.equal(getRevealKickerText(spin2.segment), 'Tour offert');
    assert.equal(getRevealStatusText(spin2.segment, spin2.nextState.turnsRemaining), 'Il te reste 2 tours');
    state = spin2.nextState;

    // Spin 3: green « attaque de bisous sur demande », loses 1 turn -> 1 left
    const spin3 = resolveNextSpinOutcome(state, WHEEL_SEGMENTS);
    assert.equal(spin3.segment.id, 'green_kisses');
    assert.equal(spin3.segment.colorType, 'green');
    assert.equal(spin3.nextState.turnsRemaining, 1);
    assert.equal(spin3.nextState.finished, false);
    assert.equal(getRevealKickerText(spin3.segment), 'Lot gagné');
    assert.equal(getRevealStatusText(spin3.segment, spin3.nextState.turnsRemaining), 'Il te reste 1 tour');
    state = spin3.nextState;

    // Spin 4: white « t'as encore le droit de rejouer (...) », keeps 1 turn
    const spin4 = resolveNextSpinOutcome(state, WHEEL_SEGMENTS);
    assert.equal(spin4.segment.id, 'white_replay');
    assert.equal(spin4.segment.colorType, 'white');
    assert.equal(spin4.nextState.turnsRemaining, 1);
    assert.equal(spin4.nextState.finished, false);
    assert.equal(getRevealKickerText(spin4.segment), 'Tour offert');
    assert.equal(getRevealStatusText(spin4.segment, spin4.nextState.turnsRemaining), 'Il te reste 1 tour');
    state = spin4.nextState;

    // Spin 5: always red « Mystery date (...) » -> 0 turns, finished, empty subtext
    const spin5 = resolveNextSpinOutcome(state, WHEEL_SEGMENTS);
    assert.equal(spin5.segment.id, 'red_mystery');
    assert.equal(spin5.segment.colorType, 'red');
    assert.equal(spin5.segment.prizeText, MYSTERY_DATE_PRIZE_TEXT);
    assert.equal(spin5.isFinalRed, true);
    assert.equal(spin5.nextState.turnsRemaining, 0);
    assert.equal(spin5.nextState.finished, true);
    assert.equal(spin5.nextState.wonPrizes.length, 3);
    assert.equal(getRevealKickerText(spin5.segment), 'Grand lot');
    assert.equal(getRevealStatusText(spin5.segment, 0), '');

    // Spin 6: locked once turnsRemaining is 0
    assert.equal(resolveNextSpinOutcome(spin5.nextState, WHEEL_SEGMENTS), null);

    // Wheel audio volumes stay strictly discreet
    assert.ok(WHEEL_AUDIO_CONFIG.PEG_MIN_VOL + WHEEL_AUDIO_CONFIG.PEG_SPEED_VOL <= 0.02);
    assert.ok(WHEEL_AUDIO_CONFIG.CHIME_PEAK_VOL <= 0.02);
    assert.ok(WHEEL_AUDIO_CONFIG.RED_FANFARE_PEAK_VOL <= 0.02);
});

test('computeTargetSpinTrajectory always lands inside the target segment in both directions', () => {
    const startAngles = [0, 0.73, Math.PI, 4.91, -2.15];

    for (const startAngle of startAngles) {
        for (let targetIdx = 0; targetIdx < WHEEL_SEGMENTS.length; targetIdx++) {
            for (const dir of [1, -1]) {
                for (const offset of [0.22, 0.5, 0.78]) {
                    const traj = computeTargetSpinTrajectory(
                        startAngle,
                        targetIdx,
                        WHEEL_SEGMENTS.length,
                        dir,
                        offset,
                        5
                    );
                    const landed = getSegmentUnderPointer(traj.endAngle, WHEEL_SEGMENTS.length);
                    assert.equal(
                        landed,
                        targetIdx,
                        `Expected segment ${targetIdx}, got ${landed} (start=${startAngle}, dir=${dir}, offset=${offset})`
                    );
                    assert.ok(dir > 0 ? traj.totalDelta > Math.PI * 6 : traj.totalDelta < -Math.PI * 6);
                }
            }
        }
    }
});

test('sampleSpinCurve starts at startAngle, finishes at endAngle with 0 velocity, and formats turns text', () => {
    const traj = computeTargetSpinTrajectory(1.2, 4, WHEEL_SEGMENTS.length, 1, 0.5, 5);
    const start = sampleSpinCurve(traj.startAngle, traj.totalDelta, 0, 4.8);
    const mid = sampleSpinCurve(traj.startAngle, traj.totalDelta, 0.5, 4.8);
    const end = sampleSpinCurve(traj.startAngle, traj.totalDelta, 1, 4.8);

    assert.equal(start.angle, traj.startAngle);
    assert.ok(start.omega > 15);
    assert.ok(mid.angle > start.angle && mid.angle < end.angle);
    assert.ok(Math.abs(end.angle - traj.endAngle) < 1e-9);
    assert.equal(end.omega, 0);
    assert.equal(end.done, true);

    assert.equal(formatRemainingTurnsText(3), 'Il te reste 3 tours');
    assert.equal(formatRemainingTurnsText(2), 'Il te reste 2 tours');
    assert.equal(formatRemainingTurnsText(1), 'Il te reste 1 tour');
    assert.equal(formatRemainingTurnsText(0), 'Il te reste 0 tour');
});
