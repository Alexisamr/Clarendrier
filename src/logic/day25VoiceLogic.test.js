import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DAY25_VOICE_BAR_COUNT,
    computeIdleVoiceTargets,
    computeSimulatedVoiceTargets,
    computeAudioVoiceTargets,
    smoothVoiceBars
} from './day25VoiceLogic.js';
import { ASSET_PATHS, DAY_25_BONUS_ITEM } from '../data/calendarData.js';

test('DAY_25_BONUS_ITEM holds exact requested Dec 25 message, voice CTA, and real audio file', () => {
    assert.equal(DAY_25_BONUS_ITEM.day, 25);
    assert.equal(DAY_25_BONUS_ITEM.game, 'day25_voice');
    assert.equal(
        DAY_25_BONUS_ITEM.content,
        "Tu pensais vraiment que le calendrier s'arrêterait au 24 ? Un tout dernier cadeau t'attend aujourd'hui. Mais avant ça, je vais te demander d'écouter ma belle voix."
    );
    assert.equal(DAY_25_BONUS_ITEM.ctaLabel, "Lancer l'audio");
    assert.equal(DAY_25_BONUS_ITEM.audioSrc, ASSET_PATHS.DAY25_VOICE_AUDIO);
    assert.ok(DAY_25_BONUS_ITEM.audioSrc.endsWith('.m4a'));
});

test('computeIdleVoiceTargets stays calm and strictly within resting bounds', () => {
    const bars = computeIdleVoiceTargets(1.2);
    assert.equal(bars.length, DAY25_VOICE_BAR_COUNT);
    for (const v of bars) {
        assert.ok(v >= 0.08 && v <= 0.22, `Expected calm idle bar in [0.08, 0.22], got ${v}`);
    }
});

test('computeSimulatedVoiceTargets creates dynamic speech movement and calm breath pauses', () => {
    const speaking = computeSimulatedVoiceTargets(1.45);
    const breathPause = computeSimulatedVoiceTargets(3.3);
    assert.equal(speaking.length, DAY25_VOICE_BAR_COUNT);

    const maxSpeaking = Math.max(...speaking);
    const maxPause = Math.max(...breathPause);
    assert.ok(maxSpeaking > 0.45, `Expected lively speaking peak > 0.45, got ${maxSpeaking}`);
    assert.ok(maxPause < maxSpeaking * 0.55, `Expected breath pause (${maxPause}) calmer than speech (${maxSpeaking})`);
});

test('computeAudioVoiceTargets responds distinctly to low vs high vocal tonalities', () => {
    const sampleRate = 44100;
    const fftSize = 256;
    const binHz = sampleRate / fftSize; // ~172.26 Hz per bin

    // Low warm voice fundamental (~200 Hz -> bin 1)
    const lowFreq = new Uint8Array(128);
    lowFreq[1] = 230;
    const lowBars = computeAudioVoiceTargets(lowFreq, sampleRate, fftSize);
    const centerIdx = Math.floor(DAY25_VOICE_BAR_COUNT / 2);
    assert.ok(lowBars[centerIdx] > 0.65, `Center bar should react strongly to low tone: ${lowBars[centerIdx]}`);
    assert.ok(lowBars[0] < 0.25, `Outer high-band bar should stay quiet on low tone: ${lowBars[0]}`);

    // Higher vocal harmonics (~2200 Hz -> bins 12-14)
    const highFreq = new Uint8Array(128);
    const highBin = Math.round(2200 / binHz);
    highFreq[highBin] = 220;
    highFreq[highBin + 1] = 210;
    const highBars = computeAudioVoiceTargets(highFreq, sampleRate, fftSize);
    assert.ok(highBars[0] > 0.3, `Outer bars should react to high vocal tonalities: ${highBars[0]}`);
});

test('smoothVoiceBars attacks briskly and decays smoothly without overshooting', () => {
    const rest = [0.12, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12];
    const peak = [0.8, 0.9, 1.0, 1.0, 1.0, 0.9, 0.8];

    const rising = smoothVoiceBars(rest, peak, 1 / 60);
    assert.ok(rising[3] > rest[3] && rising[3] < peak[3]);

    const falling = smoothVoiceBars(peak, rest, 1 / 60);
    assert.ok(falling[3] < peak[3] && falling[3] > rest[3]);
    // Attack should move faster per frame than decay
    assert.ok(rising[3] - rest[3] > peak[3] - falling[3]);
});
