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
    icon.className = soundEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark text-rose-400';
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
2. BANCO INTEGRADO DE PREGUNTAS
   ========================================================================== */
const DEFAULT_MC_QUESTIONS = [
    { cat: "Cultura General", q: "¿Cuál es el metal más abundante en la corteza terrestre?", opts: ["Aluminio", "Hierro", "Cobre", "Plata"], ans: 0 },
    { cat: "Cultura General", q: "¿Cuántos colores tiene el cubo de Rubik clásico?", opts: ["6", "4", "8", "9"], ans: 0 },
    { cat: "Cultura General", q: "¿Qué instrumento mide la presión atmosférica?", opts: ["Barómetro", "Termómetro", "Anemómetro", "Higrómetro"], ans: 0 },
    { cat: "Cultura General", q: "¿Cuál es el idioma oficial de Brasil?", opts: ["Portugués", "Español", "Brasileño", "Francés"], ans: 0 },
    { cat: "Cultura General", q: "¿Qué significan las siglas ADN?", opts: ["Ácido Desoxirribonucleico", "Ácido Dinámico Nuclear", "Asociación de Neurología", "Átomo Doble Neutro"], ans: 0 },
    { cat: "Cultura General", q: "¿Cuántas teclas tiene un piano estándar moderno?", opts: ["88", "76", "64", "96"], ans: 0 },
    { cat: "Cultura General", q: "¿Cuál es la moneda oficial de Japón?", opts: ["Yen", "Won", "Yuan", "Rupia"], ans: 0 },
    { cat: "Cultura General", q: "¿Qué día se celebra el Día Internacional del Trabajador?", opts: ["1 de mayo", "25 de mayo", "1 de enero", "20 de junio"], ans: 0 },

    { cat: "Cine y TV", q: "¿Qué película argentina ganó el Oscar a Mejor Película Extranjera en 2010?", opts: ["El secreto de sus ojos", "Relatos salvajes", "La historia oficial", "Nueve reinas"], ans: 0 },
    { cat: "Cine y TV", q: "¿Quién dirigió la trilogía cinematográfica de 'El Señor de los Anillos'?", opts: ["Peter Jackson", "Steven Spielberg", "George Lucas", "James Cameron"], ans: 0 },
    { cat: "Cine y TV", q: "¿Cómo se llama el león protagonista de 'El Rey León'?", opts: ["Simba", "Mufasa", "Scar", "Nala"], ans: 0 },
    { cat: "Cine y TV", q: "¿En qué ciudad ficticia vive Batman?", opts: ["Ciudad Gótica", "Metrópolis", "Central City", "Star City"], ans: 0 },
    { cat: "Cine y TV", q: "¿Quién interpretó a Jack Dawson en 'Titanic' (1997)?", opts: ["Leonardo DiCaprio", "Brad Pitt", "Matt Damon", "Johnny Depp"], ans: 0 },
    { cat: "Cine y TV", q: "¿Cuál es la primera película animada de Pixar?", opts: ["Toy Story", "Bichos", "Monsters, Inc.", "Buscando a Nemo"], ans: 0 },
    { cat: "Cine y TV", q: "¿Qué actor protagonizó 'Nueve Reinas' junto a Gastón Pauls?", opts: ["Ricardo Darín", "Guillermo Francella", "Oscar Martínez", "Leonardo Sbaraglia"], ans: 0 },
    { cat: "Cine y TV", q: "¿Cómo se llama el mago antagonista principal de Harry Potter?", opts: ["Lord Voldemort", "Albus Dumbledore", "Severus Snape", "Draco Malfoy"], ans: 0 },

    { cat: "Deportes", q: "¿Cuántos mundiales de fútbol ganó la Selección Argentina hasta 2022?", opts: ["3", "2", "4", "1"], ans: 0 },
    { cat: "Deportes", q: "¿En qué deporte se destacó Emanuel 'Manu' Ginóbili?", opts: ["Básquetbol", "Tenis", "Vóley", "Fútbol"], ans: 0 },
    { cat: "Deportes", q: "¿Cuántos jugadores por equipo hay en cancha en un partido de rugby union?", opts: ["15", "11", "13", "7"], ans: 0 },
    { cat: "Deportes", q: "¿En qué ciudad se celebraron los Juegos Olímpicos de 2024?", opts: ["París", "Tokio", "Londres", "Los Ángeles"], ans: 0 },
    { cat: "Deportes", q: "¿Quién tiene el récord de más títulos de Roland Garros en singles masculino?", opts: ["Rafael Nadal", "Roger Federer", "Novak Djokovic", "Guillermo Vilas"], ans: 0 },
    { cat: "Deportes", q: "¿Cuántos sets se necesitan ganar para vencer en un Grand Slam masculino?", opts: ["3 sets", "2 sets", "4 sets", "5 sets"], ans: 0 },
    { cat: "Deportes", q: "¿Qué país ganó la primera Copa Mundial de Fútbol en 1930?", opts: ["Uruguay", "Argentina", "Brasil", "Italia"], ans: 0 },
    { cat: "Deportes", q: "¿De qué color es la camiseta titular de la selección de fútbol de Italia?", opts: ["Azul", "Verde", "Roja", "Blanca"], ans: 0 },

    { cat: "Geografía", q: "¿Cuál es el río más largo de América del Sur?", opts: ["Amazonas", "Paraná", "Orinoco", "Río de la Plata"], ans: 0 },
    { cat: "Geografía", q: "¿Cuál es la capital de Australia?", opts: ["Canberra", "Sídney", "Melbourne", "Brisbane"], ans: 0 },
    { cat: "Geografía", q: "¿En qué provincia argentina se encuentra el cerro Aconcagua?", opts: ["Mendoza", "San Juan", "Salta", "Neuquén"], ans: 0 },
    { cat: "Geografía", q: "¿Cuál es el país más grande del mundo en superficie?", opts: ["Rusia", "Canadá", "China", "Estados Unidos"], ans: 0 },
    { cat: "Geografía", q: "¿Qué estrecho separa Europa de África?", opts: ["Estrecho de Gibraltar", "Estrecho de Magallanes", "Estrecho de Bering", "Canal de Suez"], ans: 0 },
    { cat: "Geografía", q: "¿Cuál es la capital de Canadá?", opts: ["Ottawa", "Toronto", "Montreal", "Vancouver"], ans: 0 },
    { cat: "Geografía", q: "¿En qué océano se encuentra la isla de Madagascar?", opts: ["Índico", "Atlántico", "Pacífico", "Ártico"], ans: 0 },
    { cat: "Geografía", q: "¿Cuál es el desierto cálido más grande del mundo?", opts: ["Sahara", "Atacama", "Gobi", "Kalahari"], ans: 0 },

    { cat: "Historia", q: "¿En qué año se declaró la Independencia de Argentina?", opts: ["1816", "1810", "1820", "1853"], ans: 0 },
    { cat: "Historia", q: "¿Quién fue el primer presidente de los Estados Unidos?", opts: ["George Washington", "Abraham Lincoln", "Thomas Jefferson", "John Adams"], ans: 0 },
    { cat: "Historia", q: "¿En qué año cayó el Muro de Berlín?", opts: ["1989", "1991", "1985", "1979"], ans: 0 },
    { cat: "Historia", q: "¿Qué civilización antigua construyó Machu Picchu?", opts: ["Inca", "Maya", "Azteca", "Olmeca"], ans: 0 },
    { cat: "Historia", q: "¿Quién cruzó los Andes para liberar Chile y Perú?", opts: ["José de San Martín", "Manuel Belgrano", "Simón Bolívar", "Martín Miguel de Güemes"], ans: 0 },
    { cat: "Historia", q: "¿En qué año comenzó la Segunda Guerra Mundial?", opts: ["1939", "1941", "1936", "1945"], ans: 0 },
    { cat: "Historia", q: "¿Cómo se llamaba el barco en el que viajó Charles Darwin alrededor del mundo?", opts: ["HMS Beagle", "HMS Victory", "Santa María", "Endeavour"], ans: 0 },
    { cat: "Historia", q: "¿Quién creó la bandera nacional argentina en 1812?", opts: ["Manuel Belgrano", "Mariano Moreno", "Cornelio Saavedra", "Bernardino Rivadavia"], ans: 0 },

    { cat: "Ciencia", q: "¿Cuál es el planeta más grande del Sistema Solar?", opts: ["Júpiter", "Saturno", "Neptuno", "Urano"], ans: 0 },
    { cat: "Ciencia", q: "¿Cuál es el símbolo químico del oro en la tabla periódica?", opts: ["Au", "Ag", "Or", "Fe"], ans: 0 },
    { cat: "Ciencia", q: "¿Cuántos huesos tiene aproximadamente el cuerpo humano adulto?", opts: ["206", "185", "250", "300"], ans: 0 },
    { cat: "Ciencia", q: "¿Qué gas absorben las plantas durante la fotosíntesis?", opts: ["Dióxido de carbono", "Oxígeno", "Nitrógeno", "Hidrógeno"], ans: 0 },
    { cat: "Ciencia", q: "¿Quién formuló la teoría de la relatividad?", opts: ["Albert Einstein", "Isaac Newton", "Nikola Tesla", "Galileo Galilei"], ans: 0 },
    { cat: "Ciencia", q: "¿Cuál es el órgano más grande del cuerpo humano?", opts: ["La piel", "El hígado", "El intestino delgado", "El corazón"], ans: 0 },
    { cat: "Ciencia", q: "¿Qué planeta es conocido como el 'planeta rojo'?", opts: ["Marte", "Venus", "Mercurio", "Júpiter"], ans: 0 },
    { cat: "Ciencia", q: "¿A qué temperatura hierve el agua pura a nivel del mar?", opts: ["100 °C", "90 °C", "110 °C", "80 °C"], ans: 0 },

    { cat: "Música y Arte", q: "¿Quién pintó 'La Gioconda' (Mona Lisa)?", opts: ["Leonardo da Vinci", "Miguel Ángel", "Rafael", "Vincent van Gogh"], ans: 0 },
    { cat: "Música y Arte", q: "¿De qué banda de rock argentino fue líder Gustavo Cerati?", opts: ["Soda Stereo", "Patricio Rey y sus Redonditos de Ricota", "Sumo", "Virus"], ans: 0 },
    { cat: "Música y Arte", q: "¿Quién pintó 'La noche estrellada'?", opts: ["Vincent van Gogh", "Pablo Picasso", "Claude Monet", "Salvador Dalí"], ans: 0 },
    { cat: "Música y Arte", q: "¿Quién compuso 'Las cuatro estaciones'?", opts: ["Antonio Vivaldi", "Wolfgang Amadeus Mozart", "Ludwig van Beethoven", "Johann Sebastian Bach"], ans: 0 },
    { cat: "Música y Arte", q: "¿De qué ciudad inglesa era originaria la banda The Beatles?", opts: ["Liverpool", "Londres", "Mánchester", "Birmingham"], ans: 0 },
    { cat: "Música y Arte", q: "¿Quién compuso el célebre tango 'Adiós Nonino'?", opts: ["Astor Piazzolla", "Carlos Gardel", "Aníbal Troilo", "Osvaldo Pugliese"], ans: 0 },
    { cat: "Música y Arte", q: "¿Qué artista español pintó el famoso cuadro 'Guernica'?", opts: ["Pablo Picasso", "Salvador Dalí", "Joan Miró", "Francisco de Goya"], ans: 0 },
    { cat: "Música y Arte", q: "¿Cuántas cuerdas tiene una guitarra española clásica?", opts: ["6", "4", "5", "7"], ans: 0 }
];

