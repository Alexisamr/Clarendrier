import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DAY25_REVEAL_TIMING,
    DAY25_STAY_ON_PAGE_FALLBACK_MS,
    shouldArmDay25ReturnShield,
    shouldArmDay25AfterStayOnPage,
    shouldShowDay25Card,
    computeDay25RevealFrame
} from './day25RevealLogic.js';
import { isDayUnlockedForDate } from './gateLogic.js';
import { CALENDAR_CONFIG, DAY_25_BONUS_ITEM } from '../data/calendarData.js';

test('shouldArmDay25ReturnShield arms only after Day 24 is opened and before Day 25 is revealed', () => {
    assert.equal(shouldArmDay25ReturnShield({ day24Opened: false, day25Revealed: false }), false);
    assert.equal(shouldArmDay25ReturnShield({ day24Opened: true, day25Revealed: false }), true);
    assert.equal(shouldArmDay25ReturnShield({ day24Opened: true, day25Revealed: true }), false);
    assert.equal(shouldArmDay25ReturnShield({ day24Opened: false, day25Revealed: true }), false);
});

test('shouldArmDay25AfterStayOnPage arms after 20s if user stays on page after opening Day 24', () => {
    assert.equal(DAY25_STAY_ON_PAGE_FALLBACK_MS, 20000);
    assert.equal(
        shouldArmDay25AfterStayOnPage({
            day24Opened: true,
            day25Revealed: false,
            elapsedSinceDay24OpenMs: 19999
        }),
        false
    );
    assert.equal(
        shouldArmDay25AfterStayOnPage({
            day24Opened: true,
            day25Revealed: false,
            elapsedSinceDay24OpenMs: 20000
        }),
        true
    );
    assert.equal(
        shouldArmDay25AfterStayOnPage({
            day24Opened: false,
            day25Revealed: false,
            elapsedSinceDay24OpenMs: 30000
        }),
        false
    );
    assert.equal(
        shouldArmDay25AfterStayOnPage({
            day24Opened: true,
            day25Revealed: true,
            elapsedSinceDay24OpenMs: 30000
        }),
        false
    );
});

test('shouldShowDay25Card reveals the 25th tile strictly once revealed', () => {
    assert.equal(shouldShowDay25Card({ day25Revealed: false }), false);
    assert.equal(shouldShowDay25Card({ day25Revealed: true }), true);
});

test('computeDay25RevealFrame progresses through whisper -> accelerating star_spin -> star_vibrate -> star_expand -> star_split -> card_bloom -> glide -> settle -> done', () => {
    // Post-whisper animation duration stays within 5-10 seconds as requested
    const postWhisperDuration = DAY25_REVEAL_TIMING.TOTAL_DURATION_MS - DAY25_REVEAL_TIMING.STAR_START_MS;
    assert.ok(postWhisperDuration >= 5000 && postWhisperDuration <= 10000, `Expected 5-10s post-whisper duration, got ${postWhisperDuration}ms`);

    const start = computeDay25RevealFrame(0);
    assert.equal(start.phase, 'whisper');
    assert.equal(start.isFinished, false);
    assert.equal(start.cardOpacity, 0);

    // Whisper stays comfortably readable
    const lateWhisper = computeDay25RevealFrame(4500);
    assert.equal(lateWhisper.phase, 'whisper');
    assert.equal(lateWhisper.whisperOpacity, 1);

    // Star spin accelerates over time (second half rotates much more than first half)
    const spinEarly = computeDay25RevealFrame(5600);
    const spinMid = computeDay25RevealFrame(6275);
    const spinLate = computeDay25RevealFrame(7500);
    assert.equal(spinEarly.phase, 'star_spin');
    assert.equal(spinLate.phase, 'star_spin');
    assert.ok(spinLate.starRotationDeg - spinMid.starRotationDeg > spinMid.starRotationDeg - spinEarly.starRotationDeg);
    assert.equal(spinLate.starSplitProgress, 0);

    // Star vibrates with increasing energy and glowing center seam
    const vibStart = computeDay25RevealFrame(7800);
    const vibPeak = computeDay25RevealFrame(9100);
    assert.equal(vibStart.phase, 'star_vibrate');
    assert.equal(vibPeak.phase, 'star_vibrate');
    assert.ok(vibPeak.starVibrateIntensity > vibStart.starVibrateIntensity);
    assert.ok(vibPeak.starSeamOpacity > 0.5);

    // Star expands dramatically before splitting
    const expEarly = computeDay25RevealFrame(9300);
    const expPeak = computeDay25RevealFrame(9800);
    assert.equal(expPeak.phase, 'star_expand');
    assert.ok(expPeak.starScale > expEarly.starScale);
    assert.ok(expPeak.starScale > 2.0);
    assert.equal(expPeak.cardOpacity, 0);

    // Star splits in two and Day 25 card emerges from inside
    const splitMid = computeDay25RevealFrame(10350);
    assert.equal(splitMid.phase, 'star_split');
    assert.ok(splitMid.starSplitProgress > 0.3 && splitMid.starSplitProgress < 1);
    assert.ok(splitMid.cardOpacity > 0.5);
    assert.ok(splitMid.cardScale > 0.4);

    // Card holds at full glory in center
    const bloomed = computeDay25RevealFrame(11500);
    assert.equal(bloomed.phase, 'card_bloom');
    assert.equal(bloomed.cardOpacity, 1);
    assert.equal(bloomed.glideProgress, 0);

    // Card glides into the grid as veil fades
    const midGlide = computeDay25RevealFrame(12550);
    assert.equal(midGlide.phase, 'glide');
    assert.ok(midGlide.glideProgress > 0.3 && midGlide.glideProgress < 0.7);
    assert.ok(midGlide.veilOpacity > 0.1 && midGlide.veilOpacity < 0.9);

    // Settle and done
    const settle = computeDay25RevealFrame(13300);
    assert.equal(settle.phase, 'settle');
    assert.equal(settle.isLanded, true);
    assert.equal(settle.veilOpacity, 0);

    const end = computeDay25RevealFrame(DAY25_REVEAL_TIMING.TOTAL_DURATION_MS + 100);
    assert.equal(end.phase, 'done');
    assert.equal(end.isFinished, true);
    assert.equal(end.glideProgress, 1);
});

test('Day 25 bonus card stays locked on Dec 24 and unlocks automatically at midnight on Dec 25', () => {
    assert.equal(DAY_25_BONUS_ITEM.day, 25);
    assert.equal(CALENDAR_CONFIG.CHRISTMAS_DAY, 25);

    const dec24Evening = new Date(2026, 11, 24, 23, 59, 59);
    const dec25Midnight = new Date(2026, 11, 25, 0, 0, 0);
    const dec25Morning = new Date(2026, 11, 25, 8, 30, 0);

    const opts = {
        devMode: false,
        unlockYear: CALENDAR_CONFIG.UNLOCK_YEAR,
        unlockMonthIndex: CALENDAR_CONFIG.UNLOCK_MONTH_INDEX
    };

    assert.equal(isDayUnlockedForDate(25, dec24Evening, opts), false);
    assert.equal(isDayUnlockedForDate(25, dec25Midnight, opts), true);
    assert.equal(isDayUnlockedForDate(25, dec25Morning, opts), true);
    assert.equal(isDayUnlockedForDate(25, dec24Evening, { ...opts, devUnlockAll: true }), true);
});
