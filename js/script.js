import {
    data,
    loadApi,
    createQuestionApi,
    bulkCreateQuestionsApi,
    deleteQuestionApi
} from "./getData.js";

/* ==========================================================================
1. SISTEMA DE SONIDO SINTETIZADO (WEB AUDIO API - SIN ARCHIVOS EXTERNOS)
   ========================================================================== */
let audioCtx = null;
let soundEnabled = true;

function initAudio() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    const icon = document.getElementById('sound-icon');
    if (icon) {
        icon.className = soundEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark text-rose-400';
    }
    showToast(soundEnabled ? 'Sonido activado' : 'Sonido silenciado', 'info');
}

function playTone(freq, type, duration, delay = 0, volume = 0.15) {
    if (!soundEnabled) return;
    try {
        initAudio();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime + delay);

        gain.gain.setValueAtTime(volume, audioCtx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(audioCtx.currentTime + delay);
        osc.stop(audioCtx.currentTime + delay + duration);
    } catch (e) {
        // Ignorar si el navegador bloquea audio antes de interacción
    }
}

const SFX = {
    correct: () => {
        playTone(523.25, 'triangle', 0.18, 0, 0.2);
        playTone(659.25, 'triangle', 0.18, 0.1, 0.2);
        playTone(783.99, 'triangle', 0.35, 0.2, 0.22);
    },
    wrong: () => {
        playTone(190, 'sawtooth', 0.25, 0, 0.18);
        playTone(145, 'sawtooth', 0.4, 0.18, 0.18);
    },
    stepUp: () => {
        const notes = [392, 440, 493.88, 523.25, 587.33, 659.25, 783.99];
        notes.forEach((n, idx) => playTone(n, 'sine', 0.16, idx * 0.07, 0.16));
    },
    tick: () => {
        playTone(880, 'sine', 0.05, 0, 0.06);
    },
    fanfare: () => {
        const melody = [
            { f: 523.25, d: 0.15, t: 0 },
            { f: 523.25, d: 0.15, t: 0.16 },
            { f: 523.25, d: 0.15, t: 0.32 },
            { f: 659.25, d: 0.45, t: 0.48 },
            { f: 587.33, d: 0.22, t: 0.96 },
            { f: 659.25, d: 0.22, t: 1.2 },
            { f: 783.99, d: 0.75, t: 1.44 }
        ];
        melody.forEach(m => playTone(m.f, 'triangle', m.d, m.t, 0.25));
    }
};

/* ==========================================================================
2. BANCO DESDE MONGODB Y ESTADO GLOBAL
   ========================================================================== */
const POINTS_PER_CORRECT = 5;
const QUESTION_READING_SECONDS = 10;

let STEP_CATEGORIES = {};
let mcBank = [];
let approxBank = [];
let usedMcIndices = new Set();
let usedApproxIndices = new Set();
let setupClasses = [];

let gameState = {
    active: false,
    players: [],
    currentStep: 8,
    roundNumber: 1,
    questionsPerPlayer: 2,
    timerSeconds: 20,
    mode: 'auto',
    turnQueue: [],
    turnIndex: 0,
    currentQuestion: null,
    questionAnswered: false,
    questionReady: false,
    tieCandidates: [],
    tieSpotsAvailable: 1,
    autoPromotedIds: [],
    currentApproxQ: null,
    pendingOutcome: null,
    finalists: [],
    finalRoundNum: 1,
    finalTurnPlayerIdx: 0,
    finalQuestionAnswered: false,
    finalQuestionReady: false,
    timerInterval: null,
    questionRevealInterval: null,
    timeLeft: 0
};

export function initGameApp() {
    if (!data) {
        showToast('No se pudo conectar con el backend. Verificá que el servidor esté activo.', 'error');
        return;
    }

    STEP_CATEGORIES = { ...(data.stepCategories || {}) };
    setupClasses = (data.classes || []).map(c => ({ ...c, defender: '' }));
    mcBank = structuredClone(data.multipleChoice || []);
    approxBank = structuredClone(data.approximations || []);

    usedMcIndices.clear();
    usedApproxIndices.clear();

    renderSetupClasses();
    updateBankSummary();
    populateCategorySelect();
}

/* ==========================================================================
3. CONFIGURACIÓN INICIAL DE LAS CLASES
   ========================================================================== */
function showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const colors = {
        info: 'bg-slate-900 border-cyan-400 text-cyan-200',
        success: 'bg-emerald-950 border-emerald-400 text-emerald-200',
        warning: 'bg-amber-950 border-amber-400 text-amber-200',
        error: 'bg-rose-950 border-rose-400 text-rose-200'
    };
    toast.className = `pointer-events-auto px-4 py-3 rounded-xl border shadow-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all duration-300 ${colors[type] || colors.info}`;
    toast.innerHTML = `<i class="fa-solid fa-circle-info"></i> <span>${escapeHtml(msg)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function clearAllDefenders() {
    setupClasses.forEach(c => {
        c.defender = '';
    });
    renderSetupClasses();
    showToast('Defensores limpiados (rotación libre)', 'info');
}

function updateSetupDefender(id, value) {
    const cls = setupClasses.find(c => c.id === id);
    if (cls) {
        cls.defender = value.trim();
    }
}

function renderSetupClasses() {
    const container = document.getElementById('setup-players-list');
    const countLabel = document.getElementById('player-count-label');
    if (countLabel) countLabel.textContent = setupClasses.length;
    renderSetupClassesSummary();
    if (!container) return;

    container.innerHTML = setupClasses.map((cls, idx) => `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 hover:border-cyan-500/40 transition">
            <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center font-black text-slate-950 text-sm shadow" style="background:${cls.color}">
                    ${idx + 1}
                </div>
                <div>
                    <p class="font-extrabold text-white text-sm sm:text-base">${escapeHtml(cls.name)}</p>
                    <p class="text-[11px] text-slate-400">Clase participante · ${POINTS_PER_CORRECT} pts por acierto</p>
                </div>
            </div>
            <div class="sm:w-64">
                <input type="text" value="${escapeHtml(cls.defender)}" maxlength="28"
                    placeholder="Defiende esta ronda (opcional)..."
                    oninput="updateSetupDefender('${cls.id}', this.value)"
                    class="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 outline-none">
            </div>
        </div>
    `).join('');
}

function renderSetupClassesSummary() {
    const summary = document.getElementById('setup-classes-summary');
    if (!summary) return;

    summary.textContent = '';
    if (setupClasses.length === 0) {
        summary.textContent = 'No hay clases configuradas.';
        return;
    }

    const isSingleClass = setupClasses.length === 1;
    summary.appendChild(document.createTextNode(
        `${isSingleClass ? 'Compite' : 'Compiten'} ${setupClasses.length} ${isSingleClass ? 'clase' : 'clases'} (`
    ));

    setupClasses.forEach((cls, idx) => {
        if (idx > 0) {
            summary.appendChild(document.createTextNode(
                idx === setupClasses.length - 1 ? ' y ' : ', '
            ));
        }

        const name = document.createElement('strong');
        name.textContent = cls.name;
        name.style.color = cls.color;
        summary.appendChild(name);
    });

    summary.appendChild(document.createTextNode(').'));
}

function getDefenderText(player) {
    return player.defender && player.defender.trim()
        ? player.defender.trim()
        : 'Rotación libre';
}

function updateConfigPreview() {
    const qVal = document.getElementById('cfg-q-per-step').value;
    document.getElementById('cfg-q-per-step-val').textContent = `${qVal} ${qVal == 1 ? 'pregunta' : 'preguntas'}`;

    const tVal = document.getElementById('cfg-timer').value;
    document.getElementById('cfg-timer-val').textContent = tVal == 0 ? 'Sin límite' : `${tVal} segundos`;
}

function updateBankSummary() {
    const summary = document.getElementById('setup-bank-summary');
    if (summary) {
        summary.textContent = `${mcBank.length} Múltiple Opción + ${approxBank.length} Aproximación`;
    }
}

/* ==========================================================================
4. INICIO DEL JUEGO Y ESCALERA
   ========================================================================== */
function startGame() {
    if (!mcBank.length || !approxBank.length) {
        showToast('El banco de preguntas está vacío. Revisá data/bd.json.', 'error');
        return;
    }

    initAudio();
    stopConfetti();

    const qPerStep = parseInt(document.getElementById('cfg-q-per-step').value, 10);
    const timerSec = parseInt(document.getElementById('cfg-timer').value, 10);
    const mode = document.getElementById('cfg-mode').value;
    const initialStep = 8;

    gameState = {
        active: true,
        players: setupClasses.map(c => {
            const accumulatedPoints = Number(c.puntAcumulado);
            return {
                id: c.id,
                name: c.name,
                color: c.color,
                defender: c.defender || '',
                accumulatedPoints: Number.isFinite(accumulatedPoints) ? accumulatedPoints : 0,
                step: initialStep,
                points: 0,
                eliminated: false,
                eliminatedAtStep: null,
                stepScore: 0,
                lastMove: 'inicio',
                finalLights: []
            };
        }),
        currentStep: initialStep,
        roundNumber: 1,
        questionsPerPlayer: qPerStep,
        timerSeconds: timerSec,
        mode: mode,
        turnQueue: [],
        turnIndex: 0,
        currentQuestion: null,
        questionAnswered: false,
        questionReady: false,
        tieCandidates: [],
        tieSpotsAvailable: 1,
        autoPromotedIds: [],
        currentApproxQ: null,
        pendingOutcome: null,
        finalists: [],
        finalRoundNum: 1,
        finalTurnPlayerIdx: 0,
        finalQuestionAnswered: false,
        finalQuestionReady: false,
        timerInterval: null,
        questionRevealInterval: null,
        timeLeft: 0
    };

    document.getElementById('screen-setup').classList.add('hidden');
    document.getElementById('screen-winner').classList.add('hidden');
    document.getElementById('screen-game').classList.remove('hidden');
    document.getElementById('header-status-badge').classList.remove('hidden');
    document.getElementById('btn-reset-game').classList.remove('hidden');

    SFX.stepUp();
    startStepRound(initialStep);
}

function renderStaircase() {
    const container = document.getElementById('staircase-visual');
    const alivePlayers = gameState.players.filter(p => !p.eliminated);
    document.getElementById('alive-players-badge').textContent = `${alivePlayers.length} ${alivePlayers.length === 1 ? 'clase' : 'clases'} en juego`;

    let html = '';
    for (let step = 1; step <= 8; step++) {
        const playersHere = alivePlayers.filter(p => p.step === step);
        const isCurrent = gameState.currentStep === step;
        const isFinal = step === 1;
        const isDecisiveZone = step <= 2;

        let stepClass = 'bg-slate-950/80 border border-slate-800';
        if (isCurrent && isFinal) stepClass = 'step-final';
        else if (isCurrent) stepClass = 'step-active';
        else if (isDecisiveZone) stepClass = 'bg-amber-950/20 border border-amber-500/30';

        const stepTitle = isFinal ? 'ESCALÓN 1 · FINAL' : `ESCALÓN ${step}`;
        const catName = STEP_CATEGORIES[step] || '';

        html += `
        <div class="step-bar rounded-xl p-2.5 ${stepClass}">
            <div class="flex items-center justify-between gap-2 mb-1">
                <div class="flex items-center gap-2">
                    <span class="w-6 h-6 rounded-lg flex items-center justify-center font-orbitron font-black text-xs ${isFinal ? 'bg-amber-400 text-slate-950' : (isCurrent ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300')}">
                        ${step}
                    </span>
                    <span class="font-orbitron font-bold text-xs tracking-wide ${isFinal ? 'text-amber-300' : (isCurrent ? 'text-white' : 'text-slate-400')}">
                        ${stepTitle}
                    </span>
                </div>
                <span class="text-[10px] text-slate-400 truncate max-w-[110px]">${escapeHtml(catName)}</span>
            </div>

            <div class="flex flex-wrap gap-1.5 min-h-[24px] items-center pl-8">
                ${playersHere.length > 0 ? playersHere.map(p => `
                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold text-slate-950 shadow-sm" style="background:${p.color}">
                        <i class="fa-solid fa-users text-[9px]"></i> ${escapeHtml(p.name)} · ${p.points} pts${p.defender ? ` (${escapeHtml(p.defender)})` : ''}
                    </span>
                `).join('') : `<span class="text-[10px] text-slate-600 italic">—</span>`}
            </div>
        </div>`;
    }

    container.innerHTML = html;

    const eliminated = gameState.players.filter(p => p.eliminated);
    const elimBox = document.getElementById('eliminated-box');
    const elimList = document.getElementById('eliminated-list');
    if (eliminated.length > 0) {
        elimBox.classList.remove('hidden');
        elimList.innerHTML = eliminated.map(p => `
            <span class="px-2 py-0.5 rounded-md bg-slate-950 border border-rose-500/30 text-slate-400 text-[11px] line-through">
                ${escapeHtml(p.name)} (${p.points} pts · Esc. ${p.eliminatedAtStep})
            </span>
        `).join('');
    } else {
        elimBox.classList.add('hidden');
    }
}

/* ==========================================================================
5. DINÁMICA DE RONDA POR ESCALÓN
   ========================================================================== */
function startStepRound(step) {
    gameState.currentStep = step;
    const activePlayers = gameState.players.filter(p => !p.eliminated);
    activePlayers.forEach(p => {
        p.stepScore = 0;
    });

    gameState.turnQueue = [];
    for (let r = 0; r < gameState.questionsPerPlayer; r++) {
        activePlayers.forEach(p => gameState.turnQueue.push(p.id));
    }
    gameState.turnIndex = 0;

    hideAllSubViews();
    document.getElementById('view-step-round').classList.remove('hidden');

    const isCutRound = step <= 2 && activePlayers.length > 2;
    const category = STEP_CATEGORIES[step] || "Cultura General";

    document.getElementById('header-status-text').textContent = `Ronda ${gameState.roundNumber} · ${category}`;
    document.getElementById('round-step-badge').textContent = `Ronda ${gameState.roundNumber} · Ref. Esc. ${step}`;
    document.getElementById('round-category-badge').textContent = `Categoría según escalón de cada clase`;
    document.getElementById('round-instruction').innerHTML = isCutRound
        ? `Corte de finalistas (Escalón 2): <strong class="text-cyan-300">${activePlayers.length}</strong> clases en juego. Cada acierto suma <strong class="text-amber-300">+${POINTS_PER_CORRECT} pts</strong>; las <strong class="text-emerald-400">2 mejores</strong> pasan a la Gran Final.`
        : `Cada acierto suma <strong class="text-amber-300">+${POINTS_PER_CORRECT} pts</strong> (error = 0 pts) y sube 1 escalón. Si no acertás ninguna pregunta, sumás 0 puntos y te quedás en el mismo escalón.`;

    renderStaircase();
    renderStepScoreboard();
    loadCurrentTurnQuestion();
}

function getNextMCQuestion(preferredCategory) {
    let candidates = mcBank
        .map((q, idx) => ({ q, idx }))
        .filter(item => !usedMcIndices.has(item.idx) && item.q.cat.toLowerCase() === preferredCategory.toLowerCase());

    if (candidates.length === 0) {
        candidates = mcBank
            .map((q, idx) => ({ q, idx }))
            .filter(item => !usedMcIndices.has(item.idx));
    }

    if (candidates.length === 0) {
        usedMcIndices.clear();
        candidates = mcBank.map((q, idx) => ({ q, idx }));
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    usedMcIndices.add(chosen.idx);

    const indexedOpts = chosen.q.opts.map((text, i) => ({
        text,
        isCorrect: i === chosen.q.ans
    }));
    for (let i = indexedOpts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indexedOpts[i], indexedOpts[j]] = [indexedOpts[j], indexedOpts[i]];
    }

    return {
        cat: chosen.q.cat,
        q: chosen.q.q,
        shuffledOpts: indexedOpts.map(o => o.text),
        correctIndex: indexedOpts.findIndex(o => o.isCorrect)
    };
}

function loadCurrentTurnQuestion() {
    clearTimer();
    gameState.questionAnswered = false;
    gameState.questionReady = false;

    const currentPlayerId = gameState.turnQueue[gameState.turnIndex];
    const player = gameState.players.find(p => p.id === currentPlayerId);
    // Siempre usa la categoría asignada al escalón actual de la clase que responde
    const playerStepCategory = STEP_CATEGORIES[player.step] || "Cultura General";

    gameState.currentQuestion = getNextMCQuestion(playerStepCategory);

    document.getElementById('round-category-badge').textContent = `Categoría (Esc. ${player.step}): ${gameState.currentQuestion.cat}`;

    const avatar = document.getElementById('current-player-avatar');
    avatar.style.background = player.color;
    avatar.textContent = player.name.charAt(0).toUpperCase();
    document.getElementById('current-player-name').textContent = `${player.name} (Esc. ${player.step} · ${player.points} pts)`;
    document.getElementById('current-defender-label').textContent = `Defiende: ${getDefenderText(player)}`;

    document.getElementById('question-counter-label').textContent =
        `Pregunta ${gameState.turnIndex + 1} de ${gameState.turnQueue.length} de la ronda`;
    document.getElementById('question-text').textContent = gameState.currentQuestion.q;

    const optionsGrid = document.getElementById('options-grid');
    const letters = ['A', 'B', 'C', 'D'];

    const optionsHtml = gameState.currentQuestion.shuffledOpts.map((optText, idx) => `
        <button id="opt-btn-${idx}" onclick="selectOption(${idx})"
            class="option-btn text-left p-4 rounded-xl bg-slate-950/90 hover:bg-indigo-950/80 border border-slate-700 hover:border-cyan-400 transition flex items-center gap-3 group active:scale-[0.99]">
            <span class="w-8 h-8 rounded-lg bg-slate-800 group-hover:bg-cyan-400 group-hover:text-slate-950 font-orbitron font-bold text-sm flex items-center justify-center text-cyan-300 transition flex-shrink-0">
                ${letters[idx]}
            </span>
            <span class="font-semibold text-sm sm:text-base text-slate-100">${escapeHtml(optText)}</span>
        </button>
    `).join('');
    optionsGrid.innerHTML = optionsHtml;
    optionsGrid.classList.add('invisible');
    const hostControlsBar = document.getElementById('host-controls-bar');
    hostControlsBar.classList.add('invisible');
    document.getElementById('question-reading-status').classList.remove('hidden');

    document.getElementById('btn-next-turn').classList.add('hidden');
    document.getElementById('btn-reveal-answer').disabled = true;
    document.getElementById('btn-manual-correct').disabled = true;
    document.getElementById('btn-manual-wrong').disabled = true;

    startQuestionReadingCountdown('timer-wrapper', 'timer-label', 'timer-text', 'timer-bar', () => {
        optionsGrid.classList.remove('invisible');
        hostControlsBar.classList.remove('invisible');
        document.getElementById('question-reading-status').classList.add('hidden');
        gameState.questionReady = true;
        document.getElementById('btn-reveal-answer').disabled = false;
        document.getElementById('btn-manual-correct').disabled = false;
        document.getElementById('btn-manual-wrong').disabled = false;

        if (gameState.timerSeconds > 0) {
            document.getElementById('timer-label').textContent = 'Tiempo restante';
            startTimer(gameState.timerSeconds, 'timer-bar', 'timer-text', () => {
                showToast('¡Se acabó el tiempo!', 'warning');
                revealCurrentAnswer();
            });
        } else {
            document.getElementById('timer-wrapper').classList.add('hidden');
        }
    });
}

function skipQuestion() {
    if (gameState.questionAnswered) return;
    loadCurrentTurnQuestion();
    showToast('Pregunta cambiada', 'info');
}

function selectOption(idx) {
    if (gameState.questionAnswered || !gameState.questionReady) return;
    if (gameState.mode === 'host') {
        document.querySelectorAll('.option-btn').forEach(b => b.classList.remove('ring-2', 'ring-amber-400'));
        document.getElementById(`opt-btn-${idx}`).classList.add('ring-2', 'ring-amber-400');
        return;
    }
    const isCorrect = idx === gameState.currentQuestion.correctIndex;
    highlightOptionsResult(idx);
    handleAnswer(isCorrect);
}

function revealCurrentAnswer() {
    if (!gameState.questionReady) return;
    highlightOptionsResult(-1);
}

function highlightOptionsResult(selectedIndex) {
    const correctIdx = gameState.currentQuestion.correctIndex;
    for (let i = 0; i < 4; i++) {
        const btn = document.getElementById(`opt-btn-${i}`);
        if (!btn) continue;
        btn.classList.remove('hover:bg-indigo-950/80', 'hover:border-cyan-400');
        if (i === correctIdx) {
            btn.classList.add('!bg-emerald-950/90', '!border-emerald-400', 'ring-2', 'ring-emerald-400/60');
        } else if (i === selectedIndex) {
            btn.classList.add('!bg-rose-950/90', '!border-rose-500', 'ring-2', 'ring-rose-500/60');
        } else {
            btn.classList.add('opacity-50');
        }
    }
}

function handleAnswer(isCorrect) {
    if (gameState.questionAnswered || !gameState.questionReady) return;
    gameState.questionAnswered = true;
    clearTimer();

    highlightOptionsResult(isCorrect ? gameState.currentQuestion.correctIndex : -1);

    const currentPlayerId = gameState.turnQueue[gameState.turnIndex];
    const player = gameState.players.find(p => p.id === currentPlayerId);

    if (isCorrect) {
        player.stepScore += 1;
        player.points += POINTS_PER_CORRECT;
        SFX.correct();
        showToast(`¡Correcto para ${player.name}! (+${POINTS_PER_CORRECT} pts · Total: ${player.points} pts)`, 'success');
    } else {
        SFX.wrong();
        showToast(`Incorrecto para ${player.name} (0 pts · Total: ${player.points} pts)`, 'error');
    }

    renderStaircase();
    renderStepScoreboard();

    document.getElementById('btn-manual-correct').disabled = true;
    document.getElementById('btn-manual-wrong').disabled = true;
    document.getElementById('btn-next-turn').classList.remove('hidden');
}

function updateLiveDefender(playerId, value) {
    const player = gameState.players.find(p => p.id === playerId);
    if (!player) return;
    player.defender = value.trim();
    const currentId = gameState.turnQueue[gameState.turnIndex];
    if (player.id === currentId) {
        document.getElementById('current-defender-label').textContent = `Defiende: ${getDefenderText(player)}`;
    }
    renderStaircase();
}

function renderStepScoreboard() {
    const board = document.getElementById('step-scoreboard');
    const activePlayers = gameState.players.filter(p => !p.eliminated);
    const currentId = gameState.turnQueue[gameState.turnIndex];

    board.innerHTML = activePlayers.map(p => {
        const isTurn = p.id === currentId && !gameState.questionAnswered;
        const catLabel = STEP_CATEGORIES[p.step] || 'Cultura General';
        return `
        <div class="px-3 py-2.5 rounded-xl border ${isTurn ? 'bg-indigo-950 border-amber-400' : 'bg-slate-900 border-slate-800'} space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${p.color}"></span>
                    <span class="text-xs font-extrabold text-slate-100 truncate">${escapeHtml(p.name)} <span class="text-cyan-400">(Esc.${p.step})</span></span>
                </div>
                <div class="flex items-center gap-2 flex-shrink-0">
                    <span class="text-[11px] font-bold text-slate-400">${p.stepScore} ac.</span>
                    <span class="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 font-orbitron font-black text-xs text-amber-300">${p.points} pts</span>
                </div>
            </div>
            <p class="text-[10px] text-slate-400 truncate">Tema Esc. ${p.step}: <span class="text-cyan-200 font-semibold">${escapeHtml(catLabel)}</span></p>
            <input type="text" value="${escapeHtml(p.defender)}" maxlength="28"
                placeholder="Quién defiende ahora..."
                oninput="updateLiveDefender('${p.id}', this.value)"
                class="w-full bg-slate-950/90 border border-slate-800 focus:border-cyan-400 rounded-lg px-2 py-1 text-[11px] text-cyan-200 placeholder-slate-500 outline-none">
        </div>`;
    }).join('');
}

function nextTurnOrEvaluate() {
    gameState.turnIndex += 1;
    if (gameState.turnIndex < gameState.turnQueue.length) {
        loadCurrentTurnQuestion();
        renderStepScoreboard();
    } else {
        evaluateStepResults();
    }
}

/* ==========================================================================
6. EVALUACIÓN DE RONDA, MOVIMIENTO INDIVIDUAL Y CORTE EN ESCALÓN 2
   ========================================================================== */
function evaluateStepResults() {
    const activePlayers = gameState.players.filter(p => !p.eliminated);
    const leaderStep = Math.min(...activePlayers.map(p => p.step));

    // Al llegar o pasar por el Escalón 2 con más de 2 clases activas se define el corte de finalistas.
    const isFinalistsCutRound = leaderStep <= 2 && activePlayers.length > 2;

    if (!isFinalistsCutRound) {
        const movedPlayers = activePlayers.map(p => {
            const prevStep = p.step;

            if (p.stepScore > 0) {
                p.step = Math.max(1, p.step - 1);
                p.lastMove = `Subió a Esc. ${p.step}`;
            } else {
                p.step = prevStep;
                p.lastMove = `Se quedó en Esc. ${p.step}`;
            }
            return p;
        });

        const ordered = [...movedPlayers].sort((a, b) => (b.points - a.points) || (a.step - b.step));
        applyStepOutcome(ordered, []);
        return;
    }

    // Corte en Escalón 2: pasan las 2 clases mejor posicionadas (menor escalón, luego mayor puntaje)
    const sorted = [...activePlayers].sort((a, b) => (a.step - b.step) || (b.stepScore - a.stepScore) || (b.points - a.points));
    const spotsToPromote = 2;

    const cutoffPlayer = sorted[spotsToPromote - 1];
    const nextPlayer = sorted[spotsToPromote];

    const sameTier = cutoffPlayer.step === nextPlayer.step && cutoffPlayer.stepScore === nextPlayer.stepScore;

    if (!sameTier) {
        const promoted = sorted.slice(0, spotsToPromote);
        const eliminated = sorted.slice(spotsToPromote);
        applyStepOutcome(promoted, eliminated);
    } else {
        const tieTierStep = cutoffPlayer.step;
        const tieTierScore = cutoffPlayer.stepScore;
        const guaranteedPromoted = sorted.filter(p => (p.step < tieTierStep) || (p.step === tieTierStep && p.stepScore > tieTierScore));
        const tiedPlayers = sorted.filter(p => p.step === tieTierStep && p.stepScore === tieTierScore);
        const remainingSpots = Math.max(0, spotsToPromote - guaranteedPromoted.length);

        startTiebreaker(guaranteedPromoted, tiedPlayers, remainingSpots);
    }
}

function startTiebreaker(guaranteedPromoted, tiedPlayers, spotsAvailable) {
    gameState.autoPromotedIds = guaranteedPromoted.map(p => p.id);
    gameState.tieCandidates = tiedPlayers;
    gameState.tieSpotsAvailable = spotsAvailable;

    let candidates = approxBank
        .map((q, idx) => ({ q, idx }))
        .filter(item => !usedApproxIndices.has(item.idx));
    if (candidates.length === 0) {
        usedApproxIndices.clear();
        candidates = approxBank.map((q, idx) => ({ q, idx }));
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    usedApproxIndices.add(chosen.idx);
    gameState.currentApproxQ = chosen.q;

    hideAllSubViews();
    document.getElementById('view-tiebreaker').classList.remove('hidden');

    document.getElementById('tiebreaker-spots-info').innerHTML =
        `Empataron con <strong class="text-amber-300">${tiedPlayers[0].stepScore} aciertos</strong> en Escalón ${tiedPlayers[0].step}. Definen <strong class="text-emerald-400">${spotsAvailable}</strong> cupo(s) para la Final entre estas ${tiedPlayers.length} clases.`;

    document.getElementById('approx-question-text').textContent = chosen.q.q;
    document.getElementById('approx-exact-reveal').classList.add('hidden');
    document.getElementById('btn-resolve-approx').classList.remove('hidden');
    document.getElementById('btn-continue-after-approx').classList.add('hidden');

    const inputsContainer = document.getElementById('approx-players-inputs');
    inputsContainer.innerHTML = tiedPlayers.map(p => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                    <span class="w-4 h-4 rounded-full" style="background:${p.color}"></span>
                    <span class="font-bold text-white">${escapeHtml(p.name)}</span>
                </div>
                <span id="approx-diff-${p.id}" class="text-xs font-bold"></span>
            </div>
            <p class="text-[11px] text-cyan-300">Defiende: ${escapeHtml(getDefenderText(p))} · ${p.points} pts</p>
            <input type="number" step="any" id="approx-input-${p.id}" placeholder="Ingresá un número..."
                class="w-full bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-lg font-orbitron font-bold text-amber-300 outline-none">
        </div>
    `).join('');
}

