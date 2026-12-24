/**
 * ============================================================================
 * MODALE DU JOUR (BOTTOM SHEET / DIALOG) & RACCOURCIS CLAVIER GLOBAUX
 * ============================================================================
 */

import { ASSET_PATHS, UI_TEXTS } from '../data/calendarData.js';
import {
    hasWonGame,
    markGameWon,
    isCardScratched,
    saveAndSyncQuizAnswer
} from '../logic/state.js';
import {
    modalOverlay,
    modalClose,
    modalDay,
    modalBody,
    fsScratchOverlay,
    fsCouponOverlay,
    fsQuizOverlay,
    fsOverlay,
    fsWheelOverlay,
    fsDikdikOverlay
} from './dom.js';
import { closeDikdikFullscreen } from './dikdikEasterEgg.js';
import {
    prefetchGameExperience,
    launchGameExperience,
    closeLoadedExperience,
    preloadAnnecyExperience,
    playIntroLazy,
    createPreUnlockedAudioContext
} from './lazyExperiences.js';
import {
    notifyDay1SpotifyClicked,
    isWelcomeReturnShieldActive
} from './welcomeIntroWatcher.js';
import { isDay25ReturnShieldActive } from './day25RevealWatcher.js';
import {
    mountDay25VoiceSection,
    stopDay25VoicePlayer
} from './day25VoicePlayer.js';

function getNormalizedScratchCardsLocal(item, defaultLabel = 'Carte à gratter') {
    if (Array.isArray(item.cards) && item.cards.length > 0) {
        return item.cards;
    }
    return [
        {
            id: `day${item.day}_img1`,
            label: defaultLabel,
            imageSrc: item.imageSrc || ASSET_PATHS.SCRATCH_DAY6_IMG1,
            revealThreshold: 55,
            caption: ''
        }
    ];
}

const MOBILE_USER_AGENT_REGEX = /iPhone|iPad|iPod|Android/i;
const SPOTIFY_FALLBACK_DELAY_MS = 650;
const DEFAULT_SPOTIFY_WEB_URL = 'https://open.spotify.com/track/5fdNHVZHbWB1AaXk4RBGVD';

export function closeModal() {
    stopDay25VoicePlayer();
    modalOverlay.classList.remove('active', 'is-dev-code-only');
    modalOverlay.setAttribute('aria-hidden', 'true');
}

function renderFerretModalContent(item, hasWon) {
    if (hasWon) {
        const msgDiv = document.createElement('div');
        msgDiv.style.marginBottom = '18px';
        msgDiv.style.fontFamily = 'var(--font-serif)';
        msgDiv.style.fontSize = '1.3rem';
        msgDiv.style.fontWeight = '600';
        msgDiv.innerHTML = item.content;
        modalBody.appendChild(msgDiv);
    }

    const launchBox = document.createElement('div');
    launchBox.className = 'game-launch-box';
    launchBox.innerHTML = `
            <div class="game-launch-sun"></div>
            <div class="game-launch-content">
                <span class="game-launch-tag">${item.gameSubtitle}</span>
                <h3 class="game-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>${hasWon ? '↺ Rejouer en plein écran' : '▶ Lancer en plein écran'}</span>
                </div>
            </div>
        `;
    launchBox.addEventListener('click', () => {
        launchGameExperience('ferret', item, 'normal');
    });
    modalBody.appendChild(launchBox);

    const hardBtn = document.createElement('button');
    hardBtn.type = 'button';
    hardBtn.className = 'game-hard-btn';
    hardBtn.textContent = UI_TEXTS.FERRET_GAME.HARD_MODE_BTN;
    hardBtn.addEventListener('click', () => {
        launchGameExperience('ferret', item, 'hard');
    });
    modalBody.appendChild(hardBtn);
}

function renderQuizModalContent(item, hasWon) {
    const quizBox = document.createElement('div');
    quizBox.className = 'quiz-launch-box';
    quizBox.innerHTML = `
            <div class="quiz-launch-content">
                <span class="quiz-launch-tag">${item.gameSubtitle}</span>
                <h3 class="quiz-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>${hasWon ? '↺ Refaire le quiz en plein écran' : '▶ Commencer le quiz'}</span>
                </div>
            </div>
        `;
    quizBox.addEventListener('click', () => {
        launchGameExperience('quiz_ete', item);
    });
    modalBody.appendChild(quizBox);
}

