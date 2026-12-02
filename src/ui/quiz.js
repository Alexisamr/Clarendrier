/**
 * ============================================================================
 * QUIZ PLEIN ÉCRAN : SYSTÈME GÉNÉRIQUE POUR TOUS LES QUIZ / QCM (JOUR 3)
 * ============================================================================
 */

import {
    stopActiveGame,
    getSavedQuizAnswers,
    saveAndSyncQuizAnswer,
    markGameWon
} from '../logic/state.js';
import {
    fsQuizOverlay,
    fsQuizCloseBtn,
    fsQuizStepLabel,
    fsQuizDots,
    fsQuizCard,
    fsQuizKicker,
    fsQuizQuestion,
    fsQuizInteraction,
    fsQuizFeedback,
    fsQuizNextBtn,
    fsQuizFinalCard,
    fsQuizFinalCloseBtn,
    fsQuizFinalMsg,
    fsQuizFinishBtn
} from './dom.js';
import { closeModal } from './modal.js';

const DEFAULT_QUIZ_KICKER = 'Tu te souviens de notre été ?';
const DEFAULT_FINAL_MESSAGE = "je t'ai un peu taquiné oui complétement je l'assume j'ai le droit j'ai tout les droits j'éspère que tu m'en veux pas troppp. Le quizz est terminé à demain mon coeur ❤️. (ce bunker dans mon coeur vrmt).";

let activeScreamerEl = null;
let activePhotoSequenceEl = null;
let photoSequenceTimers = [];

function removeScreamerOverlay() {
    if (activeScreamerEl) {
        activeScreamerEl.remove();
        activeScreamerEl = null;
    }
}

function clearPhotoSequenceTimers() {
    photoSequenceTimers.forEach((id) => clearTimeout(id));
    photoSequenceTimers = [];
}

function removePhotoSequenceOverlay() {
    clearPhotoSequenceTimers();
    if (activePhotoSequenceEl) {
        activePhotoSequenceEl.remove();
        activePhotoSequenceEl = null;
    }
}

export function closeFullscreenQuiz() {
    removeScreamerOverlay();
    removePhotoSequenceOverlay();
    fsQuizOverlay.classList.remove('active');
    fsQuizOverlay.setAttribute('aria-hidden', 'true');
}

function finishQuizAndReturnToCalendar() {
    closeFullscreenQuiz();
    closeModal();
}

export function initQuizListeners() {
    if (fsQuizCloseBtn) {
        fsQuizCloseBtn.addEventListener('click', closeFullscreenQuiz);
    }
    if (fsQuizFinishBtn) {
        fsQuizFinishBtn.addEventListener('click', finishQuizAndReturnToCalendar);
    }
    if (fsQuizFinalCloseBtn) {
        fsQuizFinalCloseBtn.addEventListener('click', finishQuizAndReturnToCalendar);
    }
}

