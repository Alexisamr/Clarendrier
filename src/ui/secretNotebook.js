/**
 * ============================================================================
 * MENU DEV D'ALEXIS (TESTS D'ANIMATIONS, RETOUR VÉRIFICATION & RÉPONSES QCM)
 * - Accessible en touchant 3 fois rapidement « Pour ma Clara » en bas de page
 *   ou en tapant "alexis" / "admin" sur l'écran d'accueil.
 * ============================================================================
 */

import { SURPRISES_CATALOG, UI_TEXTS } from '../data/calendarData.js';
import {
    DEV_ACCESS_WARNING_MESSAGE,
    isDevAccessCodeValid,
    shouldShowDevAccessWarning
} from '../logic/devAccessLogic.js';
import {
    fetchMergedQuizAnswers,
    getLocalQuizAnswersList,
    isDevUnlockAllDays,
    toggleDevUnlockAllDays,
    resetDay25RevealState
} from '../logic/state.js';
import { modalDay, modalBody, modalOverlay, footerEl } from './dom.js';
import { closeModal } from './modal.js';
import { renderGrid } from './calendarGrid.js';
import { showToast } from './toast.js';
import { reopenGate } from './gate.js';
import { playIntroLazy, playWelcomeIntroLazy } from './lazyExperiences.js';
import { launchDay25RevealFromDev, removeDay25ReturnShield } from './day25RevealWatcher.js';

const SECRET_TRIGGER_TAPS = 3;
const SECRET_TRIGGER_RESET_MS = 650;

const QCM_QUESTION_IDS = new Set(
    (SURPRISES_CATALOG.quiz_ete?.questions || []).map((q) => q.id)
);

let devModalSessionId = 0;

function getUnlockToggleLabel(isUnlockedAll) {
    return isUnlockedAll
        ? 'Verrouiller les cases selon la date'
        : 'Déverrouiller toutes les cases';
}

function createSecretActionButtons() {
    const wrapper = document.createElement('div');
    wrapper.className = 'secret-actions-group';

    const toggleDaysBtn = document.createElement('button');
    toggleDaysBtn.type = 'button';
    toggleDaysBtn.className = 'btn-sober';
    toggleDaysBtn.textContent = getUnlockToggleLabel(isDevUnlockAllDays());
    toggleDaysBtn.addEventListener('click', () => {
        const unlockedAll = toggleDevUnlockAllDays();
        renderGrid();
        closeModal();
        showToast(
            unlockedAll
                ? 'Toutes les cases sont déverrouillées'
                : 'Cases verrouillées selon la date'
        );
    });

    const gateBtn = document.createElement('button');
    gateBtn.type = 'button';
    gateBtn.className = 'btn-sober';
    gateBtn.textContent = "Revenir à l'écran de vérification";
    gateBtn.addEventListener('click', () => {
        closeModal();
        reopenGate();
    });

    const mountainBtn = document.createElement('button');
    mountainBtn.type = 'button';
    mountainBtn.className = 'btn-sober';
    mountainBtn.textContent = "Tester l'intro Montagne";
    mountainBtn.addEventListener('click', () => {
        closeModal();
        playIntroLazy('mountain');
    });

    const capFerretBtn = document.createElement('button');
    capFerretBtn.type = 'button';
    capFerretBtn.className = 'btn-sober';
    capFerretBtn.textContent = "Tester l'intro Cap Ferret";
    capFerretBtn.addEventListener('click', () => {
        closeModal();
        playIntroLazy('capferret');
    });

    const museumBtn = document.createElement('button');
    museumBtn.type = 'button';
    museumBtn.className = 'btn-sober';
    museumBtn.textContent = "Tester l'intro Muséum";
    museumBtn.addEventListener('click', () => {
        closeModal();
        playIntroLazy('museum');
    });

    const welcomeIntroBtn = document.createElement('button');
    welcomeIntroBtn.type = 'button';
    welcomeIntroBtn.className = 'btn-sober';
    welcomeIntroBtn.textContent = "Rejouer l'intro de bienvenue";
    welcomeIntroBtn.addEventListener('click', () => {
        closeModal();
        playWelcomeIntroLazy();
    });

    const day25RevealBtn = document.createElement('button');
    day25RevealBtn.type = 'button';
    day25RevealBtn.className = 'btn-sober';
    day25RevealBtn.textContent = "Tester l'animation Case 25";
    day25RevealBtn.addEventListener('click', () => {
        closeModal();
        launchDay25RevealFromDev();
    });

    const resetDay25Btn = document.createElement('button');
    resetDay25Btn.type = 'button';
    resetDay25Btn.className = 'btn-sober';
    resetDay25Btn.textContent = 'Réinitialiser la Case 25';
    resetDay25Btn.addEventListener('click', () => {
        removeDay25ReturnShield();
        resetDay25RevealState();
        renderGrid();
        closeModal();
        showToast('Case 25 réinitialisée');
    });

    wrapper.appendChild(toggleDaysBtn);
    wrapper.appendChild(gateBtn);
    wrapper.appendChild(day25RevealBtn);
    wrapper.appendChild(resetDay25Btn);
    wrapper.appendChild(welcomeIntroBtn);
    wrapper.appendChild(mountainBtn);
    wrapper.appendChild(capFerretBtn);
    wrapper.appendChild(museumBtn);
    return wrapper;
}

