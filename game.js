const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
if (tg && typeof tg.expand === 'function') {
    tg.expand();
}

function hapticImpact(style) {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(style);
}
function hapticNotify(type) {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred(type);
}
function hapticSelection() {
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
}

const gameStage = document.getElementById('game-stage');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const uiLayer = document.getElementById('ui-layer');
const mainMenu = document.getElementById('main-menu');
const gameOverScreen = document.getElementById('game-over-screen');
const endTitle = document.getElementById('end-title');
const endRank = document.getElementById('end-rank');
const endDesc = document.getElementById('end-desc');

const uiTimingContainer = document.getElementById('timing-container');
const uiTimingSegments = document.getElementById('timing-segments');
const uiCursor = document.getElementById('timing-cursor');
const uiTimer = document.getElementById('timer');
const uiMessage = document.getElementById('message');
const uiKozelWrapper = document.getElementById('kozel-wrapper');
const uiLetterPopup = document.getElementById('letter-popup');
const uiPortraitBox = document.getElementById('gk-portrait-box');
const portraitCanvas = document.getElementById('gk-portrait-canvas');
const portraitCtx = portraitCanvas.getContext('2d');
portraitCtx.imageSmoothingEnabled = false;
const uiLivesCount = document.getElementById('lives-count');
const uiRespectScore = document.getElementById('respect-score');
const btnSoundToggle = document.getElementById('btn-sound-toggle');
const uiJuggling = document.getElementById('juggling-ui');
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnShoot = document.getElementById('btn-shoot');
const shotMenu = document.getElementById('shot-menu');
const powerContainer = document.getElementById('power-container');
const uiPowerSegments = document.getElementById('power-segments');
const powerCursor = document.getElementById('power-cursor');

const modalRules = document.getElementById('modal-rules');
const modalRecords = document.getElementById('modal-records');
const recRespect = document.getElementById('rec-respect');
const recTime = document.getElementById('rec-time');
const kozelSpans = [
    document.getElementById('k-0'),
    document.getElementById('k-1'),
    document.getElementById('k-2'),
    document.getElementById('k-3'),
    document.getElementById('k-4')
];

// ============================================================================
// ЗВУКОВОЙ ДВИЖОК (Web Audio API: синтез ударов, штанги, сирены, эмбиента)
// ============================================================================
let soundMuted = localStorage.getItem('kozel_muted') === '1';
let audioCtx = null;
let noiseBuffer = null;
let nextAmbientAt = 0;

function ensureAudio() {
    if (soundMuted) return null;
    if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
        // Генерация короткого буфера шума для шлепка мяча и пыли
        const len = Math.floor(audioCtx.sampleRate * 0.25);
        noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

function renderSoundButtonIcon() {
    if (!btnSoundToggle) return;
    btnSoundToggle.classList.toggle('muted', soundMuted);
    // Чёткий 12x12 пиксельный динамик без эмодзи
    const col = soundMuted ? '#c84438' : '#f4e0c0';
    const wave = soundMuted
        ? '<rect x="8" y="4" width="1" height="1" fill="#c84438"/><rect x="10" y="4" width="1" height="1" fill="#c84438"/><rect x="9" y="5" width="1" height="1" fill="#c84438"/><rect x="8" y="6" width="1" height="1" fill="#c84438"/><rect x="10" y="6" width="1" height="1" fill="#c84438"/>'
        : '<rect x="8" y="4" width="1" height="4" fill="#e8a848"/><rect x="10" y="3" width="1" height="6" fill="#e8a848"/>';
    btnSoundToggle.innerHTML = `<svg width="16" height="16" viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="2" y="4" width="2" height="4" fill="${col}"/><rect x="4" y="3" width="1" height="6" fill="${col}"/><rect x="5" y="2" width="2" height="8" fill="${col}"/>${wave}</svg>`;
}

if (btnSoundToggle) {
    renderSoundButtonIcon();
    btnSoundToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        soundMuted = !soundMuted;
        localStorage.setItem('kozel_muted', soundMuted ? '1' : '0');
        renderSoundButtonIcon();
        if (!soundMuted) {
            ensureAudio();
            playSound('tick');
        }
    });
}

function playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.14, delay = 0) {
    const ac = ensureAudio();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
}

function playNoiseBurst(filterFreq, duration, gainPeak = 0.1) {
    const ac = ensureAudio();
    if (!ac || !noiseBuffer) return;
    const t0 = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const flt = ac.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.Q.setValueAtTime(1.4, t0);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainPeak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.01);
}

function playSound(kind) {
    if (soundMuted) return;
    switch (kind) {
        case 'tick':
            playTone(520, 620, 0.05, 'square', 0.05);
            break;
        case 'foot':
            playTone(135, 52, 0.09, 'triangle', 0.20);
            playNoiseBurst(750, 0.05, 0.09);
            break;
        case 'knee':
            playTone(95, 42, 0.08, 'sine', 0.18);
            playNoiseBurst(420, 0.04, 0.06);
            break;
        case 'ideal':
            playTone(155, 58, 0.11, 'triangle', 0.24);
            playTone(440, 587, 0.09, 'sine', 0.09, 0.01);
            playNoiseBurst(1100, 0.055, 0.11);
            break;
        case 'kick':
            playTone(160, 38, 0.14, 'triangle', 0.28);
            playNoiseBurst(620, 0.08, 0.14);
            break;
        case 'post':
            // Звонкий металлический удар об ржавую трубу ("ТДЫЫЫНЬ!")
            playTone(468, 456, 0.55, 'triangle', 0.20);
            playTone(938, 912, 0.42, 'sine', 0.12);
            playTone(1410, 1380, 0.28, 'sine', 0.07);
            playNoiseBurst(1800, 0.05, 0.10);
            break;
        case 'save':
            playTone(220, 140, 0.12, 'square', 0.08);
            playNoiseBurst(500, 0.07, 0.08);
            break;
        case 'goal':
            playTone(392, 392, 0.10, 'square', 0.09, 0.00);
            playTone(523, 523, 0.11, 'square', 0.09, 0.09);
            playTone(659, 659, 0.18, 'square', 0.10, 0.18);
            break;
        case 'win':
            playTone(392, 392, 0.10, 'square', 0.09, 0.00);
            playTone(523, 523, 0.10, 'square', 0.09, 0.10);
            playTone(659, 659, 0.10, 'square', 0.09, 0.20);
            playTone(784, 784, 0.30, 'square', 0.11, 0.30);
            break;
        case 'miss':
            playTone(310, 165, 0.22, 'sawtooth', 0.08);
            break;
        case 'alarm':
            // Дворовая автосигнализация 2000-х на фоне ("ПИК-ПИК-ПИК!")
            playTone(1320, 1520, 0.09, 'square', 0.045, 0.05);
            playTone(1320, 1520, 0.09, 'square', 0.045, 0.22);
            playTone(1320, 1520, 0.09, 'square', 0.045, 0.39);
            break;
        case 'mom':
            playTone(523, 587, 0.14, 'sine', 0.07, 0.00);
            playTone(440, 494, 0.20, 'sine', 0.07, 0.18);
            break;
    }
}

function tickAmbientAudio(nowMs) {
    if (soundMuted || !audioCtx || audioCtx.state !== 'running') return;
    if (nowMs < nextAmbientAt) return;
    nextAmbientAt = nowMs + 3400 + Math.random() * 4200;
    // Тихий вечерний щебет стрижа вдалеке
    playTone(2350, 2850, 0.06, 'sine', 0.016, 0.00);
    playTone(2650, 2200, 0.05, 'sine', 0.014, 0.09);
}

// ============================================================================
// ПИКСЕЛЬНЫЕ ЖИЗНИ (3 мяча SVG без эмодзи) И СЕГМЕНТИРОВАННЫЕ ШКАЛЫ
// ============================================================================
function buildBallIconSvg(active) {
    if (active) {
        return `<svg class="pixel-life-ball" viewBox="0 0 12 12" shape-rendering="crispEdges">
            <rect x="3" y="1" width="6" height="1" fill="#141014"/>
            <rect x="2" y="2" width="1" height="1" fill="#141014"/><rect x="9" y="2" width="1" height="1" fill="#141014"/>
            <rect x="1" y="3" width="1" height="6" fill="#141014"/><rect x="10" y="3" width="1" height="6" fill="#141014"/>
            <rect x="2" y="9" width="1" height="1" fill="#141014"/><rect x="9" y="9" width="1" height="1" fill="#141014"/>
            <rect x="3" y="10" width="6" height="1" fill="#141014"/>
            <rect x="3" y="2" width="6" height="8" fill="#f4e0c0"/><rect x="2" y="3" width="8" height="6" fill="#f4e0c0"/>
            <rect x="6" y="7" width="3" height="2" fill="#93685e"/><rect x="8" y="5" width="2" height="3" fill="#93685e"/>
            <rect x="4" y="4" width="3" height="3" fill="#c84438"/><rect x="5" y="3" width="2" height="1" fill="#e8a848"/>
            <rect x="3" y="3" width="1" height="2" fill="#2c6098"/>
        </svg>`;
    }
    return `<svg class="pixel-life-ball" viewBox="0 0 12 12" shape-rendering="crispEdges">
        <rect x="3" y="1" width="6" height="1" fill="#412923"/>
        <rect x="1" y="3" width="1" height="6" fill="#412923"/><rect x="10" y="3" width="1" height="6" fill="#412923"/>
        <rect x="3" y="10" width="6" height="1" fill="#412923"/>
        <rect x="3" y="2" width="6" height="8" fill="#2b2232"/><rect x="2" y="3" width="8" height="6" fill="#2b2232"/>
    </svg>`;
}

const TIMING_SEG_COUNT = 20;
const POWER_SEG_COUNT = 16;
const timingSegEls = [];
const powerSegEls = [];

function initSegmentedBars() {
    if (uiTimingSegments && timingSegEls.length === 0) {
        for (let i = 0; i < TIMING_SEG_COUNT; i++) {
            const el = document.createElement('div');
            const pct = ((i + 0.5) / TIMING_SEG_COUNT) * 100;
            const gL = targetZone.pos - targetZone.greenWidth * 0.5;
            const gR = targetZone.pos + targetZone.greenWidth * 0.5;
            const yL = gL - targetZone.yellowWidth;
            const yR = gR + targetZone.yellowWidth;
            let cls = 't-seg';
            if (pct >= gL && pct <= gR) cls += ' green';
            else if (pct >= yL && pct <= yR) cls += ' yellow';
            el.className = cls;
            uiTimingSegments.appendChild(el);
            timingSegEls.push(el);
        }
    }
    if (uiPowerSegments && powerSegEls.length === 0) {
        for (let i = 0; i < POWER_SEG_COUNT; i++) {
            const el = document.createElement('div');
            el.className = 'p-seg';
            uiPowerSegments.appendChild(el);
            powerSegEls.push(el);
        }
    }
}

