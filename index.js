// ==================== НАСТРОЙКИ ====================
const CONFIG = {
    width: 400,
    height: 700,
    roadLeft: 50,
    roadRight: 350,
    roadWidth: 300,
    laneCount: 4,
    playerWidth: 36,
    playerHeight: 64,
    enemyWidth: 36,
    enemyHeight: 64,
    maxSpeed: 12,
    acceleration: 0.08,
    braking: 0.15,
    friction: 0.02,
    steerSpeed: 5,
    enemySpawnInterval: 1200,
    enemySpeedMin: 3,
    enemySpeedMax: 8,
    lineSegmentHeight: 40,
    lineGap: 40,
};

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = CONFIG.width;
canvas.height = CONFIG.height;

// DOM-элементы
const scoreEl = document.getElementById('score');
const speedEl = document.getElementById('speed');
const highscoreEl = document.getElementById('highscore');
const startScreen = document.getElementById('start-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const finalScoreEl = document.getElementById('final-score');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// ==================== СОСТОЯНИЕ ИГРЫ ====================
let gameState = 'menu'; // menu, playing, gameover
let score = 0;
let highscore = parseInt(localStorage.getItem('raceHighscore')) || 0;
let playerSpeed = 0;
let scrollOffset = 0;
let enemies = [];
let particles = [];
let lastEnemySpawn = 0;
let lastTime = 0;

// Клавиши
const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
    KeyW: false,
    KeyS: false,
    KeyA: false,
    KeyD: false,
};

// Игрок
const player = {
    x: CONFIG.width / 2 - CONFIG.playerWidth / 2,
    y: CONFIG.height - 120,
    width: CONFIG.playerWidth,
    height: CONFIG.playerHeight,
    color: '#1976d2',
};

// ==================== УТИЛИТЫ ====================
function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}

function getLaneX(lane) {
    const laneWidth = CONFIG.roadWidth / CONFIG.laneCount;
    return CONFIG.roadLeft + laneWidth * lane + laneWidth / 2 - CONFIG.enemyWidth / 2;
}