function resolveTiebreaker() {
    const exact = gameState.currentApproxQ.ans;
    const results = [];

    for (const p of gameState.tieCandidates) {
        const inputEl = document.getElementById(`approx-input-${p.id}`);
        const val = parseFloat(inputEl.value);
        if (isNaN(val)) {
            showToast(`Ingresá un número válido para ${p.name}.`, 'warning');
            inputEl.focus();
            return;
        }
        const diff = Math.abs(val - exact);
        results.push({ player: p, guess: val, diff: diff });
    }

    results.sort((a, b) => a.diff - b.diff);

    document.getElementById('approx-exact-value').textContent = exact.toLocaleString('es-AR');
    document.getElementById('approx-exact-unit').textContent = gameState.currentApproxQ.unit || '';
    document.getElementById('approx-exact-reveal').classList.remove('hidden');

    const promotedFromTie = results.slice(0, gameState.tieSpotsAvailable).map(r => r.player);
    const nonPromotedFromTie = results.slice(gameState.tieSpotsAvailable).map(r => r.player);

    results.forEach((r, index) => {
        const diffLabel = document.getElementById(`approx-diff-${r.player.id}`);
        const inputEl = document.getElementById(`approx-input-${r.player.id}`);
        inputEl.disabled = true;
        const isSaved = index < gameState.tieSpotsAvailable;

        diffLabel.textContent = `Dif: ${Number(r.diff.toFixed(2)).toLocaleString('es-AR')} ${isSaved ? '· ¡A LA FINAL!' : '· QUEDA FUERA'}`;
        diffLabel.className = `text-xs font-extrabold ${isSaved ? 'text-emerald-400' : 'text-rose-400'}`;
        inputEl.parentElement.classList.add(isSaved ? 'border-emerald-500' : 'border-rose-500');
    });

    SFX.stepUp();

    const autoPromotedPlayers = gameState.players.filter(p => gameState.autoPromotedIds.includes(p.id));
    gameState.pendingOutcome = {
        promoted: [...autoPromotedPlayers, ...promotedFromTie],
        eliminated: nonPromotedFromTie
    };

    document.getElementById('btn-resolve-approx').classList.add('hidden');
    document.getElementById('btn-continue-after-approx').classList.remove('hidden');
}

