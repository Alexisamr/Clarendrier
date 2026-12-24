/**
 * ============================================================================
 * FICHIER CENTRAL DES DONNÉES MODIFIABLES — CLARENDRIER
 * ============================================================================
 * Tout le contenu personnalisable de l'application est regroupé ici :
 *  1. Mode développeur & dates de déverrouillage
 *  2. Clés de sauvegarde (localStorage) & synchronisation cloud (ntfy.sh)
 *  3. Chemins des images et ressources (/assets/...)
 *  4. Question secrète d'entrée (Gate) & mots de passe admin
 *  5. Assignation des surprises jour par jour (1 à 24 décembre)
 *  6. Catalogue complet des surprises (textes, bons, quiz, photos, roue, jeux)
 *  7. Textes d'interface et messages récurrents
 * ============================================================================
 */

/* -------------------------------------------------------------------------
   1. MODE DÉVELOPPEUR & DATES DU CALENDRIER
   - Passe DEV_MODE à `false` avant de lui offrir le site en décembre.
   ------------------------------------------------------------------------- */
import { WHEEL_SEGMENTS } from '../logic/luckyWheelLogic.js';

export const DEV_MODE = false;

export const CALENDAR_CONFIG = {
    TOTAL_DAYS: 24,
    DAY_23: 23,
    CHRISTMAS_EVE_DAY: 24,
    CHRISTMAS_DAY: 25,
    UNLOCK_YEAR: 2026,
    UNLOCK_MONTH_INDEX: 11 // 11 = Décembre en JavaScript (0 = Janvier)
};

/* -------------------------------------------------------------------------
   2. CLÉS LOCALSTORAGE & CANAL DE SYNCHRONISATION À DISTANCE
   ⚠️ Ne pas modifier ces clés pour conserver la progression déjà enregistrée.
   ------------------------------------------------------------------------- */
export const STORAGE_KEYS = {
    OPENED_DAYS: 'advent_opened_days_v1',
    GAMES_WON: 'advent_games_won_v1',
    GATE_AUTH: 'advent_gate_auth_v1',
    GATE_ANSWERED_QUESTIONS: 'advent_gate_answered_questions_v1',
    DEV_UNLOCK_ALL: 'advent_dev_unlock_all_v1',
    QUIZ_ANSWERS: 'advent_quiz_ete_answers_v1',
    SCRATCHED_CARDS: 'advent_scratched_cards_v1',
    DAY1_SPOTIFY_CLICKED: 'advent_day1_spotify_clicked_v1',
    WELCOME_INTRO_PLAYED: 'advent_welcome_intro_played_v1',
    DAY24_OPENED_FOR_25: 'advent_day24_opened_for_25_v1',
    DAY25_REVEALED: 'advent_day25_revealed_v1'
};

// Canal privé cloud (sans inscription) permettant à Alexis de recevoir et lire à distance
// ce que Clara tape sur son téléphone aux questions du quiz :
export const QUIZ_SYNC_TOPIC = 'clarendrier_alexis_clara_quiz_2025_v1';
export const QUIZ_SYNC_BASE_URL = 'https://ntfy.sh';

/* -------------------------------------------------------------------------
   3. CHEMINS DES IMAGES & LIENS EXTERNES
   ------------------------------------------------------------------------- */
export const ASSET_PATHS = {
    SCRATCH_DAY6_IMG1: '/assets/image1.webp',
    SCRATCH_DAY6_IMG2: '/assets/image2.webp',
    SCRATCH_DAY7_IMG_FERRET: '/assets/aistudio/image_8f53ac16.png',
    SCRATCH_DAY7_IMG_VERSAILLES: '/assets/aistudio/image_e45f53d7.png',
    SCRATCH_DAY7_IMG3: '/assets/image3.webp',
    SCRATCH_DAY7_IMG4: '/assets/image4.webp',
    SCRATCH_DAY14_IMG_FUNNY_1: '/assets/aistudio/image_2dcf9f32.png',
    SCRATCH_DAY14_IMG_FUNNY_2: '/assets/aistudio/image_a4fa187d.png',
    QUIZ_FINAL_CAP: '/assets/cap.webp',
    QUIZ_BARK_IMG_1: '/assets/aistudio/IMG_7099__1__39680edb.jpeg',
    QUIZ_BARK_IMG_2: '/assets/aistudio/DSCF0353__1__3e1c936c.jpeg',
    ANNECY_MUSIC: '/assets/aistudio/Richy_Mitch___The_Coal_Miners_-_Evergreen__Lyrics__8f890fa7.mp3',
    DAY25_VOICE_AUDIO: '/assets/aistudio/Alle_e_Armande_Be_jart_53fd3ba2.m4a'
};

