import test from 'node:test';
import assert from 'node:assert/strict';
import { createScratchMask } from './scratchMask.js';

test('createScratchMask starts at 0% and climbs smoothly to ~100% when covering the surface', () => {
    const mask = createScratchMask(300, 400);
    assert.equal(mask.getClearedRatio(), 0);

    // Un coup de doigt au centre couvre une fraction réaliste
    mask.markCircle(150, 200, 30);
    const afterCircle = mask.getClearedRatio();
    // Aire théorique : (pi * 30^2) / (300 * 400) ~= 0.02356
    assert.ok(afterCircle > 0.018 && afterCircle < 0.032, `ratio attendu ~0.023, reçu ${afterCircle}`);

    // Re-gratter au même endroit ne double-compte jamais les cellules
    mask.markCircle(150, 200, 30);
    assert.equal(mask.getClearedRatio(), afterCircle);

    // Balayer toute la surface atteint 100%
    for (let y = 0; y <= 400; y += 30) {
        mask.markStroke(0, y, 300, y, 30);
    }
    assert.equal(mask.getClearedRatio(), 1);

    mask.reset();
    assert.equal(mask.getClearedRatio(), 0);
});

test('createScratchMask handles diagonal strokes without skipping cells', () => {
    const mask = createScratchMask(300, 400);
    mask.markStroke(20, 20, 280, 380, 26);
    const ratio = mask.getClearedRatio();
    assert.ok(ratio > 0.14 && ratio < 0.25, `ratio diagonale attendu ~0.19, reçu ${ratio}`);
});