function finishStepTransition() {
    if (gameState.pendingOutcome) {
        applyStepOutcome(gameState.pendingOutcome.promoted, gameState.pendingOutcome.eliminated);
        gameState.pendingOutcome = null;
    }
}

function renderRoundStandingsHighlight() {
    const container = document.getElementById('summary-standings-list');
    if (!container) return;

    const ranked = [...gameState.players].sort((a, b) => {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        return (b.points - a.points) || (a.step - b.step);
    });

    const medals = ['1.º', '2.º', '3.º'];

    container.innerHTML = ranked.map((p, idx) => {
        const posLabel = medals[idx] || `${idx + 1}.º`;
        const isLeader = idx === 0 && !p.eliminated;
        return `
        <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${isLeader ? 'bg-amber-950/35 border-amber-400/70' : 'bg-slate-900/90 border-slate-800'} ${p.eliminated ? 'opacity-65' : ''}">
            <div class="flex items-center gap-2.5 min-w-0">
                <span class="font-orbitron font-black text-xs px-2 py-0.5 rounded bg-slate-950 text-amber-300 border border-amber-400/30">${posLabel}</span>
                <span class="w-3 h-3 rounded-full flex-shrink-0" style="background:${p.color}"></span>
                <div class="truncate">
                    <span class="font-extrabold text-sm text-white">${escapeHtml(p.name)}</span>
                    <span class="text-[11px] text-slate-400 ml-2">${p.eliminated ? `Eliminada (Esc. ${p.eliminatedAtStep})` : `Esc. ${p.step} · ${escapeHtml(p.lastMove || '')}`}</span>
                </div>
            </div>
            <div class="text-right flex-shrink-0">
                <span class="font-orbitron font-black text-base text-amber-300">${p.points} pts</span>
                <span class="block text-[10px] text-cyan-300">+${p.stepScore * POINTS_PER_CORRECT} pts en ronda</span>
            </div>
        </div>`;
    }).join('');
}

