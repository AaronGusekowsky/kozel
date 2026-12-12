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

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const uiLayer = document.getElementById('ui-layer');
const mainMenu = document.getElementById('main-menu');
const gameOverScreen = document.getElementById('game-over-screen');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');

const uiTimingContainer = document.getElementById('timing-container');
const uiCursor = document.getElementById('timing-cursor');
const uiTargetGreen = document.getElementById('timing-target-green');
const uiTargetYellowLeft = document.getElementById('timing-target-yellow-left');
const uiTargetYellowRight = document.getElementById('timing-target-yellow-right');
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
const uiJuggling = document.getElementById('juggling-ui');
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnShoot = document.getElementById('btn-shoot');
const shotMenu = document.getElementById('shot-menu');
const powerContainer = document.getElementById('power-container');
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

const assets = {
    bg: { img: new Image(), ready: false },
    bg_anim_sheet: { img: new Image(), ready: false },
    menu_bg: { img: new Image(), ready: false },
    menu_anim_sheet: { img: new Image(), ready: false },
    menu_babushkas_sheet: { img: new Image(), ready: false },
    goals: { img: new Image(), ready: false },
    gk: { img: new Image(), ready: false },
    gk_sheet: { img: new Image(), ready: false },
    gk_portrait_sheet: { img: new Image(), ready: false },
    ball: { img: new Image(), ready: false },
    ball_sheet: { img: new Image(), ready: false },
    feet_sheet: { img: new Image(), ready: false }
};

const BALL_SHEET_META = {
    frameWidth: 48,
    frameHeight: 48,
    frameCount: 6
};

const BG_ANIM_META = {
    frameWidth: 64,
    frameHeight: 32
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

const ASSET_VERSION = '38';

Object.keys(assets).forEach(key => {
    assets[key].img.onload = () => {
        assets[key].ready = true;
        if (key === 'goals' || key === 'gk') {
            updateScreenMetrics();
        }
    };
    assets[key].img.src = 'assets/' + key + '.png?v=' + ASSET_VERSION;
});

const SHOT_CONFIG = {
    toe:      { cost: 1, missBonus: 0,  saveBonus: 0,  arc: 18 },
    instep:   { cost: 1, missBonus: -1, saveBonus: -4, arc: 34 },
    head:     { cost: 2, missBonus: 6,  saveBonus: 8,  arc: 56 },
    knee:     { cost: 3, missBonus: 12, saveBonus: 15, arc: 46 },
    scissors: { cost: 5, missBonus: 22, saveBonus: 25, arc: 72 }
};

let ballBaseRadius = 34;
const BALL_START_RADIUS = 10;

// Пропорции вратаря (пересчитываются под размер экрана и ассета)
let gkWidth = 52;
let gkHeight = 96;
let gkX = 0;
let gkAnimStartX = 0;
let gkAnimEndX = 0;
let gkVelocityX = 0;

let groundLevel = 0;
let ceilingLevel = 95;
let goalBounds = { x: 0, y: 0, width: 0, height: 0, bottomY: 0 };

// ПЕРЕМЕННЫЕ ПРОЦЕДУРНОЙ АНИМАЦИИ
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
const JUGGLE_CENTER_TOLERANCE = 16;
let feetAnim = { tag: null, startTime: 0 };
let gkAnimTag = 'idle';
let gkPortraitMood = 'focused';
let letterTimers = [];
let messageVisible = false;
let lastMessageAt = 0;

function showMessage(text, color = '#ffff00') {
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

function spawnFloatingText(x, y, text, color = '#00ff00') {
    floatingTexts.push({
        x,
        y,
        text,
        color,
        vy: -1.1,
        life: 0.75,
        maxLife: 0.75
    });
}

function addScreenShake(amount) {
    screenShake = Math.max(screenShake, amount);
}

function spawnDust(x, y, count = 6, color = '180, 175, 160') {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x + (Math.random() - 0.5) * 16,
            y: y + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 4.5,
            vy: -Math.random() * 2.8 - 0.6,
            size: Math.random() > 0.5 ? 3 : 2,
            color,
            alpha: 1.0,
            life: 0.35 + Math.random() * 0.25
        });
    }
}

function spawnImpactRing(x, y, color = '#ffffff', maxR = 26) {
    impactRings.push({
        x,
        y,
        r: 6,
        maxR,
        color,
        alpha: 0.9
    });
}

