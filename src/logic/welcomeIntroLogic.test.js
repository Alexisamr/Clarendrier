import test from 'node:test';
import assert from 'node:assert/strict';
import { WELCOME_INTRO_CONFIG } from '../data/welcomeIntroConfig.js';
import {
    shouldShowWelcomeIntroOnReturn,
    computeWelcomeIntroFrame
} from './welcomeIntroLogic.js';

test('shouldShowWelcomeIntroOnReturn triggers only once after Day 1 Spotify click', () => {
    assert.equal(shouldShowWelcomeIntroOnReturn({ spotifyClicked: false, introPlayed: false }), false);
    assert.equal(shouldShowWelcomeIntroOnReturn({ spotifyClicked: true, introPlayed: false }), true);
    assert.equal(shouldShowWelcomeIntroOnReturn({ spotifyClicked: true, introPlayed: true }), false);
    assert.equal(shouldShowWelcomeIntroOnReturn({ spotifyClicked: false, introPlayed: true }), false);
});

test('computeWelcomeIntroFrame synchronizes text crawl and calendar scroll to Day 24 then fades veil out', () => {
    const params = {
        totalDurationMs: 65000,
        fadeInMs: 750,
        fadeOutMs: 1600,
        viewportHeight: 844,
        textHeight: 700,
        maxScrollY: 1000,
        endMarginPx: 52
    };

    const start = computeWelcomeIntroFrame({ ...params, elapsedMs: 0 });
    assert.equal(start.phase, 'fading-in');
    assert.equal(start.veilOpacity, 0);
    assert.equal(start.calendarScrollY, 0);
    assert.ok(start.textY > params.viewportHeight);
    assert.equal(start.isFinished, false);

    const midCrawlMs = (65000 - 1600) / 2;
    const mid = computeWelcomeIntroFrame({ ...params, elapsedMs: midCrawlMs });
    assert.equal(mid.phase, 'scrolling');
    assert.equal(mid.veilOpacity, 1);
    assert.ok(Math.abs(mid.crawlProgress - 0.5) < 0.001);
    assert.ok(Math.abs(mid.calendarScrollY - 500) < 0.5);

    const crawlEnd = computeWelcomeIntroFrame({ ...params, elapsedMs: 65000 - 1600 });
    assert.equal(crawlEnd.phase, 'fading-out');
    assert.equal(crawlEnd.crawlProgress, 1);
    assert.equal(crawlEnd.calendarScrollY, 1000);
    assert.equal(crawlEnd.textY, -(700 + 52));
    assert.equal(crawlEnd.veilOpacity, 1);

    const fadeMid = computeWelcomeIntroFrame({ ...params, elapsedMs: 65000 - 800 });
    assert.equal(fadeMid.phase, 'fading-out');
    assert.equal(fadeMid.calendarScrollY, 1000);
    assert.ok(fadeMid.veilOpacity > 0.3 && fadeMid.veilOpacity < 0.7);

    const end = computeWelcomeIntroFrame({ ...params, elapsedMs: 65000 });
    assert.equal(end.phase, 'finished');
    assert.equal(end.veilOpacity, 0);
    assert.equal(end.calendarScrollY, 1000);
    assert.equal(end.isFinished, true);
});

test('WELCOME_INTRO_CONFIG preserves all four paragraphs and comfortable duration', () => {
    assert.ok(WELCOME_INTRO_CONFIG.TOTAL_DURATION_MS >= 60000);
    assert.equal(WELCOME_INTRO_CONFIG.PARAGRAPHS.length, 4);
    assert.equal(
        WELCOME_INTRO_CONFIG.PARAGRAPHS[0],
        "Bonjour Clara, c'est ton amoureux qui te parle. J'espère avant tout que tu as passé une bonne nuitée. Tu as donc pu découvrir ton premier cadeau qui n'est pas incroyable, je te l'accorde, mais j'ai voulu commencer tranquille. Vois ce premier jour comme la découverte de ton calendrier de l'avent."
    );
    assert.equal(
        WELCOME_INTRO_CONFIG.PARAGRAPHS[1],
        "Comme tu l'as compris, tous les jours à minuit, une case de ton calendrier s'ouvrira et ensuite ce sera à toi de décider quand y jeter un œil. J'espère que ce premier jour ne t'aura pas trop déçu, ne t'en fais pas. J'ai voulu commencer soft, des trucs sympas arrivent dès demain hihi 😉."
    );
    assert.equal(
        WELCOME_INTRO_CONFIG.PARAGRAPHS[2],
        "Je me suis vraiment bien amusé à faire cette petite application pour toi, j'y ai caché plein d'anecdotes, de petites références de nous deux. Je me suis replongé dans notre relation avec tous les souvenirs, les moments gravés à jamais dans ma tête et franchement j'en ai de la chance, vraiment."
    );
    assert.equal(
        WELCOME_INTRO_CONFIG.PARAGRAPHS[3],
        "24 petites surprises t'attendent, 24 petites manières pour moi de te remercier d'être à mes côtés😘.\nà demain !"
    );
});
