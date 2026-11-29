import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getLocalDateKey,
    hasCalendarDayChanged,
    getMsUntilNextMidnight,
    shouldCheckForUpdate,
    hasNewAppVersion,
    canReloadForVersion
} from './updateChecker.js';

test('getLocalDateKey formats local YYYY-MM-DD accurately', () => {
    const d = new Date(2026, 11, 1, 8, 5, 0);
    assert.equal(getLocalDateKey(d), '2026-12-01');
});

test('hasCalendarDayChanged detects midnight rollover while staying false on the same day', () => {
    assert.equal(hasCalendarDayChanged('2026-12-01', new Date(2026, 11, 1, 23, 59, 0)), false);
    assert.equal(hasCalendarDayChanged('2026-12-01', new Date(2026, 11, 2, 0, 1, 0)), true);
});

test('getMsUntilNextMidnight calculates exact delay to 00:00:01 local time', () => {
    const nov30Late = new Date(2026, 10, 30, 23, 59, 50, 0);
    assert.equal(getMsUntilNextMidnight(nov30Late, 1000), 11_000);
});

test('shouldCheckForUpdate throttles repeated checks within minIntervalMs', () => {
    assert.equal(shouldCheckForUpdate(1000, 0, 10000), true);
    assert.equal(shouldCheckForUpdate(5000, 1000, 10000), false);
    assert.equal(shouldCheckForUpdate(11000, 1000, 10000), true);
});

test('hasNewAppVersion detects distinct production build versions and ignores dev/empty', () => {
    assert.equal(hasNewAppVersion('build-a', 'build-b'), true);
    assert.equal(hasNewAppVersion('build-a', 'build-a'), false);
    assert.equal(hasNewAppVersion('dev', 'build-b'), false);
    assert.equal(hasNewAppVersion('build-a', ''), false);
});

test('canReloadForVersion blocks immediate reload loops for the same version within cooldown', () => {
    const now = 100000;
    assert.equal(canReloadForVersion('v2', null, now, 60000), true);
    assert.equal(canReloadForVersion('v2', { version: 'v2', timestamp: 80000 }, now, 60000), false);
    assert.equal(canReloadForVersion('v2', { version: 'v2', timestamp: 30000 }, now, 60000), true);
    assert.equal(canReloadForVersion('v3', { version: 'v2', timestamp: 95000 }, now, 60000), true);
});