const DEFAULT_APPROX_QUESTIONS = [
    { q: "¿En qué año llegó el ser humano por primera vez a la Luna?", ans: 1969, unit: "Año 1969 (Apolo 11)" },
    { q: "¿Cuál es la altura en metros del cerro Aconcagua?", ans: 6962, unit: "6.962 metros sobre el nivel del mar" },
    { q: "¿En qué año se estrenó la película 'Titanic' de James Cameron?", ans: 1997, unit: "Año 1997" },
    { q: "¿Cuántos metros de altura tiene el Obelisco de Buenos Aires?", ans: 67.5, unit: "67,5 metros" },
    { q: "¿En qué año se fundó la red social Facebook?", ans: 2004, unit: "Año 2004" },
    { q: "¿Cuántos kilómetros de longitud tiene aproximadamente el río Amazonas?", ans: 7062, unit: "7.062 kilómetros" },
    { q: "¿En qué año nació Lionel Messi?", ans: 1987, unit: "24 de junio de 1987" },
    { q: "¿Cuántos escalones tiene la Torre Eiffel hasta su cima?", ans: 1665, unit: "1.665 escalones" },
    { q: "¿En qué año se publicó la primera parte de 'Don Quijote de la Mancha'?", ans: 1605, unit: "Año 1605" },
    { q: "¿Cuántos días tarda la Tierra en dar una vuelta completa alrededor del Sol?", ans: 365, unit: "365 días (365,25)" },
    { q: "¿En qué año se inauguró el Teatro Colón de Buenos Aires en su sede actual?", ans: 1908, unit: "25 de mayo de 1908" },
    { q: "¿Cuántos países integran actualmente la Unión Europea?", ans: 27, unit: "27 países" },
    { q: "¿En qué año salió a la venta el primer iPhone de Apple?", ans: 2007, unit: "Año 2007" },
    { q: "¿Cuál es la velocidad de la luz en el vacío en kilómetros por segundo (redondeada)?", ans: 300000, unit: "299.792 km/s (~300.000)" }
];