function renderCouponModalContent(item, hasWon) {
    if (hasWon) {
        const miniCard = document.createElement('div');
        miniCard.className = 'coupon-mini-preview';
        miniCard.innerHTML = `
                <div class="coupon-mini-title"></div>
                ${item.couponClause ? '<div class="coupon-mini-clause"></div>' : ''}
            `;
        miniCard.querySelector('.coupon-mini-title').textContent = item.couponTitle;
        if (item.couponClause) {
            miniCard.querySelector('.coupon-mini-clause').textContent = item.couponClause;
        }
        modalBody.appendChild(miniCard);
    }

    const couponBox = document.createElement('div');
    couponBox.className = 'coupon-launch-box';
    if (item.theme === 'pine') {
        couponBox.style.background = 'linear-gradient(145deg, #1E352B 0%, #15271F 100%)';
        couponBox.style.boxShadow = '0 14px 30px -8px rgba(30, 53, 43, 0.28)';
    }
    couponBox.innerHTML = `
            <div class="quiz-launch-content">
                <h3 class="quiz-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>${hasWon ? '✂️ Revoir mon bon cadeau' : '✂️ Découper mon bon cadeau'}</span>
                </div>
            </div>
        `;
    couponBox.addEventListener('click', () => {
        launchGameExperience('coupon', item);
    });
    modalBody.appendChild(couponBox);
}

function renderSpotifyModalContent(item) {
    const noteLink = document.createElement('a');
    noteLink.className = 'secret-music-note';
    noteLink.href = item.spotifyWebUrl || DEFAULT_SPOTIFY_WEB_URL;
    noteLink.target = '_blank';
    noteLink.rel = 'noopener noreferrer';
    noteLink.innerHTML = `
            <div class="secret-music-seal" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L14.3 9.2L21.5 11.5L14.3 13.8L12 21L9.7 13.8L2.5 11.5L9.7 9.2L12 2Z" fill="#E8D5B5"/>
                </svg>
            </div>
            <span class="secret-music-kicker">${item.secretKicker || 'Petit mot secret'}</span>
            <span class="secret-music-title">${item.secretLabel || 'Clique sur moi, surprise'}</span>
        `;

    noteLink.addEventListener('click', (e) => {
        markGameWon(item.day);
        if (item.day === 1) {
            notifyDay1SpotifyClicked();
        }

        saveAndSyncQuizAnswer(
            `spotify_jour_${item.day}`,
            `Surprise musicale (Jour ${item.day})`,
            `A cliqué sur « ${item.secretLabel || 'Clique sur moi, surprise (et après revient me voir hihi)'} » (Just the Two of Us)`,
            `Surprise Jour ${item.day}`
        );

        // Sur téléphone (iPhone / Android), ouvre directement l'application Spotify sur la musique
        const isMobile = MOBILE_USER_AGENT_REGEX.test(navigator.userAgent || '');
        if (isMobile && item.spotifyUri) {
            e.preventDefault();
            window.location.href = item.spotifyUri;
            setTimeout(() => {
                if (!document.hidden) {
                    window.location.href = item.spotifyWebUrl;
                }
            }, SPOTIFY_FALLBACK_DELAY_MS);
        }
    });

    modalBody.appendChild(noteLink);
}