function updatePowerSegmentsUI(pct) {
    const activeCount = Math.round((pct / 100) * POWER_SEG_COUNT);
    for (let i = 0; i < POWER_SEG_COUNT; i++) {
        const el = powerSegEls[i];
        if (!el) continue;
        const zone = i < 6 ? 'low' : (i < 12 ? 'mid' : 'high');
        el.className = i < activeCount ? ('p-seg on ' + zone) : 'p-seg';
    }
}

// ============================================================================
// ЗАГРУЗКА ЕДИНЫХ 1x АССЕТОВ (Виртуальный холст шириной 240px, БЕЗ gk.png)
// ============================================================================
const assets = {
    bg: { img: new Image(), ready: false },
    bg_anim_sheet: { img: new Image(), ready: false },
    menu_bg: { img: new Image(), ready: false },
    menu_anim_sheet: { img: new Image(), ready: false },
    menu_babushkas_sheet: { img: new Image(), ready: false },
    menu_hero_sheet: { img: new Image(), ready: false },
    goals: { img: new Image(), ready: false },
    gk_sheet: { img: new Image(), ready: false },
    gk_portrait_sheet: { img: new Image(), ready: false },
    ball: { img: new Image(), ready: false },
    ball_sheet: { img: new Image(), ready: false },
    feet_sheet: { img: new Image(), ready: false }
};

const BALL_SHEET_META = {
    frameWidth: 36,
    frameHeight: 36,
    frameCount: 6
};

const BG_ANIM_META = {
    frameWidth: 32,
    frameHeight: 16
};

const PORTRAIT_META = {
    frameWidth: 96,
    frameHeight: 96,
    tags: {
        focused: { from: 0, durations: [1800, 130, 650] },
        nervous: { from: 3, durations: [220, 220] },
        angry:   { from: 5, durations: [110, 110] },
        proud:   { from: 7, durations: [320, 240] },
        laugh:   { from: 9, durations: [140, 140] }
    }
};

const KOZEL_CHARS = ['К', 'О', 'З', 'Ё', 'Л'];

const GK_SHEET_META = {
    frameWidth: 80,
    frameHeight: 52,
    tags: {
        idle:            { from: 0,  to: 3,  durations: [160, 150, 160, 150] },
        dive_right:      { from: 4,  to: 7,  durations: [65, 85, 140, 140] },
        dive_left:       { from: 8,  to: 11, durations: [65, 85, 140, 140] },
        low_dive_right:  { from: 12, to: 15, durations: [65, 85, 140, 140] },
        low_dive_left:   { from: 16, to: 19, durations: [65, 85, 140, 140] },
        foot_save_right: { from: 20, to: 23, durations: [65, 80, 140, 120] },
        foot_save_left:  { from: 24, to: 27, durations: [65, 80, 140, 120] },
        catch_center:    { from: 28, to: 31, durations: [75, 90, 140, 140] },
        taunt_point:     { from: 32, to: 35, durations: [120, 110, 120, 110] },
        taunt_bend:      { from: 36, to: 39, durations: [115, 115, 115, 115] }
    }
};

const FEET_SHEET_META = {
    frameWidth: 128,
    frameHeight: 112,
    tags: {
        foot_left:  { from: 0, to: 2,  durations: [50, 115, 100] },
        foot_right: { from: 3, to: 5,  durations: [50, 115, 100] },
        knee_left:  { from: 6, to: 8,  durations: [50, 115, 100] },
        knee_right: { from: 9, to: 11, durations: [50, 115, 100] }
    }
};

const MENU_BABUSHKAS_META = {
    frameWidth: 350,
    frameHeight: 269,
    tags: {
        chat: { from: 0, to: 3, durations: [260, 260, 260, 260] }
    }
};

const MENU_HERO_META = {
    frameWidth: 204,
    frameHeight: 447,
    tags: {
        idle: { from: 0, to: 3, durations: [420, 260, 420, 140] }
    }
};

const ASSET_VERSION = '42';

Object.keys(assets).forEach(key => {
    assets[key].img.onload = () => {
        assets[key].ready = true;
        if (key === 'goals' || key === 'gk_sheet') {
            updateScreenMetrics();
        }
    };
    assets[key].img.src = 'assets/' + key + '.png?v=' + ASSET_VERSION;
});

const SHOT_CONFIG = {
    toe:      { cost: 1, missBonus: 0,  saveBonus: 0,  arc: 20 },
    instep:   { cost: 1, missBonus: -1, saveBonus: -4, arc: 32 },
    head:     { cost: 2, missBonus: 6,  saveBonus: 8,  arc: 52 },
    knee:     { cost: 3, missBonus: 12, saveBonus: 15, arc: 44 },
    scissors: { cost: 5, missBonus: 22, saveBonus: 25, arc: 68 }
};

// ЕДИНАЯ ПИКСЕЛЬНАЯ СЕТКА 9:16 (576x1024 под HD-меню и 2x для 1x-ассетов поля)
const VIRTUAL_W = 576;
const VIRTUAL_H = 1024;
const GAME_SCALE = 2;
let ballBaseRadius = 32;
const BALL_START_RADIUS = 12;

let gkWidth = 102;
let gkHeight = 156;
let gkX = 0;
let gkAnimStartX = 0;
let gkAnimEndX = 0;
let gkVelocityX = 0;

let groundLevel = 838;
let ceilingLevel = 276;
let goalBounds = { x: 118, y: 318, width: 340, height: 226, bottomY: 544 };

let screenShake = 0;
let hitStopTimer = 0;
let particles = [];
let ballTrail = [];
let impactRings = [];
let floatingTexts = [];
let footKickLeft = 0;
let footKickRight = 0;
let footCooldownUntil = { left: 0, right: 0 };
const JUGGLE_WHIFF_COOLDOWN_MS = 450;
const JUGGLE_OTHER_FOOT_STUMBLE_MS = 220;
const JUGGLE_MASH_PENALTY_MS = 260;
const JUGGLE_CENTER_TOLERANCE = 20;
let feetAnim = { tag: null, startTime: 0 };
let gkAnimTag = 'idle';
let gkPortraitMood = 'focused';
let letterTimers = [];
let messageVisible = false;
let lastMessageAt = 0;
let carAlarmBlinkUntil = 0;
let momCallShown = false;

function showMessage(text, color = '#e8a848') {
    uiMessage.innerText = text;
    uiMessage.style.color = color;
    uiMessage.style.borderColor = color;
    uiMessage.classList.remove('hidden');
    messageVisible = true;
    lastMessageAt = performance.now();
}

function hideMessage() {
    uiMessage.classList.add('hidden');
    messageVisible = false;
}

function setPortraitMood(mood) {
    const resolved = (mood === 'focused' && kozelLetters >= 4) ? 'nervous' : mood;
    if (gkPortraitMood === resolved && uiPortraitBox.classList.contains('mood-' + resolved)) return;
    gkPortraitMood = resolved;
    uiPortraitBox.className = 'mood-' + resolved;
}

function spawnFloatingText(x, y, text, color = '#7ab468') {
    floatingTexts.push({
        x: Math.round(x),
        y: Math.round(y),
        text,
        color,
        vy: -0.64,
        life: 0.72,
        maxLife: 0.72
    });
}

function spawnImpactRing(x, y, color = '#f4e0c0', maxR = 40) {
    impactRings.push({ x: Math.round(x), y: Math.round(y), r: 6, maxR, color, alpha: 0.9 });
}

function spawnDust(x, y, count = 6, color = '182, 152, 122') {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: Math.round(x + (Math.random() - 0.5) * 28),
            y: Math.round(y + (Math.random() - 0.5) * 8),
            vx: (Math.random() - 0.5) * 2.8,
            vy: -0.5 - Math.random() * 1.8,
            size: Math.random() > 0.45 ? 4 : 2,
            alpha: 0.85,
            life: 0.35 + Math.random() * 0.25,
            color
        });
    }
}

function addScreenShake(amount) {
    screenShake = Math.min(14, Math.max(screenShake, amount * 1.1));
}

function getGoalInnerBounds() {
    const insetX = goalBounds.width * 0.095;
    const insetTop = goalBounds.height * 0.11;
    const insetBottom = goalBounds.height * 0.105;
    return {
        minX: goalBounds.x + insetX,
        maxX: goalBounds.x + goalBounds.width - insetX,
        minY: goalBounds.y + insetTop,
        maxY: goalBounds.bottomY - insetBottom
    };
}

let lives = 3;
let respect = 0;
let jugglingCount = 0;
let kozelLetters = 0;
let gameStartTime = 0;
let gameState = 'MENU';
let roundTimerId = null;

let ball = {
    x: 288, y: 420, size: 32,
    vx: 0, vy: 0, sizeSpeed: 0, ay: 0,
    rotation: 0, spinPhase: 0, spinSpeed: 0.08,
    scaleX: 1, scaleY: 1, hoverBaseY: 0, postPhysics: false
};

let targetGoalX = 0, targetGoalY = 0;
let selectedShotType = 'toe';
let selectedShotCost = 1;
let powerCursorPos = 0, powerDirection = 1, selectedPower = 50;
let animStartX = 0, animStartY = 0, animEndX = 0, animEndY = 0, animProgress = 0;
let shotArcHeight = 28;
let shotCurveX = 0;
let receptionProgress = 0;
let receptionStartY = 0;
let receptionTargetY = 0;
let shotOutcome = 'GOAL';

let cursor = { pos: 0, speed: 1.3, direction: 1 };
const targetZone = { pos: 50, greenWidth: 10, yellowWidth: 15 };
let timeLeft = 10.0;
let lastFrameTime = performance.now();

function updateScreenMetrics() {
    const stageH = Math.max(1, gameStage ? gameStage.clientHeight : window.innerHeight);

    canvas.width = VIRTUAL_W;
    canvas.height = VIRTUAL_H;
    ctx.imageSmoothingEnabled = false;

    const isCompact = stageH <= 540;
    ballBaseRadius = 32;

    const topHudReserve = Math.round(canvas.height * (isCompact ? 0.25 : 0.27));
    groundLevel = canvas.height - (isCompact ? 160 : 186);
    ceilingLevel = topHudReserve;

    // Ворота HD 340x226 (или масштаб под загруженный ассет)
    const goalW = assets.goals.ready ? assets.goals.img.width : 340;
    const goalH = assets.goals.ready ? assets.goals.img.height : 226;
    const availableH = Math.max(240, groundLevel - topHudReserve - 32);
    const goalY = Math.round(topHudReserve + Math.max(12, (availableH - goalH) * 0.14));

    goalBounds = {
        x: Math.round((VIRTUAL_W - goalW) * 0.5),
        y: goalY,
        width: goalW,
        height: goalH,
        bottomY: goalY + goalH
    };

    // Вратарь 3x от 80x52 -> 240x156 (ширина корпуса 34*3 = 102px, 69% от высоты ворот)
    const gkScale = 3;
    gkHeight = 52 * gkScale;
    gkWidth = 34 * gkScale;

    const minGkX = goalBounds.x + 28;
    const maxGkX = goalBounds.x + goalBounds.width - 28 - gkWidth;
    if (gkX < minGkX || gkX > maxGkX || gkX === 0) {
        gkX = Math.round(goalBounds.x + (goalBounds.width - gkWidth) * 0.5);
    }

    if (ball.y > groundLevel - ball.size) {
        ball.y = Math.max(ceilingLevel + ball.size, groundLevel - ball.size);
    }

    if (gameState === 'AIMING' || gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        const inner = getGoalInnerBounds();
        if (targetGoalX !== 0 || targetGoalY !== 0) {
            targetGoalX = Math.max(inner.minX, Math.min(inner.maxX, targetGoalX));
            targetGoalY = Math.max(inner.minY, Math.min(inner.maxY, targetGoalY));
        }
    }
}