/* -------------------------------------------------------------------------
   4. CONFIGURATION DES QUESTIONS D'ACCÈS PROGRAMMÉES SUR DÉCEMBRE 2026
   - Chaque question tombe uniquement à sa date prévue (1, 5, 10, 17, 20 décembre).
   - Une fois que Clara y a répondu correctement, la question ne lui est plus posée.
   ------------------------------------------------------------------------- */
export const DEV_ACCESS_CODE = '5768';
export const GATE_ADMIN_PASSWORDS = [DEV_ACCESS_CODE];
// Mots passe-partout permettant d'entrer sur le site quelle que soit la question du jour (insensible à la casse : clara / Clara)
export const GATE_MASTER_PASSWORDS = ['clara'];

export const GATE_FALLBACK_QUESTION = {
    id: 'gate_color',
    scheduledDay: 1,
    question: "Quelle est ma couleur préférée ?",
    answers: ["bleu"],
    customErrors: {
        "rose": "t'es trop prévisible clara. betchise tout ça supplément mentchise."
    }
};

export const GATE_QUESTIONS = [
    {
        id: 'gate_color',
        scheduledDay: 1, // 1er décembre
        question: "Quelle est ma couleur préférée ?",
        answers: ["bleu"],
        // Messages d'erreur personnalisés pour certaines mauvaises réponses (insensible à la casse)
        customErrors: {
            "rose": "t'es trop prévisible clara. betchise tout ça supplément mentchise."
        }
    },
    {
        id: 'gate_museum',
        scheduledDay: 5, // 5 décembre
        question: "Dans quel musée avons nous fait notre première sortie tout les deux ?",
        answers: [
            "musée d'histoire naturelle",
            "musee d'histoire naturelle",
            "musée d histoire naturelle",
            "musée dhistoire naturelle",
            "musée d'histoire naturel",
            "musée d'histoires naturelles",
            "musée de l'histoire naturelle",
            "musée des histoires naturelles",
            "musée national d'histoire naturelle",
            "muséum d'histoire naturelle",
            "museum d'histoire naturelle",
            "muséum national d'histoire naturelle",
            "museum national d'histoire naturelle",
            "muséum",
            "museum",
            "histoire naturelle",
            "histoire naturel",
            "histoires naturelles",
            "d'histoire naturelle",
            "d histoire naturelle",
            "dhistoire naturelle",
            "histoire nat",
            "mnhn",
            "mhnh",
            "musée naturel",
            "musée naturelle",
            "musée de la nature",
            "musée nature",
            "grande galerie de l'évolution",
            "galerie de l'évolution",
            "jardin des plantes",
            "musée des animaux",
            "musée des dinosaures"
        ],
        // Validation souple : accepte toute réponse contenant l'une de ces variantes (même dans une phrase ou avec de petites fautes)
        acceptedKeywords: [
            "histoire nat",
            "histoires nat",
            "naturelle",
            "naturel",
            "naturele",
            "museum",
            "mnhn",
            "m n h n",
            "mhnh",
            "musee d histoire",
            "musee histoire",
            "musee dhistoire",
            "musee de l histoire",
            "musee de la nature",
            "musee nature",
            "galerie de l evolution",
            "galerie evolution",
            "grande galerie",
            "jardin des plantes",
            "musee des animaux",
            "musee animaux",
            "musee des dinosaures",
            "musee dinosaures"
        ]
    },
    {
        id: 'gate_dish',
        scheduledDay: 10, // 10 décembre
        question: "Quel est le plat qu'on a le plus partagé ensemble ?",
        answers: ["tiramisu"],
        acceptedKeywords: ["tiramisu"]
    },
    {
        id: 'gate_trip',
        scheduledDay: 17, // 17 décembre
        question: "Quel est le voyage ou la randonnée dont on rêve ensemble (y'a plusieurs bonnes réponses évidement) ?",
        answers: [
            "annecy",
            "Annecy",
            "anecy",
            "anneci",
            "aneci",
            "annécy",
            "annesy",
            "lac d'annecy",
            "pyrenees",
            "pyrenee",
            "pyrénées",
            "pyrénée",
            "Pyrénées",
            "Pyrénée",
            "pyrennees",
            "pyrennee",
            "pyrénnées",
            "pirenees",
            "pirenee",
            "pirénées",
            "pirénée",
            "pyrenes",
            "pyrene",
            "les pyrenees",
            "les pyrénées",
            "islande",
            "Islande",
            "l'islande",
            "L'Islande",
            "l islande",
            "island",
            "iceland",
            "islende",
            "iseland",
            "yslande",
            "izlande",
            "en islande"
        ],
        acceptedKeywords: [
            "annecy",
            "anecy",
            "anneci",
            "aneci",
            "anncy",
            "annesy",
            "anessy",
            "pyrenees",
            "pyrenee",
            "pyrene",
            "pyrenes",
            "pyrennees",
            "pyrennee",
            "pyrenne",
            "pyrennes",
            "pirenees",
            "pirenee",
            "pirene",
            "pirenes",
            "pirennees",
            "pirennee",
            "pyrinees",
            "pyrinee",
            "gr10",
            "gr 10",
            "islande",
            "island",
            "iceland",
            "islende",
            "iseland",
            "yslande",
            "izlande",
            "reykjavik"
        ]
    },
    {
        id: 'gate_anniversary',
        scheduledDay: 20, // 20 décembre
        question: "En quelle date s'est-on mis ensemble (JJ/MM) ?",
        answers: [
            // 11 mars 2026
            "11/03",
            "11/3",
            "11/03/2026",
            "11/03/26",
            "11/3/2026",
            "11/3/26",
            "11-03",
            "11-3",
            "11-03-2026",
            "11-03-26",
            "11.03",
            "11.3",
            "11.03.2026",
            "11.03.26",
            "11 03",
            "11 03 2026",
            "11 03 26",
            "1103",
            "110326",
            "11032026",
            "11 mars",
            "11 Mars",
            "11 mars 2026",
            "11 Mars 2026",
            "11 mars 26",
            "11 mar",
            "11 mar.",
            "11 mar 2026",
            "11 mar. 2026",
            "11 mar 26",
            "11mars",
            "11mars2026",
            "onze mars",
            "onze mars 2026",
            // 11 avril 2026
            "11/04",
            "11/4",
            "11/04/2026",
            "11/04/26",
            "11/4/2026",
            "11/4/26",
            "11-04",
            "11-4",
            "11-04-2026",
            "11-04-26",
            "11.04",
            "11.4",
            "11.04.2026",
            "11.04.26",
            "11 04",
            "11 04 2026",
            "11 04 26",
            "1104",
            "110426",
            "11042026",
            "11 avril",
            "11 Avril",
            "11 avril 2026",
            "11 Avril 2026",
            "11 avril 26",
            "11 avr",
            "11 avr.",
            "11 avr 2026",
            "11 avr. 2026",
            "11 avr 26",
            "11avril",
            "11avril2026",
            "onze avril",
            "onze avril 2026",
            // 11 mai 2026
            "11/05",
            "11/5",
            "11/05/2026",
            "11/05/26",
            "11/5/2026",
            "11/5/26",
            "11-05",
            "11-5",
            "11-05-2026",
            "11-05-26",
            "11.05",
            "11.5",
            "11.05.2026",
            "11.05.26",
            "11 05",
            "11 05 2026",
            "11 05 26",
            "1105",
            "110526",
            "11052026",
            "11 mai",
            "11 Mai",
            "11 mai 2026",
            "11 Mai 2026",
            "11 mai 26",
            "11mai",
            "11mai2026",
            "onze mai",
            "onze mai 2026"
        ],
        acceptedDateVariants: {
            day: 11,
            months: [
                { num: 3, names: ['mars', 'mar'] },
                { num: 4, names: ['avril', 'avr'] },
                { num: 5, names: ['mai'] }
            ],
            years: ['2026', '26']
        }
    }
];

