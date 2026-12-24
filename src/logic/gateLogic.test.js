import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DEV_MODE,
    CALENDAR_CONFIG,
    GATE_QUESTIONS,
    GATE_MASTER_PASSWORDS,
    GATE_FALLBACK_QUESTION,
    INTRO_ANIMATIONS_SCHEDULE
} from '../data/calendarData.js';
import {
    isDayUnlockedForDate,
    getScheduledGateQuestionForDate,
    getScheduledIntroForDate,
    getPreviewGateQuestion,
    isGateAnswerValid,
    getGateCustomError
} from './gateLogic.js';

test('DEV_MODE is false in delivery mode', () => {
    assert.equal(DEV_MODE, false);
});

test('isDayUnlockedForDate locks all days before Dec 1 and unlocks progressively Dec 1..24 in delivery mode', () => {
    const nov27 = new Date(2026, 10, 27, 12, 0, 0);
    for (let day = 1; day <= 24; day++) {
        assert.equal(
            isDayUnlockedForDate(day, nov27, {
                devMode: DEV_MODE,
                unlockYear: CALENDAR_CONFIG.UNLOCK_YEAR,
                unlockMonthIndex: CALENDAR_CONFIG.UNLOCK_MONTH_INDEX
            }),
            false,
            `Expected day ${day} locked on Nov 27`
        );
    }

    const dec1 = new Date(2026, 11, 1, 12, 0, 0);
    assert.equal(isDayUnlockedForDate(1, dec1, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), true);
    assert.equal(isDayUnlockedForDate(2, dec1, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), false);

    const dec15 = new Date(2026, 11, 15, 12, 0, 0);
    assert.equal(isDayUnlockedForDate(15, dec15, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), true);
    assert.equal(isDayUnlockedForDate(16, dec15, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), false);

    const dec23Late = new Date(2026, 11, 23, 23, 59, 59);
    const dec24Midnight = new Date(2026, 11, 24, 0, 0, 0);
    const dec24EarlyMorning = new Date(2026, 11, 24, 1, 45, 0);
    assert.equal(isDayUnlockedForDate(23, dec23Late, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), true);
    assert.equal(isDayUnlockedForDate(24, dec23Late, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), false);
    assert.equal(isDayUnlockedForDate(24, dec24Midnight, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), true);
    assert.equal(isDayUnlockedForDate(24, dec24EarlyMorning, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), true);

    const jan2027 = new Date(2027, 0, 5, 12, 0, 0);
    assert.equal(isDayUnlockedForDate(24, jan2027, { devMode: false, unlockYear: 2026, unlockMonthIndex: 11 }), true);

    // Dev unlock-all override unlocks all 24 days even before Dec 1, and restoring false re-locks them
    for (let day = 1; day <= 24; day++) {
        assert.equal(
            isDayUnlockedForDate(day, nov27, { devMode: false, devUnlockAll: true, unlockYear: 2026, unlockMonthIndex: 11 }),
            true
        );
        assert.equal(
            isDayUnlockedForDate(day, nov27, { devMode: false, devUnlockAll: false, unlockYear: 2026, unlockMonthIndex: 11 }),
            false
        );
    }
});

test('intro animations rotate strictly on Dec 1 (mountain), Dec 9 (capferret), skip Dec 15-16 (null), and start Dec 17 (museum)', () => {
    const nov27 = new Date(2026, 10, 27, 12, 0, 0);
    assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, nov27), null);

    for (let day = 1; day <= 8; day++) {
        const d = new Date(2026, 11, day, 12, 0, 0);
        assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, d), 'mountain', `Dec ${day} -> mountain`);
    }

    for (let day = 9; day <= 14; day++) {
        const d = new Date(2026, 11, day, 12, 0, 0);
        assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, d), 'capferret', `Dec ${day} -> capferret`);
    }

    for (let day = 15; day <= 16; day++) {
        const d = new Date(2026, 11, day, 12, 0, 0);
        assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, d), null, `Dec ${day} -> skipped`);
    }

    for (let day = 17; day <= 31; day++) {
        const d = new Date(2026, 11, day, 12, 0, 0);
        assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, d), 'museum', `Dec ${day} -> museum`);
    }

    const jan2027 = new Date(2027, 0, 1, 12, 0, 0);
    assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, jan2027), null);
});

test('gate questions are scheduled strictly on Dec 1, 5, 10, 17, and 20 of 2026 and nowhere else', () => {
    assert.equal(GATE_QUESTIONS.length, 5);
    assert.deepEqual(
        GATE_QUESTIONS.map((q) => q.scheduledDay),
        [1, 5, 10, 17, 20]
    );

    // Before December (27/11/2026 -> 30/11/2026): no question blocks entry
    for (let day = 27; day <= 30; day++) {
        const novDate = new Date(2026, 10, day, 12, 0, 0);
        assert.equal(
            getScheduledGateQuestionForDate(GATE_QUESTIONS, [], novDate, CALENDAR_CONFIG.UNLOCK_YEAR, CALENDAR_CONFIG.UNLOCK_MONTH_INDEX),
            null
        );
    }

    // All 24 days of December 2026
    const scheduledDays = new Set([1, 5, 10, 17, 20]);
    for (let day = 1; day <= 24; day++) {
        const decDate = new Date(2026, 11, day, 12, 0, 0);
        const q = getScheduledGateQuestionForDate(
            GATE_QUESTIONS,
            [],
            decDate,
            CALENDAR_CONFIG.UNLOCK_YEAR,
            CALENDAR_CONFIG.UNLOCK_MONTH_INDEX
        );
        if (scheduledDays.has(day)) {
            assert.ok(q, `Expected a scheduled question on December ${day}`);
            assert.equal(q.scheduledDay, day);
        } else {
            assert.equal(q, null, `Expected no scheduled question on December ${day}`);
        }
    }
});