function renderExternalLinkModalContent(item) {
    const targetUrl = item.linkUrl || 'https://pimsmappp.vercel.app';
    const onLinkClick = () => {
        markGameWon(item.day);
    };

    const introPara = document.createElement('p');
    introPara.className = 'external-link-intro';

    if (item.linkIntroAnchorText) {
        if (item.linkIntroBefore) {
            introPara.appendChild(document.createTextNode(item.linkIntroBefore));
        }
        const inlineLink = document.createElement('a');
        inlineLink.className = 'external-link-inline';
        inlineLink.href = targetUrl;
        inlineLink.target = '_blank';
        inlineLink.rel = 'noopener noreferrer';
        inlineLink.textContent = item.linkIntroAnchorText;
        inlineLink.addEventListener('click', onLinkClick);
        introPara.appendChild(inlineLink);
        if (item.linkIntroAfter) {
            introPara.appendChild(document.createTextNode(item.linkIntroAfter));
        }
    } else {
        introPara.textContent = item.content || '';
    }

    modalBody.appendChild(introPara);

    const cardLink = document.createElement('a');
    cardLink.className = 'external-link-card';
    cardLink.href = targetUrl;
    cardLink.target = '_blank';
    cardLink.rel = 'noopener noreferrer';
    cardLink.addEventListener('click', onLinkClick);

    const tagEl = document.createElement('span');
    tagEl.className = 'external-link-tag';
    tagEl.textContent = item.linkTag || 'Nouveau site';

    const titleEl = document.createElement('h3');
    titleEl.className = 'external-link-title';
    titleEl.textContent = item.linkTitle || 'Découvrir le site';

    const domainEl = document.createElement('span');
    domainEl.className = 'external-link-domain';
    domainEl.textContent = targetUrl.replace(/^https?:\/\//, '');

    const ctaEl = document.createElement('span');
    ctaEl.className = 'external-link-cta';
    ctaEl.textContent = item.linkCta || 'Ouvrir le lien';

    cardLink.appendChild(tagEl);
    cardLink.appendChild(titleEl);
    cardLink.appendChild(domainEl);
    cardLink.appendChild(ctaEl);
    modalBody.appendChild(cardLink);
}

function renderScratchCardModalContent(item) {
    const cards = getNormalizedScratchCardsLocal(item, 'Carte à gratter');
    let anyScratched = false;

    // Affiche les cartes déjà grattées dans la modale
    cards.forEach((card, idx) => {
        if (isCardScratched(card.id)) {
            anyScratched = true;
            const wonWrap = document.createElement('div');
            wonWrap.style.marginBottom = '18px';
            wonWrap.innerHTML = `
                    <div class="fs-quiz-photo-frame" style="margin: 4px 0 8px;">
                        <img src="${card.imageSrc}" alt="Souvenir découvert ${idx + 1}" class="fs-quiz-photo" decoding="async" style="max-height: 300px; width: auto; max-width: 100%; margin: 0 auto; display: block; object-fit: contain;" />
                    </div>
                    ${card.caption ? `<div style="font-family: var(--font-serif); font-size: 1.25rem; font-weight: 600; color: var(--text-primary); margin-bottom: 6px;">${card.caption}</div>` : ''}
                `;
            modalBody.appendChild(wonWrap);
        }
    });

    cards.forEach((card, idx) => {
        const cardScratched = isCardScratched(card.id);
        const scratchBox = document.createElement('div');
        scratchBox.className = 'scratch-launch-box';
        scratchBox.innerHTML = `
                <div class="quiz-launch-content">
                    <span class="quiz-launch-tag">${cards.length > 1 ? `Ticket ${idx + 1} sur ${cards.length}` : item.gameSubtitle}</span>
                    <h3 class="quiz-launch-title">${cards.length > 1 ? `${card.label} à Gratter` : item.gameTitle}</h3>
                    <div class="game-launch-cta">
                        <span>${cardScratched ? `🪙 Regratter la ${card.label.toLowerCase()}` : `🪙 Gratter la ${card.label.toLowerCase()} en plein écran`}</span>
                    </div>
                </div>
            `;
        scratchBox.addEventListener('click', () => {
            launchGameExperience('scratch_card', item, idx);
        });
        modalBody.appendChild(scratchBox);
    });

    if (anyScratched) {
        const closeBtnBottom = document.createElement('button');
        closeBtnBottom.type = 'button';
        closeBtnBottom.className = 'btn-sober';
        closeBtnBottom.style.marginTop = '16px';
        closeBtnBottom.textContent = 'Fermer';
        closeBtnBottom.addEventListener('click', closeModal);
        modalBody.appendChild(closeBtnBottom);
    }
}

function renderMidnightSwimModalContent(item, hasWon) {
    const launchBox = document.createElement('div');
    launchBox.className = 'midnight-launch-box';
    launchBox.innerHTML = `
            <div class="midnight-launch-glow"></div>
            <div class="game-launch-content">
                <span class="game-launch-tag">${item.gameSubtitle}</span>
                <h3 class="game-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>${hasWon ? '✨ Retourner au bain de minuit' : '🌌 Plonger dans la nuit étoilée'}</span>
                </div>
            </div>
        `;
    launchBox.addEventListener('click', () => {
        launchGameExperience('midnight_swim', item);
    });
    modalBody.appendChild(launchBox);
}

function renderLuckyWheelModalContent(item) {
    const wheelBox = document.createElement('div');
    wheelBox.className = 'wheel-launch-box';
    wheelBox.innerHTML = `
            <div class="game-launch-content">
                ${item.gameSubtitle ? `<span class="game-launch-tag">${item.gameSubtitle}</span>` : ''}
                <h3 class="game-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>✨ Faire tourner la roue</span>
                </div>
            </div>
        `;
    wheelBox.addEventListener('click', () => {
        closeModal();
        launchGameExperience('lucky_wheel', item);
    });
    modalBody.appendChild(wheelBox);
}

function renderSnowglobeModalContent(item, hasWon) {
    prefetchGameExperience('holiday_snowglobe');
    const launchBtn = document.createElement('button');
    launchBtn.type = 'button';
    launchBtn.className = 'snowglobe-launch-box';
    launchBtn.innerHTML = `
            <div class="snowglobe-launch-dome" aria-hidden="true"></div>
            <div class="game-launch-content">
                <span class="game-launch-tag">${item.gameSubtitle}</span>
                <h3 class="game-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>${hasWon ? 'Revoir la boule' : 'Découvrir la boule'}</span>
                </div>
            </div>
        `;
    launchBtn.addEventListener('click', () => {
        closeModal();
        launchGameExperience('holiday_snowglobe', item);
    });
    modalBody.appendChild(launchBtn);
}

function renderMuseumGalleryModalContent(item, hasWon) {
    const introWrap = document.createElement('div');
    introWrap.className = 'museum-intro-wrap';

    const messageEl = document.createElement('p');
    messageEl.className = 'modal-physical-message museum-intro-message';
    messageEl.textContent = item.content || '';

    const unlockBtn = document.createElement('button');
    unlockBtn.type = 'button';
    unlockBtn.className = 'museum-unlock-btn';
    unlockBtn.dataset.testid = 'museum-unlock-btn';
    unlockBtn.textContent = item.unlockLabel || 'Débloquer le jeu';

    const launchBox = document.createElement('div');
    launchBox.className = 'museum-launch-box';
    launchBox.hidden = true;
    launchBox.innerHTML = `
            <div class="museum-launch-arch" aria-hidden="true"></div>
            <div class="game-launch-content">
                ${item.gameSubtitle ? `<span class="game-launch-tag">${item.gameSubtitle}</span>` : ''}
                <h3 class="game-launch-title">${item.gameTitle}</h3>
                <div class="game-launch-cta">
                    <span>${hasWon ? '↺ Retourner dans la galerie' : '▶ Entrer dans le Muséum'}</span>
                </div>
            </div>
        `;

    launchBox.addEventListener('click', () => {
        closeModal();
        launchGameExperience('museum_gallery', item);
    });

    unlockBtn.addEventListener('click', () => {
        introWrap.hidden = true;
        launchBox.hidden = false;
        launchBox.classList.add('is-revealed');
    });

    introWrap.appendChild(messageEl);
    introWrap.appendChild(unlockBtn);
    modalBody.appendChild(introWrap);
    modalBody.appendChild(launchBox);
}

function renderAnnecyModalContent(item) {
    preloadAnnecyExperience();

    const wrap = document.createElement('div');
    wrap.className = 'annecy-modal-wrap';

    const messageEl = document.createElement('p');
    messageEl.className = 'modal-physical-message annecy-modal-message';
    messageEl.textContent = item.content || 'Bonjour mon cœur bien dormi ? met un peu de son et profite ❤️';

    const launchBtn = document.createElement('button');
    launchBtn.type = 'button';
    launchBtn.className = 'annecy-launch-btn';
    launchBtn.dataset.testid = 'annecy-launch-btn';
    launchBtn.textContent = item.ctaLabel || 'clique sur moi 😊';

    launchBtn.addEventListener('click', () => {
        const audioContext = createPreUnlockedAudioContext();
        markGameWon(item.day);
        closeModal();
        playIntroLazy('annecy', { audioContext });
    });

    wrap.appendChild(messageEl);
    wrap.appendChild(launchBtn);
    modalBody.appendChild(wrap);
}

/* Ouvre la modale du jour avec la petite box cliquable pour le jeu, le quiz ou le coupon */
export function openModal(item) {
    stopDay25VoicePlayer();
    modalOverlay.classList.remove('is-dev-code-only');
    modalDay.textContent = UI_TEXTS.MODAL_DAY_TITLE(item.day);
    modalBody.innerHTML = '';

    const hasWon = hasWonGame(item.day);

    if (item.game === 'ferret') {
        renderFerretModalContent(item, hasWon);
    } else if (item.game === 'quiz_ete') {
        renderQuizModalContent(item, hasWon);
    } else if (item.game === 'coupon') {
        renderCouponModalContent(item, hasWon);
    } else if (item.game === 'spotify_link') {
        renderSpotifyModalContent(item);
    } else if (item.game === 'external_link') {
        renderExternalLinkModalContent(item);
    } else if (item.game === 'scratch_card') {
        renderScratchCardModalContent(item);
    } else if (item.game === 'midnight_swim') {
        renderMidnightSwimModalContent(item, hasWon);
    } else if (item.game === 'lucky_wheel') {
        renderLuckyWheelModalContent(item);
    } else if (item.game === 'holiday_snowglobe') {
        renderSnowglobeModalContent(item, hasWon);
    } else if (item.game === 'museum_gallery') {
        renderMuseumGalleryModalContent(item, hasWon);
    } else if (item.game === 'annecy_walk') {
        renderAnnecyModalContent(item);
    } else if (item.game === 'day25_voice') {
        mountDay25VoiceSection(modalBody, item);
    } else {
        modalBody.innerHTML = `<div class="modal-physical-message">${item.content}</div>`;
    }

    if (item.game && item.game !== 'annecy_walk' && item.game !== 'day25_voice') {
        prefetchGameExperience(item.game);
    }

    modalOverlay.classList.add('active');
    modalOverlay.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
        modalBody.scrollTop = 0;
    });
}

