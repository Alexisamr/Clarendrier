/**
 * ============================================================================
 * AFFICHAGE DE LA GRILLE DES 24 CASES DU CALENDRIER DE L'AVENT
 * ============================================================================
 */

import {
    calendarData,
    DAY_25_BONUS_ITEM,
    CALENDAR_CONFIG,
    UI_TEXTS
} from '../data/calendarData.js';
import {
    isDayOpened,
    markDayOpened,
    isDayUnlocked,
    isDevUnlockAllDays,
    isDay25Revealed
} from '../logic/state.js';
import { shouldShowDay25Card } from '../logic/day25RevealLogic.js';
import { gridEl } from './dom.js';
import { showToast } from './toast.js';
import { openModal } from './modal.js';
import { preloadAnnecyExperience, prefetchGameExperience } from './lazyExperiences.js';
import { notifyDay24Opened } from './day25RevealWatcher.js';

function getDay25CardMarkup(day) {
    return `
                <svg class="day-25-flank left" width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <path d="M16 2.5L18.6 11.4L27.5 14L18.6 16.6L16 25.5L13.4 16.6L4.5 14L13.4 11.4L16 2.5Z" fill="#E8C98A"/>
                    <path d="M16 6.5L17.4 12.6L23.5 14L17.4 15.4L16 21.5L14.6 15.4L8.5 14L14.6 12.6L16 6.5Z" fill="#FFF6E2"/>
                    <circle cx="8" cy="7.5" r="1.2" fill="#D8B46C" opacity="0.8"/>
                    <circle cx="24" cy="21" r="1.2" fill="#D8B46C" opacity="0.8"/>
                </svg>
                <span class="day-kicker">${UI_TEXTS.CARD_KICKER_DAY_25}</span>
                <span class="day-number">${day}</span>
                <svg class="day-25-flank right" width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <path d="M16 2.5L18.6 11.4L27.5 14L18.6 16.6L16 25.5L13.4 16.6L4.5 14L13.4 11.4L16 2.5Z" fill="#E8C98A"/>
                    <path d="M16 6.5L17.4 12.6L23.5 14L17.4 15.4L16 21.5L14.6 15.4L8.5 14L14.6 12.6L16 6.5Z" fill="#FFF6E2"/>
                    <circle cx="24" cy="7.5" r="1.2" fill="#D8B46C" opacity="0.8"/>
                    <circle cx="8" cy="21" r="1.2" fill="#D8B46C" opacity="0.8"/>
                </svg>
            `;
}

function getDay24CardMarkup(day) {
    return `
                <svg class="day-24-flank left" width="32" height="38" viewBox="0 0 32 38" fill="none" aria-hidden="true">
                    <path d="M16 4L7 16H12L4 28H13.5V34H18.5V28H28L20 16H25L16 4Z" fill="#2C4A3E" stroke="#C59B5F" stroke-width="0.9"/>
                    <circle cx="16" cy="3.5" r="2" fill="#E8D5B5"/>
                    <circle cx="13" cy="19" r="1.8" fill="#9E2A2B"/>
                    <circle cx="19" cy="23" r="1.8" fill="#C59B5F"/>
                    <circle cx="12" cy="25" r="1.5" fill="#E8D5B5"/>
                </svg>
                <span class="day-kicker">${UI_TEXTS.CARD_KICKER_DAY_24}</span>
                <span class="day-number">${day}</span>
                <svg class="day-24-flank right" width="32" height="38" viewBox="0 0 32 38" fill="none" aria-hidden="true">
                    <path d="M16 4L7 16H12L4 28H13.5V34H18.5V28H28L20 16H25L16 4Z" fill="#2C4A3E" stroke="#C59B5F" stroke-width="0.9"/>
                    <circle cx="16" cy="3.5" r="2" fill="#E8D5B5"/>
                    <circle cx="19" cy="18" r="1.8" fill="#9E2A2B"/>
                    <circle cx="13" cy="23" r="1.8" fill="#C59B5F"/>
                    <circle cx="20" cy="25" r="1.5" fill="#9E2A2B"/>
                </svg>
            `;
}