/* ==========================================================================
3. CLASES FIJAS Y ESTADO GLOBAL DEL JUEGO
   ========================================================================== */
const FIXED_CLASSES = [
    { id: 'class_karis', name: 'Karis', color: '#38bdf8' },
    { id: 'class_filadelfia', name: 'Filadelfia', color: '#fbbf24' },
    { id: 'class_remanente', name: 'El Remanente', color: '#a855f7' }
];

const STEP_CATEGORIES = {
    8: "Cultura General",
    7: "Cine y TV",
    6: "Deportes",
    5: "Geografía",
    4: "Historia",
    3: "Ciencia",
    2: "Música y Arte",
    1: "Gran Final (Todas las Categorías)"
};

const STORAGE_KEYS = {
    mc: 'eightSteps_mcBank_v1',
    approx: 'eightSteps_approxBank_v1'
};

function loadSavedBanks() {
    try {
        const savedMc = localStorage.getItem(STORAGE_KEYS.mc);
        const savedApprox = localStorage.getItem(STORAGE_KEYS.approx);
        return {
            mc: savedMc ? JSON.parse(savedMc) : JSON.parse(JSON.stringify(DEFAULT_MC_QUESTIONS)),
            approx: savedApprox ? JSON.parse(savedApprox) : JSON.parse(JSON.stringify(DEFAULT_APPROX_QUESTIONS))
        };
    } catch (e) {
        return {
            mc: JSON.parse(JSON.stringify(DEFAULT_MC_QUESTIONS)),
            approx: JSON.parse(JSON.stringify(DEFAULT_APPROX_QUESTIONS))
        };
    }
}

