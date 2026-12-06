import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAspectRatio, computeScratchViewportBox } from './scratchSizing.js';

test('parseAspectRatio parses fraction strings, numeric ratios, and falls back to 3/4', () => {
    assert.ok(Math.abs(parseAspectRatio('813 / 573') - 813 / 573) < 1e-6);
    assert.ok(Math.abs(parseAspectRatio('350 / 624') - 350 / 624) < 1e-6);
    assert.equal(parseAspectRatio('9 / 16'), 9 / 16);
    assert.equal(parseAspectRatio(1.5), 1.5);
    assert.equal(parseAspectRatio(''), 0.75);
    assert.equal(parseAspectRatio(null), 0.75);
});

test('portrait phone maximizes landscape card width and preserves landscape aspect ratio', () => {
    const box = computeScratchViewportBox({
        stageWidth: 390,
        stageHeight: 792,
        aspectRatio: '813 / 573',
        hasTabs: true,
        hasCaption: false
    });
    assert.equal(box.width, 351);
    assert.ok(box.height < box.width);
    assert.ok(Math.abs(box.width / box.height - 813 / 573) < 0.02);
});

test('portrait phone maximizes tall portrait card height without overflowing stage', () => {
    const box = computeScratchViewportBox({
        stageWidth: 390,
        stageHeight: 792,
        aspectRatio: '350 / 624',
        hasTabs: true,
        hasCaption: false
    });
    assert.ok(box.height >= 580 && box.height <= 615);
    assert.ok(box.width <= 351);
    assert.ok(Math.abs(box.width / box.height - 350 / 624) < 0.02);
});

test('landscape viewport constrains height so card and controls stay inside screen', () => {
    const box = computeScratchViewportBox({
        stageWidth: 844,
        stageHeight: 338,
        aspectRatio: '3 / 4',
        hasTabs: true,
        hasCaption: true
    });
    assert.ok(box.height <= 160);
    assert.ok(box.width < box.height);
    assert.ok(Math.abs(box.width / box.height - 0.75) < 0.02);
});