/* -------------------------------------------------------------------------
   4b. PROGRAMMATION DES ANIMATIONS D'OUVERTURE (DÉCEMBRE 2026)
   - Jouée à chaque ouverture du calendrier à partir du 1er décembre :
     • 1er au 8 décembre  : Montagne
     • 9 au 14 décembre  : Cap Ferret
     • 15 au 16 décembre : Aucune animation (jours sautés)
     • 17 au 31 décembre : Grande Galerie de l'Évolution (Muséum)
   ------------------------------------------------------------------------- */
export const INTRO_ANIMATIONS_SCHEDULE = [
    { startDay: 1, key: 'mountain' },
    { startDay: 9, key: 'capferret' },
    { startDay: 15, key: null },
    { startDay: 17, key: 'museum' }
];

/* -------------------------------------------------------------------------
   5. ASSIGNATION FACILE DES SURPRISES PAR JOUR (1 À 24 DÉCEMBRE)
   - Pour déplacer n'importe quelle surprise vers un autre jour plus tard
     (ex: mettre la surprise du jour 4 au jour 20), change simplement le numéro ici !
   - Pour ajouter un nouveau jour (ex: 11), associe-le à une clé de SURPRISES_CATALOG.
   ------------------------------------------------------------------------- */
export const DAY_ASSIGNMENTS = {
    1: 'spotify_just_two_of_us', // Jour 1 : Petit mot surprise -> notre musique à nous deux
    2: 'physical_chocolats',     // Jour 2 : Cadeau physique (chocolats et bonbons)
    3: 'quiz_ete',               // Jour 3 : Petit quizz de notre été
    4: 'physical_portecle',      // Jour 4 : Cadeau physique (porte-clé bracelet dans enveloppe)
    5: 'ferret_dune',            // Jour 5 : Jeu Ascension de la Dune
    6: 'coupon_chanson',         // Jour 6 : Bon pour une chanson à 2
    7: 'scratch_photo_1',        // Jour 7 : Les cartes à gratter
    8: 'annecy_walk',            // Jour 8 : Balade 3D dans le Vieil Annecy
    9: 'physical_tshirt',        // Jour 9 : Cadeau physique (t-shirt I Love AA)
    10: 'coupon_spiderman',      // Jour 10 : Bon pour aller voir Spider-Man
    11: 'pims_map',              // Jour 11 : Nouvelle application Pim'sMap
    12: 'midnight_swim',         // Jour 12 : Jeu Bain de Minuit au Cap
    13: 'scratch_photo_2',       // Jour 13 : Les autres cartes à gratter
    14: 'coupon_massage',        // Jour 14 : Bon pour un EENORME massage
    17: 'lucky_wheel',           // Jour 17 : La Roue de la Chance
    18: 'holiday_snowglobe',     // Jour 18 : La Boule à Neige des Vacances (dernier jour de travail)
    19: 'physical_lettre',       // Jour 19 : Cadeau physique (lettre avec photo de nous deux)
    22: 'museum_gallery',        // Jour 22 : Jeu Grande Galerie de l'Évolution (Muséum de Paris)
    24: 'physical_noel_24'       // Jour 24 : Cadeau physique (Lettre malo + photo + JBL Go 4)
};