window.addEventListener('resize', updateScreenMetrics);
initSegmentedBars();
updateScreenMetrics();

function clearRoundTimer() {
    if (roundTimerId !== null) {
        clearTimeout(roundTimerId);
        roundTimerId = null;
    }
    while (letterTimers.length > 0) {
        clearTimeout(letterTimers.pop());
    }
}

function resetVisualEffects() {
    screenShake = 0;
    hitStopTimer = 0;
    particles = [];
    ballTrail = [];
    impactRings = [];
    floatingTexts = [];
    footKickLeft = 0;
    footKickRight = 0;
    feetAnim.tag = null;
    feetAnim.startTime = 0;
    gkAnimTag = 'idle';
    ball.postPhysics = false;
    carAlarmBlinkUntil = 0;
    uiLetterPopup.style.display = 'none';
    uiLetterPopup.classList.remove('animate');
    kozelSpans.forEach(sp => sp.classList.remove('pop'));
    setPortraitMood('focused');
}

function pickTauntTag() {
    return Math.random() < 0.5 ? 'taunt_point' : 'taunt_bend';
}

function closeModals() {
    modalRules.style.display = 'none';
    modalRecords.style.display = 'none';
}

function initMenu() {
    clearRoundTimer();
    resetVisualEffects();
    closeModals();
    gameState = 'MENU';
    uiLayer.style.display = 'none';
    gameOverScreen.style.display = 'none';
    mainMenu.style.display = 'flex';
}

function startNewGame() {
    ensureAudio();
    playSound('tick');
    clearRoundTimer();
    resetVisualEffects();
    closeModals();
    mainMenu.style.display = 'none';
    gameOverScreen.style.display = 'none';
    uiLayer.style.display = 'flex';
    lives = 3;
    respect = 0;
    kozelLetters = 0;
    momCallShown = false;
    gameStartTime = performance.now();
    lastFrameTime = performance.now();
    updateScreenMetrics();
    updateUI();
    startReception();
}

function updateUI() {
    uiRespectScore.innerText = respect;
    let html = '';
    for (let i = 0; i < 3; i++) {
        html += buildBallIconSvg(i < lives);
    }
    uiLivesCount.innerHTML = html;
    for (let i = 0; i < 5; i++) {
        if (i < kozelLetters) kozelSpans[i].classList.add('active');
        else kozelSpans[i].classList.remove('active');
    }
}

function saveRecord(newRespect, timeTaken) {
    const rawRespect = localStorage.getItem('kozel_respect');
    const bestRespect = rawRespect !== null ? Number(rawRespect) : 0;
    if (newRespect > bestRespect) localStorage.setItem('kozel_respect', String(newRespect));

    if (typeof timeTaken === 'number' && Number.isFinite(timeTaken)) {
        const rawTime = localStorage.getItem('kozel_time');
        const bestTime = rawTime !== null ? Number(rawTime) : Infinity;
        if (timeTaken < bestTime) localStorage.setItem('kozel_time', String(timeTaken));
    }
}

document.getElementById('btn-menu-start').addEventListener('click', startNewGame);
document.getElementById('btn-menu-exit').addEventListener('click', () => {
    if (tg && typeof tg.close === 'function' && tg.initData) tg.close();
    else window.close();
});
document.getElementById('btn-menu-rules').addEventListener('click', () => {
    ensureAudio(); playSound('tick');
    modalRecords.style.display = 'none';
    modalRules.style.display = 'block';
});
document.getElementById('btn-menu-records').addEventListener('click', () => {
    ensureAudio(); playSound('tick');
    modalRules.style.display = 'none';
    recRespect.innerText = localStorage.getItem('kozel_respect') || 0;
    const bTime = localStorage.getItem('kozel_time');
    recTime.innerText = bTime !== null ? bTime : '--';
    modalRecords.style.display = 'block';
});
document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
        playSound('tick');
        e.target.parentElement.style.display = 'none';
    });
});
document.getElementById('btn-end-retry').addEventListener('click', startNewGame);
document.getElementById('btn-end-home').addEventListener('click', initMenu);

function startReception() {
    clearRoundTimer();
    if (lives <= 0) return processGameOver(false);
    if (kozelLetters >= 5) return processGameOver(true);

    gameState = 'RECEPTION';
    gkAnimTag = 'idle';
    setPortraitMood('focused');
    uiLetterPopup.style.display = 'none';
    timeLeft = 10.0;
    ballTrail = [];
    ball.postPhysics = false;

    ball.x = VIRTUAL_W * 0.5;
    receptionStartY = goalBounds.bottomY - 12;
    receptionTargetY = Math.max(goalBounds.bottomY + 52, groundLevel - ballBaseRadius * 1.15);
    receptionProgress = 0;
    ball.y = receptionStartY;
    ball.size = BALL_START_RADIUS;
    ball.rotation = 0;
    ball.spinPhase = 0;
    ball.spinSpeed = 0.14;
    ball.scaleX = 1;
    ball.scaleY = 1;
    ball.vx = 0;
    ball.vy = 0;
    ball.ay = 0;

    cursor.pos = Math.random() * 100;
    cursor.speed = 1.3;

    uiTimingContainer.style.display = 'block';
    uiJuggling.style.display = 'none';
    shotMenu.style.display = 'none';
    powerContainer.style.display = 'none';

    if (lives === 1 && !momCallShown) {
        momCallShown = true;
        setPortraitMood('proud');
        playSound('mom');
        showMessage('МАМА С БАЛКОНА: ДОМОЙ УЖИНАТЬ!', '#e8a848');
    } else {
        showMessage('ПРИНИМАЙ МЯЧ!', '#f4e0c0');
    }
}

function getJuggleZones() {
    const playHeight = Math.max(140, groundLevel - ceilingLevel);
    const minBelowGoal = goalBounds.bottomY + 8;
    const desiredKneeTop = groundLevel - Math.min(192, Math.max(132, playHeight * 0.44));
    const kneeTop = Math.round(Math.min(groundLevel - 104, Math.max(minBelowGoal, desiredKneeTop)));
    const footTop = Math.round(groundLevel - Math.min(108, Math.max(76, (groundLevel - kneeTop) * 0.58)));
    const idealTop = Math.round(groundLevel - Math.min(52, Math.max(36, (groundLevel - kneeTop) * 0.30)));
    const dropY = groundLevel - ball.size * 0.45;
    return { kneeTop, footTop, idealTop, dropY };
}

function resetFootCooldowns() {
    footCooldownUntil.left = 0;
    footCooldownUntil.right = 0;
    btnLeft.classList.remove('cooldown');
    btnRight.classList.remove('cooldown');
    btnLeft.textContent = 'Л';
    btnRight.textContent = 'П';
}

function updateFootCooldownUI(now) {
    const leftRem = footCooldownUntil.left - now;
    const rightRem = footCooldownUntil.right - now;
    if (leftRem > 0) {
        if (!btnLeft.classList.contains('cooldown')) btnLeft.classList.add('cooldown');
        const txt = (leftRem / 1000).toFixed(1);
        if (btnLeft.textContent !== txt) btnLeft.textContent = txt;
    } else {
        if (btnLeft.classList.contains('cooldown')) btnLeft.classList.remove('cooldown');
        if (btnLeft.textContent !== 'Л') btnLeft.textContent = 'Л';
    }
    if (rightRem > 0) {
        if (!btnRight.classList.contains('cooldown')) btnRight.classList.add('cooldown');
        const txt = (rightRem / 1000).toFixed(1);
        if (btnRight.textContent !== txt) btnRight.textContent = txt;
    } else {
        if (btnRight.classList.contains('cooldown')) btnRight.classList.remove('cooldown');
        if (btnRight.textContent !== 'П') btnRight.textContent = 'П';
    }
}

function startJuggling(isPerfect) {
    gameState = 'JUGGLING';
    jugglingCount = 0;
    resetFootCooldowns();
    btnShoot.style.display = 'none';
    uiTimingContainer.style.display = 'none';
    uiJuggling.style.display = 'flex';
    if (isPerfect) {
        respect += 50;
        updateUI();
        addScreenShake(4);
        playSound('ideal');
    } else {
        playSound('foot');
    }
    showMessage(
        isPerfect ? 'ЧЁТКИЙ ПРИЁМ +50! ЧЕКАНЬ!' : 'НАЧЕКАНЬ МИНИМУМ 3 РАЗА!',
        isPerfect ? '#7ab468' : '#e8a848'
    );

    const playHeight = Math.max(140, groundLevel - ceilingLevel);
    ballTrail = [];
    ball.postPhysics = false;
    ball.size = ballBaseRadius;
    ball.y = Math.max(goalBounds.bottomY + 40, ceilingLevel + playHeight * 0.55);
    ball.x = VIRTUAL_W * 0.5;
    ball.vy = -Math.min(5.2, playHeight * 0.018);
    ball.vx = (Math.random() - 0.5) * 4.0;
    ball.ay = 0.26;
    ball.spinSpeed = 0.12;
    ball.scaleX = 0.84;
    ball.scaleY = 1.22;
    spawnImpactRing(ball.x, ball.y, '#e8a848', 36);
}

function playFootAnimation(foot, isKnee) {
    if (foot === 'left') {
        footKickLeft = 24;
        feetAnim.tag = isKnee ? 'knee_left' : 'foot_left';
        feetAnim.startTime = performance.now();
        spawnDust(VIRTUAL_W * 0.5 - 48, groundLevel + 8, isKnee ? 3 : 5);
    } else {
        footKickRight = 24;
        feetAnim.tag = isKnee ? 'knee_right' : 'foot_right';
        feetAnim.startTime = performance.now();
        spawnDust(VIRTUAL_W * 0.5 + 48, groundLevel + 8, isKnee ? 3 : 5);
    }
}