function getGoalInnerBounds() {
    const insetX = goalBounds.width * 0.105;
    const insetTop = goalBounds.height * 0.10;
    const insetBottom = goalBounds.height * 0.12;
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

// Мяч с поддержкой 3D-вращения, шлейфа и squash & stretch
let ball = {
    x: 0,
    y: 0,
    size: 34,
    vx: 0,
    vy: 0,
    sizeSpeed: 0,
    ay: 0,
    rotation: 0,
    spinPhase: 0,
    spinSpeed: 0.08,
    scaleX: 1,
    scaleY: 1,
    hoverBaseY: 0,
    postPhysics: false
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
const targetZone = { pos: 50, greenWidth: 8, yellowWidth: 16 };
let timeLeft = 10.0;
let lastFrameTime = performance.now();

function updateScreenMetrics() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;

    const isCompact = canvas.height <= 520;
    ballBaseRadius = Math.round(Math.min(40, Math.max(28, canvas.width * 0.088)));
    const kozelTop = isCompact ? 86 : 104;
    const kozelHeight = isCompact ? 38 : 50;
    const topHudReserve = kozelTop + kozelHeight + 10;

    groundLevel = Math.min(
        canvas.height - 135,
        Math.max(canvas.height * 0.68, canvas.height - 190)
    );
    ceilingLevel = kozelTop + kozelHeight + 6;

    const goalAspect = (assets.goals.ready && assets.goals.img.naturalHeight)
        ? assets.goals.img.naturalWidth / assets.goals.img.naturalHeight
        : (480 / 297);
    const availableHeight = Math.max(84, groundLevel - topHudReserve - 16);
    const maxGoalHeight = Math.min(156, availableHeight * 0.65);

    let goalWidth = Math.max(185, Math.min(canvas.width * 0.58, 250));
    let goalHeight = goalWidth / goalAspect;
    if (goalHeight > maxGoalHeight) {
        goalHeight = maxGoalHeight;
        goalWidth = goalHeight * goalAspect;
    }

    const goalY = topHudReserve + Math.max(8, (availableHeight - goalHeight) * 0.34);
    goalBounds = {
        x: (canvas.width - goalWidth) / 2,
        y: goalY,
        width: goalWidth,
        height: goalHeight,
        bottomY: goalY + goalHeight
    };

    // Крупное табло КОЗЁЛ высоко сверху и компактная подсказка под воротами
    uiKozelWrapper.style.top = kozelTop + 'px';
    const msgTop = Math.min(Math.round(groundLevel - 46), Math.round(goalBounds.bottomY + 8));
    uiMessage.style.top = msgTop + 'px';

    const gkAspect = (assets.gk.ready && assets.gk.img.naturalHeight)
        ? assets.gk.img.naturalWidth / assets.gk.img.naturalHeight
        : (291 / 536);
    // Масштаб ~2x под нативный 1x-спрайт вратаря (52px -> ~104px) в духе Punch Club
    gkHeight = Math.round(goalHeight * 0.72);
    gkWidth = Math.round(gkHeight * gkAspect);

    const minGkX = goalBounds.x;
    const maxGkX = goalBounds.x + goalBounds.width - gkWidth;
    if (gkX === 0) {
        gkX = goalBounds.x + (goalBounds.width - gkWidth) * 0.5;
    } else {
        gkX = Math.max(minGkX, Math.min(maxGkX, gkX));
    }

    if (ball.x > 0) {
        ball.x = Math.max(ball.size, Math.min(canvas.width - ball.size, ball.x));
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
updateScreenMetrics();

uiTargetGreen.style.left = targetZone.pos + "%";
uiTargetGreen.style.width = targetZone.greenWidth + "%";
uiTargetGreen.style.transform = "translateX(-50%)";
uiTargetYellowLeft.style.left = (targetZone.pos - (targetZone.greenWidth / 2) - targetZone.yellowWidth) + "%";
uiTargetYellowLeft.style.width = targetZone.yellowWidth + "%";
uiTargetYellowRight.style.left = (targetZone.pos + (targetZone.greenWidth / 2)) + "%";
uiTargetYellowRight.style.width = targetZone.yellowWidth + "%";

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
    clearRoundTimer();
    resetVisualEffects();
    closeModals();
    mainMenu.style.display = 'none';
    gameOverScreen.style.display = 'none';
    uiLayer.style.display = 'flex';
    lives = 3;
    respect = 0;
    kozelLetters = 0;
    gameStartTime = performance.now();
    lastFrameTime = performance.now();
    updateUI();
    startReception();
}

function updateUI() {
    uiRespectScore.innerText = respect;
    uiLivesCount.innerText = "❤️".repeat(Math.max(0, lives)) + "🖤".repeat(Math.max(0, 3 - lives));
    for (let i = 0; i < 5; i++) {
        if (i < kozelLetters) kozelSpans[i].classList.add('active');
        else kozelSpans[i].classList.remove('active');
    }
}

function saveRecord(newRespect, timeTaken) {
    const rawRespect = localStorage.getItem('kozel_respect');
    const bestRespect = rawRespect !== null ? Number(rawRespect) : 0;
    if (newRespect > bestRespect) {
        localStorage.setItem('kozel_respect', String(newRespect));
    }

    if (typeof timeTaken === 'number' && Number.isFinite(timeTaken)) {
        const rawTime = localStorage.getItem('kozel_time');
        const bestTime = rawTime !== null ? Number(rawTime) : Infinity;
        if (timeTaken < bestTime) {
            localStorage.setItem('kozel_time', String(timeTaken));
        }
    }
}

document.getElementById('btn-menu-start').addEventListener('click', startNewGame);
document.getElementById('btn-menu-exit').addEventListener('click', () => {
    if (tg && typeof tg.close === 'function' && tg.initData) {
        tg.close();
    } else {
        window.close();
    }
});
document.getElementById('btn-menu-rules').addEventListener('click', () => {
    modalRecords.style.display = 'none';
    modalRules.style.display = 'block';
});
document.getElementById('btn-menu-records').addEventListener('click', () => {
    modalRules.style.display = 'none';
    recRespect.innerText = localStorage.getItem('kozel_respect') || 0;
    const bTime = localStorage.getItem('kozel_time');
    recTime.innerText = bTime !== null ? bTime : "--";
    modalRecords.style.display = 'block';
});
document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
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

    ball.x = canvas.width * 0.5;
    receptionStartY = goalBounds.bottomY - 12;
    receptionTargetY = Math.max(goalBounds.bottomY + 62, groundLevel - ballBaseRadius * 1.15);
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

    showMessage("ПРИЕМ!", "#fff");
}

function getJuggleZones() {
    const playHeight = Math.max(120, groundLevel - ceilingLevel);
    const minBelowGoal = goalBounds.bottomY + 8;
    const desiredKneeTop = groundLevel - Math.min(200, Math.max(130, playHeight * 0.45));
    const kneeTop = Math.min(groundLevel - 105, Math.max(minBelowGoal, desiredKneeTop));
    const footTop = groundLevel - Math.min(110, Math.max(76, (groundLevel - kneeTop) * 0.58));
    const idealTop = groundLevel - Math.min(54, Math.max(38, (groundLevel - kneeTop) * 0.30));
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
    }
    showMessage(
        isPerfect ? "ИДЕАЛЬНЫЙ ПРИЕМ! +50\nНАЧЕКАНЬ МИНИМУМ 3 РАЗА!" : "НАЧЕКАНЬ МИНИМУМ 3 РАЗА!",
        isPerfect ? "#00ff00" : "#FFC107"
    );

    const playHeight = Math.max(120, groundLevel - ceilingLevel);
    ballTrail = [];
    ball.postPhysics = false;
    ball.size = ballBaseRadius;
    ball.y = ceilingLevel + playHeight * 0.45;
    ball.x = canvas.width * 0.5;
    ball.vy = -Math.min(6.4, playHeight * 0.028);
    ball.vx = (Math.random() - 0.5) * 3.8;
    ball.ay = 0.24;
    ball.spinSpeed = 0.12;
    ball.scaleX = 0.82;
    ball.scaleY = 1.24;
    spawnImpactRing(ball.x, ball.y, '#ffcc00', 32);
}

function playFootAnimation(foot, isKnee) {
    if (foot === 'left') {
        footKickLeft = 24;
        feetAnim.tag = isKnee ? 'knee_left' : 'foot_left';
        feetAnim.startTime = performance.now();
        spawnDust(canvas.width * 0.5 - 45, groundLevel + 10, isKnee ? 4 : 6);
    } else {
        footKickRight = 24;
        feetAnim.tag = isKnee ? 'knee_right' : 'foot_right';
        feetAnim.startTime = performance.now();
        spawnDust(canvas.width * 0.5 + 45, groundLevel + 10, isKnee ? 4 : 6);
    }
}