function saveBanksToStorage() {
    try {
        localStorage.setItem(STORAGE_KEYS.mc, JSON.stringify(mcBank));
        localStorage.setItem(STORAGE_KEYS.approx, JSON.stringify(approxBank));
    } catch (e) {
        // Ignorar errores de almacenamiento
    }
}

const initialBanks = loadSavedBanks();
let mcBank = initialBanks.mc;
let approxBank = initialBanks.approx;
let usedMcIndices = new Set();
let usedApproxIndices = new Set();

let setupClasses = FIXED_CLASSES.map(c => ({
    ...c,
    defender: ''
}));

let gameState = {
    active: false,
    players: [],
    currentStep: 2,
    questionsPerPlayer: 2,
    timerSeconds: 20,
    mode: 'auto',
    turnQueue: [],
    turnIndex: 0,
    currentQuestion: null,
    questionAnswered: false,
    tieCandidates: [],
    tieSpotsAvailable: 1,
    autoPromotedIds: [],
    currentApproxQ: null,
    pendingOutcome: null,
    finalists: [],
    finalRoundNum: 1,
    finalTurnPlayerIdx: 0,
    finalQuestionAnswered: false,
    timerInterval: null,
    timeLeft: 0
};

/* ==========================================================================
4. INICIALIZACIÓN Y CONFIGURACIÓN DE LAS 3 CLASES
   ========================================================================== */
window.onload = function () {
    renderSetupClasses();
    updateBankSummary();
};

function showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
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
    document.getElementById('player-count-label').textContent = setupClasses.length;

    container.innerHTML = setupClasses.map((cls, idx) => `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 hover:border-cyan-500/40 transition">
            <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center font-black text-slate-950 text-sm shadow" style="background:${cls.color}">
                    ${idx + 1}
                </div>
                <div>
                    <p class="font-extrabold text-white text-sm sm:text-base">${escapeHtml(cls.name)}</p>
                    <p class="text-[11px] text-slate-400">Clase participante</p>
                </div>
            </div>
            <div class="sm:w-64">
                <input type="text" value="${escapeHtml(cls.defender)}" maxlength="28"
                    placeholder="Defiende este escalón (opcional)..."
                    oninput="updateSetupDefender('${cls.id}', this.value)"
                    class="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-lg px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 outline-none">
            </div>
        </div>
    `).join('');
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
    document.getElementById('setup-bank-summary').textContent = `${mcBank.length} Múltiple Opción + ${approxBank.length} Aproximación`;
}

/* ==========================================================================
5. INICIO DEL JUEGO Y ESCALERA
   ========================================================================== */