function applyStepOutcome(promotedPlayers, eliminatedList) {
    const elimArray = Array.isArray(eliminatedList) ? eliminatedList : (eliminatedList ? [eliminatedList] : []);

    elimArray.forEach(elimPlayer => {
        elimPlayer.eliminated = true;
        elimPlayer.eliminatedAtStep = elimPlayer.step;
    });

    if (elimArray.length > 0) {
        promotedPlayers.forEach(p => {
            p.step = 1;
            p.lastMove = `Clasificó a la Final (Esc. 1)`;
        });
    }

    const aliveNow = gameState.players.filter(p => !p.eliminated);
    const bestStepNow = aliveNow.length ? Math.min(...aliveNow.map(p => p.step)) : 1;
    gameState.currentStep = bestStepNow;

    SFX.stepUp();
    renderStaircase();

    hideAllSubViews();
    document.getElementById('view-step-summary').classList.remove('hidden');

    if (elimArray.length === 0) {
        document.getElementById('summary-title').textContent =
            `Fin de la Ronda ${gameState.roundNumber} · Puntajes y Posiciones`;
    } else {
        document.getElementById('summary-title').textContent =
            '¡Tenemos a las 2 Clases Finalistas para el Escalón 1!';
    }

    renderRoundStandingsHighlight();

    document.getElementById('summary-promoted-list').innerHTML = promotedPlayers.map(p => `
        <div class="flex items-center justify-between bg-slate-950/80 px-3 py-2 rounded-xl border border-emerald-500/30">
            <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full" style="background:${p.color}"></span>
                <span class="font-bold text-white text-sm">${escapeHtml(p.name)}</span>
            </div>
            <span class="text-xs font-bold text-emerald-300">${escapeHtml(p.lastMove || `Esc. ${p.step}`)} · ${p.points} pts</span>
        </div>
    `).join('');

    const elimBox = document.getElementById('summary-eliminated-list');
    if (elimArray.length > 0) {
        elimBox.innerHTML = elimArray.map(elimPlayer => `
            <div class="flex items-center justify-between bg-slate-950/80 px-3 py-3 rounded-xl border border-rose-500/40">
                <div class="flex items-center gap-2">
                    <span class="w-3 h-3 rounded-full" style="background:${elimPlayer.color}"></span>
                    <span class="font-bold text-rose-200 text-sm">${escapeHtml(elimPlayer.name)}</span>
                </div>
                <span class="text-xs font-bold text-rose-400">Queda afuera en Escalón 2 (${elimPlayer.points} pts)</span>
            </div>
        `).join('') + `<p class="text-xs text-slate-400 pt-1">¡Gracias por participar en Los 8 Escalones!</p>`;
    } else {
        elimBox.innerHTML = `<p class="text-xs text-slate-300">Sin eliminaciones: todas siguen en juego y en la próxima ronda se vuelve a preguntar.</p>`;
    }

    const defendersBox = document.getElementById('next-defenders-box');
    const defendersInputs = document.getElementById('next-defenders-inputs');
    if (promotedPlayers.length > 0) {
        defendersBox.classList.remove('hidden');
        defendersInputs.innerHTML = promotedPlayers.map(p => `
            <div class="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1">
                <label class="text-xs font-bold flex items-center gap-2" style="color:${p.color}">
                    <span>${escapeHtml(p.name)} (Esc. ${p.step} · ${p.points} pts)</span>
                </label>
                <input type="text" value="${escapeHtml(p.defender)}" maxlength="28"
                    placeholder="Rotar representante para la próxima ronda..."
                    oninput="updateNextRoundDefender('${p.id}', this.value)"
                    class="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none">
            </div>
        `).join('');
    } else {
        defendersBox.classList.add('hidden');
    }
}

function updateNextRoundDefender(playerId, value) {
    const player = gameState.players.find(p => p.id === playerId);
    if (player) {
        player.defender = value.trim();
        renderStaircase();
    }
}

function proceedToNextStep() {
    gameState.roundNumber += 1;

    const alive = gameState.players.filter(p => !p.eliminated);

    if (alive.length <= 2) {
        gameState.finalists = alive.slice(0, 2);
        startFinalDuel();
    } else {
        const bestStep = Math.min(...alive.map(p => p.step));
        startStepRound(bestStep);
    }
}

/* ==========================================================================
7. LA GRAN FINAL (ESCALÓN 1)
   ========================================================================== */
function startFinalDuel() {
    gameState.currentStep = 1;
    const finalists = gameState.finalists.length >= 2
        ? gameState.finalists
        : gameState.players.filter(p => !p.eliminated).slice(0, 2);

    finalists.forEach(p => {
        p.step = 1;
        p.finalLights = [];
    });

    gameState.finalists = finalists;
    gameState.finalRoundNum = 1;
    gameState.finalTurnPlayerIdx = 0;

    hideAllSubViews();
    document.getElementById('view-final-duel').classList.remove('hidden');
    document.getElementById('header-status-text').textContent = 'Escalón 1 · GRAN FINAL';

    for (let i = 0; i < 2; i++) {
        const input = document.getElementById(`finalist-def-input-${i}`);
        if (input && finalists[i]) {
            input.value = finalists[i].defender || '';
        }
    }

    renderStaircase();
    renderFinalBoard();
    loadFinalQuestion();
}