function hitBall(foot) {
    if (gameState !== 'JUGGLING' || ball.y >= groundLevel) return;
    const now = performance.now();
    if (now < footCooldownUntil[foot]) {
        // Защита от слепого спама: нажатие во время восстановления продлевает задержку
        footCooldownUntil[foot] = Math.max(footCooldownUntil[foot], now + JUGGLE_MASH_PENALTY_MS);
        updateFootCooldownUI(now);
        return;
    }

    const zones = getJuggleZones();
    // 1. Окно контакта по высоте + нельзя бить по мячу, ещё быстро летящему вверх (убивает слепой спам)
    if (ball.y < zones.kneeTop || ball.vy < -1.8) {
        const otherFoot = foot === 'left' ? 'right' : 'left';
        footCooldownUntil[foot] = now + JUGGLE_WHIFF_COOLDOWN_MS;
        footCooldownUntil[otherFoot] = Math.max(footCooldownUntil[otherFoot], now + JUGGLE_OTHER_FOOT_STUMBLE_MS);
        updateFootCooldownUI(now);
        playFootAnimation(foot, ball.y < zones.footTop);
        const whiffX = canvas.width * 0.5 + (foot === 'left' ? -52 : 52);
        const whiffText = (ball.vy < -1.8) ? "РАНО!" : "ВОЗДУХ!";
        spawnFloatingText(whiffX, groundLevel - 46, whiffText, "#ff5555");
        hapticImpact('light');
        return;
    }

    // 2. Узкий центр (±16px) — если мяч ушёл левее или правее, нужно нажать именно ту ногу
    const centerX = canvas.width * 0.5;
    const diffX = ball.x - centerX;
    const isCenter = Math.abs(diffX) <= JUGGLE_CENTER_TOLERANCE;

    if (isCenter || (foot === 'left' && diffX < -JUGGLE_CENTER_TOLERANCE) || (foot === 'right' && diffX > JUGGLE_CENTER_TOLERANCE)) {
        const isKneeHit = ball.y < zones.footTop;
        const isIdealHit = !isKneeHit && ball.y >= zones.idealTop;

        const pts = isIdealHit ? 25 : (isKneeHit ? 15 : 10);
        respect += pts;
        jugglingCount++;
        updateUI();

        // 3. Живая физика отскока: ~32% отскок в ту же сторону / почти вертикально, ~68% кроссовер
        const sameSideRoll = Math.random();
        const sameSideChance = isIdealHit ? 0.24 : 0.34;
        const crossDir = (foot === 'left') ? 1 : -1;
        if (sameSideRoll < sameSideChance) {
            const sameSidePush = 0.8 + Math.random() * 2.1;
            ball.vx = -crossDir * sameSidePush;
        } else {
            const baseCross = isKneeHit ? (1.8 + Math.random() * 2.8) : (2.4 + Math.random() * 3.8);
            const earlyWildness = (!isIdealHit && !isKneeHit && ball.y < zones.footTop + 26) ? 1.25 : 1.0;
            ball.vx = crossDir * baseCross * earlyWildness;
        }

        // Если мяч уже у самого края экрана и летит в стенку — чуть гасим импульс, чтобы не был хаотичным пинболом
        if ((ball.x < ball.size * 1.8 && ball.vx < 0) || (ball.x > canvas.width - ball.size * 1.8 && ball.vx > 0)) {
            ball.vx *= 0.65;
        }

        ball.ay = Math.min(0.38, ball.ay + 0.008);
        ball.vy = isKneeHit
            ? (-7.5 - Math.random() * 1.1)
            : (isIdealHit ? (-9.5 - Math.random() * 1.0) : (-8.8 - Math.random() * 1.2));
        ball.spinSpeed = (ball.vx >= 0 ? 0.18 : -0.18) + (Math.random() - 0.5) * 0.12;

        ball.scaleX = isIdealHit ? 1.44 : (isKneeHit ? 1.24 : 1.36);
        ball.scaleY = isIdealHit ? 0.58 : (isKneeHit ? 0.78 : 0.66);
        const ringColor = isIdealHit ? '#ffd54f' : (isKneeHit ? '#00e5ff' : '#ffdd44');
        spawnImpactRing(ball.x, ball.y + ball.size * 0.35, ringColor, isIdealHit ? 42 : (isKneeHit ? 28 : 34));

        if (isIdealHit) {
            hitStopTimer = 0.03;
            addScreenShake(2.5);
        }

        playFootAnimation(foot, isKneeHit);

        const hitLabel = isIdealHit ? "ИДЕАЛ! +25" : (isKneeHit ? "КОЛЕНО +15" : "СТОПА +10");
        const hitColor = isIdealHit ? "#ffd54f" : (isKneeHit ? "#00e5ff" : "#00ff00");
        spawnFloatingText(ball.x, Math.max(ceilingLevel + 18, ball.y - ball.size - 8), hitLabel, hitColor);
        if (jugglingCount >= 3) {
            btnShoot.style.display = 'flex';
            if (jugglingCount === 3) {
                spawnFloatingText(canvas.width * 0.5, groundLevel - 34, "МОЖНО БИТЬ!", "#ffcc00");
            }
        }
        hapticImpact(isIdealHit ? 'heavy' : (isKneeHit ? 'medium' : 'light'));
    } else {
        loseLife("НЕ ТУ НОГУ НАЖАЛ!");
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
    ball.hoverBaseY = Math.min(groundLevel - ball.size - 16, Math.max(goalBounds.bottomY + 30, ball.y));
    ball.y = ball.hoverBaseY;
    ball.spinSpeed = 0.05;
    showMessage("ТАПНИ В СТВОР ВОРОТ ДЛЯ УДАРА!", "#ffcc00");
}

document.querySelectorAll('.shot-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        if (gameState !== 'SELECT_SHOT') return;
        const shotType = btn.getAttribute('data-type');
        const cfg = SHOT_CONFIG[shotType] || {
            cost: parseInt(btn.getAttribute('data-cost'), 10) || 1,
            missBonus: 0,
            saveBonus: 0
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
    showMessage("ЖМИ ЭКРАН, ЧТОБЫ ОСТАНОВИТЬ СИЛУ!", "#fff");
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
    addScreenShake(7);
    ball.scaleX = 0.65;
    ball.scaleY = 1.42;
    ball.spinSpeed = 0.36 + (selectedPower / 100) * 0.28;
    spawnImpactRing(ball.x, ball.y, '#ffffff', 42);
    spawnDust(ball.x, groundLevel + 4, 8);

    gkAnimStartX = gkX;
    const gkCenter = gkX + gkWidth * 0.5;
    const shotCfg = SHOT_CONFIG[selectedShotType] || { missBonus: 0, saveBonus: 0, arc: 30 };
    shotArcHeight = shotCfg.arc + (1 - selectedPower / 100) * 18;
    shotCurveX = (selectedShotType === 'instep' || selectedShotType === 'scissors')
        ? ((targetGoalX > animStartX ? -1 : 1) * 18)
        : 0;
    const inner = getGoalInnerBounds();
    const relY = (targetGoalY - inner.minY) / Math.max(1, inner.maxY - inner.minY);
    const dx = targetGoalX - gkCenter;

    const missChance = Math.max(2, Math.min(55, 3 + (selectedPower * 0.15) + shotCfg.missBonus));
    const roll = Math.random() * 100;

    if (roll < missChance) {
        if (roll < missChance * 0.25) {
            shotOutcome = 'MISS_BALL';
            ball.vy = 0;
            ball.ay = 0.5;
            gkAnimEndX = gkX;
            gkAnimTag = pickTauntTag();
            setPortraitMood('laugh');
        } else {
            shotOutcome = 'OFF_TARGET';
            animEndX = targetGoalX + (targetGoalX > goalBounds.x + goalBounds.width * 0.5 ? 80 : -80);
            animEndY = goalBounds.y - 40;
            gkAnimEndX = Math.max(goalBounds.x, Math.min(goalBounds.x + goalBounds.width - gkWidth, gkX + Math.sign(dx) * 14));
            gkAnimTag = 'idle';
        }
    } else {
        const dist = Math.abs(dx);
        let saveChance = 82 - (dist * 0.55) - (selectedPower * 0.22) + shotCfg.saveBonus;
        saveChance = Math.max(20, Math.min(95, saveChance));

        animEndX = targetGoalX;
        animEndY = targetGoalY;

        if (Math.random() * 100 < saveChance) {
            shotOutcome = 'SAVE';
            gkAnimEndX = Math.max(goalBounds.x, Math.min(goalBounds.x + goalBounds.width - gkWidth, targetGoalX - gkWidth * 0.5));
        } else {
            shotOutcome = 'GOAL';
            const offset = (dist < 50)
                ? (targetGoalX > gkCenter ? 25 : -25)
                : (Math.random() > 0.5 ? 35 : -35);
            gkAnimEndX = Math.max(goalBounds.x, Math.min(goalBounds.x + goalBounds.width - gkWidth, gkX + offset));
        }

        // Выбираем реалистичную анимацию вратаря в зависимости от зоны удара
        if (dist <= gkWidth * 0.48) {
            // Мяч летит прямо во вратаря — ловит перед собой без прыжка в сторону
            gkAnimTag = 'catch_center';
        } else if (relY >= 0.58) {
            // Удар в нижнюю часть ворот: близкий отбивает ногой, дальний тянет в нижнем броске
            if (dist <= gkWidth * 1.15) {
                gkAnimTag = dx >= 0 ? 'foot_save_right' : 'foot_save_left';
            } else {
                gkAnimTag = dx >= 0 ? 'low_dive_right' : 'low_dive_left';
            }
        } else {
            // Удар в среднюю/верхнюю часть ворот — прыжок в угол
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
    const goalFloorY = goalBounds.bottomY - goalBounds.height * 0.08;

    if (shotOutcome === 'GOAL') {
        gameState = 'RESULT';
        clearRoundTimer();
        setPortraitMood('angry');
        showMessage("ГОЛ!", "#00ff00");
        hitStopTimer = 0.05;
        spawnImpactRing(ball.x, ball.y, '#00ff00', 36);
        spawnDust(ball.x, ball.y, 10, '100, 255, 120');

        // Мяч падает внутри ворот и упруго отскакивает от земли
        ball.postPhysics = true;
        ball.vx = (Math.random() - 0.5) * 2.2;
        ball.vy = 1.4;
        ball.ay = 0.38;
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
                addScreenShake(8);
                hapticImpact('heavy');
            }, i * stepMs);
            letterTimers.push(tId);
        }

        const totalWait = (earned - 1) * stepMs + 950;
        roundTimerId = setTimeout(() => {
            uiLetterPopup.style.display = 'none';
            startReception();
        }, totalWait);
    } else if (shotOutcome === 'SAVE') {
        addScreenShake(6);
        hitStopTimer = 0.055;
        hapticNotify('warning');
        setPortraitMood('proud');
        spawnImpactRing(ball.x, ball.y, '#ffcc00', 32);
        spawnDust(ball.x, ball.y, 10, '255, 255, 255');

        if (gkAnimTag === 'catch_center') {
            ball.postPhysics = false;
            ball.spinSpeed = 0;
            ball.y = Math.min(goalFloorY - ball.size, ball.y);
        } else {
            // Рикошет мяча от рук или ноги вратаря
            ball.postPhysics = true;
            const sideDir = (animEndX >= gkAnimStartX + gkWidth * 0.5) ? 1 : -1;
            ball.vx = sideDir * (4.2 + Math.random() * 2.5);
            ball.vy = -4.2 - Math.random() * 2.0;
            ball.ay = 0.34;
            ball.spinSpeed = -sideDir * 0.35;
        }

        let saveText = "ВРАТАРЬ ПОТАЩИЛ МЯЧ!";
        if (gkAnimTag === 'catch_center') saveText = "ВРАТАРЬ ПОЙМАЛ МЯЧ!";
        else if (gkAnimTag.startsWith('foot_save_')) saveText = "ВРАТАРЬ ОТБИЛ НОГОЙ!";
        loseLife(saveText, true);
    } else if (shotOutcome === 'OFF_TARGET') {
        ball.postPhysics = true;
        ball.vx = (animEndX - animStartX) * 0.035;
        ball.vy = -2.2;
        ball.ay = 0.25;
        hapticNotify('error');
        loseLife("НЕ ПОПАЛ В СТВОР!", false);
    } else if (shotOutcome === 'MISS_BALL') {
        ball.postPhysics = true;
        ball.vx = (Math.random() - 0.5) * 1.8;
        ball.vy = -3.8;
        ball.ay = 0.35;
        hapticNotify('error');
        loseLife("НЕ ПОПАЛ ПО МЯЧУ!", false);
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
    showMessage(msg + "\nМИНУС ЖИЗНЬ!", "#ff3333");
    addScreenShake(8);
    hapticNotify('error');
    clearRoundTimer();
    roundTimerId = setTimeout(startReception, 1800);
}

function processGameOver(isWin) {
    clearRoundTimer();
    gameState = 'GAMEOVER';
    uiLayer.style.display = 'none';
    gameOverScreen.style.display = 'flex';
    if (isWin) {
        const timeTaken = Math.floor((performance.now() - gameStartTime) / 1000);
        endTitle.innerText = "ПОБЕДА!";
        endTitle.style.color = "#00ff00";
        endDesc.innerHTML = "Ты наказал вратаря!<br>Он стал КОЗЛОМ за " + timeTaken + " сек.<br>Твой респект: " + respect;
        saveRecord(respect, timeTaken);
        hapticNotify('success');
    } else {
        endTitle.innerText = "ПОРАЖЕНИЕ";
        endTitle.style.color = "#ff3333";
        endDesc.innerHTML = "У тебя кончились попытки.<br>Твой респект: " + respect;
        saveRecord(respect, null);
    }
}

function drawMenuScene(currentTime) {
    if (!assets.menu_bg.ready) {
        if (assets.bg.ready) drawBackgroundCover(assets.bg.img, currentTime);
        return;
    }

    const img = assets.menu_bg.img;
    const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = (canvas.width - drawW) * 0.5;
    const desiredDrawY = (canvas.height - drawH) * 0.45;
    const drawY = Math.max(canvas.height - drawH, Math.min(0, desiredDrawY));

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Всё в координатах детализированной заставки 572x1024 (отрисовано и анимировано в Aseprite)
    const t = currentTime * 0.001;
    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(scale, scale);

    // 1. Тёплые плывущие облака в небе
    if (assets.menu_anim_sheet.ready) {
        const fw = 64;
        const fh = 64;
        const clouds = [
            { frame: 16, speed: 7.5, y: 18, scale: 1.55, off: 60,  alpha: 0.90 },
            { frame: 17, speed: 5.0, y: 54, scale: 1.35, off: 320, alpha: 0.80 }
        ];
        for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            const cw = fw * c.scale;
            const ch = fh * c.scale;
            const cx = ((c.off + t * c.speed) % (572 + cw)) - cw;
            ctx.globalAlpha = c.alpha;
            ctx.drawImage(assets.menu_anim_sheet.img, c.frame * fw, 0, fw, fh, Math.round(cx), c.y, cw, ch);
        }
        ctx.globalAlpha = 1;

        // 2. Спуск мальчишки в полный рост по лестнице (окна 5->4->3->2->1 + выход из подъезда)
        const cycleDur = 7.4;
        const cyc = t % cycleDur;
        const stairWinYs = [216, 322, 428, 534];
        const segDur = 1.32;

        if (cyc < segDur * 4) {
            const floorIdx = Math.floor(cyc / segDur);
            const prog = (cyc - floorIdx * segDur) / segDur;
            const winY = stairWinYs[floorIdx];
            const dirRight = (floorIdx % 2 === 0);

            ctx.save();
            ctx.beginPath();
            ctx.rect(263, winY, 46, 70);
            ctx.clip();

            const stepIdx = Math.floor(prog * 12) % 6;
            const frameIdx = (dirRight ? 0 : 6) + stepIdx;
            const sx = dirRight ? (238 + prog * 34) : (270 - prog * 34);
            const sy = winY - 2 + prog * 18;
            ctx.drawImage(assets.menu_anim_sheet.img, frameIdx * fw, 0, fw, fh, Math.round(sx), Math.round(sy), fw, fh);
            ctx.restore();
        } else {
            // Выходит из открытого подъезда во двор мимо бабок на лавочке!
            const exitProg = (cyc - segDur * 4) / (cycleDur - segDur * 4);
            const walkPhase = Math.min(1, exitProg / 0.55);
            const frameIdx = walkPhase < 1 ? (12 + (Math.floor(exitProg * 14) % 4)) : 15;
            const bx = 254;
            const by = Math.round(672 + walkPhase * 22);
            const fadeAlpha = exitProg > 0.85 ? Math.max(0, (1 - exitProg) / 0.15) : 1;

            ctx.save();
            ctx.beginPath();
            ctx.rect(260, 644, 52, 112);
            ctx.clip();
            ctx.globalAlpha = fadeAlpha;
            ctx.drawImage(assets.menu_anim_sheet.img, frameIdx * fw, 0, fw, fh, bx, by, fw, fh);
            ctx.restore();
        }

        // Белые советские деревянные переплёты и закатные блики поверх окон лестницы
        for (let i = 0; i < stairWinYs.length; i++) {
            const sy = stairWinYs[i];
            ctx.fillStyle = 'rgba(255, 224, 156, 0.14)';
            ctx.fillRect(263, sy, 46, 70);
            ctx.fillStyle = 'rgba(255, 242, 200, 0.38)';
            ctx.fillRect(267, sy + 7, 5, 2);
            ctx.fillRect(269, sy + 5, 5, 2);
            ctx.fillRect(267, sy + 14, 7, 2);
            ctx.fillRect(271, sy + 11, 5, 2);
            ctx.fillStyle = '#c6b2a8';
            ctx.fillRect(285, sy, 3, 70);
            ctx.fillRect(263, sy + 22, 46, 3);
            ctx.fillStyle = '#f4e0c0';
            ctx.fillRect(285, sy, 1, 70);
            ctx.fillRect(263, sy + 22, 46, 1);
        }
    }

    // 3. Бабки на лавочке около подъезда и рыжий кот (116x72 x 4 кадра из Aseprite)
    if (assets.menu_babushkas_sheet.ready) {
        const bfw = 116;
        const bfh = 72;
        const bFrame = Math.floor(currentTime / 240) % 4;
        ctx.drawImage(assets.menu_babushkas_sheet.img, bFrame * bfw, 0, bfw, bfh, 344, 678, bfw, bfh);
    }

    // 4. Предзакатные золотые лучи, свечение лампы в подъезде, птицы и парящий пух
    ctx.save();
    ctx.fillStyle = 'rgba(255, 204, 128, 0.08)';
    ctx.beginPath();
    ctx.moveTo(92, 92);
    ctx.lineTo(192, 92);
    ctx.lineTo(486, 940);
    ctx.lineTo(205, 940);
    ctx.closePath();
    ctx.fill();

    // Мерцающий тёплый свет лампочки у открытого входа в подъезд
    const lampPulse = 0.06 + 0.03 * Math.sin(t * 2.8);
    ctx.fillStyle = 'rgba(255, 206, 118, ' + lampPulse.toFixed(3) + ')';
    ctx.fillRect(274, 636, 24, 14);

    ctx.fillStyle = '#222640';
    for (let b = 0; b < 3; b++) {
        const bx = ((t * (20 + b * 7) + b * 175) % 600) - 16;
        const by = 46 + b * 28 + Math.sin(t * 2.5 + b) * 6;
        const wing = Math.sin(t * 11 + b * 2) > 0 ? -2 : 2;
        ctx.fillRect(Math.round(bx), Math.round(by), 4, 2);
        ctx.fillRect(Math.round(bx - 2), Math.round(by + wing), 2, 2);
        ctx.fillRect(Math.round(bx + 4), Math.round(by + wing), 2, 2);
    }

    for (let i = 0; i < 9; i++) {
        const lt = (t * 0.12 + i * 0.12) % 1;
        const mx = 84 + i * 52 + Math.sin(lt * 8 + i) * 18;
        const my = 350 + lt * 430;
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(255, 232, 168, 0.78)' : 'rgba(228, 204, 96, 0.72)';
        ctx.fillRect(Math.round(mx), Math.round(my), 3, 3);
    }
    ctx.restore();

    ctx.restore();
}

function drawBackgroundCover(img, currentTime = 0) {
    const coverScale = Math.max(canvas.width / img.width, canvas.height / img.height);
    const zoom = (canvas.width / canvas.height) > 0.75 ? 1.14 : 1.34;
    const scale = coverScale * zoom;
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = (canvas.width - drawW) * 0.5;
    // Выравниваем земляную поляну двора (y=495 на bg.png) под линию основания штанг и ног вратаря
    const goalGroundY = goalBounds.bottomY - goalBounds.height * 0.06;
    const desiredDrawY = goalGroundY - 495 * scale;
    const drawY = Math.max(canvas.height - drawH, Math.min(0, desiredDrawY));
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Анимированные элементы двора в координатах оригинального bg.png (572x1024)
    const t = currentTime * 0.001;
    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(scale, scale);

    // 1. Облака и птицы (обрезаются по крышам оригинальных панелек)
    if (assets.bg_anim_sheet.ready) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(572, 0);
        ctx.lineTo(572, 46);
        ctx.lineTo(444, 214);
        ctx.lineTo(144, 214);
        ctx.lineTo(0, 48);
        ctx.closePath();
        ctx.clip();

        const fw = BG_ANIM_META.frameWidth;
        const fh = BG_ANIM_META.frameHeight;
        const cloudTracks = [
            { frame: 0, speed: 5.5, y: 26, scale: 2.1, offset: 40, alpha: 0.34 },
            { frame: 1, speed: 3.8, y: 74, scale: 1.85, offset: 290, alpha: 0.28 },
            { frame: 0, speed: 2.6, y: 112, scale: 1.6, offset: 450, alpha: 0.22 }
        ];
        for (let i = 0; i < cloudTracks.length; i++) {
            const c = cloudTracks[i];
            const cw = fw * c.scale;
            const ch = fh * c.scale;
            const cx = ((c.offset + t * c.speed) % (572 + cw)) - cw;
            ctx.globalAlpha = c.alpha;
            ctx.drawImage(assets.bg_anim_sheet.img, c.frame * fw, 0, fw, fh, Math.round(cx), c.y, cw, ch);
        }
        ctx.globalAlpha = 1;

        // Летящие птицы над крышами
        const birdFrame = 2 + (Math.floor(currentTime / 150) % 3);
        const bx1 = ((t * 24 + 80) % 660) - 64;
        const by1 = 56 + Math.sin(t * 2.2) * 6;
        ctx.drawImage(assets.bg_anim_sheet.img, birdFrame * fw, 0, fw, fh, Math.round(bx1), Math.round(by1), fw * 1.1, fh * 1.1);

        const birdFrame2 = 2 + (Math.floor((currentTime + 110) / 175) % 3);
        const bx2 = 600 - ((t * 17 + 220) % 680);
        const by2 = 104 + Math.cos(t * 1.9) * 5;
        ctx.drawImage(assets.bg_anim_sheet.img, birdFrame2 * fw, 0, fw, fh, Math.round(bx2), Math.round(by2), fw * 0.9, fh * 0.9);
        ctx.restore();
    }

    // 2. Мерцающий телевизор и тёплый свет в окнах оригинальной панельки (точные стёкла рам)
    const tvPulse = 0.28 + 0.26 * Math.sin(t * 7.5) * Math.cos(t * 3.1);
    ctx.fillStyle = 'rgba(130, 200, 255, ' + Math.max(0.08, tvPulse).toFixed(2) + ')';
    ctx.fillRect(280, 272, 9, 10);
    ctx.fillRect(218, 271, 9, 10);

    if (Math.sin(t * 0.65) > 0.15) {
        ctx.fillStyle = 'rgba(246, 198, 96, 0.55)';
        ctx.fillRect(187, 271, 9, 10);
    }
    if (Math.cos(t * 0.45) > 0.1) {
        ctx.fillStyle = 'rgba(246, 198, 96, 0.52)';
        ctx.fillRect(368, 271, 9, 10);
    }
    if (Math.sin(t * 0.35 + 1.4) > 0.2) {
        ctx.fillStyle = 'rgba(246, 198, 96, 0.48)';
        ctx.fillRect(187, 302, 9, 10);
    }

    // 3. Падающие золотисто-зелёные листья с берёз на закате
    for (let i = 0; i < 6; i++) {
        const lt = (t * 0.18 + i * 0.19) % 1;
        const baseTreeX = (i % 2 === 0) ? 288 : 412;
        const lx = baseTreeX + Math.sin(lt * 7 + i * 1.7) * 16;
        const ly = 325 + lt * 105;
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(154, 178, 66, 0.88)' : 'rgba(228, 204, 96, 0.88)';
        ctx.fillRect(Math.round(lx), Math.round(ly), 3, 3);
    }

    // 4. Лёгкие тёплые закатные блики на лужах (слева y~760 и справа y~922)
    const glint = Math.sin(t * 2.2) * 6;
    ctx.fillStyle = 'rgba(255, 232, 174, 0.52)';
    ctx.fillRect(Math.round(103 + glint), 760, 14, 2);
    ctx.fillRect(Math.round(522 - glint), 922, 16, 2);

    ctx.restore();
}