function startGame() {
    initAudio();
    stopConfetti();

    const qPerStep = parseInt(document.getElementById('cfg-q-per-step').value, 10);
    const timerSec = parseInt(document.getElementById('cfg-timer').value, 10);
    const mode = document.getElementById('cfg-mode').value;

    // Siempre arranca en el Escalón 8 para recorrer los 8 escalones completos
    const initialStep = 8;

    gameState = {
        active: true,
        players: setupClasses.map(c => ({
            id: c.id,
            name: c.name,
            color: c.color,
            defender: c.defender || '',
            step: initialStep,
            eliminated: false,
            eliminatedAtStep: null,
            stepScore: 0,
            finalLights: []
        })),
        currentStep: initialStep,
        questionsPerPlayer: qPerStep,
        timerSeconds: timerSec,
        mode: mode,
        turnQueue: [],
        turnIndex: 0,
        currentQuestion: null,
        questionAnswered: false,
        tieCandidates: [],
        tieSpotsAvailable: 1,
        autoPromotedIds: [],
        currentApproxQ: null,
        pendingOutcome: null,
        finalists: [],
        finalRoundNum: 1,
        finalTurnPlayerIdx: 0,
        finalQuestionAnswered: false,
        timerInterval: null,
        timeLeft: 0
    };

    document.getElementById('screen-setup').classList.add('hidden');
    document.getElementById('screen-winner').classList.add('hidden');
    document.getElementById('screen-game').classList.remove('hidden');
    document.getElementById('header-status-badge').classList.remove('hidden');
    document.getElementById('btn-reset-game').classList.remove('hidden');

    SFX.stepUp();
    startStepRound(8);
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
        const isPast = step > gameState.currentStep;

        let stepClass = 'bg-slate-950/80 border border-slate-800';
        if (isCurrent && isFinal) stepClass = 'step-final';
        else if (isCurrent) stepClass = 'step-active';
        else if (isFinal) stepClass = 'bg-amber-950/20 border border-amber-500/30';
        else if (isPast) stepClass = 'step-completed';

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
                <span class="text-[10px] text-slate-400 truncate max-w-[110px]">${catName}</span>
            </div>

            <div class="flex flex-wrap gap-1.5 min-h-[24px] items-center pl-8">
                ${playersHere.length > 0 ? playersHere.map(p => `
                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold text-slate-950 shadow-sm" style="background:${p.color}">
                        <i class="fa-solid fa-users text-[9px]"></i> ${escapeHtml(p.name)}${p.defender ? ` (${escapeHtml(p.defender)})` : ''}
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
                ${escapeHtml(p.name)} (Esc. ${p.eliminatedAtStep})
            </span>
        `).join('');
    } else {
        elimBox.classList.add('hidden');
    }
}

/* ==========================================================================
6. DINÁMICA DE RONDA POR ESCALÓN
   ========================================================================== */
function startStepRound(step) {
    gameState.currentStep = step;
    const activePlayers = gameState.players.filter(p => !p.eliminated);
    activePlayers.forEach(p => {
        p.step = step;
        p.stepScore = 0;
    });

    gameState.turnQueue = [];
    for (let r = 0; r < gameState.questionsPerPlayer; r++) {
        activePlayers.forEach(p => gameState.turnQueue.push(p.id));
    }
    gameState.turnIndex = 0;

    hideAllSubViews();
    document.getElementById('view-step-round').classList.remove('hidden');

    const spotsUp = activePlayers.length - 1;
    const category = STEP_CATEGORIES[step] || "Cultura General";

    document.getElementById('header-status-text').textContent = `Escalón ${step} · ${category}`;
    document.getElementById('round-step-badge').textContent = `Escalón ${step}`;
    document.getElementById('round-category-badge').textContent = `Categoría: ${category}`;
    document.getElementById('round-instruction').innerHTML =
        `Participan <strong class="text-cyan-300">${activePlayers.length}</strong> clases. Pasan <strong class="text-emerald-400">${spotsUp}</strong> al siguiente nivel.`;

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

    const currentPlayerId = gameState.turnQueue[gameState.turnIndex];
    const player = gameState.players.find(p => p.id === currentPlayerId);
    const preferredCat = STEP_CATEGORIES[gameState.currentStep] || "Cultura General";

    gameState.currentQuestion = getNextMCQuestion(preferredCat);

    const avatar = document.getElementById('current-player-avatar');
    avatar.style.background = player.color;
    avatar.textContent = player.name.charAt(0).toUpperCase();
    document.getElementById('current-player-name').textContent = player.name;
    document.getElementById('current-defender-label').textContent = `Defiende: ${getDefenderText(player)}`;

    document.getElementById('question-counter-label').textContent =
        `Pregunta ${gameState.turnIndex + 1} de ${gameState.turnQueue.length} del escalón`;
    document.getElementById('question-text').textContent = gameState.currentQuestion.q;

    const optionsGrid = document.getElementById('options-grid');
    const letters = ['A', 'B', 'C', 'D'];

    optionsGrid.innerHTML = gameState.currentQuestion.shuffledOpts.map((optText, idx) => `
        <button id="opt-btn-${idx}" onclick="selectOption(${idx})"
            class="option-btn text-left p-4 rounded-xl bg-slate-950/90 hover:bg-indigo-950/80 border border-slate-700 hover:border-cyan-400 transition flex items-center gap-3 group active:scale-[0.99]">
            <span class="w-8 h-8 rounded-lg bg-slate-800 group-hover:bg-cyan-400 group-hover:text-slate-950 font-orbitron font-bold text-sm flex items-center justify-center text-cyan-300 transition flex-shrink-0">
                ${letters[idx]}
            </span>
            <span class="font-semibold text-sm sm:text-base text-slate-100">${escapeHtml(optText)}</span>
        </button>
    `).join('');

    document.getElementById('btn-next-turn').classList.add('hidden');
    document.getElementById('btn-reveal-answer').disabled = false;
    document.getElementById('btn-manual-correct').disabled = false;
    document.getElementById('btn-manual-wrong').disabled = false;

    if (gameState.timerSeconds > 0) {
        document.getElementById('timer-wrapper').classList.remove('hidden');
        startTimer(gameState.timerSeconds, 'timer-bar', 'timer-text', () => {
            showToast('¡Se acabó el tiempo!', 'warning');
            revealCurrentAnswer();
        });
    } else {
        document.getElementById('timer-wrapper').classList.add('hidden');
    }
}