function updateFinalistDefender(idx, value) {
    const p = gameState.finalists[idx];
    if (!p) return;
    p.defender = value.trim();
    document.getElementById(`finalist-defender-${idx}`).textContent = `Defiende: ${getDefenderText(p)}`;
    renderStaircase();
}

function renderFinalBoard() {
    for (let i = 0; i < 2; i++) {
        const p = gameState.finalists[i];
        const isTurn = gameState.finalTurnPlayerIdx === i;
        const card = document.getElementById(`finalist-card-${i}`);

        card.className = `bg-slate-950/90 rounded-2xl p-4 border-2 transition-all space-y-3 ${isTurn ? 'border-amber-400 shadow-lg shadow-amber-500/20' : 'border-slate-800 opacity-85'}`;

        const av = document.getElementById(`finalist-avatar-${i}`);
        av.style.background = p.color;
        av.textContent = p.name.charAt(0).toUpperCase();

        document.getElementById(`finalist-name-${i}`).textContent = `${p.name} · ${p.points} pts`;
        document.getElementById(`finalist-defender-${i}`).textContent = `Defiende: ${getDefenderText(p)}`;
        const greens = p.finalLights.filter(Boolean).length;
        document.getElementById(`finalist-score-${i}`).textContent = greens;

        const totalBulbs = Math.max(5, p.finalLights.length + (isTurn && p.finalLights.length >= 5 ? 1 : 0));
        let bulbsHtml = '';
        for (let b = 0; b < totalBulbs; b++) {
            let bulbClass = 'light-neutral';
            let icon = `<span class="text-[10px] text-slate-500 font-bold">${b + 1}</span>`;
            if (b < p.finalLights.length) {
                if (p.finalLights[b]) {
                    bulbClass = 'light-green';
                    icon = `<i class="fa-solid fa-check text-slate-950 text-xs"></i>`;
                } else {
                    bulbClass = 'light-red';
                    icon = `<i class="fa-solid fa-xmark text-white text-xs"></i>`;
                }
            }
            bulbsHtml += `
                <div class="light-bulb w-9 h-9 sm:w-11 sm:h-11 rounded-full flex items-center justify-center ${bulbClass}">
                    ${icon}
                </div>
            `;
        }
        document.getElementById(`finalist-lights-${i}`).innerHTML = bulbsHtml;
    }
}

function loadFinalQuestion() {
    clearTimer();
    gameState.finalQuestionAnswered = false;
    gameState.finalQuestionReady = false;

    const currentPlayer = gameState.finalists[gameState.finalTurnPlayerIdx];
    const categories = Object.entries(STEP_CATEGORIES)
        .filter(([step]) => Number(step) > 1)
        .map(([, cat]) => cat);
    const fallbackCats = ["Cultura General", "Cine y TV", "Deportes", "Geografía", "Historia", "Ciencia", "Música y Arte"];
    const pool = categories.length ? categories : fallbackCats;
    const randomCat = pool[Math.floor(Math.random() * pool.length)];

    gameState.currentQuestion = getNextMCQuestion(randomCat);

    const isSuddenDeath = gameState.finalRoundNum > 5;
    document.getElementById('final-turn-banner').textContent =
        `${isSuddenDeath ? 'MUERTE SÚBITA · ' : `RONDA ${gameState.finalRoundNum}/5 · `}TURNO DE ${currentPlayer.name.toUpperCase()}`;
    document.getElementById('final-cat-label').textContent = `Categoría: ${gameState.currentQuestion.cat}`;
    document.getElementById('final-question-text').textContent = gameState.currentQuestion.q;
    document.getElementById('final-question-reading-status').classList.remove('hidden');

    const letters = ['A', 'B', 'C', 'D'];
    const finalOptionsGrid = document.getElementById('final-options-grid');
    const optionsHtml = gameState.currentQuestion.shuffledOpts.map((opt, idx) => `
        <button id="final-opt-${idx}" onclick="selectFinalOption(${idx})"
            class="final-opt-btn text-left p-3.5 rounded-xl bg-slate-900 hover:bg-amber-950/40 border border-slate-700 hover:border-amber-400 transition flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-slate-800 text-amber-300 font-orbitron font-bold text-sm flex items-center justify-center flex-shrink-0">
                ${letters[idx]}
            </span>
            <span class="font-semibold text-sm sm:text-base text-white">${escapeHtml(opt)}</span>
        </button>
    `).join('');
    finalOptionsGrid.innerHTML = optionsHtml;
    finalOptionsGrid.classList.add('invisible');
    const finalControlsBar = document.getElementById('final-controls-bar');
    finalControlsBar.classList.add('invisible');

    document.getElementById('btn-final-next').classList.add('hidden');
    document.getElementById('btn-final-reveal').disabled = true;
    document.getElementById('btn-final-correct').disabled = true;
    document.getElementById('btn-final-wrong').disabled = true;

    startQuestionReadingCountdown('final-timer-wrapper', 'final-timer-label', 'final-timer-text', 'final-timer-bar', () => {
        finalOptionsGrid.classList.remove('invisible');
        finalControlsBar.classList.remove('invisible');
        document.getElementById('final-question-reading-status').classList.add('hidden');
        gameState.finalQuestionReady = true;
        document.getElementById('btn-final-reveal').disabled = false;
        document.getElementById('btn-final-correct').disabled = false;
        document.getElementById('btn-final-wrong').disabled = false;

        if (gameState.timerSeconds > 0) {
            document.getElementById('final-timer-label').textContent = 'Tiempo';
            startTimer(gameState.timerSeconds, 'final-timer-bar', 'final-timer-text', () => {
                showToast('¡Tiempo agotado en la Final!', 'warning');
                revealFinalAnswer();
            });
        } else {
            document.getElementById('final-timer-wrapper').classList.add('hidden');
        }
    });
}

function selectFinalOption(idx) {
    if (gameState.finalQuestionAnswered || !gameState.finalQuestionReady) return;
    if (gameState.mode === 'host') {
        document.querySelectorAll('.final-opt-btn').forEach(b => b.classList.remove('ring-2', 'ring-amber-400'));
        document.getElementById(`final-opt-${idx}`).classList.add('ring-2', 'ring-amber-400');
        return;
    }
    const isCorrect = idx === gameState.currentQuestion.correctIndex;
    highlightFinalOptions(idx);
    handleFinalAnswer(isCorrect);
}

function revealFinalAnswer() {
    if (!gameState.finalQuestionReady) return;
    highlightFinalOptions(-1);
}

function highlightFinalOptions(selectedIndex) {
    const correctIdx = gameState.currentQuestion.correctIndex;
    for (let i = 0; i < 4; i++) {
        const btn = document.getElementById(`final-opt-${i}`);
        if (!btn) continue;
        if (i === correctIdx) {
            btn.classList.add('!bg-emerald-950', '!border-emerald-400', 'ring-2', 'ring-emerald-400');
        } else if (i === selectedIndex) {
            btn.classList.add('!bg-rose-950', '!border-rose-500', 'ring-2', 'ring-rose-500');
        } else {
            btn.classList.add('opacity-50');
        }
    }
}

