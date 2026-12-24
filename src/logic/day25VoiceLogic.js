/**
 * ============================================================================
 * LOGIQUE PURE DE L'OSCILLATEUR VOCAL (JOUR 25 — STYLE GEMINI OR & NOIR)
 * ============================================================================
 * - Transforme le spectre réel Web Audio (AnalyserNode) en barres organiques
 *   sensibles aux tonalités de la voix (graves, médiums, harmoniques).
 * - Fournit aussi une cadence vocale simulée réaliste (syllabes + respirations)
 *   tant que le fichier MP3 n'est pas encore branché.
 */

export const DAY25_VOICE_BAR_COUNT = 7;

// Bandes vocales réparties symétriquement autour du centre (graves -> médiums -> aigus)
// L'index central porte la fondamentale chaude, les suivants les formants, les bords la brillance.
const SYMMETRIC_FREQ_RANGES_HZ = [
    [120, 320],   // Centre : fondamentale chaude de la voix
    [320, 750],   // Anneau 1 : corps & voyelles
    [750, 1650],  // Anneau 2 : présence & articulation
    [1650, 3400]  // Anneau 3 : consonnes & brillance
];

function clamp(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
}

/**
 * Retourne la hauteur de repos calme (entre 0.08 et 0.14) pour un léger frémissement organique.
 */
export function computeIdleVoiceTargets(elapsedSec = 0, barCount = DAY25_VOICE_BAR_COUNT) {
    const t = Math.max(0, Number(elapsedSec) || 0);
    const center = (barCount - 1) / 2;
    const out = new Array(barCount);

    for (let i = 0; i < barCount; i++) {
        const dist = Math.abs(i - center) / Math.max(1, center);
        const wave = 0.5 + 0.5 * Math.sin(t * 1.9 - dist * 1.4);
        out[i] = clamp(0.11 + (1 - dist * 0.4) * 0.05 * wave, 0.08, 0.22);
    }
    return out;
}

/**
 * Simule les intonations d'une voix naturelle (groupes de syllabes, variations
 * de hauteur de voix et courtes pauses respiratoires) avant ajout du MP3.
 */
export function computeSimulatedVoiceTargets(elapsedSec = 0, barCount = DAY25_VOICE_BAR_COUNT) {
    const t = Math.max(0, Number(elapsedSec) || 0);
    const center = (barCount - 1) / 2;

    // Enveloppe de phrase : alternance de phrases parlées et courtes respirations naturelles
    const phraseCycle = t % 3.6;
    const isBreathPause = phraseCycle > 3.05;
    const phraseEnvelope = isBreathPause
        ? 0.08
        : 0.52 + 0.48 * Math.sin((phraseCycle / 3.05) * Math.PI);

    // Cadence syllabique organique (combinaison incommensurable de fréquences)
    const syllablePulse =
        0.5 +
        0.28 * Math.sin(t * 8.4) +
        0.16 * Math.sin(t * 13.7 + 0.9) +
        0.12 * Math.cos(t * 5.2 - 0.6);

    // Glissement de tonalité (grave -> aigu) qui déplace l'énergie entre le centre et les bords
    const pitchShift = 0.5 + 0.5 * Math.sin(t * 2.3 + 0.4 * Math.cos(t * 4.1));

    const out = new Array(barCount);
    for (let i = 0; i < barCount; i++) {
        const signed = (i - center) / Math.max(1, center);
        const dist = Math.abs(signed);

        // Profil en cloche légèrement modulé par le pitchShift (tonalité)
        const baseWeight = 1 - dist * 0.42;
        const tonalMod =
            0.5 +
            0.5 * Math.sin(t * (6.2 + dist * 4.5) + signed * 1.85 + pitchShift * 2.4);

        const raw =
            0.12 +
            phraseEnvelope *
                clamp(syllablePulse, 0.18, 1.05) *
                baseWeight *
                (0.45 + 0.62 * tonalMod);

        out[i] = clamp(raw, 0.1, 1);
    }

    return out;
}

/**
 * Convertit un tableau FFT réel (`AnalyserNode.getByteFrequencyData`) en niveaux
 * symétriques [0.1 .. 1.0] sensibles aux tonalités réelles de la voix.
 */
export function computeAudioVoiceTargets(
    frequencyData,
    sampleRate = 44100,
    fftSize = 256,
    barCount = DAY25_VOICE_BAR_COUNT
) {
    if (!frequencyData || !frequencyData.length || sampleRate <= 0 || fftSize <= 0) {
        return computeIdleVoiceTargets(0, barCount);
    }

    const binHz = sampleRate / fftSize;
    const maxBin = frequencyData.length - 1;
    const center = (barCount - 1) / 2;

    // Calcule l'énergie normalisée de chaque anneau fréquentiel vocal (hors bin DC 0)
    const ringEnergies = SYMMETRIC_FREQ_RANGES_HZ.map(([lowHz, highHz], idx) => {
        const startBin = clamp(Math.max(1, Math.floor(lowHz / binHz)), 1, maxBin);
        const endBin = clamp(Math.floor(highHz / binHz), startBin, maxBin);
        let sum = 0;
        let peak = 0;
        let count = 0;
        for (let b = startBin; b <= endBin; b++) {
            const val = frequencyData[b] || 0;
            sum += val;
            if (val > peak) peak = val;
            count += 1;
        }
        const avg = count > 0 ? sum / count / 255 : 0;
        const peakNorm = peak / 255;
        // Mélange énergie moyenne + pic tonal pour suivre vivement les intonations de la voix
        const combined = avg * 0.45 + peakNorm * 0.55;
        // Compensation perceptuelle : les harmoniques hautes sont naturellement plus faibles
        const gain = 1.15 + idx * 0.25;
        return clamp(Math.pow(clamp(combined * gain, 0, 1), 0.85), 0, 1);
    });

    const out = new Array(barCount);
    for (let i = 0; i < barCount; i++) {
        const distIndex = Math.min(
            ringEnergies.length - 1,
            Math.round(Math.abs(i - center))
        );
        const energy = ringEnergies[distIndex];
        // Légère asymétrie naturelle pour un mouvement organique plutôt que mécanique
        const microTilt = i < center ? 0.96 : i > center ? 1.04 : 1;
        out[i] = clamp(0.11 + energy * 0.89 * microTilt, 0.1, 1);
    }

    return out;
}

/**
 * Lissage attaque rapide / relâchement soyeux pour un mouvement fluide à 60fps.
 */
export function smoothVoiceBars(currentBars, targetBars, dtSec = 1 / 60) {
    const dt = clamp(Number(dtSec) || 0, 0, 0.1);
    const len = targetBars.length;
    const next = new Array(len);

    for (let i = 0; i < len; i++) {
        const cur = typeof currentBars[i] === 'number' ? currentBars[i] : 0.12;
        const tgt = clamp(targetBars[i], 0.08, 1);
        const speed = tgt > cur ? 18 : 9.5; // Attaque vive sur les syllabes, descente douce
        const factor = 1 - Math.exp(-speed * dt);
        next[i] = clamp(cur + (tgt - cur) * factor, 0.08, 1);
    }
    return next;
}
