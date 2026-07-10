const canvas = document.getElementById('gameCanvas');
const ctx = canvas?.getContext('2d');
const startGameScreen = document.getElementById('game-start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startGameButton = document.getElementById('startGameButton');
const instructionsButton = document.getElementById('instructionsButton');
const restartGameButton = document.getElementById('restartGameButton');
const exitGameButton = document.getElementById('exitGameButton');
const finalScoreDisplay = document.getElementById('final-score');

if (!canvas || !ctx || !startGameScreen || !gameOverScreen || !startGameButton || 
    !instructionsButton || !restartGameButton || !exitGameButton || !finalScoreDisplay) {
    console.error('One or more DOM elements are missing!');
    alert('خطا: برخی از عناصر صفحه یافت نشدند!');
    throw new Error('Missing DOM elements');
}

canvas.width = canvas.width || 800;
canvas.height = canvas.height || 600;

let gameRunning = false;
let score = 0;
let lives = 3;
let player;
let bullets = [];
let enemies = [];
let powerUps = [];
let keys = {};
let lastBulletTime = 0;
const bulletCooldown = 200;
let tripleShotActive = false;
let shieldActive = false;
let frameCount = 0;

class Player {
    constructor() {
        this.width = 50;
        this.height = 50;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - this.height - 30;
        this.speed = 7;
        this.lives = lives;
        this.shieldActive = false;
    }

    draw() {
        ctx.fillStyle = 'blue';
        ctx.fillRect(this.x, this.y, this.width, this.height);
        if (this.shieldActive) {
            ctx.strokeStyle = 'cyan';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2 + 10, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    update() {
        if (keys['ArrowLeft'] && this.x > 0) {
            this.x -= this.speed;
        }
        if (keys['ArrowRight'] && this.x < canvas.width - this.width) {
            this.x += this.speed;
        }
        if (keys[' '] && Date.now() - lastBulletTime > bulletCooldown) {
            this.shoot();
            lastBulletTime = Date.now();
        }
    }

    shoot() {
        if (tripleShotActive) {
            bullets.push(new Bullet(this.x + this.width / 2 - 20, this.y, -1));
            bullets.push(new Bullet(this.x + this.width / 2, this.y, 0));
            bullets.push(new Bullet(this.x + this.width / 2 + 20, this.y, 1));
        } else {
            bullets.push(new Bullet(this.x + this.width / 2, this.y, 0));
        }
    }

    takeHit() {
        if (this.shieldActive) {
            this.shieldActive = false;
        } else {
            this.lives--;
        }
    }
}

class Bullet {
    constructor(x, y, offsetDirection = 0) {
        this.x = x + offsetDirection * 5;
        this.y = y;
        this.width = 5;
        this.height = 15;
        this.speed = 10;
        this.color = 'lime';
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }

    update() {
        this.y -= this.speed;
    }
}

class Enemy {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 40;
        this.type = type;
        this.speed = 2;
        this.direction = 1;
        this.color = type === 'standard' ? 'red' : 'purple';
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }

    update() {
        if (this.type === 'standard') {
            this.y += this.speed;
        } else if (this.type === 'attacker') {
            this.x += this.speed * this.direction;
            this.y += this.speed * 0.5;
            if (this.x <= 0 || this.x >= canvas.width - this.width) {
                this.direction *= -1;
            }
        }
    }
}

class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.type = type;
        this.speed = 3;
        this.color = type === 'tripleShot' ? 'gold' : 'silver';
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.fillStyle = 'black';
        ctx.font = '15px Arial, "Segoe UI Emoji"';
        ctx.textAlign = 'center';
        ctx.fillText(this.type === 'tripleShot' ? 'x3' : '🛡', this.x + this.width / 2, this.y + this.height / 2 + 5);
    }

    update() {
        this.y += this.speed;
    }
}

function checkCollision(obj1, obj2) {
    return obj1.x < obj2.x + obj2.width &&
           obj1.x + obj1.width > obj2.x &&
           obj1.y < obj2.y + obj2.height &&
           obj1.y + obj1.height > obj2.y;
}

function drawHUD() {
    if (!player) return;
    ctx.fillStyle = 'white';
    ctx.font = '20px Arial, "Segoe UI Emoji"';
    ctx.fillText(`امتیاز: ${score}`, 20, 30);
    ctx.fillText(`جان‌ها: ${player.lives}`, canvas.width - 120, 30);
}

function initializeGame() {
    score = 0;
    lives = 3;
    player = new Player();
    bullets = [];
    enemies = [];
    powerUps = [];
    tripleShotActive = false;
    shieldActive = false;
    frameCount = 0;
    gameRunning = true;
    startGameScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';
    gameLoop();
}

function gameLoop() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    player.update();
    player.draw();

    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update();
        bullets[i].draw();
        if (bullets[i].y < 0) {
            bullets.splice(i, 1);
        }
    }

    if (frameCount % 60 === 0) {
        const enemyX = Math.random() * (canvas.width - 40);
        const enemyType = Math.random() < 0.7 ? 'standard' : 'attacker';
        enemies.push(new Enemy(enemyX, -40, enemyType));
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].update();
        enemies[i].draw();

        for (let j = bullets.length - 1; j >= 0; j--) {
            if (checkCollision(bullets[j], enemies[i])) {
                score += 10;
                if (Math.random() < 0.15) {
                    const powerUpType = Math.random() < 0.5 ? 'tripleShot' : 'shield';
                    powerUps.push(new PowerUp(enemies[i].x, enemies[i].y, powerUpType));
                }
                enemies.splice(i, 1);
                bullets.splice(j, 1);
                break;
            }
        }

        if (enemies[i] && checkCollision(player, enemies[i])) {
            player.takeHit();
            enemies.splice(i, 1);
            if (player.lives <= 0) {
                endGame();
                return;
            }
        }

        if (enemies[i]?.y > canvas.height) {
            enemies.splice(i, 1);
            player.lives--;
            if (player.lives <= 0) {
                endGame();
                return;
            }
        }
    }

    for (let i = powerUps.length - 1; i >= 0; i--) {
        if (!powerUps[i]) continue;
        powerUps[i].update();
        powerUps[i].draw();

        if (checkCollision(player, powerUps[i])) {
            if (powerUps[i].type === 'tripleShot') {
                tripleShotActive = true;
                setTimeout(() => (tripleShotActive = false), 7000);
            } else if (powerUps[i].type === 'shield') {
                player.shieldActive = true;
            }
            powerUps.splice(i, 1);
        } else if (powerUps[i].y > canvas.height) {
            powerUps.splice(i, 1);
        }
    }

    drawHUD();

    frameCount++;
    requestAnimationFrame(gameLoop);
}

function endGame() {
    gameRunning = false;
    finalScoreDisplay.textContent = `امتیاز نهایی شما: ${score}`;
    gameOverScreen.style.display = 'block';
}

window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
});

window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

startGameButton.addEventListener('click', initializeGame);
restartGameButton.addEventListener('click', initializeGame);
exitGameButton.addEventListener('click', () => {
    alert('امیدواریم از بازی لذت برده باشید!');
    window.close();
});
instructionsButton.addEventListener('click', () => {
    alert('برای حرکت از کلیدهای جهتی چپ و راست و برای شلیک از Space استفاده کنید. دشمنان را نابود کنید و از رسیدن آنها به سیاره جلوگیری کنید!');
});

startGameScreen.style.display = 'block';

