import test from 'node:test';
import assert from 'node:assert/strict';
import {
    COUPON_POST_TEAR_CLOSE_GUARD_MS,
    shouldIgnoreCouponClose
} from './couponLogic.js';

test('blocks accidental backdrop or close-button click immediately after tearing a coupon', () => {
    // Releasing a cut drag over the backdrop 10ms after tear completes
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: true,
            startedOnBackdrop: false,
            wasDraggingCut: true,
            nowMs: 1010,
            tornAtMs: 1000
        }),
        true
    );

    // Mobile synthetic click landing on the shifted × close button 300ms after tear
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: false,
            startedOnBackdrop: false,
            wasDraggingCut: false,
            nowMs: 1300,
            tornAtMs: 1000
        }),
        true
    );

    // Drag that started on the ticket and ended outside on the backdrop even 2s later
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: true,
            startedOnBackdrop: false,
            wasDraggingCut: false,
            nowMs: 3000,
            tornAtMs: 1000
        }),
        true
    );
});

test('allows deliberate close via close button or backdrop tap before tearing or after guard period', () => {
    // Closing via × before cutting
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: false,
            startedOnBackdrop: false,
            wasDraggingCut: false,
            nowMs: 500,
            tornAtMs: null
        }),
        false
    );

    // Deliberate backdrop tap before cutting (pointerdown + click both on backdrop)
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: true,
            startedOnBackdrop: true,
            wasDraggingCut: false,
            nowMs: 500,
            tornAtMs: null
        }),
        false
    );

    // Deliberate × click after guard period once user read the revealed gift
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: false,
            startedOnBackdrop: false,
            wasDraggingCut: false,
            nowMs: 1000 + COUPON_POST_TEAR_CLOSE_GUARD_MS + 50,
            tornAtMs: 1000
        }),
        false
    );

    // Deliberate backdrop tap after guard period
    assert.equal(
        shouldIgnoreCouponClose({
            isBackdropClick: true,
            startedOnBackdrop: true,
            wasDraggingCut: false,
            nowMs: 1000 + COUPON_POST_TEAR_CLOSE_GUARD_MS + 50,
            tornAtMs: 1000
        }),
        false
    );
});