function getDay23CardMarkup(day) {
    return `
                <span class="day-kicker">${UI_TEXTS.CARD_KICKER_DAY_23}</span>
                <span class="day-number">${day}</span>
            `;
}

function getStandardCardMarkup(day) {
    return `
                <span class="day-kicker">${UI_TEXTS.CARD_KICKER_DEFAULT}</span>
                <span class="day-number">${day}</span>
            `;
}

export function renderGrid() {
    gridEl.innerHTML = '';
    const fragment = document.createDocumentFragment();
    const showDevSummary = isDevUnlockAllDays();
    const showDay25 = shouldShowDay25Card({ day25Revealed: isDay25Revealed() });
    const itemsToRender = showDay25 ? [...calendarData, DAY_25_BONUS_ITEM] : calendarData;

    itemsToRender.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'day-card';
        card.dataset.day = String(item.day);
        card.dataset.giftKind = item.giftKind || 'empty';

        const isDay23 = item.day === CALENDAR_CONFIG.DAY_23;
        const isChristmasEve = item.day === CALENDAR_CONFIG.CHRISTMAS_EVE_DAY;
        const isChristmasDay = item.day === CALENDAR_CONFIG.CHRISTMAS_DAY;
        const isPhysical = item.giftKind === 'physical';
        const isEmpty = item.giftKind === 'empty';

        if (isDay23) card.classList.add('day-23');
        if (isChristmasEve) card.classList.add('day-24');
        if (isChristmasDay) card.classList.add('day-25');
        if (isPhysical && (isChristmasEve || isChristmasDay)) card.classList.add('day-physical');
        if (isEmpty) card.classList.add('day-empty');

        const isOpened = isDayOpened(item.day);
        const unlocked = isDayUnlocked(item.day);

        if (isOpened) {
            card.classList.add('opened');
        } else if (unlocked) {
            card.classList.add('available');
        } else {
            card.classList.add('locked');
        }

        if (isChristmasDay) {
            card.innerHTML = getDay25CardMarkup(item.day);
        } else if (isChristmasEve) {
            card.innerHTML = getDay24CardMarkup(item.day);
        } else if (isDay23) {
            card.innerHTML = getDay23CardMarkup(item.day);
        } else {
            card.innerHTML = getStandardCardMarkup(item.day);
        }

        if (showDevSummary) {
            card.classList.add('has-dev-summary');
            const summaryEl = document.createElement('span');
            summaryEl.className = 'day-dev-summary';
            summaryEl.textContent = item.devSummary || 'Vide';
            card.appendChild(summaryEl);
        }

        if (item.day === 8 && unlocked) {
            card.addEventListener('pointerenter', () => preloadAnnecyExperience(), { once: true });
        }

        if (item.day === 18 && unlocked) {
            const preloadGlobe = () => prefetchGameExperience('holiday_snowglobe');
            card.addEventListener('pointerenter', preloadGlobe, { once: true, passive: true });
            card.addEventListener('touchstart', preloadGlobe, { once: true, passive: true });
            if (typeof window.requestIdleCallback === 'function') {
                window.requestIdleCallback(preloadGlobe, { timeout: 2200 });
            } else {
                setTimeout(preloadGlobe, 900);
            }
        }

        card.addEventListener('click', () => {
            if (!isDayUnlocked(item.day)) {
                showToast(UI_TEXTS.LOCKED_DAY_TOAST(item.day));
                return;
            }

            card.classList.remove('locked');
            if (markDayOpened(item.day)) {
                card.classList.remove('available');
                card.classList.add('opened');
            }

            if (isChristmasEve) {
                notifyDay24Opened();
            }

            openModal(item);
        });

        fragment.appendChild(card);
    });

    gridEl.appendChild(fragment);
}
