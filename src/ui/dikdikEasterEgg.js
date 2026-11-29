/**
 * ============================================================================
 * EASTER EGG DU PETIT SAPIN EN HAUT DE L'ÉCRAN (DIK-DIK PLEIN ÉCRAN)
 * ============================================================================
 */

import { headerSapinBtn, fsDikdikOverlay, fsDikdikCloseBtn } from './dom.js';
import { setThemeColor, resetThemeColor } from '../utils/helpers.js';

export function openDikdikFullscreen() {
    if (!fsDikdikOverlay) return;
    const img = fsDikdikOverlay.querySelector('img[data-src]');
    if (img && !img.getAttribute('src')) {
        img.src = img.dataset.src;
    }
    fsDikdikOverlay.classList.add('active');
    fsDikdikOverlay.setAttribute('aria-hidden', 'false');
    setThemeColor('#080b09');
}

export function closeDikdikFullscreen() {
    if (!fsDikdikOverlay) return;
    fsDikdikOverlay.classList.remove('active');
    fsDikdikOverlay.setAttribute('aria-hidden', 'true');
    resetThemeColor();
}

export function initDikdikEasterEgg() {
    if (headerSapinBtn) {
        headerSapinBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openDikdikFullscreen();
        });
    }

    if (fsDikdikCloseBtn) {
        fsDikdikCloseBtn.addEventListener('click', closeDikdikFullscreen);
    }

    if (fsDikdikOverlay) {
        fsDikdikOverlay.addEventListener('click', (e) => {
            if (e.target === fsDikdikOverlay) {
                closeDikdikFullscreen();
            }
        });
    }
}