function renderQcmAnswersSection(qcmSectionEl, actionsGroup, qcmEntries) {
    qcmSectionEl.innerHTML = '';

    if (!qcmEntries.length) {
        if (actionsGroup) {
            actionsGroup.classList.add('has-qcm-answers');
        }
        const sectionTitle = document.createElement('div');
        sectionTitle.className = 'secret-qcm-section-title';
        sectionTitle.textContent = UI_TEXTS.DEV_MENU_QCM_SECTION_TITLE;
        qcmSectionEl.appendChild(sectionTitle);

        const emptyNote = document.createElement('div');
        emptyNote.className = 'secret-answer-date';
        emptyNote.textContent = 'Aucune réponse enregistrée sur ce téléphone pour le moment.';
        qcmSectionEl.appendChild(emptyNote);
        return;
    }

    if (actionsGroup) {
        actionsGroup.classList.add('has-qcm-answers');
    }

    const sectionTitle = document.createElement('div');
    sectionTitle.className = 'secret-qcm-section-title';
    sectionTitle.textContent = UI_TEXTS.DEV_MENU_QCM_SECTION_TITLE;
    qcmSectionEl.appendChild(sectionTitle);

    qcmEntries.forEach((item) => {
        const div = document.createElement('div');
        div.className = 'secret-answer-item';
        const headerLabel = item.quizTitle
            ? `${item.quizTitle} — ${item.shortTitle || item.questionId}`
            : (item.shortTitle || item.questionId);
        div.innerHTML = `
            <div class="secret-answer-q"></div>
            <div class="secret-answer-a"></div>
            <div class="secret-answer-date">Enregistré le ${item.date || ''}</div>
        `;
        div.querySelector('.secret-answer-q').textContent = headerLabel;
        div.querySelector('.secret-answer-a').textContent = item.answer;
        qcmSectionEl.appendChild(div);
    });
}

export async function openSecretAnswersModal() {
    const currentSessionId = ++devModalSessionId;
    modalOverlay.classList.remove('is-dev-code-only');
    modalDay.textContent = UI_TEXTS.DEV_MENU_TITLE;
    modalBody.innerHTML = '';

    const containerEl = document.createElement('div');
    containerEl.className = 'secret-answers-list';
    const actionsGroup = createSecretActionButtons();
    containerEl.appendChild(actionsGroup);

    const qcmSectionEl = document.createElement('div');
    qcmSectionEl.className = 'secret-qcm-section';
    containerEl.appendChild(qcmSectionEl);

    // Affichage instantané des réponses enregistrées localement sur le téléphone de Clara
    const localEntries = getLocalQuizAnswersList().filter((item) => QCM_QUESTION_IDS.has(item.questionId));
    renderQcmAnswersSection(qcmSectionEl, actionsGroup, localEntries);

    modalBody.appendChild(containerEl);
    modalBody.scrollTop = 0;
    modalOverlay.classList.add('active');
    modalOverlay.setAttribute('aria-hidden', 'false');

    const entries = await fetchMergedQuizAnswers();
    const qcmEntries = entries.filter((item) => item && QCM_QUESTION_IDS.has(item.questionId));

    if (
        currentSessionId !== devModalSessionId ||
        !modalOverlay.classList.contains('active') ||
        modalDay.textContent !== UI_TEXTS.DEV_MENU_TITLE
    ) {
        return;
    }

    if (qcmEntries.length) {
        renderQcmAnswersSection(qcmSectionEl, actionsGroup, qcmEntries);
    }
}

export function openSecretDevAccessModal() {
    ++devModalSessionId;
    modalOverlay.classList.add('is-dev-code-only');
    modalDay.textContent = '';
    modalBody.innerHTML = '';

    const form = document.createElement('form');
    form.className = 'dev-code-form';
    form.noValidate = true;

    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'dev-code-input';
    input.className = 'dev-code-input';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', 'Code');
    input.dataset.testid = 'dev-code-input';

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn-sober dev-code-submit';
    submitBtn.textContent = 'Valider';
    submitBtn.dataset.testid = 'dev-code-submit';

    const warningEl = document.createElement('p');
    warningEl.className = 'dev-code-warning';
    warningEl.dataset.testid = 'dev-code-warning';
    warningEl.setAttribute('role', 'alert');
    warningEl.setAttribute('aria-live', 'polite');
    warningEl.hidden = true;

    let wrongAttempts = 0;

    const tryUnlock = (shakeOnWrong) => {
        if (isDevAccessCodeValid(input.value)) {
            wrongAttempts = 0;
            warningEl.hidden = true;
            input.blur();
            openSecretAnswersModal();
            return true;
        }
        if (shakeOnWrong) {
            if (input.value.trim().length > 0) {
                wrongAttempts += 1;
            }
            input.classList.remove('is-wrong');
            void input.offsetWidth;
            input.classList.add('is-wrong');
            input.value = '';
            input.focus();
            if (shouldShowDevAccessWarning(wrongAttempts)) {
                warningEl.textContent = DEV_ACCESS_WARNING_MESSAGE;
                warningEl.hidden = false;
                warningEl.classList.remove('is-shaking');
                void warningEl.offsetWidth;
                warningEl.classList.add('is-shaking');
            }
        }
        return false;
    };

    input.addEventListener('input', () => {
        tryUnlock(false);
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        tryUnlock(true);
    });

    form.appendChild(input);
    form.appendChild(submitBtn);
    form.appendChild(warningEl);
    modalBody.appendChild(form);
    modalBody.scrollTop = 0;
    modalOverlay.classList.add('active');
    modalOverlay.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(() => {
        input.focus();
    });
}

export function initSecretFooterTrigger() {
    if (!footerEl) return;

    let tapCount = 0;
    let tapTimer = null;

    footerEl.addEventListener('click', () => {
        tapCount++;
        clearTimeout(tapTimer);
        if (tapCount >= SECRET_TRIGGER_TAPS) {
            tapCount = 0;
            openSecretDevAccessModal();
        } else {
            tapTimer = setTimeout(() => {
                tapCount = 0;
            }, SECRET_TRIGGER_RESET_MS);
        }
    });
}
