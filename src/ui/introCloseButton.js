/**
 * ============================================================================
 * BOUTON DISCRET DE FERMETURE POUR TOUTES LES ANIMATIONS PLEIN ÉCRAN
 * ============================================================================
 */

export function createIntroCloseButton(onClose, label = "Quitter l'animation") {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'intro-close-btn';
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `
        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
        </svg>
    `;

    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onClose === 'function') {
            onClose();
        }
    });

    return btn;
}