function hitBall(foot) {
    if (gameState !== 'JUGGLING' || ball.y >= groundLevel) return;
    ensureAudio();
    const now = performance.now();
    if (now < footCooldownUntil[foot]) {
        footCooldownUntil[foot] = Math.max(footCooldownUntil[foot], now + JUGGLE_MASH_PENALTY_MS);
        updateFootCooldownUI(now);
        return;
    }

    const zones = getJuggleZones();
    if (ball.y < zones.kneeTop || ball.vy < -2.0) {
        const otherFoot = foot === 'left' ? 'right' : 'left';
        footCooldownUntil[foot] = now + JUGGLE_WHIFF_COOLDOWN_MS;
        footCooldownUntil[otherFoot] = Math.max(footCooldownUntil[otherFoot], now + JUGGLE_OTHER_FOOT_STUMBLE_MS);
        updateFootCooldownUI(now);
        playFootAnimation(foot, ball.y < zones.footTop);
        const whiffX = VIRTUAL_W * 0.5 + (foot === 'left' ? -56 : 56);
        const whiffText = (ball.vy < -2.0) ? 'РАНО!' : 'МИМО!';
        spawnFloatingText(whiffX, groundLevel - 48, whiffText, '#c84438');
        playSound('tick');
        hapticImpact('light');
        return;
    }

    const centerX = VIRTUAL_W * 0.5;
    const diffX = ball.x - centerX;
    const isCenter = Math.abs(diffX) <= JUGGLE_CENTER_TOLERANCE;

    if (isCenter || (foot === 'left' && diffX < -JUGGLE_CENTER_TOLERANCE) || (foot === 'right' && diffX > JUGGLE_CENTER_TOLERANCE)) {
        const isKneeHit = ball.y < zones.footTop;
        const isIdealHit = !isKneeHit && ball.y >= zones.idealTop;

        const pts = isIdealHit ? 25 : (isKneeHit ? 15 : 10);
        respect += pts;
        jugglingCount++;
        updateUI();

        const sameSideRoll = Math.random();
        const sameSideChance = isIdealHit ? 0.24 : 0.34;
        const crossDir = (foot === 'left') ? 1 : -1;
        if (sameSideRoll < sameSideChance) {
            ball.vx = -crossDir * (0.9 + Math.random() * 2.3);
        } else {
            const baseCross = isKneeHit ? (2.0 + Math.random() * 2.9) : (2.7 + Math.random() * 4.0);
            const earlyWildness = (!isIdealHit && !isKneeHit && ball.y < zones.footTop + 28) ? 1.25 : 1.0;
            ball.vx = crossDir * baseCross * earlyWildness;
        }

        if ((ball.x < ball.size * 1.6 && ball.vx < 0) || (ball.x > VIRTUAL_W - ball.size * 1.6 && ball.vx > 0)) {
            ball.vx *= 0.65;
        }

        ball.ay = Math.min(0.40, ball.ay + 0.008);
        ball.vy = isKneeHit
            ? (-7.8 - Math.random() * 1.2)
            : (isIdealHit ? (-10.0 - Math.random() * 1.0) : (-9.2 - Math.random() * 1.2));
        ball.spinSpeed = (ball.vx >= 0 ? 0.18 : -0.18) + (Math.random() - 0.5) * 0.12;

        ball.scaleX = isIdealHit ? 1.38 : (isKneeHit ? 1.22 : 1.30);
        ball.scaleY = isIdealHit ? 0.64 : (isKneeHit ? 0.80 : 0.70);
        const ringColor = isIdealHit ? '#e8a848' : (isKneeHit ? '#48a2e0' : '#7ab468');
        spawnImpactRing(ball.x, ball.y + ball.size * 0.35, ringColor, isIdealHit ? 44 : (isKneeHit ? 30 : 36));

        if (isIdealHit) {
            hitStopTimer = 0.03;
            addScreenShake(2.5);
            playSound('ideal');
        } else {
            playSound(isKneeHit ? 'knee' : 'foot');
        }

        playFootAnimation(foot, isKneeHit);

        const hitLabel = isIdealHit ? 'ИДЕАЛ +25' : (isKneeHit ? 'КОЛЕНО +15' : 'СТОПА +10');
        const hitColor = isIdealHit ? '#e8a848' : (isKneeHit ? '#8cdaff' : '#7ab468');
        spawnFloatingText(ball.x, Math.max(ceilingLevel + 20, ball.y - ball.size - 8), hitLabel, hitColor);
        if (jugglingCount >= 3) {
            btnShoot.style.display = 'flex';
            if (jugglingCount === 3) {
                spawnFloatingText(VIRTUAL_W * 0.5, groundLevel - 36, 'МОЖНО БИТЬ!', '#e8a848');
            }
        }
        hapticImpact(isIdealHit ? 'heavy' : (isKneeHit ? 'medium' : 'light'));
    } else {
        loseLife('НЕ ТУ НОГУ НАЖАЛ!');
    }
}

btnLeft.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    hideMessage();
    hitBall('left');
});
btnRight.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    hideMessage();
    hitBall('right');
});
btnShoot.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    playSound('tick');
    if (gameState === 'JUGGLING') startAimingPhase();
});

function startAimingPhase() {
    gameState = 'AIMING';
    targetGoalX = 0;
    targetGoalY = 0;
    uiJuggling.style.display = 'none';
    ballTrail = [];
    ball.vy = 0;
    ball.ay = 0;
    ball.vx = 0;
    ball.hoverBaseY = Math.min(groundLevel - ball.size - 16, Math.max(goalBounds.bottomY + 36, ball.y));
    ball.y = ball.hoverBaseY;
    ball.spinSpeed = 0.05;
    showMessage('ТАПНИ В СТВОР ВОРОТ!', '#e8a848');
}

document.querySelectorAll('.shot-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        if (gameState !== 'SELECT_SHOT') return;
        playSound('tick');
        const shotType = btn.getAttribute('data-type');
        const cfg = SHOT_CONFIG[shotType] || {
            cost: parseInt(btn.getAttribute('data-cost'), 10) || 1,
            missBonus: 0, saveBonus: 0
        };
        selectedShotType = shotType;
        selectedShotCost = cfg.cost;
        shotMenu.style.display = 'none';
        startPowerPhase();
    });
});

function startPowerPhase() {
    gameState = 'POWER';
    powerContainer.style.display = 'flex';
    powerCursorPos = 0;
    powerDirection = 1;
    updatePowerSegmentsUI(0);
    showMessage('ЖМИ ЭКРАН НА СИЛУ!', '#f4e0c0');
}

function confirmPower() {
    if (gameState !== 'POWER') return;
    selectedPower = powerCursorPos;
    powerContainer.style.display = 'none';
    startShotAnimation();
}

function startShotAnimation() {
    gameState = 'SHOT_ANIMATION';
    hideMessage();
    animStartX = ball.x;
    animStartY = ball.y;
    animProgress = 0;
    ballTrail = [];
    ball.postPhysics = false;

    hitStopTimer = 0.045;
    addScreenShake(6);
    playSound('kick');
    ball.scaleX = 0.68;
    ball.scaleY = 1.36;
    ball.spinSpeed = 0.36 + (selectedPower / 100) * 0.28;
    spawnImpactRing(ball.x, ball.y, '#f4e0c0', 44);
    spawnDust(ball.x, groundLevel + 4, 7);

    gkAnimStartX = gkX;
    const gkCenter = gkX + gkWidth * 0.5;
    const shotCfg = SHOT_CONFIG[selectedShotType] || { missBonus: 0, saveBonus: 0, arc: 32 };
    shotArcHeight = shotCfg.arc + (1 - selectedPower / 100) * 20;
    shotCurveX = (selectedShotType === 'instep' || selectedShotType === 'scissors')
        ? ((targetGoalX > animStartX ? -1 : 1) * 20)
        : 0;
    const inner = getGoalInnerBounds();
    const relX = (targetGoalX - inner.minX) / Math.max(1, inner.maxX - inner.minX);
    const relY = (targetGoalY - inner.minY) / Math.max(1, inner.maxY - inner.minY);
    const dx = targetGoalX - gkCenter;

    const nearPostEdge = (relX < 0.08 || relX > 0.92 || relY < 0.09);
    const missChance = Math.max(2, Math.min(55, 3 + (selectedPower * 0.15) + shotCfg.missBonus));
    const roll = Math.random() * 100;

    if (nearPostEdge && Math.random() < (0.42 + selectedPower * 0.003)) {
        // Живая штанга / перекладина!
        shotOutcome = 'POST_HIT';
        animEndX = relY < 0.09 ? targetGoalX : (relX < 0.5 ? inner.minX - 4 : inner.maxX + 4);
        animEndY = relY < 0.09 ? inner.minY - 4 : targetGoalY;
        gkAnimEndX = Math.max(goalBounds.x + 20, Math.min(goalBounds.x + goalBounds.width - 20 - gkWidth, gkX + Math.sign(dx) * 20));
        gkAnimTag = 'idle';
    } else if (roll < missChance) {
        if (roll < missChance * 0.25) {
            shotOutcome = 'MISS_BALL';
            ball.vy = 0;
            ball.ay = 0.56;
            gkAnimEndX = gkX;
            gkAnimTag = pickTauntTag();
            setPortraitMood('laugh');
        } else {
            shotOutcome = 'OFF_TARGET';
            animEndX = targetGoalX + (targetGoalX > goalBounds.x + goalBounds.width * 0.5 ? 92 : -92);
            animEndY = goalBounds.y - 44;
            gkAnimEndX = Math.max(goalBounds.x + 20, Math.min(goalBounds.x + goalBounds.width - 20 - gkWidth, gkX + Math.sign(dx) * 16));
            gkAnimTag = 'idle';
        }
    } else {
        const dist = Math.abs(dx);
        let saveChance = 82 - ((dist / GAME_SCALE) * 1.1) - (selectedPower * 0.22) + shotCfg.saveBonus;
        saveChance = Math.max(20, Math.min(95, saveChance));

        animEndX = targetGoalX;
        animEndY = targetGoalY;

        if (Math.random() * 100 < saveChance) {
            shotOutcome = 'SAVE';
            gkAnimEndX = Math.max(goalBounds.x + 20, Math.min(goalBounds.x + goalBounds.width - 20 - gkWidth, targetGoalX - gkWidth * 0.5));
        } else {
            shotOutcome = 'GOAL';
            const offset = (dist < 52)
                ? (targetGoalX > gkCenter ? 28 : -28)
                : (Math.random() > 0.5 ? 36 : -36);
            gkAnimEndX = Math.max(goalBounds.x + 20, Math.min(goalBounds.x + goalBounds.width - 20 - gkWidth, gkX + offset));
        }

        if (dist <= gkWidth * 0.48) {
            gkAnimTag = 'catch_center';
        } else if (relY >= 0.58) {
            if (dist <= gkWidth * 1.15) {
                gkAnimTag = dx >= 0 ? 'foot_save_right' : 'foot_save_left';
            } else {
                gkAnimTag = dx >= 0 ? 'low_dive_right' : 'low_dive_left';
            }
        } else {
            gkAnimTag = dx >= 0 ? 'dive_right' : 'dive_left';
        }
    }
}

function triggerBigLetterPopup(char) {
    uiLetterPopup.innerText = char;
    uiLetterPopup.style.display = 'block';
    uiLetterPopup.classList.remove('animate');
    void uiLetterPopup.offsetWidth;
    uiLetterPopup.classList.add('animate');
}