export function initModalAndEscapeListeners() {
    modalClose.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    modalBody.addEventListener('click', (e) => {
        const spoiler = e.target.closest('.spoiler-blur');
        if (spoiler) {
            spoiler.classList.toggle('revealed');
        }
    });

    modalBody.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            const spoiler = e.target.closest('.spoiler-blur');
            if (spoiler) {
                e.preventDefault();
                spoiler.classList.toggle('revealed');
            }
        }
    });

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (isWelcomeReturnShieldActive() || isDay25ReturnShieldActive()) {
                return;
            }
            if (fsDikdikOverlay && fsDikdikOverlay.classList.contains('active')) {
                closeDikdikFullscreen();
            } else if (fsScratchOverlay && fsScratchOverlay.classList.contains('active')) {
                closeLoadedExperience('scratch_card');
            } else if (fsCouponOverlay && fsCouponOverlay.classList.contains('active')) {
                closeLoadedExperience('coupon');
            } else if (fsQuizOverlay && fsQuizOverlay.classList.contains('active')) {
                closeLoadedExperience('quiz_ete');
            } else if (document.getElementById('fs-snowglobe-overlay')?.classList.contains('active')) {
                closeLoadedExperience('holiday_snowglobe');
            } else if (fsWheelOverlay && fsWheelOverlay.classList.contains('active')) {
                closeLoadedExperience('lucky_wheel');
            } else if (fsOverlay.classList.contains('active')) {
                closeLoadedExperience('ferret');
            } else if (modalOverlay.classList.contains('active')) {
                closeModal();
            }
        }
    });
}