/* -------------------------------------------------------------------------
   6. TEXTE DES CASES VIDES (CHAÎNE VIDE "" PRÊTE À ÊTRE REMPLIE PLUS TARD)
   ------------------------------------------------------------------------- */
export const EMPTY_DAYS_CONTENT = {
    15: "Désolé j'ai fait n'importe quoi je manque de temps... 😔 (t'inquiète je te prépare des trucs sympa fait moi confiance)",
    16: "Désolé j'ai fait n'importe quoi je manque de temps... 😔 (je travail je travail je sais que tu ne m'en voudras pas mais quand même ma clara désolééé ... 😘)",
    20: "ouvre le cadeau betchise",
    21: "ouvre le cadeau 860720931,16",
    23: "Ouvre le code barre"
};

export const EMPTY_DAYS_DEV_SUMMARIES = {
    20: "Paulette",
    21: "Chocolats",
    23: "LEGO"
};

export function getDefaultDayContent(day) {
    return EMPTY_DAYS_CONTENT[day] ?? "";
}

/* -------------------------------------------------------------------------
   7. CATALOGUE COMPLET DES SURPRISES INTERCHANGEABLES
   ------------------------------------------------------------------------- */
export const DEFAULT_WHEEL_SEGMENTS = WHEEL_SEGMENTS;