function finishShot() {
    const goalFloorY = goalBounds.bottomY - 12;

    if (shotOutcome === 'GOAL') {
        gameState = 'RESULT';
        clearRoundTimer();
        setPortraitMood('angry');
        const goalQuips = {
            toe: 'ПЫР — ЭТО ГРЯЗЬ!',
            instep: 'ЗАКРУТИЛ В УГОЛ!',
            head: 'Э, Я НЕ ГОТОВ БЫЛ!',
            knee: 'НУ КАК ТАК-ТО?!',
            scissors: 'ВЫШЕЛ В ДЕВЯТКУ!'
        };
        showMessage(goalQuips[selectedShotType] || 'ГОЛ!', '#7ab468');
        hitStopTimer = 0.05;
        spawnImpactRing(ball.x, ball.y, '#7ab468', 44);
        spawnDust(ball.x, ball.y, 8, '244, 224, 192');

        ball.postPhysics = true;
        ball.vx = (Math.random() - 0.5) * 2.6;
        ball.vy = 1.8;
        ball.ay = 0.44;
        ball.spinSpeed = 0.14;

        const startIdx = kozelLetters;
        const targetLetters = Math.min(5, kozelLetters + selectedShotCost);
        const earned = targetLetters - startIdx;

        if (earned <= 0) {
            roundTimerId = setTimeout(startReception, 1500);
            return;
        }

        const stepMs = 340;
        for (let i = 0; i < earned; i++) {
            const tId = setTimeout(() => {
                const letterIdx = startIdx + i;
                kozelLetters = letterIdx + 1;
                updateUI();

                const span = kozelSpans[letterIdx];
                if (span) {
                    span.classList.remove('pop');
                    void span.offsetWidth;
                    span.classList.add('pop');
                }
                triggerBigLetterPopup(KOZEL_CHARS[letterIdx]);
                addScreenShake(7);
                playSound(kozelLetters >= 5 ? 'win' : 'goal');
                hapticImpact('heavy');
            }, i * stepMs);
            letterTimers.push(tId);
        }

        const totalWait = (earned - 1) * stepMs + 950;
        roundTimerId = setTimeout(() => {
            uiLetterPopup.style.display = 'none';
            startReception();
        }, totalWait);
    } else if (shotOutcome === 'POST_HIT') {
        addScreenShake(10);
        hitStopTimer = 0.06;
        playSound('post');
        hapticImpact('heavy');
        setPortraitMood('laugh');
        spawnImpactRing(ball.x, ball.y, '#e8a848', 48);
        spawnDust(ball.x, ball.y, 10, '219, 130, 75');
        ball.postPhysics = true;
        ball.vx = (animEndX < goalBounds.x + goalBounds.width * 0.5 ? -1 : 1) * 4.4;
        ball.vy = -4.8;
        ball.ay = 0.44;
        ball.spinSpeed = 0.35;
        loseLife('ШТАНГА БЫЛА, ПЕРЕБИВАЙ!', false);
    } else if (shotOutcome === 'SAVE') {
        addScreenShake(5);
        hitStopTimer = 0.055;
        playSound('save');
        hapticNotify('warning');
        setPortraitMood('proud');
        spawnImpactRing(ball.x, ball.y, '#e8a848', 40);
        spawnDust(gkX + gkWidth * 0.5, goalFloorY, 8, '182, 152, 122');

        if (gkAnimTag === 'catch_center') {
            ball.postPhysics = false;
            ball.spinSpeed = 0;
            ball.y = Math.min(goalFloorY - ball.size, ball.y);
        } else {
            ball.postPhysics = true;
            const sideDir = (animEndX >= gkAnimStartX + gkWidth * 0.5) ? 1 : -1;
            ball.vx = sideDir * (4.8 + Math.random() * 2.6);
            ball.vy = -4.6 - Math.random() * 2.2;
            ball.ay = 0.40;
            ball.spinSpeed = -sideDir * 0.35;
        }

        let saveText = 'СЛАБОВАТО УДАРИЛ!';
        if (gkAnimTag === 'catch_center') saveText = 'ПРЯМО В РУКИ, СПАСИБО!';
        else if (gkAnimTag.startsWith('foot_save_')) saveText = 'ВЫТАЩИЛ НОГОЙ!';
        loseLife(saveText, true);
    } else if (shotOutcome === 'OFF_TARGET') {
        ball.postPhysics = true;
        ball.vx = (animEndX - animStartX) * 0.035;
        ball.vy = -2.8;
        ball.ay = 0.32;
        if (selectedPower >= 68 && Math.random() < 0.4) {
            carAlarmBlinkUntil = performance.now() + 2200;
            playSound('alarm');
            loseLife('УЛЕТИТ В КУСТЫ — САМ ПОЛЕЗЕШЬ!', false);
        } else {
            playSound('miss');
            loseLife('МИМО СТВОРА, МАЗИЛА!', false);
        }
    } else if (shotOutcome === 'MISS_BALL') {
        ball.postPhysics = true;
        ball.vx = (Math.random() - 0.5) * 2.0;
        ball.vy = -4.0;
        ball.ay = 0.44;
        playSound('miss');
        loseLife('МАХНУЛ МИМО МЯЧА!', false);
    }
}

function loseLife(msg, keepGkPose = false) {
    lives--;
    updateUI();
    resetFootCooldowns();
    gameState = 'RESULT';
    if (!keepGkPose) {
        gkAnimTag = pickTauntTag();
        setPortraitMood('laugh');
    }
    uiTimingContainer.style.display = 'none';
    uiJuggling.style.display = 'none';
    shotMenu.style.display = 'none';
    powerContainer.style.display = 'none';
    showMessage(msg + ' (-1 ПОПЫТКА)', '#c84438');
    addScreenShake(6);
    hapticNotify('error');
    clearRoundTimer();
    roundTimerId = setTimeout(startReception, 1850);
}

function getYardRank(score) {
    if (score >= 800) return 'Звание: ЗИДАН ИЗ 5-Й КВАРТИРЫ';
    if (score >= 400) return 'Звание: ГРОЗА 3-ГО ПОДЪЕЗДА';
    if (score >= 150) return 'Звание: ПАЦАН СО ДВОРА';
    return 'Звание: ВЕЧНЫЙ ВРАТАРЬ';
}

function processGameOver(isWin) {
    clearRoundTimer();
    gameState = 'GAMEOVER';
    uiLayer.style.display = 'none';
    gameOverScreen.style.display = 'flex';
    endRank.innerText = getYardRank(respect);
    if (isWin) {
        const timeTaken = Math.floor((performance.now() - gameStartTime) / 1000);
        endTitle.innerText = 'УСПЕЛИ ДО ТЕМНОТЫ!';
        endTitle.style.color = '#7ab468';
        endDesc.innerHTML = 'Вратарь стал КОЗЛОМ за ' + timeTaken + ' сек.<br>Твоя уважуха: ' + respect;
        saveRecord(respect, timeTaken);
        hapticNotify('success');
    } else {
        endTitle.innerText = 'ИГРА ОКОНЧЕНА';
        endTitle.style.color = '#c84438';
        endDesc.innerHTML = 'Мама зовёт домой, попытки вышли.<br>Твоя уважуха: ' + respect;
        saveRecord(respect, null);
    }
}

// ============================================================================
// ОТРИСОВКА СЦЕН В НАТИВНОЙ СЕТКЕ 9:16 (576x1024)
// ============================================================================
function drawMenuScene(currentTime) {
    if (!assets.menu_bg.ready) {
        if (assets.bg.ready) drawBackgroundCover(assets.bg.img, currentTime);
        return;
    }

    const img = assets.menu_bg.img;
    const isNative = img.width >= VIRTUAL_W;
    const scale = isNative ? 1 : GAME_SCALE;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = Math.round((VIRTUAL_W - drawW) * 0.5);
    const drawY = Math.max(canvas.height - drawH, Math.min(0, Math.round((canvas.height - drawH) * 0.45)));

    ctx.fillStyle = '#262038';
    ctx.fillRect(0, 0, VIRTUAL_W, canvas.height);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // 1. Бабушки на лавочке и рыжий кот (350x269 x 4, 1:1 передний план справа)
    if (assets.menu_babushkas_sheet.ready) {
        const bfw = MENU_BABUSHKAS_META.frameWidth;
        const bfh = MENU_BABUSHKAS_META.frameHeight;
        const bFrame = stepTagLoopFrame(MENU_BABUSHKAS_META.tags.chat, currentTime);
        const bx = VIRTUAL_W - bfw - 4; // 222
        const by = 616;
        drawPixelDitherShadow(bx + 172, by + bfh - 10, 152, 14, 1);
        ctx.drawImage(assets.menu_babushkas_sheet.img, bFrame * bfw, 0, bfw, bfh, bx, by, bfw, bfh);
    }

    // 2. Пацан с мячом (204x447 x 4, 1:1 передний план слева, не перекрывает бабушек)
    if (assets.menu_hero_sheet.ready) {
        const hfw = MENU_HERO_META.frameWidth;
        const hfh = MENU_HERO_META.frameHeight;
        const hFrame = stepTagLoopFrame(MENU_HERO_META.tags.idle, currentTime);
        const hx = 8;
        const hy = 438;
        drawPixelDitherShadow(hx + 94, hy + hfh - 10, 62, 12, 1);
        ctx.drawImage(assets.menu_hero_sheet.img, hFrame * hfw, 0, hfw, hfh, hx, hy, hfw, hfh);
    }
}