test('once a scheduled question is answered correctly, it is never asked again', () => {
    const dec1 = new Date(2026, 11, 1, 14, 0, 0);
    const dec5 = new Date(2026, 11, 5, 14, 0, 0);

    const q1 = getScheduledGateQuestionForDate(GATE_QUESTIONS, [], dec1);
    assert.equal(q1.id, 'gate_color');

    // Already answered q1 -> null on Dec 1
    assert.equal(getScheduledGateQuestionForDate(GATE_QUESTIONS, ['gate_color'], dec1), null);

    // Still asks q2 on Dec 5 when only q1 was answered
    const q2 = getScheduledGateQuestionForDate(GATE_QUESTIONS, ['gate_color'], dec5);
    assert.equal(q2.id, 'gate_museum');

    // Already answered q2 -> null on Dec 5
    assert.equal(getScheduledGateQuestionForDate(GATE_QUESTIONS, ['gate_color', 'gate_museum'], dec5), null);
});

test('getPreviewGateQuestion provides a valid preview question when opened from Dev Mode', () => {
    const nov27 = new Date(2026, 10, 27, 12, 0, 0);
    const preview = getPreviewGateQuestion(GATE_QUESTIONS, [], nov27, 2026, 11, GATE_FALLBACK_QUESTION);
    assert.equal(preview.id, 'gate_color');

    const nextPreview = getPreviewGateQuestion(GATE_QUESTIONS, ['gate_color'], nov27, 2026, 11, GATE_FALLBACK_QUESTION);
    assert.equal(nextPreview.id, 'gate_museum');
});

test('Question 1 (color): accepts bleu/Bleu, returns custom error for rose, rejects other colors', () => {
    const qColor = GATE_QUESTIONS[0];

    assert.equal(isGateAnswerValid(qColor, 'bleu', GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qColor, 'Bleu', GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qColor, 'le bleu', GATE_MASTER_PASSWORDS), true);

    assert.equal(isGateAnswerValid(qColor, 'rose', GATE_MASTER_PASSWORDS), false);
    assert.equal(
        getGateCustomError(qColor, 'rose'),
        "t'es trop prévisible clara. betchise tout ça supplément mentchise."
    );
    assert.equal(
        getGateCustomError(qColor, 'Rose'),
        "t'es trop prévisible clara. betchise tout ça supplément mentchise."
    );

    assert.equal(isGateAnswerValid(qColor, 'vert', GATE_MASTER_PASSWORDS), false);
    assert.equal(isGateAnswerValid(qColor, 'noir', GATE_MASTER_PASSWORDS), false);
});

test('Question 2 (museum): accepts existing museum answers and rejects wrong answers', () => {
    const qMuseum = GATE_QUESTIONS[1];

    assert.equal(isGateAnswerValid(qMuseum, "Muséum d'histoire naturelle", GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qMuseum, "Grande Galerie de l'Évolution", GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qMuseum, 'MNHN', GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qMuseum, 'Louvre', GATE_MASTER_PASSWORDS), false);
});

test('Question 3 (dish): accepts tiramisu variants and rejects wrong dishes', () => {
    const qDish = GATE_QUESTIONS[2];

    assert.equal(isGateAnswerValid(qDish, 'tiramisu', GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qDish, 'Tiramisu', GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qDish, 'du tiramisu', GATE_MASTER_PASSWORDS), true);
    assert.equal(isGateAnswerValid(qDish, 'raclette', GATE_MASTER_PASSWORDS), false);
});

test('Question 4 (trip): accepts Annecy and Pyrénées variants (case, accents, singular/plural, common typos)', () => {
    const qTrip = GATE_QUESTIONS[3];

    const validVariants = [
        'Annecy',
        'annecy',
        'ANNECY',
        'anecy',
        'anneci',
        'aneci',
        'annécy',
        'annesy',
        "le lac d'annecy",
        'Pyrénées',
        'pyrénées',
        'PYRENEES',
        'pyrenees',
        'pyrenee',
        'pyrénée',
        'pyrenée',
        'pyrennees',
        'pirenees',
        'pirenee',
        'pirénées',
        'pyrenes',
        'pyrene',
        'les pyrenees',
        'randonnée dans les pyrenees',
        'GR10',
        'Islande',
        'islande',
        'ISLANDE',
        "l'islande",
        "L'Islande",
        'l islande',
        'en islande',
        'island',
        'iceland',
        'islende',
        'iseland',
        'yslande',
        'voyage en islande'
    ];
    for (const ans of validVariants) {
        assert.equal(isGateAnswerValid(qTrip, ans, GATE_MASTER_PASSWORDS), true, `Expected valid trip answer: ${ans}`);
    }
    assert.equal(isGateAnswerValid(qTrip, 'Marseille', GATE_MASTER_PASSWORDS), false);
});