export const SURPRISES_CATALOG = {
    scratch_photo_1: {
        game: "scratch_card",
        devSummary: "Gratter 1",
        gameTitle: "Tickets d'Or à Gratter",
        gameSubtitle: "Surprise cachée • 4 Cartes à gratter",
        imageSrc: ASSET_PATHS.SCRATCH_DAY6_IMG1,
        cards: [
            {
                id: "day6_img1",
                label: "Carte n°1",
                imageSrc: ASSET_PATHS.SCRATCH_DAY6_IMG1,
                aspectRatio: "3 / 4",
                revealThreshold: 55,
                caption: ""
            },
            {
                id: "day6_img2",
                label: "Carte n°2",
                imageSrc: ASSET_PATHS.SCRATCH_DAY6_IMG2,
                aspectRatio: "9 / 16",
                captionThreshold: 50,
                revealThreshold: 50,
                caption: "Notre première sortie tout les deux 😭"
            },
            {
                id: "day7_img_ferret",
                label: "Carte n°3",
                imageSrc: ASSET_PATHS.SCRATCH_DAY7_IMG_FERRET,
                aspectRatio: "813 / 573",
                revealThreshold: 50,
                caption: ""
            },
            {
                id: "day7_img_versailles",
                label: "Carte n°4",
                imageSrc: ASSET_PATHS.SCRATCH_DAY7_IMG_VERSAILLES,
                aspectRatio: "350 / 624",
                revealThreshold: 50,
                caption: ""
            }
        ],
        content: "Notre première sortie tout les deux 😭"
    },

    scratch_photo_2: {
        game: "scratch_card",
        devSummary: "Gratter 2",
        gameTitle: "Tickets d'Or à Gratter",
        gameSubtitle: "Surprise cachée • 4 Cartes à gratter",
        imageSrc: ASSET_PATHS.SCRATCH_DAY7_IMG3,
        cards: [
            {
                id: "day7_img3",
                label: "Carte n°1",
                imageSrc: ASSET_PATHS.SCRATCH_DAY7_IMG3,
                aspectRatio: "3 / 4",
                captionThreshold: 50,
                revealThreshold: 50,
                caption: "on ira Clara promis."
            },
            {
                id: "day14_img_funny_1",
                label: "Carte n°2",
                imageSrc: ASSET_PATHS.SCRATCH_DAY14_IMG_FUNNY_1,
                aspectRatio: "346 / 565",
                revealThreshold: 50,
                caption: ""
            },
            {
                id: "day7_img4",
                label: "Carte n°3",
                imageSrc: ASSET_PATHS.SCRATCH_DAY7_IMG4,
                aspectRatio: "3 / 4",
                captionThreshold: 50,
                revealThreshold: 50,
                caption: "la plage des dunes ... j'en parlerais dans mon livre"
            },
            {
                id: "day14_img_funny_2",
                label: "Carte n°4",
                imageSrc: ASSET_PATHS.SCRATCH_DAY14_IMG_FUNNY_2,
                aspectRatio: "464 / 575",
                revealThreshold: 50,
                caption: ""
            }
        ],
        content: "la plage des dunes ... j'en parlerais dans mon livre"
    },

    spotify_just_two_of_us: {
        game: "spotify_link",
        devSummary: "Spotify",
        secretKicker: "Petit mot secret",
        secretLabel: "Clique sur moi, surprise (et après revient me voir hihi (conseil d'amoureux monte un petit peu le son 😊))",
        spotifyUri: "spotify:track:5fdNHVZHbWB1AaXk4RBGVD",
        spotifyWebUrl: "https://open.spotify.com/track/5fdNHVZHbWB1AaXk4RBGVD",
        content: "Clique sur moi, surprise (et après revient me voir hihi (conseil d'amoureux monte un petit peu le son 😊))"
    },

    pims_map: {
        game: "external_link",
        devSummary: "Pim'sMap",
        linkTag: "Nouvelle application",
        linkTitle: "Pim'sMap",
        linkCta: "Accéder à Pim'sMap",
        linkUrl: "https://pimsmappp.vercel.app",
        linkIntroBefore: "CLARA, j'ai créer pour toi une nouvelle applications d'importance CA-PI-TALE que j'ai nommé Pim'sMap tu peux y accéder ",
        linkIntroAnchorText: "en cliquant ici",
        linkIntroAfter: ".",
        content: "CLARA, j'ai créer pour toi une nouvelle applications d'importance CA-PI-TALE que j'ai nommé Pim'sMap tu peux y accéder en cliquant ici."
    },

    coupon_massage: {
        game: "coupon",
        devSummary: "Bon Massage",
        theme: "red",
        gameTitle: "Bon Cadeau",
        couponTitle: "Bon pour un EEEENORME massage",
        couponClause: "(mais vraiment un énorme hein genre d'1H minimum !!!!)",
        content: "Bon pour un EEEENORME massage (mais vraiment un énorme hein genre d'1H minimum !!!!)"
    },

    coupon_chanson: {
        game: "coupon",
        devSummary: "Bon Chanson",
        theme: "pine",
        gameTitle: "Bon Cadeau",
        couponTitle: "Bon pour une chanson à 2 où JE chante (chippie va)",
        couponClause: "(je choisie la musique parcontre hein faut pas abuser du loup qui se cache dans la bergerie)",
        content: "Bon pour une chanson à 2 où JE chante (chippie va)"
    },

    coupon_spiderman: {
        game: "coupon",
        devSummary: "Spider-Man",
        theme: "red",
        gameTitle: "Bon Cadeau",
        couponTitle: "Bon pour aller voir Spider-Man au ciné dès le premier week-end des vacances de Noël",
        couponClause: "(il ressort au ciné avec de nouvelles scènes)",
        content: "Bon pour aller voir Spider-Man au ciné dès le premier week-end des vacances de Noël (il ressort au ciné avec de nouvelles scènes)"
    },

    quiz_ete: {
        game: "quiz_ete",
        devSummary: "Quiz été",
        gameTitle: "Tu te souviens de notre été ?",
        gameSubtitle: "Quiz Souvenirs • 6 Questions",
        finalImage: ASSET_PATHS.QUIZ_FINAL_CAP,
        finalMessage: "je t'ai un peu taquiné oui complétement je l'assume j'ai le droit j'ai tout les droits j'éspère que tu m'en veux pas troppp. Le quizz est terminé à demain mon coeur ❤️. (ce bunker dans mon coeur vrmt).",
        content: `je t'ai un peu taquiné oui complétement je l'assume j'ai le droit j'ai tout les droits j'éspère que tu m'en veux pas troppp. Le quizz est terminé à demain mon coeur ❤️. (ce bunker dans mon coeur vrmt).`,
        questions: [
            {
                id: "q1_mont_lachat",
                shortTitle: "Question 1 • Livre d'Or de la Croix du Mont Lachat (Annecy)",
                question: "Première question sérieuse (promis les autres ne le sont pas) Que pense tu que j'ai mis dans le livre d'Or de la Croix du Mont Lachat à coté d'Annecy ?",
                type: "text",
                placeholder: "Écris ce que tu penses ici..."
            },
            {
                id: "q2_arrivee_cap",
                shortTitle: "Question 2 • Arrivée au Cap",
                question: "Quel est la première chose que j'ai faite en arrivant au cap ?",
                type: "choice",
                options: [
                    {
                        label: "Je me suis enfuis (ta grand mère me faisait trop peur)",
                        isCorrect: false,
                        feedback: "alors oui c'est vrai ta grand mère me fait peur mais c'est pas ça."
                    },
                    {
                        label: "un bon petit pipi",
                        isCorrect: false,
                        feedback: "nan ça c'était sur le bunker (heureusement que tu m'a aidé (j'aurais besoin de ton aide de nouveau))"
                    },
                    {
                        label: "un bon gros caca",
                        isCorrect: false,
                        feedback: "malheureusement non je suis trop bien élever pour m'abaisser a ce niveau de répugnantise (spoiler : ruben va le faire à jade)"
                    },
                    {
                        label: "aucune de ces trois réponses",
                        isCorrect: true,
                        feedback: "Bonne réponse mais désolé ça n'était aucune de ces réponses moi même je m'en souviens plus mais regarde ce que je t'ai mis quand tu met les mauvaises réponses."
                    }
                ]
            },
            {
                id: "q3_mot_maxime",
                shortTitle: "Question 3 • Le mot de Maxime",
                question: "Quel était la mot préférer de Maxime durant ce séjour.",
                type: "choice",
                options: [
                    {
                        label: "alcool",
                        isCorrect: false,
                        feedback: "eh nan c'est toi ça (t'es mon alcoolique à moi)"
                    },
                    {
                        label: "eh mamie",
                        isCorrect: true,
                        feedback: "Bonne réponse ! C'était bien « eh mamie » !"
                    },
                    {
                        label: "finalement",
                        isCorrect: false,
                        feedback: "nan ça c'est mon mot pref."
                    }
                ]
            },
            {
                id: "q4_prochaines_vacances",
                shortTitle: "Question 4 • Nos prochaines vacances tous les deux",
                question: "Quand est-ce qu'on re part en vaccances tout les deux ?",
                type: "text",
                placeholder: "Dis-moi quand..."
            },
            {
                id: "q5_hate_vacances",
                shortTitle: "Question 5 • Ma hâte pour cet été",
                question: "Sur une échelle de 0 à 10, à combien estimes-tu ma hâte pour nos vacances tous les deux cet été ?",
                type: "scale",
                scaleValues: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                correctValue: 1,
                screamerText: "MAIS CLARAAA J'ESPERE QUE T'A PAS CRU UNE SEULE SECONDE TOUTES LES BEEEEETCHISE QUE J'AI DIT. MERDE OU QUOI (feur) EVIDAMENT QUE J'AI PUTAIN DE HATE DE TE FAIRE DECOUVRIR LES PYRENEES 😏",
                feedbackByValue: {
                    0: "nan quand même zéro ça pourrait être un peu sympa par moment (ou pas)",
                    2: "NON",
                    3: "Grrrrrr grr grrrrr (mtn le chat est entrain de ronroner)",
                    4: "bêêêêê bêêêê (c'est une chèvre si jamais)\nmiaaaaou miaou",
                    5: "meuuuuuuh",
                    6: "toujours toujours pas",
                    7: "toujours pas",
                    8: "triple nan",
                    9: "nan nan",
                    10: "nan"
                }
            },
            {
                id: "q6_ouaf",
                shortTitle: "Question 6 • Petit effort du matin",
                question: "Aboie pour moi (même un petit ouaf ouaf(stp))",
                teaseQuestion: "Clara je sais tu sais on sait, aller on fait un effort un petit ouaf ouaf du matin pour ton homme.",
                type: "dodge",
                buttonLabel: "Passer à la suite",
                shrinkStepsBeforeReveal: 4,
                firstImage: ASSET_PATHS.QUIZ_BARK_IMG_1,
                firstCaption: "c'esssst bien merci",
                secondImage: ASSET_PATHS.QUIZ_BARK_IMG_2,
                secondCaption: "bon toutou 🐶",
                photoPauseMs: 3500
            }
        ]
    },

    ferret_dune: {
        game: "ferret",
        devSummary: "Jeu Dune",
        gameTitle: "L'Ascension de la Dune",
        gameSubtitle: "Défi Cap Ferret",
        content: `Merci pour ces vacances au Cap Ferret ❤️`
    },

    midnight_swim: {
        game: "midnight_swim",
        devSummary: "Bain Minuit",
        gameTitle: "Bain de Minuit au Cap",
        gameSubtitle: "Dernière soirée",
        content: ""
    },

    lucky_wheel: {
        game: "lucky_wheel",
        devSummary: "Roue Chance",
        gameTitle: "La Roue de la Chance",
        gameSubtitle: "",
        content: "",
        segments: DEFAULT_WHEEL_SEGMENTS
    },

    holiday_snowglobe: {
        game: "holiday_snowglobe",
        devSummary: "Boule Vacances",
        gameTitle: "La Boule Vacance",
        gameSubtitle: "18 Décembre · Vacances",
        content: ""
    },

    museum_gallery: {
        game: "museum_gallery",
        devSummary: "Jeu Muséum",
        gameTitle: "La Grande Galerie de l'Évolution",
        gameSubtitle: "",
        unlockLabel: "Débloquer le jeu",
        content: "Déjà 1 an, 1 mois et 5 jours que nous y sommes allés tous les deux et nous y retournons bientôt promis. Pour patienter, je t'ai refait la grande galerie de l'évolution à ma façon 😊"
    },

    physical_chocolats: {
        giftKind: "physical",
        game: null,
        devSummary: "Chocolats",
        cardNote: "à faire",
        physicalTitle: "Chocolats et bonbons",
        content: "Ouvre le gros paquet (merci mais nan mais pas le miens malheureusement)"
    },

    physical_portecle: {
        giftKind: "physical",
        game: null,
        devSummary: "Porte-clé",
        cardNote: "à faire",
        physicalTitle: "Porte-clé bracelet fait main",
        content: `<p class="modal-text-p">Ouvre l'enveloppe (mais nan je parle pas de la périoste qui est la membrane fibreuse et résistante qui entoure la surface externe de ton os et qui sert de point d'encrage à ton muscle (roh n'importe quoi elle vraiment hein elle suit jamais rien (a part mes fesses ça elle sait faire)))</p><p class="modal-text-p">je parle de l'enveloppe papier celle qui est fabriquer à partir de fibre de cellulose issues du bois.</p>`
    },

    physical_ferrero: {
        giftKind: "physical",
        game: null,
        devSummary: "Ferrero",
        physicalTitle: "Petite boîte de Ferrero Rocher",
        content: "Cadeau physique : petite boîte de Ferrero Rocher"
    },

    physical_tshirt: {
        giftKind: "physical",
        game: null,
        devSummary: "T-shirt",
        physicalTitle: "T-shirt I Love AA",
        content: "Ouvre le paquet cadeau"
    },

    annecy_walk: {
        giftKind: "app",
        game: "annecy_walk",
        devSummary: "Annecy 3D",
        content: "Bonjour mon cœur bien dormi ? met un peu de son et profite ❤️",
        ctaLabel: "clique sur moi 😊"
    },

    physical_day13: {
        giftKind: "physical",
        game: null,
        devSummary: "Vide",
        cardNote: "vide",
        content: ""
    },

    physical_bonbons_chocolats: {
        giftKind: "physical",
        game: null,
        devSummary: "Bonbons",
        cardNote: "à faire",
        physicalTitle: "Bonbon / chocolats",
        content: "Cadeau physique : bonbon / chocolats"
    },

    physical_bracelet: {
        giftKind: "physical",
        game: null,
        devSummary: "Bracelet",
        cardNote: "à faire",
        physicalTitle: "Bracelet fait main",
        content: "Cadeau physique : bracelet fait main"
    },

    physical_lettre: {
        giftKind: "physical",
        game: null,
        devSummary: "Lettre",
        cardNote: "à faire",
        physicalTitle: "Lettre avec photo de nous deux",
        content: "Ton cadeau arrive, je te le passerai aujourd'hui dans la journée ! Ouvre celui avec écrit « Paff gou puff ou puff gou paff » (uniquement quand on se sera quittés ❤️)"
    },

    physical_noel_24: {
        giftKind: "physical",
        game: null,
        devSummary: "Lettre + JBL",
        cardNote: "à faire",
        physicalTitle: "Lettre malo + photo de nous deux avec dedans 3 raison de pourquoi je t'aime (et enfaite y'en a partout dans la carte) + (jbl go 4)",
        content: "T'a complètement triché c'est vrmt bétchise tout ça mais Joyeux réveillon de noël mi amor 🎄. Je t'invite maintenant à ouvrir le plus petit cadeau des trois (celui qui est exécrablement mal emballé ... désoléééééé) 😊"
    }
};