function drawBackgroundCover(img, currentTime = 0) {
    // 1:1 отрисовка 576x1024 фона двора (с поддержкой fallback 240x520 в 2x)
    const isNative = img.width >= VIRTUAL_W;
    const scale = isNative ? 1 : GAME_SCALE;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const bgX = Math.round((VIRTUAL_W - drawW) * 0.5);
    const drawY = isNative
        ? Math.round((canvas.height - drawH) * 0.5)
        : Math.max(canvas.height - drawH, Math.min(0, Math.round((goalBounds.bottomY - 12) - 246 * scale)));

    if (bgX > 0) {
        ctx.fillStyle = '#2b2436';
        ctx.fillRect(0, 0, bgX + 2, canvas.height);
        ctx.fillStyle = '#5e443c';
        ctx.fillRect(bgX + drawW - 2, 0, VIRTUAL_W - (bgX + drawW) + 2, canvas.height);
    }
    ctx.drawImage(img, bgX, drawY, drawW, drawH);

    const t = currentTime * 0.001;

    if (isNative) {
        ctx.save();
        ctx.translate(bgX, drawY);

        // 1. Прогрессия заката по буквам К-О-З-Ё-Л: мягко зажигаются реальные окна домов
        const extraLit = [
            { min: 1, x: 528, y: 218, w: 30, h: 24 },
            { min: 2, x: 168, y: 332, w: 22, h: 26 },
            { min: 2, x: 516, y: 288, w: 42, h: 28 },
            { min: 3, x: 64,  y: 288, w: 18, h: 22 },
            { min: 3, x: 242, y: 308, w: 22, h: 26 },
            { min: 4, x: 516, y: 348, w: 38, h: 26 },
            { min: 4, x: 96,  y: 348, w: 22, h: 24 }
        ];
        for (let i = 0; i < extraLit.length; i++) {
            const w = extraLit[i];
            if (kozelLetters >= w.min) {
                ctx.fillStyle = 'rgba(244, 184, 112, 0.42)';
                ctx.fillRect(w.x, w.y, w.w, w.h);
            }
        }

        // Мерцающий ЭЛТ-телевизор в окне правого дома
        const tvAlpha = 0.20 + 0.16 * Math.sin(t * 7.5) * Math.cos(t * 3.1);
        ctx.fillStyle = 'rgba(140, 218, 255, ' + Math.max(0.08, tvAlpha).toFixed(2) + ')';
        ctx.fillRect(528, 288, 28, 26);

        // 2. Мигание фар ВАЗ-2109 при автосигнализации
        if (currentTime < carAlarmBlinkUntil && Math.floor(currentTime / 180) % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 224, 132, 0.92)';
            ctx.fillRect(259, 428, 8, 5);
            ctx.fillRect(292, 427, 8, 5);
        }

        // 3. Мама зовёт из окна (lives === 1)
        if (lives === 1 && gameState !== 'MENU' && gameState !== 'GAMEOVER') {
            ctx.fillStyle = 'rgba(244, 188, 124, 0.55)';
            ctx.fillRect(116, 264, 26, 22);
            ctx.fillStyle = '#201824';
            ctx.fillRect(126, 270, 6, 6);
            ctx.fillRect(123, 276, 12, 10);
            if (gameState === 'RECEPTION' || gameState === 'AIMING') {
                ctx.fillStyle = '#201824';
                ctx.fillRect(46, 232, 174, 24);
                ctx.strokeStyle = '#e8a848';
                ctx.lineWidth = 2;
                ctx.strokeRect(47, 233, 172, 22);
                ctx.fillStyle = '#f4e0c0';
                ctx.font = '10px "Press Start 2P", monospace';
                ctx.textAlign = 'center';
                ctx.fillText('СЫНОК, ДОМОЙ!', 133, 249);
            }
        }

        // 4. Сумеречное затемнение двора по буквам К-О-З-Ё-Л
        const duskAlphas = [0, 0.05, 0.12, 0.20, 0.30, 0.38];
        const duskA = duskAlphas[Math.min(5, kozelLetters)] || 0;
        if (duskA > 0) {
            ctx.fillStyle = 'rgba(22, 16, 44, ' + duskA.toFixed(2) + ')';
            ctx.fillRect(0, 0, VIRTUAL_W, canvas.height);
        }

        ctx.restore();
        return;
    }

    ctx.save();
    ctx.translate(bgX, drawY);
    if (scale !== 1) ctx.scale(scale, scale);

    // 1. Облака и птицы (32x16)
    if (assets.bg_anim_sheet.ready) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(img.width, 0);
        ctx.lineTo(img.width, 44);
        ctx.lineTo(186, 112);
        ctx.lineTo(54, 112);
        ctx.lineTo(0, 46);
        ctx.closePath();
        ctx.clip();

        const fw = BG_ANIM_META.frameWidth;
        const fh = BG_ANIM_META.frameHeight;
        const cloudTracks = [
            { frame: 0, speed: 3.2, y: 18, off: 20,  alpha: 0.45 },
            { frame: 1, speed: 2.1, y: 42, off: 130, alpha: 0.36 }
        ];
        for (let i = 0; i < cloudTracks.length; i++) {
            const c = cloudTracks[i];
            const cx = ((c.off + t * c.speed) % (img.width + fw)) - fw;
            ctx.globalAlpha = c.alpha;
            ctx.drawImage(assets.bg_anim_sheet.img, c.frame * fw, 0, fw, fh, Math.round(cx), c.y, fw, fh);
        }
        ctx.globalAlpha = 1;

        const birdFrame = 2 + (Math.floor(currentTime / 150) % 3);
        const bx1 = ((t * 14 + 30) % 270) - 24;
        const by1 = 36 + Math.sin(t * 2.2) * 3;
        ctx.drawImage(assets.bg_anim_sheet.img, birdFrame * fw, 0, fw, fh, Math.round(bx1), Math.round(by1), fw, fh);
        ctx.restore();
    }

    // 2. Прогрессия заката по буквам К-О-З-Ё-Л: зажигаются окна пятиэтажек!
    const extraLit = [
        { min: 1, x: 78,  y: 162, w: 9, h: 10 },
        { min: 2, x: 150, y: 140, w: 9, h: 10 },
        { min: 2, x: 60,  y: 184, w: 9, h: 10 },
        { min: 3, x: 114, y: 206, w: 9, h: 10 },
        { min: 3, x: 168, y: 162, w: 9, h: 10 },
        { min: 4, x: 96,  y: 118, w: 9, h: 10 },
        { min: 4, x: 132, y: 140, w: 9, h: 10 }
    ];
    for (let i = 0; i < extraLit.length; i++) {
        const w = extraLit[i];
        if (kozelLetters >= w.min) {
            ctx.fillStyle = '#f1ad75';
            ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.fillStyle = '#b09e90';
            ctx.fillRect(w.x + 4, w.y, 1, w.h);
            ctx.fillRect(w.x, w.y + 4, w.w, 1);
        }
    }

    // Мерцающий ЭЛТ-телевизор в одном из окон центрального дома
    const tvAlpha = 0.25 + 0.22 * Math.sin(t * 7.5) * Math.cos(t * 3.1);
    ctx.fillStyle = 'rgba(140, 218, 255, ' + Math.max(0.1, tvAlpha).toFixed(2) + ')';
    ctx.fillRect(132, 162, 9, 10);

    // 3. Буква Ё (4+): включается дворовый фонарь у лавочки справа
    if (kozelLetters >= 4) {
        ctx.fillStyle = '#685270';
        ctx.fillRect(232, 240, 2, 74);
        ctx.fillRect(224, 240, 9, 2);
        ctx.fillStyle = '#f4bc84';
        ctx.fillRect(223, 242, 4, 2);
        ctx.fillStyle = 'rgba(244, 188, 132, 0.22)';
        ctx.fillRect(218, 244, 14, 18);
    }

    // 4. Мигание фар при срабатывании автосигнализации после сильного промаха
    if (currentTime < carAlarmBlinkUntil && Math.floor(currentTime / 180) % 2 === 0) {
        ctx.fillStyle = '#f4bc84';
        ctx.fillRect(10, 244, 3, 2);
        ctx.fillStyle = '#c84438';
        ctx.fillRect(34, 244, 3, 2);
    }

    // 5. Мама зовёт с балкона на последней жизни (lives === 1)
    if (lives === 1 && gameState !== 'MENU' && gameState !== 'GAMEOVER') {
        // Силуэт мамы в верхнем окне центрального дома (x=78, y=140)
        ctx.fillStyle = '#f1ad75';
        ctx.fillRect(78, 140, 9, 10);
        ctx.fillStyle = '#201824';
        ctx.fillRect(81, 143, 3, 3);
        ctx.fillRect(80, 146, 5, 4);
        // Пиксельная плашка-выноска над окном (временно или в начале приёма/удара)
        if (gameState === 'RECEPTION' || gameState === 'AIMING') {
            ctx.fillStyle = '#201824';
            ctx.fillRect(54, 118, 88, 14);
            ctx.strokeStyle = '#e8a848';
            ctx.lineWidth = 1;
            ctx.strokeRect(54.5, 118.5, 87, 13);
            ctx.fillStyle = '#f4e0c0';
            ctx.font = '5px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('СЫНОК, ДОМОЙ!', 98, 127);
        }
    }

    // 6. Постепенное сумеречное затемнение двора по буквам К-О-З-Ё-Л
    const duskAlphas = [0, 0.06, 0.14, 0.23, 0.34, 0.42];
    const duskA = duskAlphas[Math.min(5, kozelLetters)] || 0;
    if (duskA > 0) {
        ctx.fillStyle = 'rgba(26, 20, 48, ' + duskA.toFixed(2) + ')';
        ctx.fillRect(0, 0, VIRTUAL_W, img.height);
    }

    // Блик на луже слева
    const glint = Math.round(Math.sin(t * 2.2) * 3);
    ctx.fillStyle = 'rgba(244, 192, 138, 0.55)';
    ctx.fillRect(40 + glint, 422, 8, 1);

    ctx.restore();
}

function drawFeet(currentTime) {
    if (!feetAnim.tag || !assets.feet_sheet.ready) return;

    const tag = FEET_SHEET_META.tags[feetAnim.tag];
    if (!tag) return;

    const elapsed = currentTime - feetAnim.startTime;
    const d0 = tag.durations[0];
    const d1 = d0 + tag.durations[1];
    const d2 = d1 + tag.durations[2];

    let frameIdx = tag.from;
    if (elapsed < d0) frameIdx = tag.from;
    else if (elapsed < d1) frameIdx = tag.from + 1;
    else if (elapsed < d2) frameIdx = tag.from + 2;
    else {
        feetAnim.tag = null;
        return;
    }

    const fw = FEET_SHEET_META.frameWidth;
    const fh = FEET_SHEET_META.frameHeight;
    const dw = fw * GAME_SCALE;
    const dh = fh * GAME_SCALE;
    const isLeft = feetAnim.tag.endsWith('_left');
    const feetX = Math.round(VIRTUAL_W * 0.5 - (isLeft ? dw * 0.58 : dw * 0.42));
    const feetY = canvas.height - dh + 4;

    ctx.drawImage(
        assets.feet_sheet.img,
        frameIdx * fw, 0, fw, fh,
        feetX, feetY, dw, dh
    );
}

function drawPortrait(currentTime) {
    if (!assets.gk_portrait_sheet.ready) return;
    const tag = PORTRAIT_META.tags[gkPortraitMood] || PORTRAIT_META.tags.focused;
    const durs = tag.durations;
    const total = durs.reduce((a, b) => a + b, 0);
    let t = currentTime % total;
    let offset = 0;
    for (let i = 0; i < durs.length; i++) {
        if (t < durs[i]) {
            offset = i;
            break;
        }
        t -= durs[i];
    }
    const frameIdx = tag.from + offset;
    const fw = PORTRAIT_META.frameWidth;
    const fh = PORTRAIT_META.frameHeight;
    portraitCtx.clearRect(0, 0, portraitCanvas.width, portraitCanvas.height);
    portraitCtx.drawImage(
        assets.gk_portrait_sheet.img,
        frameIdx * fw, 0, fw, fh,
        0, 0, portraitCanvas.width, portraitCanvas.height
    );
}

function drawPixelDitherShadow(cx, cy, rx, ry, scaleFactor = 1) {
    const step = GAME_SCALE;
    const effRx = Math.max(6, Math.round(rx * scaleFactor));
    const effRy = Math.max(4, Math.round(ry * scaleFactor));
    const x0 = Math.round((cx - effRx) / step) * step;
    const x1 = Math.round((cx + effRx) / step) * step;
    const y0 = Math.round((cy - effRy) / step) * step;
    const y1 = Math.round((cy + effRy) / step) * step;

    ctx.save();
    ctx.fillStyle = '#000000';
    for (let py = y0; py <= y1; py += step) {
        const ny = (py - cy) / effRy;
        for (let px = x0; px <= x1; px += step) {
            const nx = (px - cx) / effRx;
            const d2 = nx * nx + ny * ny;
            if (d2 > 1.0) continue;
            const gx = px / step;
            const gy = py / step;
            const h = ((gx * 73856093) ^ (gy * 19349663)) & 15;
            if (d2 <= 0.56) {
                ctx.globalAlpha = 0.42;
                ctx.fillRect(px, py, step, step);
            } else if (d2 <= 0.80 || h < 9) {
                ctx.globalAlpha = 0.22;
                ctx.fillRect(px, py, step, step);
            }
        }
    }
    ctx.restore();
}

