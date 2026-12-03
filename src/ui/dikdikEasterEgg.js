/**
 * ============================================================================
 * EASTER EGGS DU HAUT DE L'ÉCRAN (PETIT SAPIN -> DIK-DIK, BOULE GAUCHE -> SHREK)
 * ============================================================================
 */

import { headerSapinBtn, leftBaubleBtn, fsDikdikOverlay, fsDikdikCloseBtn } from './dom.js';
import { setThemeColor, resetThemeColor } from '../utils/helpers.js';

const SURPRISE_IMAGES = {
    dikdik: {
        src: '/assets/aistudio/dikdik__1__128d2526.jpg',
        alt: 'Petit dik-dik'
    },
    shrek: {
        src: '/assets/aistudio/image_c399538b.png',
        alt: 'Shrek surprise'
    }
};

export function openDikdikFullscreen(key = 'dikdik') {
    if (!fsDikdikOverlay) return;
    const item = SURPRISE_IMAGES[key] || SURPRISE_IMAGES.dikdik;
    const img = fsDikdikOverlay.querySelector('img');
    if (img) {
        if (img.getAttribute('src') !== item.src) {
            img.src = item.src;
        }
        img.alt = item.alt;
    }
    fsDikdikOverlay.setAttribute('aria-label', item.alt);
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
            openDikdikFullscreen('dikdik');
        });
    }

    const openShrek = (e) => {
        e.stopPropagation();
        openDikdikFullscreen('shrek');
    };

    if (leftBaubleBtn) {
        leftBaubleBtn.addEventListener('click', openShrek);
    }

    const leftBaubleGroup = document.getElementById('pendulum-left-main');
    if (leftBaubleGroup) {
        leftBaubleGroup.addEventListener('click', openShrek);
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
