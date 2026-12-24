import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarData, DAY_ASSIGNMENTS, SURPRISES_CATALOG } from '../data/calendarData.js';

test('calendarData maps all 24 days to the exact requested app gifts, physical gifts, and empty days', () => {
    assert.equal(calendarData.length, 24);

    const byDay = (d) => calendarData.find((item) => item.day === d);

    // Exact app-gift day mapping
    assert.equal(byDay(1).surpriseKey, 'spotify_just_two_of_us');
    assert.equal(
        byDay(1).secretLabel,
        "Clique sur moi, surprise (et après revient me voir hihi (conseil d'amoureux monte un petit peu le son 😊))"
    );
    assert.equal(byDay(3).surpriseKey, 'quiz_ete');
    assert.equal(byDay(4).surpriseKey, 'physical_portecle');
    assert.equal(byDay(5).surpriseKey, 'ferret_dune');
    assert.equal(byDay(6).surpriseKey, 'coupon_chanson');
    assert.equal(byDay(7).surpriseKey, 'scratch_photo_1');
    assert.equal(byDay(8).surpriseKey, 'annecy_walk');
    assert.equal(byDay(9).surpriseKey, 'physical_tshirt');
    assert.equal(byDay(10).surpriseKey, 'coupon_spiderman');
    assert.equal(byDay(11).surpriseKey, 'pims_map');
    assert.equal(byDay(12).surpriseKey, 'midnight_swim');
    assert.equal(byDay(13).surpriseKey, 'scratch_photo_2');
    assert.equal(byDay(14).surpriseKey, 'coupon_massage');
    assert.equal(byDay(17).surpriseKey, 'lucky_wheel');
    assert.equal(byDay(18).surpriseKey, 'holiday_snowglobe');
    assert.equal(byDay(22).surpriseKey, 'museum_gallery');
    assert.equal(
        byDay(22).content,
        "Déjà 1 an, 1 mois et 5 jours que nous y sommes allés tous les deux et nous y retournons bientôt promis. Pour patienter, je t'ai refait la grande galerie de l'évolution à ma façon 😊"
    );
    assert.equal(byDay(22).gameTitle, "La Grande Galerie de l'Évolution");
    assert.equal(byDay(22).gameSubtitle, '');
    assert.equal(byDay(22).unlockLabel, 'Débloquer le jeu');

    // Day 11 Pim'sMap exact copy and URL
    assert.equal(byDay(11).linkUrl, 'https://pimsmappp.vercel.app');
    assert.equal(
        byDay(11).content,
        "CLARA, j'ai créer pour toi une nouvelle applications d'importance CA-PI-TALE que j'ai nommé Pim'sMap tu peux y accéder en cliquant ici."
    );
    assert.equal(
        `${byDay(11).linkIntroBefore}${byDay(11).linkIntroAnchorText}${byDay(11).linkIntroAfter}`,
        byDay(11).content
    );

    // Exact physical gift days (day 9=t-shirt, day 19=lettre, day 24=noel)
    const physicalDays = calendarData.filter((i) => i.giftKind === 'physical').map((i) => i.day);
    assert.deepEqual(physicalDays, [2, 4, 9, 19, 24]);

    assert.equal(byDay(2).content, "Ouvre le gros paquet (merci mais nan mais pas le miens malheureusement)");
    assert.match(byDay(4).content, /Ouvre l'enveloppe/);
    assert.match(byDay(4).content, /périoste qui est la membrane fibreuse/);
    assert.match(byDay(4).content, /a part mes fesses ça elle sait faire/);
    assert.doesNotMatch(byDay(4).content, /clique sur moi/);
    assert.doesNotMatch(byDay(4).content, /spoiler-blur/);
    assert.match(byDay(4).content, /fibre de cellulose issues du bois/);
    assert.equal(byDay(6).couponTitle, "Bon pour une chanson à 2 où JE chante (chippie va)");
    assert.equal(byDay(8).game, 'annecy_walk');
    assert.equal(byDay(8).content, 'Bonjour mon cœur bien dormi ? met un peu de son et profite ❤️');
    assert.equal(byDay(8).ctaLabel, 'clique sur moi 😊');
    assert.equal(byDay(9).content, 'Ouvre le paquet cadeau');
    assert.match(byDay(10).couponTitle, /Spider-Man au ciné/i);
    assert.equal(
        byDay(19).content,
        "Ton cadeau arrive, je te le passerai aujourd'hui dans la journée ! Ouvre celui avec écrit « Paff gou puff ou puff gou paff » (uniquement quand on se sera quittés ❤️)"
    );
    assert.equal(
        byDay(24).content,
        "T'a complètement triché c'est vrmt bétchise tout ça mais Joyeux réveillon de noël mi amor 🎄. Je t'invite maintenant à ouvrir le plus petit cadeau des trois (celui qui est exécrablement mal emballé ... désoléééééé) 😊"
    );

    // Exact 'à faire' notes on days 2, 4, 19, and 24
    const todoDays = calendarData.filter((i) => i.cardNote === 'à faire').map((i) => i.day);
    assert.deepEqual(todoDays, [2, 4, 19, 24]);

    // Exact 'vide' notes on days 15, 16, 20, 21, and 23
    const videDays = calendarData.filter((i) => i.cardNote === 'vide').map((i) => i.day);
    assert.deepEqual(videDays, [15, 16, 20, 21, 23]);
    assert.equal(
        byDay(15).content,
        "Désolé j'ai fait n'importe quoi je manque de temps... 😔 (t'inquiète je te prépare des trucs sympa fait moi confiance)"
    );
    assert.equal(
        byDay(16).content,
        "Désolé j'ai fait n'importe quoi je manque de temps... 😔 (je travail je travail je sais que tu ne m'en voudras pas mais quand même ma clara désolééé ... 😘)"
    );
    assert.equal(byDay(20).content, 'ouvre le cadeau betchise');
    assert.equal(byDay(21).content, 'ouvre le cadeau 860720931,16');
    assert.equal(byDay(23).content, 'Ouvre le code barre');

    // Exact empty/unassigned days
    const emptyDays = calendarData.filter((i) => i.giftKind === 'empty').map((i) => i.day);
    assert.deepEqual(emptyDays, [15, 16, 20, 21, 23]);
    emptyDays.forEach((d) => {
        assert.equal(DAY_ASSIGNMENTS[d], undefined);
        assert.equal(byDay(d).isEmpty, true);
        assert.equal(byDay(d).cardNote, 'vide');
    });

    // Exact app gift days
    const appDays = calendarData.filter((i) => i.giftKind === 'app').map((i) => i.day);
    assert.deepEqual(appDays, [1, 3, 5, 6, 7, 8, 10, 11, 12, 13, 14, 17, 18, 22]);

    // Every day has a short 1-2 word devSummary label
    calendarData.forEach((item) => {
        assert.equal(typeof item.devSummary, 'string');
        assert.ok(item.devSummary.trim().length > 0 && item.devSummary.trim().length <= 16);
    });
    assert.equal(byDay(8).devSummary, 'Annecy 3D');
    assert.equal(byDay(9).devSummary, 'T-shirt');
    assert.equal(byDay(10).devSummary, 'Spider-Man');
    assert.equal(byDay(11).devSummary, "Pim'sMap");
    assert.equal(byDay(15).devSummary, 'Vide');
    assert.equal(byDay(16).devSummary, 'Vide');
    assert.equal(byDay(17).devSummary, 'Roue Chance');
    assert.equal(byDay(18).devSummary, 'Boule Vacances');
    assert.equal(byDay(19).devSummary, 'Lettre');
    assert.equal(byDay(20).devSummary, 'Paulette');
    assert.equal(byDay(21).devSummary, 'Chocolats');
    assert.equal(byDay(22).devSummary, 'Jeu Muséum');
    assert.equal(byDay(23).devSummary, 'LEGO');
    assert.equal(byDay(24).devSummary, 'Lettre + JBL');

    // Massage coupon updated text
    assert.equal(SURPRISES_CATALOG.coupon_massage.couponTitle, 'Bon pour un EEEENORME massage');
    assert.equal(
        SURPRISES_CATALOG.coupon_massage.couponClause,
        "(mais vraiment un énorme hein genre d'1H minimum !!!!)"
    );
    assert.equal(byDay(14).couponTitle, 'Bon pour un EEEENORME massage');
    assert.equal(
        byDay(14).couponClause,
        "(mais vraiment un énorme hein genre d'1H minimum !!!!)"
    );
    assert.equal(
        byDay(14).content,
        "Bon pour un EEEENORME massage (mais vraiment un énorme hein genre d'1H minimum !!!!)"
    );

    // Day 3 quiz includes 6 questions with Q5 0-10 scale prank & Q6 bark dodge sequence
    const quiz = SURPRISES_CATALOG.quiz_ete;
    assert.equal(quiz.gameSubtitle, 'Quiz Souvenirs • 6 Questions');
    assert.equal(quiz.questions.length, 6);
    assert.equal(
        quiz.finalMessage,
        "je t'ai un peu taquiné oui complétement je l'assume j'ai le droit j'ai tout les droits j'éspère que tu m'en veux pas troppp. Le quizz est terminé à demain mon coeur ❤️. (ce bunker dans mon coeur vrmt)."
    );
    const q5 = quiz.questions[4];
    assert.equal(q5.id, 'q5_hate_vacances');
    assert.equal(q5.type, 'scale');
    assert.equal(
        q5.question,
        'Sur une échelle de 0 à 10, à combien estimes-tu ma hâte pour nos vacances tous les deux cet été ?'
    );
    assert.deepEqual(q5.scaleValues, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(q5.correctValue, 1);
    assert.equal(q5.feedbackByValue[10], 'nan');
    assert.equal(q5.feedbackByValue[9], 'nan nan');
    assert.equal(q5.feedbackByValue[8], 'triple nan');
    assert.equal(q5.feedbackByValue[7], 'toujours pas');
    assert.equal(q5.feedbackByValue[6], 'toujours toujours pas');
    assert.equal(q5.feedbackByValue[5], 'meuuuuuuh');
    assert.equal(
        q5.feedbackByValue[4],
        "bêêêêê bêêêê (c'est une chèvre si jamais)\nmiaaaaou miaou"
    );
    assert.equal(q5.feedbackByValue[3], 'Grrrrrr grr grrrrr (mtn le chat est entrain de ronroner)');
    assert.equal(q5.feedbackByValue[2], 'NON');
    assert.equal(
        q5.feedbackByValue[0],
        'nan quand même zéro ça pourrait être un peu sympa par moment (ou pas)'
    );
    assert.match(q5.screamerText, /MAIS CLARAAA/);
    assert.match(q5.screamerText, /PYRENEES 😏$/);

    const q6 = quiz.questions[5];
    assert.equal(q6.id, 'q6_ouaf');
    assert.equal(q6.type, 'dodge');
    assert.equal(q6.question, 'Aboie pour moi (même un petit ouaf ouaf(stp))');
    assert.equal(
        q6.teaseQuestion,
        'Clara je sais tu sais on sait, aller on fait un effort un petit ouaf ouaf du matin pour ton homme.'
    );
    assert.equal(q6.buttonLabel, 'Passer à la suite');
    assert.equal(q6.shrinkStepsBeforeReveal, 4);
    assert.equal(q6.firstImage, '/assets/aistudio/IMG_7099__1__39680edb.jpeg');
    assert.equal(q6.firstCaption, "c'esssst bien merci");
    assert.equal(q6.secondImage, '/assets/aistudio/DSCF0353__1__3e1c936c.jpeg');
    assert.equal(q6.secondCaption, 'bon toutou 🐶');

    // Day 7 has 4 scratch cards (including both user-attached photos as Card 3 & Card 4)
    const day7 = byDay(7);
    assert.equal(day7.game, 'scratch_card');
    assert.equal(day7.gameSubtitle, 'Surprise cachée • 4 Cartes à gratter');
    assert.equal(day7.cards.length, 4);
    assert.deepEqual(
        day7.cards.map((c) => c.id),
        ['day6_img1', 'day6_img2', 'day7_img_ferret', 'day7_img_versailles']
    );
    assert.equal(day7.cards[2].label, 'Carte n°3');
    assert.equal(day7.cards[2].imageSrc, '/assets/aistudio/image_8f53ac16.png');
    assert.equal(day7.cards[2].aspectRatio, '813 / 573');
    assert.equal(day7.cards[2].caption, '');
    assert.equal(day7.cards[3].label, 'Carte n°4');
    assert.equal(day7.cards[3].imageSrc, '/assets/aistudio/image_e45f53d7.png');
    assert.equal(day7.cards[3].aspectRatio, '350 / 624');
    assert.equal(day7.cards[3].caption, '');

    // Day 13 alternates landscape -> funny -> landscape -> funny across 4 scratch cards
    const day13 = byDay(13);
    assert.equal(day13.game, 'scratch_card');
    assert.equal(day13.gameSubtitle, 'Surprise cachée • 4 Cartes à gratter');
    assert.equal(day13.cards.length, 4);
    assert.deepEqual(
        day13.cards.map((c) => c.id),
        ['day7_img3', 'day14_img_funny_1', 'day7_img4', 'day14_img_funny_2']
    );
    assert.deepEqual(
        day13.cards.map((c) => c.label),
        ['Carte n°1', 'Carte n°2', 'Carte n°3', 'Carte n°4']
    );
    assert.equal(day13.cards[0].imageSrc, '/assets/image3.webp');
    assert.equal(day13.cards[1].imageSrc, '/assets/aistudio/image_2dcf9f32.png');
    assert.equal(day13.cards[1].aspectRatio, '346 / 565');
    assert.equal(day13.cards[1].caption, '');
    assert.equal(day13.cards[2].imageSrc, '/assets/image4.webp');
    assert.equal(day13.cards[3].imageSrc, '/assets/aistudio/image_a4fa187d.png');
    assert.equal(day13.cards[3].aspectRatio, '464 / 575');
    assert.equal(day13.cards[3].caption, '');
});