function skipQuestion() {
    if (gameState.questionAnswered) return;
    loadCurrentTurnQuestion();
    showToast('Pregunta cambiada', 'info');
}

function selectOption(idx) {
    if (gameState.questionAnswered) return;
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
    if (gameState.questionAnswered) return;
    gameState.questionAnswered = true;
    clearTimer();

    highlightOptionsResult(isCorrect ? gameState.currentQuestion.correctIndex : -1);

    const currentPlayerId = gameState.turnQueue[gameState.turnIndex];
    const player = gameState.players.find(p => p.id === currentPlayerId);

    if (isCorrect) {
        player.stepScore += 1;
        SFX.correct();
        showToast(`¡Correcto para ${player.name}! (+1)`, 'success');
    } else {
        SFX.wrong();
        showToast(`Incorrecto para ${player.name}`, 'error');
    }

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
        return `
        <div class="px-3 py-2.5 rounded-xl border ${isTurn ? 'bg-indigo-950 border-amber-400' : 'bg-slate-900 border-slate-800'} space-y-1.5">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${p.color}"></span>
                    <span class="text-xs font-extrabold text-slate-100 truncate">${escapeHtml(p.name)}</span>
                </div>
                <span class="font-orbitron font-black text-sm text-cyan-300 ml-2">${p.stepScore}</span>
            </div>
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
7. EVALUACIÓN DE ESCALÓN Y DESEMPATE POR APROXIMACIÓN
   ========================================================================== */
function evaluateStepResults() {
    const activePlayers = gameState.players.filter(p => !p.eliminated);
    const spotsToPromote = activePlayers.length - 1;
    const sorted = [...activePlayers].sort((a, b) => b.stepScore - a.stepScore);

    const cutoffScore = sorted[spotsToPromote - 1].stepScore;
    const eliminatedScore = sorted[spotsToPromote].stepScore;

    if (cutoffScore > eliminatedScore) {
        const promoted = sorted.slice(0, spotsToPromote);
        const eliminated = sorted.slice(spotsToPromote);
        applyStepOutcome(promoted, eliminated);
    } else {
        const guaranteedPromoted = sorted.filter(p => p.stepScore > cutoffScore);
        const tiedPlayers = sorted.filter(p => p.stepScore === cutoffScore);
        const remainingSpots = spotsToPromote - guaranteedPromoted.length;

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
        `Empataron con <strong class="text-amber-300">${tiedPlayers[0].stepScore} aciertos</strong>. Suben <strong class="text-emerald-400">${spotsAvailable}</strong> de estas ${tiedPlayers.length} clases.`;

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
            <p class="text-[11px] text-cyan-300">Defiende: ${escapeHtml(getDefenderText(p))}</p>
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

        diffLabel.textContent = `Dif: ${Number(r.diff.toFixed(2)).toLocaleString('es-AR')} ${isSaved ? '· ¡SUBE!' : '· QUEDA'}`;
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

function applyStepOutcome(promotedPlayers, eliminatedList) {
    const nextStep = gameState.currentStep - 1;
    const elimArray = Array.isArray(eliminatedList) ? eliminatedList : [eliminatedList];

    elimArray.forEach(elimPlayer => {
        elimPlayer.eliminated = true;
        elimPlayer.eliminatedAtStep = gameState.currentStep;
    });

    promotedPlayers.forEach(p => {
        p.step = nextStep;
    });

    SFX.stepUp();
    renderStaircase();

    hideAllSubViews();
    document.getElementById('view-step-summary').classList.remove('hidden');

    document.getElementById('summary-title').textContent =
        nextStep === 1 ? '¡Tenemos a las 2 Clases Finalistas!' : `¡Pasan al Escalón ${nextStep}!`;

    document.getElementById('summary-promoted-list').innerHTML = promotedPlayers.map(p => `
        <div class="flex items-center justify-between bg-slate-950/80 px-3 py-2 rounded-xl border border-emerald-500/30">
            <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full" style="background:${p.color}"></span>
                <span class="font-bold text-white text-sm">${escapeHtml(p.name)}</span>
            </div>
            <span class="text-xs font-bold text-emerald-300">${p.stepScore} aciertos</span>
        </div>
    `).join('');

    document.getElementById('summary-eliminated-list').innerHTML = elimArray.map(elimPlayer => `
        <div class="flex items-center justify-between bg-slate-950/80 px-3 py-3 rounded-xl border border-rose-500/40">
            <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full" style="background:${elimPlayer.color}"></span>
                <span class="font-bold text-rose-200 text-sm">${escapeHtml(elimPlayer.name)}</span>
            </div>
            <span class="text-xs font-bold text-rose-400">${elimPlayer.stepScore} aciertos</span>
        </div>
    `).join('') + `<p class="text-xs text-slate-400 pt-1">¡Gracias por participar en Los 8 Escalones!</p>`;

    // Permitir renovar el defensor de cada clase que continúa
    const defendersBox = document.getElementById('next-defenders-box');
    const defendersInputs = document.getElementById('next-defenders-inputs');
    if (promotedPlayers.length > 0) {
        defendersBox.classList.remove('hidden');
        defendersInputs.innerHTML = promotedPlayers.map(p => `
            <div class="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1">
                <label class="text-xs font-bold flex items-center gap-2" style="color:${p.color}">
                    <span>${escapeHtml(p.name)}</span>
                </label>
                <input type="text" value="${escapeHtml(p.defender)}" maxlength="28"
                    placeholder="Nuevo representante (o vacío para rotación libre)"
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
    const nextStep = gameState.currentStep - 1;

    // Al entrar a cada nuevo escalón, vaciamos el defensor previo para forzar la rotación del nombre
    gameState.players.forEach(p => {
        if (!p.eliminated) {
            p.defender = '';
        }
    });

    if (nextStep <= 1) {
        // Asegurar que haya 2 finalistas para el Escalón 1 (Gran Final)
        const alive = gameState.players.filter(p => !p.eliminated);
        if (alive.length > 2) {
            const sorted = [...alive].sort((a, b) => b.stepScore - a.stepScore);
            sorted.slice(2).forEach(p => {
                p.eliminated = true;
                p.eliminatedAtStep = gameState.currentStep;
            });
        }
        startFinalDuel();
    } else {
        startStepRound(nextStep);
    }
}