function stepTagLoopFrame(tag, elapsedMs) {
    let total = 0;
    for (let i = 0; i < tag.durations.length; i++) total += tag.durations[i];
    if (total <= 0) return tag.from;
    let rem = elapsedMs % total;
    for (let i = 0; i < tag.durations.length; i++) {
        if (rem < tag.durations[i]) return tag.from + i;
        rem -= tag.durations[i];
    }
    return tag.from;
}

function gameLoop(currentTime) {
    const dt = Math.min((currentTime - lastFrameTime) / 1000, 0.1);
    const frameScale = dt * 60;
    lastFrameTime = currentTime;

    tickAmbientAudio(currentTime);

    if (gameState === 'MENU') {
        drawMenuScene(currentTime);
        requestAnimationFrame(gameLoop);
        return;
    }

    if (gameState === 'GAMEOVER') {
        if (assets.bg.ready) drawBackgroundCover(assets.bg.img, currentTime);
        else {
            ctx.fillStyle = '#201824';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        requestAnimationFrame(gameLoop);
        return;
    }

    drawPortrait(currentTime);

    const inHitStop = hitStopTimer > 0;
    if (inHitStop) hitStopTimer = Math.max(0, hitStopTimer - dt);
    const simDt = inHitStop ? 0 : dt;
    const simScale = simDt * 60;

    let shakeOffsetX = 0;
    let shakeOffsetY = 0;
    if (screenShake > 0) {
        shakeOffsetX = Math.round((Math.random() - 0.5) * screenShake * 2);
        shakeOffsetY = Math.round((Math.random() - 0.5) * screenShake * 2);
        screenShake = Math.max(0, screenShake - dt * 25);
    }

    footKickLeft = Math.max(0, footKickLeft - dt * 100);
    footKickRight = Math.max(0, footKickRight - dt * 100);

    const recovery = Math.min(1, 0.16 * simScale);
    ball.scaleX += (1 - ball.scaleX) * recovery;
    ball.scaleY += (1 - ball.scaleY) * recovery;

    ctx.save();
    if (shakeOffsetX !== 0 || shakeOffsetY !== 0) {
        ctx.translate(shakeOffsetX, shakeOffsetY);
    }

    // 1. Фон двора (240x520, строго 1:1)
    if (assets.bg.ready) {
        drawBackgroundCover(assets.bg.img, currentTime);
    } else {
        ctx.fillStyle = '#201824';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 2. Ворота (120x74, строго 1:1)
    if (assets.goals.ready) {
        ctx.drawImage(assets.goals.img, goalBounds.x, goalBounds.y, goalBounds.width, goalBounds.height);
    } else {
        ctx.strokeStyle = '#f4e0c0';
        ctx.lineWidth = 2;
        ctx.strokeRect(goalBounds.x, goalBounds.y, goalBounds.width, goalBounds.height);
    }

    // 3. Вратарь (80x52 в 2x -> 160x104)
    const prevGkX = gkX;
    if (gameState !== 'SHOT_ANIMATION' && gameState !== 'RESULT') {
        const center = goalBounds.x + (goalBounds.width - gkWidth) * 0.5;
        const range = Math.max(16, (goalBounds.width - gkWidth - 44) * 0.5);
        gkX = center + Math.sin(currentTime * 0.0025) * range;
    } else if (gameState === 'SHOT_ANIMATION') {
        gkX = gkAnimStartX + (gkAnimEndX - gkAnimStartX) * Math.min(animProgress * 1.5, 1);
    }
    gkVelocityX = gkX - prevGkX;

    const activeTagName = (gameState === 'SHOT_ANIMATION' || gameState === 'RESULT') ? gkAnimTag : 'idle';
    const activeTag = GK_SHEET_META.tags[activeTagName] || GK_SHEET_META.tags.idle;
    let gkFrameIdx = activeTag.from;
    let gkJumpOffsetY = 0;

    if (activeTagName === 'idle' || activeTagName.startsWith('taunt_')) {
        gkFrameIdx = stepTagLoopFrame(activeTag, currentTime);
    } else {
        const actionProgress = gameState === 'RESULT' ? 1 : Math.min(1, animProgress * 1.35);
        if (actionProgress < 0.14) gkFrameIdx = activeTag.from;
        else if (actionProgress < 0.34) gkFrameIdx = Math.min(activeTag.to, activeTag.from + 1);
        else if (actionProgress < 0.80) gkFrameIdx = Math.min(activeTag.to, activeTag.from + 2);
        else gkFrameIdx = activeTag.to;

        if (gameState === 'SHOT_ANIMATION' && actionProgress >= 0.14) {
            const airT = (actionProgress - 0.14) / 0.86;
            if (activeTagName.startsWith('dive_')) {
                gkJumpOffsetY = -Math.sin(airT * Math.PI) * 28;
            } else if (activeTagName.startsWith('low_dive_')) {
                gkJumpOffsetY = -Math.sin(airT * Math.PI) * 8;
            }
        }
    }

    const isStanding = (activeTagName === 'idle');
    const gkScale = 3;
    const gkBob = isStanding ? Math.round(Math.abs(Math.sin(currentTime * 0.008))) * gkScale : 0;
    const gkFootLine = goalBounds.bottomY - 14;
    const gkBaseY = Math.round(gkFootLine - gkHeight + gkBob + gkJumpOffsetY);

    const gkAirLift = Math.max(0, -gkJumpOffsetY);
    const gkShadowScale = Math.max(0.55, 1 - gkAirLift / 56);
    const gkShadowWidthMul = activeTagName.includes('dive_') ? 1.35 : 1.0;
    drawPixelDitherShadow(gkX + gkWidth * 0.5, gkFootLine, 34 * gkShadowWidthMul, 8, gkShadowScale);

    if (assets.gk_sheet.ready) {
        const fw = GK_SHEET_META.frameWidth;
        const fh = GK_SHEET_META.frameHeight;
        const dw = fw * gkScale;
        const dh = fh * gkScale;
        const drawX = Math.round(gkX + gkWidth * 0.5 - dw * 0.5);
        ctx.drawImage(
            assets.gk_sheet.img,
            gkFrameIdx * fw, 0, fw, fh,
            drawX, gkBaseY, dw, dh
        );
    }

    // 4. Пиксельная рамка створа ворот в фазе прицеливания
    if (gameState === 'AIMING') {
        const inner = getGoalInnerBounds();
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 168, 72, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(Math.round(inner.minX), Math.round(inner.minY), Math.round(inner.maxX - inner.minX), Math.round(inner.maxY - inner.minY));
        ctx.restore();
    }

    // 5. Тень мяча
    let shadowY = groundLevel;
    const shadowX = ball.x;
    let shadowScale = 1.0;
    if (gameState === 'JUGGLING' || gameState === 'AIMING' || gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        const distToGround = Math.max(0, groundLevel - ball.y);
        shadowScale = Math.max(0.35, 1 - distToGround / 360);
    } else if (gameState === 'RECEPTION') {
        shadowY = goalBounds.bottomY + (groundLevel - goalBounds.bottomY) * receptionProgress;
        shadowScale = (ball.size / ballBaseRadius) * Math.max(0.45, 1 - Math.max(0, shadowY - ball.y) / 260);
    } else if (gameState === 'SHOT_ANIMATION') {
        const t = Math.min(1, animProgress);
        shadowY = groundLevel + (goalBounds.bottomY - 12 - groundLevel) * t;
        shadowScale = (ball.size / ballBaseRadius) * Math.max(0.45, 1 - Math.max(0, shadowY - ball.y) / 240);
    } else if (gameState === 'RESULT') {
        shadowY = shotOutcome === 'MISS_BALL' ? groundLevel : (goalBounds.bottomY - 12);
        shadowScale = Math.max(0.35, ball.size / ballBaseRadius);
    }
    drawPixelDitherShadow(shadowX, shadowY, ball.size * 0.9, Math.max(4, ball.size * 0.25), shadowScale);

    // 6. Пыль и ударные пиксельные кольца
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * frameScale;
        p.y += p.vy * frameScale;
        p.vy += 0.08 * frameScale;
        p.alpha -= (1 / p.life) * dt;
        if (p.alpha <= 0) { particles.splice(i, 1); continue; }
        ctx.fillStyle = 'rgba(' + (p.color || '182, 152, 122') + ', ' + p.alpha.toFixed(2) + ')';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    for (let i = impactRings.length - 1; i >= 0; i--) {
        const r = impactRings[i];
        r.r += (r.maxR - r.r) * Math.min(1, 0.24 * frameScale) + 0.8 * frameScale;
        r.alpha -= dt * 3.0;
        if (r.alpha <= 0) { impactRings.splice(i, 1); continue; }
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(Math.round(r.x), Math.round(r.y), Math.round(r.r), Math.round(r.r * 0.45), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // Логика фаз
    if (gameState === 'RECEPTION') {
        receptionProgress = Math.min(1, receptionProgress + simDt * 0.34);
        const easeOut = 1 - Math.pow(1 - receptionProgress, 2);
        const lobArc = Math.sin(receptionProgress * Math.PI) * 56;
        const hoverBounce = receptionProgress >= 1 ? Math.abs(Math.sin(currentTime * 0.006)) * 12 : 0;

        ball.y = receptionStartY + (receptionTargetY - receptionStartY) * easeOut - lobArc - hoverBounce;
        ball.x = (VIRTUAL_W * 0.5) + Math.sin(receptionProgress * Math.PI * 2) * 14;
        ball.size = BALL_START_RADIUS + (ballBaseRadius - BALL_START_RADIUS) * easeOut;
        ball.spinPhase = (ball.spinPhase + ball.spinSpeed * simScale) % BALL_SHEET_META.frameCount;
        ball.rotation += 0.04 * simScale;

        cursor.pos += cursor.speed * cursor.direction * simScale;
        if (cursor.pos >= 100) { cursor.pos = 100; cursor.direction = -1; }
        else if (cursor.pos <= 0) { cursor.pos = 0; cursor.direction = 1; }
        uiCursor.style.left = cursor.pos + '%';

        timeLeft -= simDt;
        uiTimer.innerText = Math.max(0, timeLeft).toFixed(1) + 's';
        uiTimer.style.color = timeLeft <= 3 ? '#c84438' : '#e8a848';
        if (timeLeft <= 0) {
            playSound('miss');
            loseLife('ЗЕВНУЛ ПАС — ВРЕМЯ ВЫШЛО!');
        }
    }

    if (gameState === 'JUGGLING') {
        updateFootCooldownUI(performance.now());

        ball.vy += ball.ay * simScale;
        ball.x += ball.vx * simScale;
        ball.y += ball.vy * simScale;
        ball.rotation += ball.vx * 0.045 * simScale;
        ball.spinPhase = (ball.spinPhase + Math.abs(ball.spinSpeed) * simScale + BALL_SHEET_META.frameCount) % BALL_SHEET_META.frameCount;

        if (!inHitStop && Math.hypot(ball.vx, ball.vy) > 4.4) {
            ballTrail.push({ x: ball.x, y: ball.y, size: ball.size * 0.78, alpha: 0.22 });
            if (ballTrail.length > 4) ballTrail.shift();
        }

        if (ball.x < ball.size) {
            ball.x = ball.size;
            ball.vx *= -0.82;
            ball.spinSpeed = -ball.spinSpeed;
            ball.scaleX = 0.80; ball.scaleY = 1.22;
        }
        if (ball.x > VIRTUAL_W - ball.size) {
            ball.x = VIRTUAL_W - ball.size;
            ball.vx *= -0.82;
            ball.spinSpeed = -ball.spinSpeed;
            ball.scaleX = 0.80; ball.scaleY = 1.22;
        }
        if (ball.y - ball.size < ceilingLevel) {
            ball.y = ceilingLevel + ball.size;
            if (ball.vy < 0) ball.vy *= -0.45;
        }

        // Компактные боковые маркеры зон чеканки
        const zones = getJuggleZones();
        const ballReady = ball.y >= zones.kneeTop && ball.vy >= -2.0;
        const inKnee = ballReady && ball.y < zones.footTop;
        const inFoot = ballReady && ball.y >= zones.footTop && ball.y < zones.idealTop;
        const inIdeal = ballReady && ball.y >= zones.idealTop;

        const drawSideZoneTick = (yPos, label, col, active) => {
            ctx.fillStyle = col;
            ctx.globalAlpha = active ? 0.95 : 0.48;
            ctx.fillRect(0, yPos, active ? 20 : 12, 2);
            ctx.fillRect(VIRTUAL_W - (active ? 20 : 12), yPos, active ? 20 : 12, 2);
            ctx.font = '12px "Press Start 2P", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(label, VIRTUAL_W - 4, yPos + 16);
        };

        ctx.save();
        drawSideZoneTick(zones.kneeTop, 'КОЛ', '#8cdaff', inKnee);
        drawSideZoneTick(zones.footTop, 'СТП', '#7ab468', inFoot);
        drawSideZoneTick(zones.idealTop, 'МАКС', '#e8a848', inIdeal);

        // Аккуратная засечка центра (Л | П) у нижней кромки
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#f4e0c0';
        ctx.fillRect(Math.round(VIRTUAL_W * 0.5), groundLevel - 16, 2, 16);
        ctx.restore();

        drawFeet(currentTime);

        ctx.fillStyle = 'rgba(200, 68, 56, 0.55)';
        ctx.fillRect(0, groundLevel, VIRTUAL_W, 4);
        if (ball.y + (ball.size * 0.45) > groundLevel) {
            playSound('miss');
            loseLife('УРОНИЛ МЯЧ НА ЗЕМЛЮ!');
        }
    }

    if (gameState === 'AIMING' || gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        ball.y = ball.hoverBaseY + Math.sin(currentTime * 0.0055) * 6;
        ball.spinPhase = (ball.spinPhase + ball.spinSpeed * simScale) % BALL_SHEET_META.frameCount;
        ball.rotation += 0.015 * simScale;
    }

    if (gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        const tx = Math.round(targetGoalX);
        const ty = Math.round(targetGoalY);
        ctx.fillStyle = '#c84438';
        ctx.fillRect(tx - 8, ty - 8, 16, 16);
        ctx.strokeStyle = '#f4e0c0';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx - 9, ty - 9, 18, 18);
        ctx.fillStyle = '#f4e0c0';
        ctx.fillRect(tx - 4, ty, 10, 2);
        ctx.fillRect(tx, ty - 4, 2, 10);
    }

    if (gameState === 'POWER') {
        powerCursorPos += 2.5 * powerDirection * frameScale;
        if (powerCursorPos >= 100) { powerCursorPos = 100; powerDirection = -1; }
        else if (powerCursorPos <= 0) { powerCursorPos = 0; powerDirection = 1; }
        powerCursor.style.top = (100 - powerCursorPos) + '%';
        updatePowerSegmentsUI(powerCursorPos);
    }

    if (gameState === 'SHOT_ANIMATION') {
        const speedMultiplier = (0.024 + (selectedPower / 100) * 0.056) * simScale;
        ball.rotation += 0.22 * simScale;
        ball.spinPhase = (ball.spinPhase + ball.spinSpeed * simScale) % BALL_SHEET_META.frameCount;

        if (shotOutcome === 'MISS_BALL') {
            animProgress = Math.min(1, animProgress + 0.045 * simScale);
            ball.vy += ball.ay * simScale;
            ball.y += ball.vy * simScale;
            if (ball.y >= groundLevel) {
                ball.y = groundLevel;
                finishShot();
            }
        } else {
            animProgress += speedMultiplier;
            const t = Math.min(1, animProgress);
            const easedT = 1 - Math.pow(1 - t, 1.6);
            const arcOffset = Math.sin(t * Math.PI) * shotArcHeight;
            const curveOffset = Math.sin(t * Math.PI) * shotCurveX;

            ball.x = animStartX + (animEndX - animStartX) * easedT + curveOffset;
            ball.y = animStartY + (animEndY - animStartY) * easedT - arcOffset;
            const endSize = 14;
            ball.size = ballBaseRadius - (ballBaseRadius - endSize) * easedT;

            if (!inHitStop) {
                ballTrail.push({ x: ball.x, y: ball.y, size: ball.size * 0.85, alpha: 0.36 });
                if (ballTrail.length > 5) ballTrail.shift();
            }

            if (animProgress >= 1) {
                animProgress = 1;
                finishShot();
            }
        }
    }

    if (gameState === 'RESULT' && ball.postPhysics) {
        const floorY = shotOutcome === 'MISS_BALL'
            ? groundLevel - ball.size * 0.5
            : (goalBounds.bottomY - 12 - ball.size * 0.4);
        ball.vy += ball.ay * simScale;
        ball.x += ball.vx * simScale;
        ball.y += ball.vy * simScale;
        ball.rotation += ball.vx * 0.06 * simScale;
        ball.spinPhase = (ball.spinPhase + Math.abs(ball.spinSpeed) * simScale) % BALL_SHEET_META.frameCount;

        if (ball.y >= floorY) {
            ball.y = floorY;
            if (Math.abs(ball.vy) > 0.6) {
                ball.vy *= -0.52;
                ball.vx *= 0.78;
                ball.scaleX = 1.22; ball.scaleY = 0.80;
            } else {
                ball.vy = 0;
                ball.vx *= 0.85;
                ball.spinSpeed *= 0.85;
            }
        }
    }

    // Шлейф мяча
    for (let i = ballTrail.length - 1; i >= 0; i--) {
        const tr = ballTrail[i];
        tr.alpha -= dt * 2.4;
        if (tr.alpha <= 0) { ballTrail.splice(i, 1); continue; }
        ctx.save();
        ctx.fillStyle = 'rgba(244, 192, 138, ' + (tr.alpha * 0.4).toFixed(2) + ')';
        ctx.fillRect(Math.round(tr.x - tr.size * 0.5), Math.round(tr.y - tr.size * 0.5), Math.round(tr.size), Math.round(tr.size));
        ctx.restore();
    }

    // Отрисовка мяча (36x36, строго 1:1 при 16px радиусе в игре!)
    const juggleBoost = (gameState === 'JUGGLING') ? (1 + Math.max(0, -ball.vy) * 0.015) : 1;
    const renderRadius = ball.size * juggleBoost;

    ctx.save();
    ctx.translate(Math.round(ball.x), Math.round(ball.y));
    ctx.rotate(ball.rotation);
    ctx.scale(ball.scaleX, ball.scaleY);

    if (assets.ball_sheet.ready) {
        const fw = BALL_SHEET_META.frameWidth;
        const fh = BALL_SHEET_META.frameHeight;
        const frameIdx = Math.floor(ball.spinPhase) % BALL_SHEET_META.frameCount;
        const drawD = Math.round(renderRadius * 2 * (36 / 32));
        const halfD = Math.round(drawD * 0.5);
        ctx.drawImage(
            assets.ball_sheet.img,
            frameIdx * fw, 0, fw, fh,
            -halfD, -halfD, drawD, drawD
        );
    } else if (assets.ball.ready) {
        const drawD = Math.round(renderRadius * 2 * (36 / 32));
        const halfD = Math.round(drawD * 0.5);
        ctx.drawImage(assets.ball.img, -halfD, -halfD, drawD, drawD);
    }
    ctx.restore();

    // Всплывающие тексты на поле
    if (floatingTexts.length > 0) {
        ctx.save();
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
            const ft = floatingTexts[i];
            ft.y += ft.vy * frameScale;
            ft.life -= dt;
            if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }
            ctx.globalAlpha = Math.min(1, ft.life / (ft.maxLife * 0.45));
            ctx.fillStyle = '#141014';
            ctx.fillText(ft.text, Math.round(ft.x) + 2, Math.round(ft.y) + 2);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
        }
        ctx.restore();
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('pointerdown', (e) => {
    ensureAudio();
    if (gameState === 'MENU' || gameState === 'GAMEOVER') return;
    if (e.target.tagName === 'BUTTON' || e.target.closest('#shot-menu') || e.target.closest('#btn-sound-toggle')) return;

    if (messageVisible && (performance.now() - lastMessageAt) > 40) {
        hideMessage();
    }

    if (gameState === 'RECEPTION') {
        const gL = targetZone.pos - (targetZone.greenWidth * 0.5);
        const gR = targetZone.pos + (targetZone.greenWidth * 0.5);
        const yL = gL - targetZone.yellowWidth;
        const yR = gR + targetZone.yellowWidth;
        if (cursor.pos >= gL && cursor.pos <= gR) {
            hapticImpact('medium');
            startJuggling(true);
        } else if (cursor.pos >= yL && cursor.pos <= yR) {
            hapticImpact('light');
            startJuggling(false);
        } else {
            playSound('miss');
            loseLife('СОРВАЛ ПРИЁМ!');
        }
        return;
    }

    if (gameState === 'AIMING') {
        const rect = canvas.getBoundingClientRect();
        const clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
        const clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
        const inner = getGoalInnerBounds();

        if (clickX >= inner.minX && clickX <= inner.maxX &&
            clickY >= inner.minY && clickY <= inner.maxY) {
            targetGoalX = Math.round(clickX);
            targetGoalY = Math.round(clickY);
            gameState = 'SELECT_SHOT';
            shotMenu.style.display = 'block';
            showMessage('ВЫБЕРИ ТИП УДАРА!', '#e8a848');
            playSound('tick');
            hapticSelection();
        } else {
            showMessage('ЦЕЛЬСЯ ТОЧНО В СТВОР!', '#c84438');
            playSound('tick');
            hapticNotify('warning');
        }
        return;
    }

    if (gameState === 'POWER') {
        confirmPower();
    }
});

initMenu();
requestAnimationFrame(gameLoop);