function drawFeet(currentTime) {
    // Когда ноги стоят на земле (кнопки не нажаты), их не видно
    if (!feetAnim.tag || !assets.feet_sheet.ready) return;

    const tag = FEET_SHEET_META.tags[feetAnim.tag];
    if (!tag) return;

    const elapsed = currentTime - feetAnim.startTime;
    const d0 = tag.durations[0];
    const d1 = d0 + tag.durations[1];
    const d2 = d1 + tag.durations[2];

    let frameIdx = tag.from;
    if (elapsed < d0) {
        frameIdx = tag.from;
    } else if (elapsed < d1) {
        frameIdx = tag.from + 1;
    } else if (elapsed < d2) {
        frameIdx = tag.from + 2;
    } else {
        feetAnim.tag = null;
        return;
    }

    const fw = FEET_SHEET_META.frameWidth;
    const fh = FEET_SHEET_META.frameHeight;
    const feetH = Math.min(250, Math.max(150, canvas.height * 0.34));
    const feetW = feetH * (fw / fh);
    const isLeft = feetAnim.tag.endsWith('_left');
    const feetX = canvas.width * 0.5 - (isLeft ? feetW * 0.58 : feetW * 0.42);
    const feetY = canvas.height - feetH + 2;

    ctx.drawImage(
        assets.feet_sheet.img,
        frameIdx * fw, 0, fw, fh,
        feetX, feetY, feetW, feetH
    );
}

