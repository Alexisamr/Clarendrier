/**
 * ============================================================================
 * CONFIGURATION DE L'INTRO DE BIENVENUE (RETOUR APRÈS LA CASE 1 SPOTIFY)
 * ============================================================================
 * Modifie librement la durée totale ou les paragraphes ci-dessous.
 * Chaque élément du tableau `PARAGRAPHS` est affiché avec un saut de ligne
 * entre chaque paragraphe.
 */

export const WELCOME_INTRO_CONFIG = {
    // Durée totale de l'intro en millisecondes (~1 grosse minute, facile à ajuster)
    TOTAL_DURATION_MS: 75000,

    // Durée du fondu d'apparition du voile noir au lancement (ms)
    FADE_IN_MS: 750,

    // Durée du fondu de disparition du voile noir à la fin (ms)
    FADE_OUT_MS: 1600,

    // Marge de sortie au-dessus du haut de l'écran une fois la dernière ligne passée (px)
    TEXT_END_MARGIN_PX: 52,

    // Textes affichés mot pour mot (un saut de ligne entre chaque paragraphe)
    PARAGRAPHS: [
        "Bonjour Clara, c'est ton amoureux qui te parle. J'espère avant tout que tu as passé une bonne nuitée. Tu as donc pu découvrir ton premier cadeau qui n'est pas incroyable, je te l'accorde, mais j'ai voulu commencer tranquille. Vois ce premier jour comme la découverte de ton calendrier de l'avent.",
        "Comme tu l'as compris, tous les jours à minuit, une case de ton calendrier s'ouvrira et ensuite ce sera à toi de décider quand y jeter un œil. J'espère que ce premier jour ne t'aura pas trop déçu, ne t'en fais pas. J'ai voulu commencer soft, des trucs sympas arrivent dès demain hihi 😉.",
        "Je me suis vraiment bien amusé à faire cette petite application pour toi, j'y ai caché plein d'anecdotes, de petites références de nous deux. Je me suis replongé dans notre relation avec tous les souvenirs, les moments gravés à jamais dans ma tête et franchement j'en ai de la chance, vraiment.",
        "24 petites surprises t'attendent, 24 petites manières pour moi de te remercier d'être à mes côtés😘.\nà demain !"
    ]
};