export function launchFullscreenQuiz(item) {
    stopActiveGame();
    const questions = item.questions || [];
    if (!questions.length) return;

    let currentIndex = 0;

    fsQuizOverlay.classList.add('active');
    fsQuizOverlay.setAttribute('aria-hidden', 'false');
    fsQuizCard.hidden = false;
    fsQuizFinalCard.hidden = true;

    const finalPhotos = fsQuizFinalCard ? fsQuizFinalCard.querySelectorAll('img[data-src]') : [];
    finalPhotos.forEach((img) => {
        const targetSrc = item.finalImage || img.dataset.src;
        if (targetSrc && img.getAttribute('src') !== targetSrc) {
            img.src = targetSrc;
        }
    });

    function renderDots(allDone = false) {
        fsQuizDots.innerHTML = '';
        questions.forEach((_, idx) => {
            const dot = document.createElement('span');
            dot.className = 'fs-quiz-dot';
            if (allDone || idx < currentIndex) dot.classList.add('done');
            else if (idx === currentIndex) dot.classList.add('active');
            fsQuizDots.appendChild(dot);
        });
    }

    function goToNextStep() {
        removeScreamerOverlay();
        removePhotoSequenceOverlay();
        if (currentIndex < questions.length - 1) {
            currentIndex++;
            renderCurrentQuestion();
        } else {
            // Fin du quiz : on enregistre la victoire et on ouvre la pop-up finale avec cap.png
            markGameWon(item.day);
            fsQuizStepLabel.textContent = 'Quiz terminé !';
            renderDots(true);

            fsQuizCard.hidden = true;
            fsQuizFinalCard.hidden = false;
            if (fsQuizFinalMsg) {
                fsQuizFinalMsg.textContent = item.finalMessage || DEFAULT_FINAL_MESSAGE;
            }
        }
    }

    function openScreamerOverlay(screamerText, nextLabel) {
        removeScreamerOverlay();

        const screamerEl = document.createElement('div');
        screamerEl.className = 'quiz-screamer-overlay';
        screamerEl.setAttribute('role', 'dialog');
        screamerEl.setAttribute('aria-modal', 'true');
        screamerEl.setAttribute('aria-label', 'Message surprise');

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'quiz-screamer-close-btn';
        closeBtn.setAttribute('aria-label', 'Revenir à la question');
        closeBtn.innerHTML = '&times;';
        closeBtn.addEventListener('click', () => {
            removeScreamerOverlay();
        });

        const bodyEl = document.createElement('div');
        bodyEl.className = 'quiz-screamer-body';

        const textEl = document.createElement('p');
        textEl.className = 'quiz-screamer-text';
        textEl.textContent = screamerText;

        const ctaBtn = document.createElement('button');
        ctaBtn.type = 'button';
        ctaBtn.className = 'quiz-screamer-cta';
        ctaBtn.textContent = nextLabel;
        ctaBtn.addEventListener('click', () => {
            goToNextStep();
        });

        bodyEl.appendChild(textEl);
        screamerEl.appendChild(closeBtn);
        screamerEl.appendChild(bodyEl);
        screamerEl.appendChild(ctaBtn);

        fsQuizOverlay.appendChild(screamerEl);
        activeScreamerEl = screamerEl;
    }

    function renderTextQuestion(q, qTitle, quizTitle) {
        const saved = getSavedQuizAnswers()[q.id];
        const textarea = document.createElement('textarea');
        textarea.className = 'quiz-textarea';
        textarea.placeholder = q.placeholder || 'Écris ta réponse ici...';
        if (saved && saved.answer) {
            textarea.value = Array.isArray(saved.history) && saved.history.length
                ? saved.history[saved.history.length - 1]
                : saved.answer;
        }

        const validateBtn = document.createElement('button');
        validateBtn.type = 'button';
        validateBtn.className = 'btn-sober';
        validateBtn.textContent = 'Valider ma réponse';

        validateBtn.addEventListener('click', () => {
            const val = textarea.value.trim();
            if (!val) {
                fsQuizFeedback.hidden = false;
                fsQuizFeedback.className = 'fs-quiz-feedback is-wrong';
                fsQuizFeedback.textContent = 'Écris un petit mot avant de valider 😊';
                textarea.focus();
                return;
            }

            saveAndSyncQuizAnswer(q.id, qTitle, val, quizTitle);
            textarea.blur();

            if (q.feedback) {
                fsQuizFeedback.hidden = false;
                fsQuizFeedback.className = 'fs-quiz-feedback is-correct';
                fsQuizFeedback.textContent = q.feedback;
                validateBtn.hidden = true;
                fsQuizNextBtn.hidden = false;
            } else {
                fsQuizFeedback.hidden = true;
                fsQuizFeedback.textContent = '';
                goToNextStep();
            }
        });

        fsQuizInteraction.appendChild(textarea);
        fsQuizInteraction.appendChild(validateBtn);
    }

    function renderChoiceQuestion(q, qTitle, quizTitle) {
        let hasUnlockedNext = false;

        q.options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'quiz-option-btn';
            btn.textContent = opt.label;

            btn.addEventListener('click', () => {
                // Enregistre chaque clic de Clara (son 1er choix + les suivants) dans le Carnet secret
                saveAndSyncQuizAnswer(q.id, qTitle, opt.label, quizTitle);

                // On laisse les boutons cliquables même après avoir trouvé la bonne réponse
                // pour que Clara puisse lire les phrases drôles des mauvaises réponses !
                Array.from(fsQuizInteraction.querySelectorAll('.quiz-option-btn')).forEach((b) => {
                    if (b !== btn && !b.dataset.correctClicked) {
                        b.classList.remove('selected-wrong');
                    }
                });

                if (opt.feedback) {
                    fsQuizFeedback.hidden = false;
                    fsQuizFeedback.textContent = opt.feedback;
                } else {
                    fsQuizFeedback.hidden = true;
                    fsQuizFeedback.textContent = '';
                }

                if (opt.isCorrect) {
                    btn.classList.remove('selected-wrong');
                    btn.classList.add('selected-correct');
                    btn.dataset.correctClicked = 'true';
                    fsQuizFeedback.className = 'fs-quiz-feedback is-correct';
                    hasUnlockedNext = true;
                    fsQuizNextBtn.hidden = false;
                } else {
                    btn.classList.add('selected-wrong');
                    fsQuizFeedback.className = 'fs-quiz-feedback is-wrong';
                    if (hasUnlockedNext) {
                        fsQuizNextBtn.hidden = false;
                    }
                }
            });

            fsQuizInteraction.appendChild(btn);
        });
    }

    function renderScaleQuestion(q, qTitle, quizTitle) {
        let hasUnlockedNext = false;
        const values = Array.isArray(q.scaleValues) && q.scaleValues.length
            ? q.scaleValues
            : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
        const feedbackMap = q.feedbackByValue || {};

        const gridEl = document.createElement('div');
        gridEl.className = 'quiz-scale-grid';

        values.forEach((val) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'quiz-scale-btn';
            btn.textContent = String(val);
            btn.setAttribute('aria-label', `${val} sur 10`);

            btn.addEventListener('click', () => {
                saveAndSyncQuizAnswer(q.id, qTitle, `${val}/10`, quizTitle);

                Array.from(gridEl.querySelectorAll('.quiz-scale-btn')).forEach((b) => {
                    if (b !== btn && !b.dataset.correctClicked) {
                        b.classList.remove('selected-wrong');
                    }
                });

                if (val === q.correctValue) {
                    btn.classList.remove('selected-wrong');
                    btn.classList.add('selected-correct');
                    btn.dataset.correctClicked = 'true';
                    fsQuizFeedback.hidden = true;
                    fsQuizFeedback.textContent = '';
                    hasUnlockedNext = true;
                    fsQuizNextBtn.hidden = false;

                    const nextLabel = currentIndex === questions.length - 1
                        ? 'Voir la surprise finale'
                        : 'Passer à la question suivante';
                    openScreamerOverlay(q.screamerText || '', nextLabel);
                } else {
                    btn.classList.add('selected-wrong');
                    const feedbackText = feedbackMap[val] || '';
                    if (feedbackText) {
                        fsQuizFeedback.hidden = false;
                        fsQuizFeedback.className = 'fs-quiz-feedback is-wrong';
                        fsQuizFeedback.textContent = feedbackText;
                    } else {
                        fsQuizFeedback.hidden = true;
                        fsQuizFeedback.textContent = '';
                    }
                    if (hasUnlockedNext) {
                        fsQuizNextBtn.hidden = false;
                    }
                }
            });

            gridEl.appendChild(btn);
        });

        fsQuizInteraction.appendChild(gridEl);
    }

    function launchBarkPhotoSequence(q) {
        removePhotoSequenceOverlay();

        const seqEl = document.createElement('div');
        seqEl.className = 'quiz-photo-sequence-overlay';
        seqEl.setAttribute('role', 'dialog');
        seqEl.setAttribute('aria-modal', 'true');
        seqEl.setAttribute('aria-label', 'Surprise photo');

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'quiz-photo-sequence-close-btn';
        closeBtn.setAttribute('aria-label', 'Fermer');
        closeBtn.innerHTML = '&times;';
        closeBtn.addEventListener('click', () => {
            goToNextStep();
        });

        const imgEl = document.createElement('img');
        imgEl.className = 'quiz-photo-sequence-img';
        imgEl.src = q.firstImage;
        imgEl.alt = q.firstCaption || 'Photo surprise';
        imgEl.decoding = 'async';

        const captionEl = document.createElement('p');
        captionEl.className = 'quiz-photo-sequence-caption';
        captionEl.textContent = q.firstCaption || "c'esssst bien merci";

        seqEl.appendChild(imgEl);
        seqEl.appendChild(captionEl);
        seqEl.appendChild(closeBtn);
        fsQuizOverlay.appendChild(seqEl);
        activePhotoSequenceEl = seqEl;

        const pauseMs = typeof q.photoPauseMs === 'number' ? q.photoPauseMs : 3500;

        const swapTimer = setTimeout(() => {
            if (activePhotoSequenceEl !== seqEl) return;
            imgEl.src = q.secondImage;
            imgEl.alt = q.secondCaption || 'bon toutou';
            captionEl.textContent = q.secondCaption || 'bon toutou 🐶';
            captionEl.classList.remove('is-pop');
            void captionEl.offsetWidth;
            captionEl.classList.add('is-pop');

            const endTimer = setTimeout(() => {
                if (activePhotoSequenceEl !== seqEl) return;
                goToNextStep();
            }, pauseMs);
            photoSequenceTimers.push(endTimer);
        }, pauseMs);

        photoSequenceTimers.push(swapTimer);
    }

    function renderDodgeQuestion(q, qTitle, quizTitle) {
        // Précharge les deux photos dès l'affichage de la question 6
        if (q.firstImage) {
            const preload1 = new Image();
            preload1.src = q.firstImage;
        }
        if (q.secondImage) {
            const preload2 = new Image();
            preload2.src = q.secondImage;
        }

        const DODGE_POSITIONS = [
            { xPct: 26, yPct: 22, scale: 0.78 },
            { xPct: 74, yPct: 72, scale: 0.62 },
            { xPct: 74, yPct: 24, scale: 0.48 },
            { xPct: 24, yPct: 76, scale: 0.38 }
        ];
        const maxDodges = typeof q.shrinkStepsBeforeReveal === 'number'
            ? Math.min(q.shrinkStepsBeforeReveal, DODGE_POSITIONS.length)
            : DODGE_POSITIONS.length;

        const arenaEl = document.createElement('div');
        arenaEl.className = 'quiz-dodge-arena';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-sober quiz-dodge-btn';
        btn.textContent = q.buttonLabel || 'Passer à la suite';

        let dodgeCount = 0;

        btn.addEventListener('click', () => {
            if (dodgeCount < maxDodges) {
                if (dodgeCount === 0 && q.teaseQuestion) {
                    fsQuizQuestion.textContent = q.teaseQuestion;
                }
                const step = DODGE_POSITIONS[dodgeCount];
                dodgeCount++;
                arenaEl.classList.add('is-active');
                btn.classList.add('is-dodging');
                btn.style.left = `${step.xPct}%`;
                btn.style.top = `${step.yPct}%`;
                btn.style.transform = `translate(-50%, -50%) scale(${step.scale})`;
                btn.dataset.dodgeStep = String(dodgeCount);
                return;
            }

            saveAndSyncQuizAnswer(q.id, qTitle, "A aboyé jusqu'au bout 🐶", quizTitle);
            launchBarkPhotoSequence(q);
        });

        arenaEl.appendChild(btn);
        fsQuizInteraction.appendChild(arenaEl);
    }

    function renderCurrentQuestion() {
        removeScreamerOverlay();
        removePhotoSequenceOverlay();
        const q = questions[currentIndex];
        const qTitle = q.shortTitle || `Question ${currentIndex + 1}`;
        const quizTitle = item.gameTitle || `Jour ${item.day}`;

        fsQuizStepLabel.textContent = `Question ${currentIndex + 1} / ${questions.length}`;
        fsQuizKicker.textContent = item.gameTitle || DEFAULT_QUIZ_KICKER;
        fsQuizQuestion.textContent = q.question;
        fsQuizInteraction.innerHTML = '';
        fsQuizFeedback.hidden = true;
        fsQuizFeedback.textContent = '';
        fsQuizFeedback.className = 'fs-quiz-feedback';
        fsQuizNextBtn.hidden = true;
        fsQuizNextBtn.textContent = (currentIndex === questions.length - 1)
            ? 'Voir la surprise finale'
            : 'Passer à la question suivante';

        renderDots(false);

        if (q.type === 'text') {
            renderTextQuestion(q, qTitle, quizTitle);
        } else if (q.type === 'choice') {
            renderChoiceQuestion(q, qTitle, quizTitle);
        } else if (q.type === 'scale') {
            renderScaleQuestion(q, qTitle, quizTitle);
        } else if (q.type === 'dodge') {
            renderDodgeQuestion(q, qTitle, quizTitle);
        }
    }

    fsQuizNextBtn.onclick = goToNextStep;

    renderCurrentQuestion();
}