/* -------------------------------------------------------------------------
   8. TEXTES D'INTERFACE & CONSTANTES MÉTIER DES MINI-JEUX
   ------------------------------------------------------------------------- */
export const UI_TEXTS = {
    GATE_ERROR: 'Mauvaise réponse, réessaie…',
    LOCKED_DAY_TOAST: (day) => `Patience… ouverture le ${day} décembre`,
    CARD_KICKER_DEFAULT: 'Déc',
    CARD_KICKER_DAY_23: 'Veille de la veille de Noël',
    CARD_KICKER_DAY_24: 'Veille de Noël',
    CARD_KICKER_DAY_25: 'Jour de Noël',
    MODAL_DAY_TITLE: (day) => `${day} Décembre`,
    DEV_MENU_TITLE: 'Mode Dev',
    DEV_MENU_QCM_SECTION_TITLE: 'Réponses de Clara au QCM',
    FERRET_GAME: {
        HUD_TITLE: 'Ascension de la dune',
        HUD_CREST_TITLE: 'Sommet de la dune !',
        HUD_DESCENT_TITLE: "Descente vers l'océan",
        HUD_SPLASH_TITLE: "Plouf dans l'océan !",
        HARD_MODE_BTN: '🔥 Mode Difficile',
        HARD_HUD_SUFFIX: '• Difficile',
        HARD_WIN_BADGE: '🔥 Mode Difficile réussi !',
        HARD_RETRY_BTN: '🔥 Retenter en Difficile',
        CREST_BANNER: "Sommet atteint ! En route vers l'océan 🌊",
        DESCENT_HINT: "Glisse sur les flèches dorées et file jusqu'à l'eau 🌊",
        SPLASH_POPUP: 'Plouf ! 🌊💦',
        WIN_TITLE: "Bravo ! Trop forte t'as terminé le jeu",
        WIN_DESC: "Merci pour ces vacances au Cap Ferret ❤️",
        WIN_BTN: 'Fermer',
        LOSS_LIVES_BADGE: 'Obstacles percutés 💔',
        LOSS_LIVES_TITLE: 'Aïe, chute dans la dune !',
        LOSS_LIVES_DESC: "Tu t'es pris trop de barrières en bois et d'obstacles pendant la montée !",
        LOSS_DESCENT_LIVES_DESC: "Aïe, trop de bois flottés et de crabes pendant la descente vers l'océan !",
        LOSS_TIME_BADGE: 'Trop tard...',
        LOSS_TIME_TITLE: 'Il fait nuit noire',
        LOSS_TIME_DESC: "Le soleil a plongé dans l'océan avant que tu n'atteignes l'eau !",
        RETRY_BTN: "Retenter l'ascension",
        OFF_TRACK_POPUP: 'Sable mou ! Tu es bloquée, reviens sur le chemin !'
    },
    MIDNIGHT_SWIM: {
        INITIAL_HINT: "Va jouer dans l'eau et reviens me voir 😁",
        STARGAZE_HINT: 'touche les étoiles la haut'
    }
};