function handleFinalAnswer(isCorrect) {
    if (gameState.finalQuestionAnswered || !gameState.finalQuestionReady) return;
    gameState.finalQuestionAnswered = true;
    clearTimer();

    highlightFinalOptions(isCorrect ? gameState.currentQuestion.correctIndex : -1);

    const player = gameState.finalists[gameState.finalTurnPlayerIdx];
    player.finalLights.push(isCorrect);

    if (isCorrect) {
        player.points += POINTS_PER_CORRECT;
        SFX.correct();
        showToast(`¡LUZ VERDE para ${player.name}! (+${POINTS_PER_CORRECT} pts · ${player.points} pts)`, 'success');
    } else {
        SFX.wrong();
        showToast(`LUZ ROJA para ${player.name} (0 pts · ${player.points} pts)`, 'error');
    }

    renderFinalBoard();
    document.getElementById('btn-final-correct').disabled = true;
    document.getElementById('btn-final-wrong').disabled = true;
    document.getElementById('btn-final-next').classList.remove('hidden');
}

function advanceFinalTurn() {
    const p0 = gameState.finalists[0];
    const p1 = gameState.finalists[1];
    const g0 = p0.finalLights.filter(Boolean).length;
    const g1 = p1.finalLights.filter(Boolean).length;

    if (gameState.finalRoundNum <= 5) {
        const rem0 = 5 - p0.finalLights.length;
        const rem1 = 5 - p1.finalLights.length;

        if (g0 > g1 + rem1) {
            declareWinner(p0, p1);
            return;
        }
        if (g1 > g0 + rem0) {
            declareWinner(p1, p0);
            return;
        }
    }

    if (gameState.finalTurnPlayerIdx === 0) {
        gameState.finalTurnPlayerIdx = 1;
        renderFinalBoard();
        loadFinalQuestion();
    } else {
        if (gameState.finalRoundNum >= 5) {
            if (g0 > g1) {
                declareWinner(p0, p1);
                return;
            } else if (g1 > g0) {
                declareWinner(p1, p0);
                return;
            } else {
                showToast('¡Empate en la Final! Comienza Muerte Súbita (1 pregunta cada uno)', 'warning');
            }
        }
        gameState.finalRoundNum += 1;
        gameState.finalTurnPlayerIdx = 0;
        renderFinalBoard();
        loadFinalQuestion();
    }
}

function declareWinner(winner, runnerUp) {
    clearTimer();
    SFX.fanfare();

    document.getElementById('screen-game').classList.add('hidden');
    document.getElementById('screen-winner').classList.remove('hidden');
    document.getElementById('header-status-text').textContent = '¡CLASE GANADORA!';

    document.getElementById('winner-name-display').textContent = `${winner.name.toUpperCase()} · ${winner.points} PTS`;
    document.getElementById('runner-up-display').textContent = `${runnerUp.name} (${runnerUp.points} pts · ${runnerUp.finalLights.filter(Boolean).length} luces verdes)`;

    const annualScores = [...gameState.players]
        .map(player => ({
            ...player,
            annualPoints: player.accumulatedPoints + player.points
        }))
        .sort((a, b) => b.annualPoints - a.annualPoints);
    document.getElementById('annual-scoreboard').innerHTML = annualScores.map(player => `
        <li class="flex items-center justify-between gap-3 text-left">
            <span class="font-bold text-slate-200">${escapeHtml(player.name)}</span>
            <span class="text-right text-sm text-slate-400">
                ${player.accumulatedPoints} + ${player.points} =
                <strong class="font-orbitron text-amber-300">${player.annualPoints} pts</strong>
            </span>
        </li>
    `).join('');

    launchConfetti();
}

/* ==========================================================================
8. UTILIDADES: TEMPORIZADOR, NAVEGACIÓN Y CONFETI
   ========================================================================== */
function hideAllSubViews() {
    document.getElementById('view-step-round').classList.add('hidden');
    document.getElementById('view-tiebreaker').classList.add('hidden');
    document.getElementById('view-step-summary').classList.add('hidden');
    document.getElementById('view-final-duel').classList.add('hidden');
}

function startQuestionReadingCountdown(wrapperId, labelId, textId, barId, onComplete) {
    clearTimer();

    const wrapper = document.getElementById(wrapperId);
    const label = document.getElementById(labelId);
    const text = document.getElementById(textId);
    const bar = document.getElementById(barId);
    let secondsLeft = QUESTION_READING_SECONDS;

    wrapper.classList.remove('hidden');
    label.textContent = 'Lectura de consigna';
    text.textContent = `${secondsLeft}s`;
    bar.style.width = '100%';

    gameState.questionRevealInterval = setInterval(() => {
        secondsLeft -= 1;
        text.textContent = `${secondsLeft}s`;
        bar.style.width = `${(secondsLeft / QUESTION_READING_SECONDS) * 100}%`;

        if (secondsLeft <= 0) {
            clearTimer();
            onComplete();
        }
    }, 1000);
}

function startTimer(seconds, barId, textId, onTimeout) {
    clearTimer();
    gameState.timeLeft = seconds;
    const total = seconds;
    const bar = document.getElementById(barId);
    const text = document.getElementById(textId);

    bar.style.width = '100%';
    text.textContent = `${seconds}s`;

    gameState.timerInterval = setInterval(() => {
        gameState.timeLeft -= 0.2;
        if (gameState.timeLeft <= 0) {
            gameState.timeLeft = 0;
            bar.style.width = '0%';
            text.textContent = '0s';
            clearTimer();
            onTimeout();
        } else {
            const pct = (gameState.timeLeft / total) * 100;
            bar.style.width = `${pct}%`;
            const ceilSec = Math.ceil(gameState.timeLeft);
            if (text.textContent !== `${ceilSec}s`) {
                text.textContent = `${ceilSec}s`;
                if (ceilSec <= 5) SFX.tick();
            }
        }
    }, 200);
}

function clearTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
    if (gameState.questionRevealInterval) {
        clearInterval(gameState.questionRevealInterval);
        gameState.questionRevealInterval = null;
    }
}

function confirmResetModal() {
    document.getElementById('confirm-reset-modal').classList.remove('hidden');
}

function closeConfirmReset() {
    document.getElementById('confirm-reset-modal').classList.add('hidden');
}

function resetToSetup() {
    closeConfirmReset();
    clearTimer();
    stopConfetti();
    gameState.active = false;

    document.getElementById('screen-game').classList.add('hidden');
    document.getElementById('screen-winner').classList.add('hidden');
    document.getElementById('screen-setup').classList.remove('hidden');
    document.getElementById('header-status-badge').classList.add('hidden');
    document.getElementById('btn-reset-game').classList.add('hidden');
}