/* ==========================================================================
8. LA GRAN FINAL (ESCALÓN 1)
   ========================================================================== */
function startFinalDuel() {
    gameState.currentStep = 1;
    const finalists = gameState.players.filter(p => !p.eliminated);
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

        document.getElementById(`finalist-name-${i}`).textContent = p.name;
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

    const currentPlayer = gameState.finalists[gameState.finalTurnPlayerIdx];
    const categories = ["Cultura General", "Cine y TV", "Deportes", "Geografía", "Historia", "Ciencia", "Música y Arte"];
    const randomCat = categories[Math.floor(Math.random() * categories.length)];

    gameState.currentQuestion = getNextMCQuestion(randomCat);

    const isSuddenDeath = gameState.finalRoundNum > 5;
    document.getElementById('final-turn-banner').textContent =
        `${isSuddenDeath ? 'MUERTE SÚBITA · ' : `RONDA ${gameState.finalRoundNum}/5 · `}TURNO DE ${currentPlayer.name.toUpperCase()}`;
    document.getElementById('final-cat-label').textContent = `Categoría: ${gameState.currentQuestion.cat}`;
    document.getElementById('final-question-text').textContent = gameState.currentQuestion.q;

    const letters = ['A', 'B', 'C', 'D'];
    document.getElementById('final-options-grid').innerHTML = gameState.currentQuestion.shuffledOpts.map((opt, idx) => `
        <button id="final-opt-${idx}" onclick="selectFinalOption(${idx})"
            class="final-opt-btn text-left p-3.5 rounded-xl bg-slate-900 hover:bg-amber-950/40 border border-slate-700 hover:border-amber-400 transition flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-slate-800 text-amber-300 font-orbitron font-bold text-sm flex items-center justify-center flex-shrink-0">
                ${letters[idx]}
            </span>
            <span class="font-semibold text-sm sm:text-base text-white">${escapeHtml(opt)}</span>
        </button>
    `).join('');

    document.getElementById('btn-final-next').classList.add('hidden');
    document.getElementById('btn-final-correct').disabled = false;
    document.getElementById('btn-final-wrong').disabled = false;

    if (gameState.timerSeconds > 0) {
        document.getElementById('final-timer-wrapper').classList.remove('hidden');
        startTimer(gameState.timerSeconds, 'final-timer-bar', 'final-timer-text', () => {
            showToast('¡Tiempo agotado en la Final!', 'warning');
            revealFinalAnswer();
        });
    } else {
        document.getElementById('final-timer-wrapper').classList.add('hidden');
    }
}