/* -------------------------------------------------------------------------
   9. GÉNÉRATION DES 24 CASES DU CALENDRIER
   ------------------------------------------------------------------------- */
export const calendarData = Array.from({ length: CALENDAR_CONFIG.TOTAL_DAYS }, (_, i) => {
    const day = i + 1;
    const assignedKey = DAY_ASSIGNMENTS[day];

    if (assignedKey && SURPRISES_CATALOG[assignedKey]) {
        const entry = SURPRISES_CATALOG[assignedKey];
        return {
            day,
            surpriseKey: assignedKey,
            giftKind: entry.giftKind || 'app',
            isEmpty: false,
            ...entry
        };
    }

    return {
        day: day,
        game: null,
        giftKind: 'empty',
        isEmpty: true,
        devSummary: EMPTY_DAYS_DEV_SUMMARIES[day] || 'Vide',
        cardNote: 'vide',
        content: getDefaultDayContent(day)
    };
});

/* -------------------------------------------------------------------------
   10. CASE SECRÈTE DU 25 DÉCEMBRE (APPARAÎT APRÈS LE RETOUR DE LA CASE 24)
   ------------------------------------------------------------------------- */
export const DAY_25_BONUS_ITEM = {
    day: CALENDAR_CONFIG.CHRISTMAS_DAY,
    surpriseKey: 'bonus_noel_25',
    giftKind: 'physical',
    isEmpty: false,
    game: 'day25_voice',
    audioSrc: ASSET_PATHS.DAY25_VOICE_AUDIO,
    ctaLabel: "Lancer l'audio",
    devSummary: 'Ultime cadeau + audio',
    content: "Tu pensais vraiment que le calendrier s'arrêterait au 24 ? Un tout dernier cadeau t'attend aujourd'hui. Mais avant ça, je vais te demander d'écouter ma belle voix."
};