function drawPortrait(currentTime) {
    if (!assets.gk_portrait_sheet.ready) {
        if (assets.gk.ready) {
            portraitCtx.clearRect(0, 0, portraitCanvas.width, portraitCanvas.height);
            portraitCtx.drawImage(
                assets.gk.img,
                40, 0, Math.min(210, assets.gk.img.naturalWidth - 40), Math.min(210, assets.gk.img.naturalHeight),
                0, 0, portraitCanvas.width, portraitCanvas.height
            );
        }
        return;
    }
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
    // 2-слойная пиксельная тень #000000 с хаотичным дизерингом (стандарт Lazy Bear / Punch Club)
    const step = 2;
    const effRx = Math.max(4, rx * scaleFactor);
    const effRy = Math.max(2, ry * scaleFactor);
    const x0 = Math.floor((cx - effRx) / step) * step;
    const x1 = Math.ceil((cx + effRx) / step) * step;
    const y0 = Math.floor((cy - effRy) / step) * step;
    const y1 = Math.ceil((cy + effRy) / step) * step;

    ctx.save();
    ctx.fillStyle = '#000000';
    for (let py = y0; py <= y1; py += step) {
        const ny = (py - cy) / effRy;
        for (let px = x0; px <= x1; px += step) {
            const nx = (px - cx) / effRx;
            const d2 = nx * nx + ny * ny;
            if (d2 > 1.0) continue;
            // Детерминированный хаотичный дизеринг на внешних границах (без шашечек)
            const h = (((px >> 1) * 73856093) ^ ((py >> 1) * 19349663)) & 15;
            if (d2 <= 0.56) {
                // Внутреннее ядро: второй слой накладывается поверх первого (20% + 30%)
                ctx.globalAlpha = 0.20;
                ctx.fillRect(px, py, step, step);
                ctx.globalAlpha = 0.30;
                ctx.fillRect(px, py, step, step);
            } else if (d2 <= 0.78 || (h < 9)) {
                ctx.globalAlpha = 0.20;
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

    if (gameState === 'MENU') {
        drawMenuScene(currentTime);
        requestAnimationFrame(gameLoop);
        return;
    }

    if (gameState === 'GAMEOVER') {
        if (assets.bg.ready) {
            drawBackgroundCover(assets.bg.img, currentTime);
        } else {
            ctx.fillStyle = '#4CAF50';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        requestAnimationFrame(gameLoop);
        return;
    }

    drawPortrait(currentTime);

    // Hit-stop (краткая ударная микропауза для сочности контакта)
    const inHitStop = hitStopTimer > 0;
    if (inHitStop) {
        hitStopTimer = Math.max(0, hitStopTimer - dt);
    }
    const simDt = inHitStop ? 0 : dt;
    const simScale = simDt * 60;

    // Затухание Screen Shake
    let shakeOffsetX = 0;
    let shakeOffsetY = 0;
    if (screenShake > 0) {
        shakeOffsetX = (Math.random() - 0.5) * screenShake * 2;
        shakeOffsetY = (Math.random() - 0.5) * screenShake * 2;
        screenShake = Math.max(0, screenShake - dt * 25);
    }

    // Затухание толчков ног
    footKickLeft = Math.max(0, footKickLeft - dt * 100);
    footKickRight = Math.max(0, footKickRight - dt * 100);

    // Плавный возврат масштаба мяча (squash & stretch recovery)
    const recovery = Math.min(1, 0.16 * simScale);
    ball.scaleX += (1 - ball.scaleX) * recovery;
    ball.scaleY += (1 - ball.scaleY) * recovery;

    ctx.save();
    if (shakeOffsetX !== 0 || shakeOffsetY !== 0) {
        ctx.translate(shakeOffsetX, shakeOffsetY);
    }

    // 1. Фон двора
    if (assets.bg.ready) {
        drawBackgroundCover(assets.bg.img, currentTime);
    } else {
        ctx.fillStyle = '#4CAF50';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // 2. ВОРОТА + 2-СЛОЙНЫЕ ПИКСЕЛЬНЫЕ ТЕНИ ПОД ШТАНГАМИ НА ЗЕМЛЕ
    const goalGroundLine = goalBounds.bottomY - goalBounds.height * 0.06;
    drawPixelDitherShadow(goalBounds.x + goalBounds.width * 0.09, goalGroundLine, goalBounds.width * 0.07, 4, 1);
    drawPixelDitherShadow(goalBounds.x + goalBounds.width * 0.91, goalGroundLine, goalBounds.width * 0.07, 4, 1);

    if (assets.goals.ready) {
        ctx.drawImage(assets.goals.img, goalBounds.x, goalBounds.y, goalBounds.width, goalBounds.height);
    } else {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.strokeRect(goalBounds.x, goalBounds.y, goalBounds.width, goalBounds.height);
    }

    // 3. ВРАТАРЬ С ПОКАДРОВОЙ АНИМАЦИЕЙ В СТИЛЕ PUNCH CLUB (4 КАДРА НА ДЕЙСТВИЕ)
    const prevGkX = gkX;
    if (gameState !== 'SHOT_ANIMATION' && gameState !== 'RESULT') {
        const center = goalBounds.x + (goalBounds.width - gkWidth) * 0.5;
        const range = Math.max(10, (goalBounds.width - gkWidth) * 0.42);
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
                gkJumpOffsetY = -Math.sin(airT * Math.PI) * (goalBounds.height * 0.22);
            } else if (activeTagName.startsWith('low_dive_')) {
                gkJumpOffsetY = -Math.sin(airT * Math.PI) * (goalBounds.height * 0.05);
            }
        }
    }

    const isStanding = (activeTagName === 'idle');
    const gkBob = isStanding ? Math.round(Math.abs(Math.sin(currentTime * 0.008)) * 1.5) : 0;
    const gkTilt = isStanding ? Math.max(-0.07, Math.min(0.07, gkVelocityX * 0.03)) : 0;
    const gkFootLine = goalBounds.bottomY - goalBounds.height * 0.06;
    const gkBaseY = gkFootLine - gkHeight + gkBob + gkJumpOffsetY;

    // 2-слойная пиксельная тень вратаря на грунте (сужается при высоком прыжке)
    const gkAirLift = Math.max(0, -gkJumpOffsetY);
    const gkShadowScale = Math.max(0.55, 1 - gkAirLift / 70);
    const gkShadowWidthMul = activeTagName.includes('dive_') ? 1.35 : 1.0;
    drawPixelDitherShadow(gkX + gkWidth * 0.5, gkFootLine, gkWidth * 0.52 * gkShadowWidthMul, 5, gkShadowScale);

    ctx.save();
    ctx.translate(gkX + gkWidth * 0.5, gkBaseY + gkHeight);
    ctx.rotate(gkTilt);
    if (assets.gk_sheet.ready) {
        const fw = GK_SHEET_META.frameWidth;
        const fh = GK_SHEET_META.frameHeight;
        const drawW = gkHeight * (fw / fh);
        ctx.drawImage(
            assets.gk_sheet.img,
            gkFrameIdx * fw, 0, fw, fh,
            -drawW * 0.5, -gkHeight, drawW, gkHeight
        );
    } else if (assets.gk.ready) {
        ctx.drawImage(assets.gk.img, -gkWidth * 0.5, -gkHeight, gkWidth, gkHeight);
    } else {
        ctx.fillStyle = '#ff5722';
        ctx.fillRect(-gkWidth * 0.5, -gkHeight, gkWidth, gkHeight);
    }
    ctx.restore();

    // Индикатор зоны в фазе прицеливания
    if (gameState === 'AIMING') {
        const inner = getGoalInnerBounds();
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 204, 0, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(inner.minX, inner.minY, inner.maxX - inner.minX, inner.maxY - inner.minY);
        ctx.restore();
    }

    // 4. ДИНАМИЧЕСКАЯ ТЕНЬ МЯЧА НА АСФАЛЬТЕ
    let shadowY = groundLevel;
    const shadowX = ball.x;
    let shadowScale = 1.0;
    let shadowAlpha = 0.4;

    if (gameState === 'JUGGLING' || gameState === 'AIMING' || gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        const distToGround = Math.max(0, groundLevel - ball.y);
        shadowScale = Math.max(0.32, 1 - distToGround / 360);
        shadowAlpha = Math.max(0.12, 0.45 * shadowScale);
    } else if (gameState === 'RECEPTION') {
        const groundPlaneY = goalBounds.bottomY + (groundLevel - goalBounds.bottomY) * receptionProgress;
        shadowY = groundPlaneY;
        const heightAboveGround = Math.max(0, groundPlaneY - ball.y);
        shadowScale = (ball.size / ballBaseRadius) * Math.max(0.45, 1 - heightAboveGround / 260);
        shadowAlpha = 0.32;
    } else if (gameState === 'SHOT_ANIMATION') {
        const t = Math.min(1, animProgress);
        shadowY = groundLevel + (goalBounds.bottomY - goalBounds.height * 0.08 - groundLevel) * t;
        const heightOff = Math.max(0, shadowY - ball.y);
        shadowScale = (ball.size / ballBaseRadius) * Math.max(0.45, 1 - heightOff / 240);
        shadowAlpha = 0.28;
    } else if (gameState === 'RESULT') {
        shadowY = shotOutcome === 'MISS_BALL' ? groundLevel : (goalBounds.bottomY - goalBounds.height * 0.08);
        shadowScale = Math.max(0.35, ball.size / ballBaseRadius);
        shadowAlpha = 0.25;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, ' + shadowAlpha + ')';
    ctx.beginPath();
    ctx.ellipse(shadowX, shadowY, ball.size * shadowScale * 1.15, ball.size * shadowScale * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. ЧАСТИЦЫ ПЫЛИ И УДАРНЫЕ КОЛЬЦА
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * frameScale;
        p.y += p.vy * frameScale;
        p.vy += 0.08 * frameScale;
        p.alpha -= (1 / p.life) * dt;

        if (p.alpha <= 0) {
            particles.splice(i, 1);
            continue;
        }

        ctx.fillStyle = 'rgba(' + (p.color || '180, 175, 160') + ', ' + p.alpha + ')';
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }

    for (let i = impactRings.length - 1; i >= 0; i--) {
        const r = impactRings[i];
        r.r += (r.maxR - r.r) * Math.min(1, 0.24 * frameScale) + 0.8 * frameScale;
        r.alpha -= dt * 3.0;
        if (r.alpha <= 0) {
            impactRings.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    if (gameState === 'RECEPTION') {
        receptionProgress = Math.min(1, receptionProgress + simDt * 0.34);
        const easeOut = 1 - Math.pow(1 - receptionProgress, 2);
        const lobArc = Math.sin(receptionProgress * Math.PI) * 58;
        const hoverBounce = receptionProgress >= 1 ? Math.abs(Math.sin(currentTime * 0.006)) * 12 : 0;

        ball.y = receptionStartY + (receptionTargetY - receptionStartY) * easeOut - lobArc - hoverBounce;
        ball.x = (canvas.width * 0.5) + Math.sin(receptionProgress * Math.PI * 2) * 14;
        ball.size = BALL_START_RADIUS + (ballBaseRadius - BALL_START_RADIUS) * easeOut;
        ball.spinPhase = (ball.spinPhase + ball.spinSpeed * simScale) % BALL_SHEET_META.frameCount;
        ball.rotation += 0.04 * simScale;

        cursor.pos += cursor.speed * cursor.direction * simScale;
        if (cursor.pos >= 100) {
            cursor.pos = 100;
            cursor.direction = -1;
        } else if (cursor.pos <= 0) {
            cursor.pos = 0;
            cursor.direction = 1;
        }
        uiCursor.style.left = cursor.pos + "%";

        timeLeft -= simDt;
        uiTimer.innerText = Math.max(0, timeLeft).toFixed(1) + "s";
        uiTimer.style.color = timeLeft <= 3 ? "#ff3333" : "#ffcc00";
        if (timeLeft <= 0) loseLife("ВРЕМЯ ВЫШЛО!");
    }

    if (gameState === 'JUGGLING') {
        updateFootCooldownUI(performance.now());

        ball.vy += ball.ay * simScale;
        ball.x += ball.vx * simScale;
        ball.y += ball.vy * simScale;
        ball.rotation += ball.vx * 0.045 * simScale;
        ball.spinPhase = (ball.spinPhase + Math.abs(ball.spinSpeed) * simScale + BALL_SHEET_META.frameCount) % BALL_SHEET_META.frameCount;

        if (!inHitStop && Math.hypot(ball.vx, ball.vy) > 4.2) {
            ballTrail.push({ x: ball.x, y: ball.y, size: ball.size * 0.85, alpha: 0.25 });
            if (ballTrail.length > 5) ballTrail.shift();
        }

        if (ball.x < ball.size) {
            ball.x = ball.size;
            ball.vx *= -0.82;
            ball.spinSpeed = -ball.spinSpeed;
            ball.scaleX = 0.78;
            ball.scaleY = 1.26;
        }
        if (ball.x > canvas.width - ball.size) {
            ball.x = canvas.width - ball.size;
            ball.vx *= -0.82;
            ball.spinSpeed = -ball.spinSpeed;
            ball.scaleX = 0.78;
            ball.scaleY = 1.26;
        }

        if (ball.y - ball.size < ceilingLevel) {
            ball.y = ceilingLevel + ball.size;
            if (ball.vy < 0) ball.vy *= -0.45;
        }

        // Визуальные ориентиры окон удара (КОЛЕНО / СТОПА / ИДЕАЛ) + центральная ось Л|П
        const zones = getJuggleZones();
        const ballReady = ball.y >= zones.kneeTop && ball.vy >= -1.8;
        const inKnee = ballReady && ball.y < zones.footTop;
        const inFoot = ballReady && ball.y >= zones.footTop && ball.y < zones.idealTop;
        const inIdeal = ballReady && ball.y >= zones.idealTop;

        ctx.save();
        // Подсветка активной полосы при входе мяча в окно удара
        if (inIdeal) {
            ctx.fillStyle = 'rgba(255, 213, 79, 0.16)';
            ctx.fillRect(0, zones.idealTop, canvas.width, groundLevel - zones.idealTop);
        } else if (inFoot) {
            ctx.fillStyle = 'rgba(0, 255, 110, 0.11)';
            ctx.fillRect(0, zones.footTop, canvas.width, zones.idealTop - zones.footTop);
        } else if (inKnee) {
            ctx.fillStyle = 'rgba(0, 229, 255, 0.11)';
            ctx.fillRect(0, zones.kneeTop, canvas.width, zones.footTop - zones.kneeTop);
        }

        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'right';

        ctx.strokeStyle = inKnee ? 'rgba(0, 229, 255, 0.75)' : 'rgba(0, 229, 255, 0.32)';
        ctx.beginPath(); ctx.moveTo(0, zones.kneeTop); ctx.lineTo(canvas.width, zones.kneeTop); ctx.stroke();
        ctx.fillStyle = inKnee ? 'rgba(0, 229, 255, 0.95)' : 'rgba(0, 229, 255, 0.55)';
        ctx.fillText('КОЛЕНО', canvas.width - 8, zones.kneeTop + 12);

        ctx.strokeStyle = inFoot ? 'rgba(102, 255, 136, 0.75)' : 'rgba(102, 255, 136, 0.34)';
        ctx.beginPath(); ctx.moveTo(0, zones.footTop); ctx.lineTo(canvas.width, zones.footTop); ctx.stroke();
        ctx.fillStyle = inFoot ? 'rgba(102, 255, 136, 0.95)' : 'rgba(102, 255, 136, 0.55)';
        ctx.fillText('СТОПА', canvas.width - 8, zones.footTop + 12);

        ctx.strokeStyle = inIdeal ? 'rgba(255, 213, 79, 0.85)' : 'rgba(255, 213, 79, 0.38)';
        ctx.beginPath(); ctx.moveTo(0, zones.idealTop); ctx.lineTo(canvas.width, zones.idealTop); ctx.stroke();
        ctx.fillStyle = inIdeal ? 'rgba(255, 213, 79, 0.98)' : 'rgba(255, 213, 79, 0.6)';
        ctx.fillText('ИДЕАЛ', canvas.width - 8, zones.idealTop + 12);

        // Тонкий разделитель Л/П в зоне удара
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(canvas.width * 0.5, zones.kneeTop); ctx.lineTo(canvas.width * 0.5, groundLevel); ctx.stroke();
        ctx.restore();

        // 6. НОГИ С ПОКАДРОВОЙ АНИМАЦИЕЙ ЧЕКАНКИ
        drawFeet(currentTime);

        ctx.fillStyle = 'rgba(255, 0, 0, 0.48)';
        ctx.fillRect(0, groundLevel, canvas.width, 4);
        if (ball.y + (ball.size * 0.45) > groundLevel) {
            loseLife("МЯЧ УПАЛ НА ЗЕМЛЮ!");
        }
    }

    if (gameState === 'AIMING' || gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        // В фазах прицеливания и выбора удара мяч мягко парит и крутится (bullet-time)
        ball.y = ball.hoverBaseY + Math.sin(currentTime * 0.0055) * 6;
        ball.spinPhase = (ball.spinPhase + ball.spinSpeed * simScale) % BALL_SHEET_META.frameCount;
        ball.rotation += 0.015 * simScale;
    }

    if (gameState === 'SELECT_SHOT' || gameState === 'POWER') {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
        ctx.beginPath();
        ctx.arc(targetGoalX, targetGoalY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(targetGoalX - 6, targetGoalY);
        ctx.lineTo(targetGoalX + 6, targetGoalY);
        ctx.moveTo(targetGoalX, targetGoalY - 6);
        ctx.lineTo(targetGoalX, targetGoalY + 6);
        ctx.stroke();
    }

    if (gameState === 'POWER') {
        powerCursorPos += 2.5 * powerDirection * frameScale;
        if (powerCursorPos >= 100) {
            powerCursorPos = 100;
            powerDirection = -1;
        } else if (powerCursorPos <= 0) {
            powerCursorPos = 0;
            powerDirection = 1;
        }
        powerCursor.style.top = (100 - powerCursorPos) + "%";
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
            const endSize = Math.round(ballBaseRadius * 0.38);
            ball.size = ballBaseRadius - (ballBaseRadius - endSize) * easedT;

            if (!inHitStop) {
                ballTrail.push({ x: ball.x, y: ball.y, size: ball.size * 0.92, alpha: 0.42 });
                if (ballTrail.length > 7) ballTrail.shift();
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
            : (goalBounds.bottomY - goalBounds.height * 0.08 - ball.size * 0.4);
        ball.vy += ball.ay * simScale;
        ball.x += ball.vx * simScale;
        ball.y += ball.vy * simScale;
        ball.rotation += ball.vx * 0.06 * simScale;
        ball.spinPhase = (ball.spinPhase + Math.abs(ball.spinSpeed) * simScale) % BALL_SHEET_META.frameCount;

        if (ball.y >= floorY) {
            ball.y = floorY;
            if (Math.abs(ball.vy) > 1.0) {
                ball.vy *= -0.52;
                ball.vx *= 0.78;
                ball.scaleX = 1.24;
                ball.scaleY = 0.78;
            } else {
                ball.vy = 0;
                ball.vx *= 0.85;
                ball.spinSpeed *= 0.85;
            }
        }
    }

    // Шлейф мяча (motion trail)
    for (let i = ballTrail.length - 1; i >= 0; i--) {
        const tr = ballTrail[i];
        tr.alpha -= dt * 2.4;
        if (tr.alpha <= 0) {
            ballTrail.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.fillStyle = 'rgba(255, 224, 150, ' + (tr.alpha * 0.45) + ')';
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 7. ОТРИСОВКА МЯЧА С 3D-ВРАЩЕНИЕМ (SPRITE SHEET), ПЕРСПЕКТИВОЙ И SQUASH & STRETCH
    const juggleBoost = (gameState === 'JUGGLING') ? (1 + Math.max(0, -ball.vy) * 0.012) : 1;
    const renderRadius = ball.size * juggleBoost;

    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.rotation);
    ctx.scale(ball.scaleX, ball.scaleY);

    if (assets.ball_sheet.ready) {
        const fw = BALL_SHEET_META.frameWidth;
        const fh = BALL_SHEET_META.frameHeight;
        const frameIdx = Math.floor(ball.spinPhase) % BALL_SHEET_META.frameCount;
        const drawD = renderRadius * 2;
        ctx.drawImage(
            assets.ball_sheet.img,
            frameIdx * fw, 0, fw, fh,
            -renderRadius, -renderRadius, drawD, drawD
        );
    } else if (assets.ball.ready && assets.ball.img.naturalWidth) {
        const aspect = assets.ball.img.naturalHeight / assets.ball.img.naturalWidth;
        const drawW = renderRadius * 2;
        const drawH = drawW * aspect;
        ctx.drawImage(assets.ball.img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    } else {
        ctx.beginPath();
        ctx.arc(0, 0, renderRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    ctx.restore();

    // 8. ВСПЛЫВАЮЩИЕ ТЕКСТЫ НА ПОЛЕ (очки за стопу/колено и подсказки)
    if (floatingTexts.length > 0) {
        ctx.save();
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
            const ft = floatingTexts[i];
            ft.y += ft.vy * frameScale;
            ft.life -= dt;
            if (ft.life <= 0) {
                floatingTexts.splice(i, 1);
                continue;
            }
            const alpha = Math.min(1, ft.life / (ft.maxLife * 0.45));
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#000';
            ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
        }
        ctx.restore();
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('pointerdown', (e) => {
    if (gameState === 'MENU' || gameState === 'GAMEOVER') return;
    if (e.target.tagName === 'BUTTON' || e.target.closest('#shot-menu')) return;

    // Скрываем текущее сообщение после тапа по экрану (если этот же тап не покажет новое)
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
            loseLife("СОРВАЛ ТАЙМИНГ!");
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
            showMessage("ВЫБЕРИ ТИП УДАРА", "#ffcc00");
            hapticSelection();
        } else {
            showMessage("ТАПАЙ ТОЧНО В СТВОР ВОРОТ!", "#ff3333");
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