test('Question 5 (anniversary date): accepts 11 mars, 11 avril, and 11 mai 2026 variants and rejects other months and years', () => {
    const qDate = GATE_QUESTIONS[4];

    const validDates = [
        // 11 mars 2026
        '11/03/2026',
        '11/03/26',
        '11/3/2026',
        '11/03',
        '11/3',
        '11-03',
        '11.03.2026',
        '1103',
        '11032026',
        '11 mars',
        '11 Mars 2026',
        '11 mar.',
        'onze mars',
        'le 11 mars 2026',
        // 11 avril 2026
        '11/04/2026',
        '11/04/26',
        '11/4/2026',
        '11/4/26',
        '11/04',
        '11/4',
        '11-04',
        '11-04-2026',
        '11.04',
        '11.04.2026',
        '11 04 2026',
        '1104',
        '110426',
        '11042026',
        '11 avril',
        '11 Avril',
        '11 avril 2026',
        '11 Avril 2026',
        '11 avril 26',
        '11 avr',
        '11 avr.',
        '11 avr. 2026',
        '11avril',
        '11avril2026',
        'onze avril',
        'onze avril 2026',
        'le 11 avril',
        'le 11 avril 2026',
        "c'est le 11/04/2026",
        // 11 mai 2026
        '11/05/2026',
        '11/05/26',
        '11/5/2026',
        '11/05',
        '11/5',
        '11-05',
        '11.05.2026',
        '1105',
        '11052026',
        '11 mai',
        '11 Mai 2026',
        '11mai',
        'onze mai',
        'le 11 mai 2026'
    ];
    for (const ans of validDates) {
        assert.equal(isGateAnswerValid(qDate, ans, GATE_MASTER_PASSWORDS), true, `Expected valid date: ${ans}`);
    }

    const invalidDates = [
        '11 janvier',
        '11 janvier 2026',
        '11/01',
        '11/01/2026',
        '11/02',
        '11 février',
        '11/06',
        '11 juin',
        '11/04/2006',
        '11 avril 2006',
        '11/04/2025',
        '11/04/2024',
        '12/04',
        '15 avril',
        '25/12/2026',
        '11/04/1999'
    ];
    for (const ans of invalidDates) {
        assert.equal(isGateAnswerValid(qDate, ans, GATE_MASTER_PASSWORDS), false, `Expected invalid date: ${ans}`);
    }
});

test('master password Clara works on every scheduled question', () => {
    for (const q of GATE_QUESTIONS) {
        assert.equal(isGateAnswerValid(q, 'Clara', GATE_MASTER_PASSWORDS), true);
    }
});

test('exact midnight boundaries: Nov 30 23:59:59 locked -> Dec 1 00:01:00 gate + mountain + Day 1 only -> Dec 2..24 progressive unlock', () => {
    const opts = {
        devMode: DEV_MODE,
        unlockYear: CALENDAR_CONFIG.UNLOCK_YEAR,
        unlockMonthIndex: CALENDAR_CONFIG.UNLOCK_MONTH_INDEX
    };

    // 30 novembre 23h59:59 : rien d'ouvert, pas de question, pas d'animation
    const nov30End = new Date(2026, 10, 30, 23, 59, 59);
    assert.equal(isDayUnlockedForDate(1, nov30End, opts), false);
    assert.equal(getScheduledGateQuestionForDate(GATE_QUESTIONS, [], nov30End), null);
    assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, nov30End), null);

    // 1er décembre 00h01 : question 1 active, animation montagne, seule la case 1 ouverte
    const dec1Morning = new Date(2026, 11, 1, 0, 1, 0);
    assert.equal(getScheduledGateQuestionForDate(GATE_QUESTIONS, [], dec1Morning)?.id, 'gate_color');
    assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, dec1Morning), 'mountain');
    assert.equal(isDayUnlockedForDate(1, dec1Morning, opts), true);
    for (let d = 2; d <= 24; d++) {
        assert.equal(isDayUnlockedForDate(d, dec1Morning, opts), false, `Day ${d} must be locked on Dec 1`);
    }

    // 2 décembre 00h01 : pas de question, animation montagne toujours jouée, cases 1..2 ouvertes
    const dec2Morning = new Date(2026, 11, 2, 0, 1, 0);
    assert.equal(getScheduledGateQuestionForDate(GATE_QUESTIONS, ['gate_color'], dec2Morning), null);
    assert.equal(getScheduledIntroForDate(INTRO_ANIMATIONS_SCHEDULE, dec2Morning), 'mountain');
    assert.equal(isDayUnlockedForDate(1, dec2Morning, opts), true);
    assert.equal(isDayUnlockedForDate(2, dec2Morning, opts), true);
    assert.equal(isDayUnlockedForDate(3, dec2Morning, opts), false);
});