function replayWithSamePlayers() {
    stopConfetti();
    startGame();
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

/* ==========================================================================
9. GESTIÓN Y EDICIÓN DEL BANCO DE PREGUNTAS (MONGODB)
   ========================================================================== */
function populateCategorySelect() {
    const select = document.getElementById('new-mc-cat');
    if (!select) return;

    const categories = [...new Set(
        Object.entries(STEP_CATEGORIES)
            .filter(([step, cat]) => Number(step) > 1 && cat && cat.toLowerCase() !== 'gran final')
            .map(([, cat]) => cat)
    )];

    if (categories.length === 0) return;

    const currentValue = select.value;
    select.innerHTML = categories
        .map(cat => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`)
        .join('');

    if (categories.includes(currentValue)) {
        select.value = currentValue;
    }
}

function openQuestionModal() {
    populateCategorySelect();
    document.getElementById('question-modal').classList.remove('hidden');
    renderModalQuestionsList();
}

function closeQuestionModal() {
    document.getElementById('question-modal').classList.add('hidden');
    updateBankSummary();
}

function switchModalTab(tab) {
    const tabs = ['add-mc', 'add-approx', 'bulk-import'];
    tabs.forEach(t => {
        const btn = document.getElementById(`tab-${t}`);
        const panel = document.getElementById(`modal-panel-${t}`);
        if (t === tab) {
            btn.className = 'px-4 py-2 rounded-t-xl text-xs sm:text-sm font-bold bg-purple-600 text-white';
            panel.classList.remove('hidden');
        } else {
            btn.className = 'px-4 py-2 rounded-t-xl text-xs sm:text-sm font-bold text-slate-400 hover:text-white';
            panel.classList.add('hidden');
        }
    });
    if (tab === 'bulk-import') renderModalQuestionsList();
}

async function addCustomMCQuestion() {
    const cat = document.getElementById('new-mc-cat').value;
    const correctIdx = parseInt(document.getElementById('new-mc-correct').value, 10);
    const q = document.getElementById('new-mc-q').value.trim();
    const opts = [
        document.getElementById('new-mc-opt0').value.trim(),
        document.getElementById('new-mc-opt1').value.trim(),
        document.getElementById('new-mc-opt2').value.trim(),
        document.getElementById('new-mc-opt3').value.trim()
    ];

    if (!q || opts.some(o => !o)) {
        showToast('Completá la pregunta y las 4 opciones.', 'warning');
        return;
    }

    try {
        const created = await createQuestionApi({
            type: 'mc',
            cat,
            q,
            opts,
            ans: correctIdx
        });

        mcBank.unshift({
            id: created.id,
            cat: created.cat,
            q: created.q,
            opts: created.opts,
            ans: created.ans
        });
        usedMcIndices.clear();

        document.getElementById('new-mc-q').value = '';
        for (let i = 0; i < 4; i++) document.getElementById(`new-mc-opt${i}`).value = '';

        updateBankSummary();
        showToast('¡Pregunta guardada en MongoDB!', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function addCustomApproxQuestion() {
    const q = document.getElementById('new-approx-q').value.trim();
    const ans = parseFloat(document.getElementById('new-approx-ans').value);
    const unit = document.getElementById('new-approx-unit').value.trim();

    if (!q || isNaN(ans)) {
        showToast('Ingresá una pregunta y un valor numérico exacto.', 'warning');
        return;
    }

    try {
        const created = await createQuestionApi({
            type: 'approx',
            q,
            ans,
            unit: unit || `Valor exacto: ${ans}`
        });

        approxBank.unshift({
            id: created.id,
            q: created.q,
            ans: created.ans,
            unit: created.unit
        });
        usedApproxIndices.clear();

        document.getElementById('new-approx-q').value = '';
        document.getElementById('new-approx-ans').value = '';
        document.getElementById('new-approx-unit').value = '';

        updateBankSummary();
        showToast('¡Pregunta de aproximación guardada en MongoDB!', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function importBulkQuestions() {
    const raw = document.getElementById('bulk-import-text').value.trim();
    if (!raw) {
        showToast('Pegá al menos una línea con el formato indicado.', 'warning');
        return;
    }

    const items = [];
    raw.split('\n').forEach(line => {
        const parts = line.split('|').map(s => s.trim());
        if (parts.length >= 6) {
            const [cat, q, correctOpt, opt2, opt3, opt4] = parts;
            if (q && correctOpt && opt2 && opt3 && opt4) {
                items.push({
                    cat: cat || 'Cultura General',
                    q,
                    opts: [correctOpt, opt2, opt3, opt4],
                    ans: 0
                });
            }
        }
    });

    if (items.length === 0) {
        showToast('No se detectaron líneas válidas. Verificá los separadores "|".', 'error');
        return;
    }

    try {
        const res = await bulkCreateQuestionsApi(items);
        const freshData = await loadApi();
        mcBank = structuredClone(freshData.multipleChoice || []);
        usedMcIndices.clear();

        document.getElementById('bulk-import-text').value = '';
        renderModalQuestionsList();
        updateBankSummary();
        showToast(`Se importaron ${res.inserted} preguntas en MongoDB.`, 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function restoreDefaultQuestions() {
    try {
        const freshData = await loadApi();
        STEP_CATEGORIES = { ...(freshData.stepCategories || {}) };
        mcBank = structuredClone(freshData.multipleChoice || []);
        approxBank = structuredClone(freshData.approximations || []);
        usedMcIndices.clear();
        usedApproxIndices.clear();

        renderModalQuestionsList();
        updateBankSummary();
        populateCategorySelect();
        showToast('Banco sincronizado desde MongoDB.', 'info');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteMCQuestion(idx) {
    if (mcBank.length <= 5) {
        showToast('Debe haber al menos 5 preguntas en el banco.', 'warning');
        return;
    }

    const target = mcBank[idx];
    if (!target) return;

    try {
        if (target.id) {
            await deleteQuestionApi(target.id);
        }
        mcBank.splice(idx, 1);
        usedMcIndices.clear();
        renderModalQuestionsList();
        updateBankSummary();
        showToast('Pregunta eliminada de MongoDB.', 'info');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderModalQuestionsList() {
    document.getElementById('modal-total-count').textContent = mcBank.length;
    const list = document.getElementById('modal-questions-list');
    list.innerHTML = mcBank.map((item, idx) => `
        <div class="flex items-center justify-between gap-3 bg-slate-950/90 p-2.5 rounded-xl border border-slate-800 text-xs">
            <div class="min-w-0">
                <span class="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold mr-1.5">${escapeHtml(item.cat)}</span>
                <span class="text-slate-200 font-medium">${escapeHtml(item.q)}</span>
                <span class="text-emerald-400 ml-2 font-bold">(${escapeHtml(item.opts[item.ans])})</span>
            </div>
            <button onclick="deleteMCQuestion(${idx})" class="text-slate-500 hover:text-rose-400 p-1 flex-shrink-0">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `).join('');
}

/* ==========================================================================
10. ANIMACIÓN DE CONFETI EN CANVAS PARA EL GANADOR
   ========================================================================== */
let confettiAnimId = null;

function launchConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    canvas.classList.remove('hidden');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#ffd700', '#00f3ff', '#b829ea', '#4ade80', '#f43f5e', '#ffffff'];
    const pieces = Array.from({ length: 160 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        w: Math.random() * 10 + 6,
        h: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        vy: Math.random() * 3.5 + 2,
        vx: (Math.random() - 0.5) * 2,
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 8
    }));

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        pieces.forEach(p => {
            p.y += p.vy;
            p.x += p.vx;
            p.rot += p.vRot;
            if (p.y > canvas.height) {
                p.y = -20;
                p.x = Math.random() * canvas.width;
            }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rot * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        });
        confettiAnimId = requestAnimationFrame(draw);
    }
    draw();
}

function stopConfetti() {
    if (confettiAnimId) {
        cancelAnimationFrame(confettiAnimId);
        confettiAnimId = null;
    }
    const canvas = document.getElementById('confetti-canvas');
    if (canvas) canvas.classList.add('hidden');
}

/* ==========================================================================
11. EXPOSICIÓN GLOBAL PARA EVENTOS DEL DOM
   ========================================================================== */
Object.assign(window, {
    toggleSound,
    openQuestionModal,
    closeQuestionModal,
    switchModalTab,
    confirmResetModal,
    closeConfirmReset,
    resetToSetup,
    clearAllDefenders,
    updateSetupDefender,
    updateConfigPreview,
    startGame,
    skipQuestion,
    selectOption,
    revealCurrentAnswer,
    handleAnswer,
    updateLiveDefender,
    nextTurnOrEvaluate,
    resolveTiebreaker,
    finishStepTransition,
    updateNextRoundDefender,
    proceedToNextStep,
    updateFinalistDefender,
    selectFinalOption,
    revealFinalAnswer,
    handleFinalAnswer,
    advanceFinalTurn,
    replayWithSamePlayers,
    addCustomMCQuestion,
    addCustomApproxQuestion,
    importBulkQuestions,
    restoreDefaultQuestions,
    deleteMCQuestion
});