function selectFinalOption(idx) {
    if (gameState.finalQuestionAnswered) return;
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
    if (gameState.finalQuestionAnswered) return;
    gameState.finalQuestionAnswered = true;
    clearTimer();

    highlightFinalOptions(isCorrect ? gameState.currentQuestion.correctIndex : -1);

    const player = gameState.finalists[gameState.finalTurnPlayerIdx];
    player.finalLights.push(isCorrect);

    if (isCorrect) {
        SFX.correct();
        showToast(`¡LUZ VERDE para ${player.name}!`, 'success');
    } else {
        SFX.wrong();
        showToast(`LUZ ROJA para ${player.name}`, 'error');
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

    document.getElementById('winner-name-display').textContent = winner.name.toUpperCase();
    document.getElementById('runner-up-display').textContent = `${runnerUp.name} (${runnerUp.finalLights.filter(Boolean).length} luces verdes)`;

    launchConfetti();
}

/* ==========================================================================
9. UTILIDADES: TEMPORIZADOR, NAVEGACIÓN Y CONFETI
   ========================================================================== */
function hideAllSubViews() {
    document.getElementById('view-step-round').classList.add('hidden');
    document.getElementById('view-tiebreaker').classList.add('hidden');
    document.getElementById('view-step-summary').classList.add('hidden');
    document.getElementById('view-final-duel').classList.add('hidden');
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
10. GESTIÓN Y EDICIÓN DEL BANCO DE PREGUNTAS
   ========================================================================== */
function openQuestionModal() {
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

function addCustomMCQuestion() {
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

    mcBank.unshift({ cat, q, opts, ans: correctIdx });
    usedMcIndices.clear();
    saveBanksToStorage();

    document.getElementById('new-mc-q').value = '';
    for (let i = 0; i < 4; i++) document.getElementById(`new-mc-opt${i}`).value = '';

    updateBankSummary();
    showToast('¡Pregunta agregada al banco!', 'success');
}

function addCustomApproxQuestion() {
    const q = document.getElementById('new-approx-q').value.trim();
    const ans = parseFloat(document.getElementById('new-approx-ans').value);
    const unit = document.getElementById('new-approx-unit').value.trim();

    if (!q || isNaN(ans)) {
        showToast('Ingresá una pregunta y un valor numérico exacto.', 'warning');
        return;
    }

    approxBank.unshift({ q, ans, unit: unit || `Valor exacto: ${ans}` });
    usedApproxIndices.clear();
    saveBanksToStorage();

    document.getElementById('new-approx-q').value = '';
    document.getElementById('new-approx-ans').value = '';
    document.getElementById('new-approx-unit').value = '';

    updateBankSummary();
    showToast('¡Pregunta de aproximación agregada!', 'success');
}

function importBulkQuestions() {
    const raw = document.getElementById('bulk-import-text').value.trim();
    if (!raw) {
        showToast('Pegá al menos una línea con el formato indicado.', 'warning');
        return;
    }

    const lines = raw.split('\n');
    let added = 0;

    lines.forEach(line => {
        const parts = line.split('|').map(s => s.trim());
        if (parts.length >= 6) {
            const [cat, q, correctOpt, opt2, opt3, opt4] = parts;
            if (q && correctOpt && opt2 && opt3 && opt4) {
                mcBank.unshift({
                    cat: cat || 'Cultura General',
                    q,
                    opts: [correctOpt, opt2, opt3, opt4],
                    ans: 0
                });
                added++;
            }
        }
    });

    if (added > 0) {
        usedMcIndices.clear();
        saveBanksToStorage();
        document.getElementById('bulk-import-text').value = '';
        renderModalQuestionsList();
        updateBankSummary();
        showToast(`Se importaron ${added} preguntas correctamente.`, 'success');
    } else {
        showToast('No se detectaron líneas válidas. Verificá los separadores "|".', 'error');
    }
}

function restoreDefaultQuestions() {
    mcBank = JSON.parse(JSON.stringify(DEFAULT_MC_QUESTIONS));
    approxBank = JSON.parse(JSON.stringify(DEFAULT_APPROX_QUESTIONS));
    usedMcIndices.clear();
    usedApproxIndices.clear();
    saveBanksToStorage();
    renderModalQuestionsList();
    updateBankSummary();
    showToast('Banco original restaurado.', 'info');
}

function deleteMCQuestion(idx) {
    if (mcBank.length <= 5) {
        showToast('Debe haber al menos 5 preguntas en el banco.', 'warning');
        return;
    }
    mcBank.splice(idx, 1);
    usedMcIndices.clear();
    saveBanksToStorage();
    renderModalQuestionsList();
    updateBankSummary();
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
11. ANIMACIÓN DE CONFETI EN CANVAS PARA EL GANADOR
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