function rectsOverlap(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

// ==================== ВВОД ====================
document.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.code)) {
        keys[e.code] = true;
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.code)) {
        keys[e.code] = false;
        e.preventDefault();
    }
});

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// ==================== ИГРОВОЙ ЦИКЛ ====================
function startGame() {
    gameState = 'playing';
    score = 0;
    playerSpeed = 0;
    enemies = [];
    particles = [];
    scrollOffset = 0;
    lastEnemySpawn = 0;

    player.x = CONFIG.width / 2 - CONFIG.playerWidth / 2;
    player.y = CONFIG.height - 120;

    startScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    highscoreEl.textContent = highscore;

    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameLoop(timestamp) {
    if (gameState !== 'playing') return;

    const dt = Math.min((timestamp - lastTime) / 16.667, 2); // нормализация к 60fps
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(gameLoop);
}

// ==================== ОБНОВЛЕНИЕ ====================
function update(dt) {
    // Управление скоростью
    if (keys.ArrowUp || keys.KeyW) {
        playerSpeed = Math.min(playerSpeed + CONFIG.acceleration * dt, CONFIG.maxSpeed);
    } else if (keys.ArrowDown || keys.KeyS) {
        playerSpeed = Math.max(playerSpeed - CONFIG.braking * dt, 0);
    } else {
        playerSpeed = Math.max(playerSpeed - CONFIG.friction * dt, 0);
    }

    // Руление
    if (keys.ArrowLeft || keys.KeyA) {
        player.x -= CONFIG.steerSpeed * dt;
    }
    if (keys.ArrowRight || keys.KeyD) {
        player.x += CONFIG.steerSpeed * dt;
    }

    // Ограничение позиции игрока
    player.x = Math.max(CONFIG.roadLeft + 4, Math.min(player.x, CONFIG.roadRight - player.width - 4));

    // Скроллинг дороги
    scrollOffset += playerSpeed * dt;
    if (scrollOffset >= CONFIG.lineSegmentHeight + CONFIG.lineGap) {
        scrollOffset -= CONFIG.lineSegmentHeight + CONFIG.lineGap;
    }

    // Счёт
    score += Math.floor(playerSpeed * dt);
    scoreEl.textContent = score;
    speedEl.textContent = Math.floor(playerSpeed * 20);

    // Спавн врагов
    lastEnemySpawn += dt * 16.667;
    const spawnInterval = Math.max(400, CONFIG.enemySpawnInterval - score * 0.5);

    if (lastEnemySpawn >= spawnInterval) {
        lastEnemySpawn = 0;
        spawnEnemy();
    }

    // Обновление врагов
    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        enemy.y += (playerSpeed - enemy.speed) * dt;

        // Удаление за экраном
        if (enemy.y > CONFIG.height + 100 || enemy.y < -200) {
            enemies.splice(i, 1);
            continue;
        }

        // Коллизия
        const padding = 4;
        const playerBox = {
            x: player.x + padding,
            y: player.y + padding,
            width: player.width - padding * 2,
            height: player.height - padding * 2,
        };
        const enemyBox = {
            x: enemy.x + padding,
            y: enemy.y + padding,
            width: enemy.width - padding * 2,
            height: enemy.height - padding * 2,
        };

        if (rectsOverlap(playerBox, enemyBox)) {
            gameOver();
            return;
        }
    }

    // Частицы выхлопа
    if (playerSpeed > 2) {
        if (Math.random() < 0.4) {
            particles.push({
                x: player.x + player.width / 2 + randomBetween(-4, 4),
                y: player.y + player.height,
                vx: randomBetween(-0.5, 0.5),
                vy: randomBetween(1, 3),
                life: 1,
                size: randomBetween(2, 5),
            });
        }
    }

    // Обновление частиц
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= 0.03 * dt;
        p.size *= 0.97;
        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

function spawnEnemy() {
    const lane = Math.floor(Math.random() * CONFIG.laneCount);
    const laneX = getLaneX(lane);

    // Проверка — не слишком ли близко к другому врагу
    for (const enemy of enemies) {
        if (Math.abs(enemy.x - laneX) < 10 && enemy.y < 100) {
            return; // слишком близко, пропускаем
        }
    }

    const colors = ['#e53935', '#fb8c00', '#fdd835', '#8e24aa', '#00897b', '#546e7a'];

    enemies.push({
        x: laneX,
        y: -CONFIG.enemyHeight - randomBetween(0, 50),
        width: CONFIG.enemyWidth,
        height: CONFIG.enemyHeight,
        speed: randomBetween(CONFIG.enemySpeedMin, CONFIG.enemySpeedMax),
        color: colors[Math.floor(Math.random() * colors.length)],
    });
}

function gameOver() {
    gameState = 'gameover';

    // Эффект взрыва — частицы
    for (let i = 0; i < 30; i++) {
        particles.push({
            x: player.x + player.width / 2,
            y: player.y + player.height / 2,
            vx: randomBetween(-5, 5),
            vy: randomBetween(-5, 5),
            life: 1,
            size: randomBetween(3, 8),
            color: ['#ff5722', '#ff9800', '#ffeb3b', '#fff'][Math.floor(Math.random() * 4)],
        });
    }

    if (score > highscore) {
        highscore = score;
        localStorage.setItem('raceHighscore', highscore);
        highscoreEl.textContent = highscore;
    }

    finalScoreEl.textContent = score;

    // Рисуем последний кадр с частицами
    draw();

    setTimeout(() => {
        gameoverScreen.classList.remove('hidden');
    }, 500);
}

// ==================== ОТРИСОВКА ====================
function draw() {
    // --- Фон (трава) ---
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    // Текстура травы
    ctx.fillStyle = '#388e3c';
    for (let y = -scrollOffset % 20; y < CONFIG.height; y += 20) {
        for (let x = 0; x < CONFIG.width; x += 20) {
            if ((Math.floor(x / 20) + Math.floor(y / 20)) % 2 === 0) {
                ctx.fillRect(x, y, 20, 20);
            }
        }
    }

    // --- Дорога ---
    // Асфальт
    ctx.fillStyle = '#424242';
    ctx.fillRect(CONFIG.roadLeft, 0, CONFIG.roadWidth, CONFIG.height);

    // Обочины (красно-белые)
    const kerbHeight = 20;
    for (let y = -scrollOffset % (kerbHeight * 2); y < CONFIG.height; y += kerbHeight) {
        // Левая обочина
        ctx.fillStyle = Math.floor((y + scrollOffset) / kerbHeight) % 2 === 0 ? '#e53935' : '#ffffff';
        ctx.fillRect(CONFIG.roadLeft - 8, y, 8, kerbHeight);

        // Правая обочина
        ctx.fillRect(CONFIG.roadRight, y, 8, kerbHeight);
    }

    // --- Разметка ---
    ctx.fillStyle = '#ffffff';
    const laneWidth = CONFIG.roadWidth / CONFIG.laneCount;

    for (let lane = 1; lane < CONFIG.laneCount; lane++) {
        const x = CONFIG.roadLeft + laneWidth * lane - 1;
        for (let y = -scrollOffset; y < CONFIG.height; y += CONFIG.lineSegmentHeight + CONFIG.lineGap) {
            ctx.globalAlpha = 0.6;
            ctx.fillRect(x, y, 2, CONFIG.lineSegmentHeight);
        }
    }
    ctx.globalAlpha = 1;

    // --- Враги ---
    for (const enemy of enemies) {
        drawCar(enemy.x, enemy.y, enemy.width, enemy.height, enemy.color, false);
    }

    // --- Игрок ---
    if (gameState === 'playing') {
        drawCar(player.x, player.y, player.width, player.height, player.color, true);
    }

    // --- Частицы ---
    for (const p of particles) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color || 'rgba(200,200,200,0.5)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

function drawCar(x, y, w, h, color, isPlayer) {
    ctx.save();

    // Тень
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + 3, y + h / 2 + 3, w / 2, h / 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Корпус
    const radius = 6;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Лобовое стекло
    const glassY = isPlayer ? y + 10 : y + h - 28;
    ctx.fillStyle = 'rgba(150,220,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(x + 5, glassY);
    ctx.lineTo(x + w - 5, glassY);
    ctx.lineTo(x + w - 7, glassY + 14);
    ctx.lineTo(x + 7, glassY + 14);
    ctx.closePath();
    ctx.fill();

    // Заднее стекло
    const rearGlassY = isPlayer ? y + h - 22 : y + 8;
    ctx.fillStyle = 'rgba(150,220,255,0.5)';
    ctx.beginPath();
    ctx.moveTo(x + 7, rearGlassY);
    ctx.lineTo(x + w - 7, rearGlassY);
    ctx.lineTo(x + w - 5, rearGlassY + 10);
    ctx.lineTo(x + 5, rearGlassY + 10);
    ctx.closePath();
    ctx.fill();

    // Фары
    if (isPlayer) {
        // Передние фары (сверху)
        ctx.fillStyle = '#ffeb3b';
        ctx.shadowColor = '#ffeb3b';
        ctx.shadowBlur = 8;
        ctx.fillRect(x + 3, y + 2, 6, 4);
        ctx.fillRect(x + w - 9, y + 2, 6, 4);
        ctx.shadowBlur = 0;

        // Задние фонари
        ctx.fillStyle = '#f44336';
        ctx.fillRect(x + 3, y + h - 6, 6, 4);
        ctx.fillRect(x + w - 9, y + h - 6, 6, 4);
    } else {
        // У врагов фары снизу (они едут навстречу)
        ctx.fillStyle = '#ffeb3b';
        ctx.shadowColor = '#ffeb3b';
        ctx.shadowBlur = 6;
        ctx.fillRect(x + 3, y + h - 6, 6, 4);
        ctx.fillRect(x + w - 9, y + h - 6, 6, 4);
        ctx.shadowBlur = 0;

        // Задние фонари сверху
        ctx.fillStyle = '#f44336';
        ctx.fillRect(x + 3, y + 2, 6, 4);
        ctx.fillRect(x + w - 9, y + 2, 6, 4);
    }

    // Полоска по центру (декор)
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x + w / 2 - 2, y + 4, 4, h - 8);

    ctx.restore();
}

// ==================== ИНИЦИАЛИЗАЦИЯ HUD ====================
highscoreEl.textContent = highscore;

// Начальная отрисовка фона
draw();