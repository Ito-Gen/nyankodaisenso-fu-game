import { Base } from './Base.js';
import { Unit } from './Unit.js';

export class Game {
    constructor(width, height, soundManager) {
        this.width = width;
        this.height = height;
        this.soundManager = soundManager;
        this.levelWidth = width; // Fit to screen width
        this.groundLevel = height - 50;

        this.camera = { x: 0 };
        this.input = { x: 0, isDown: false, lastX: 0 };

        this.keys = [];
        this.playerUnits = [];
        this.enemyUnits = [];
        this.projectiles = []; // for ranged attacks

        // Economy
        this.money = 0;
        this.maxMoney = 1000; // Base cap
        this.incomeLevel = 1;
        this.maxIncomeLevel = 10;
        this.baseIncomeRate = 5; // Base money per tick
        this.moneyTimer = 0;

        // Stage System
        this.stage = 1;
        this.maxStage = 5;
        this.stageConfig = {
            1: { spawnInterval: 5000, types: ['1'], baseHp: 1000, incomeMod: 1.0 },
            2: { spawnInterval: 4000, types: ['1', '1', '2'], baseHp: 2000, incomeMod: 1.0 },
            3: { spawnInterval: 3000, types: ['1', '2', '3'], baseHp: 4000, incomeMod: 1.0 },
            4: { spawnInterval: 2000, types: ['2', '3', '3'], baseHp: 8000, incomeMod: 1.0 },
            5: { spawnInterval: 1000, types: ['1', '2', '3', '4'], baseHp: 20000, incomeMod: 1.0 }
        };

        // Entities
        this.playerBase = new Base(this, 100, this.groundLevel - 150, 100, 150, 'player', 1000);
        this.enemyBase = new Base(this, this.levelWidth - 200, this.groundLevel - 150, 100, 150, 'enemy', 1000);

        this.enemySpawnTimer = 0;

        this.gameOverFlag = false;

        // Input Listeners
        window.addEventListener('keydown', e => {
            if (this.keys.indexOf(e.key) === -1) this.keys.push(e.key);
        });
        window.addEventListener('keyup', e => {
            const index = this.keys.indexOf(e.key);
            if (index > -1) this.keys.splice(index, 1);
        });

        const onDown = (x) => {
            this.input.isDown = true;
            this.input.lastX = x;
        };
        const onMove = (x) => {
            if (this.input.isDown) {
                const diff = this.input.lastX - x;
                this.camera.x += diff;
                this.input.lastX = x;
                this.clampCamera();
            }
        };
        const onUp = () => {
            this.input.isDown = false;
        };

        // Attach to window or canvas? Window is safer for drag
        window.addEventListener('mousedown', e => onDown(e.clientX));
        window.addEventListener('mousemove', e => onMove(e.clientX));
        window.addEventListener('mouseup', e => onUp());

        window.addEventListener('touchstart', e => onDown(e.touches[0].clientX), { passive: false });
        window.addEventListener('touchmove', e => onMove(e.touches[0].clientX), { passive: false });
        window.addEventListener('touchend', e => onUp());

        this.loadLevel(1);
    }

    loadLevel(stageNum) {
        this.stage = stageNum;
        const config = this.stageConfig[this.stage];

        this.playerUnits = [];
        this.enemyUnits = [];
        this.projectiles = [];
        this.money = 0;
        this.incomeLevel = 1;
        this.gameOverFlag = false;

        // Reset Bases
        this.playerBase.maxHp = 1000;
        this.playerBase.hp = this.playerBase.maxHp;

        this.enemyBase.maxHp = config.baseHp;
        this.enemyBase.hp = this.enemyBase.maxHp;

        this.enemySpawnTimer = 0;
        this.camera.x = 0;

        this.updateUI();

        // Hide game over screens
        const screen = document.getElementById('game-over-screen');
        if (screen) screen.classList.add('hidden');

        const stageDisplay = document.getElementById('stage-display');
        if (stageDisplay) stageDisplay.innerText = `Stage ${this.stage}`;

        // Ensure BGM is playing (it stops on Game Over)
        if (this.soundManager) this.soundManager.startBgm();
    }

    clampCamera() {
        if (this.camera.x < 0) this.camera.x = 0;
        if (this.camera.x > this.levelWidth - this.width) this.camera.x = this.levelWidth - this.width;
    }

    getUpgradeCost() {
        if (this.incomeLevel >= this.maxIncomeLevel) return Infinity;
        return this.incomeLevel * 100;
    }

    upgradeWallet() {
        if (this.gameOverFlag) return;
        const cost = this.getUpgradeCost();
        if (this.money >= cost && this.incomeLevel < this.maxIncomeLevel) {
            this.money -= cost;
            this.incomeLevel++;
            this.maxMoney += 500; // Increase cap too
            this.updateUI();
        }
    }

    update(deltaTime) {
        if (this.gameOverFlag) return;

        // Passive Income
        // Rate depends on level. Level 1 = base. Level 10 = base + 9*bonus
        const currentRate = this.baseIncomeRate + (this.incomeLevel - 1) * 3;

        this.moneyTimer += deltaTime;
        if (this.moneyTimer > 100) { // Every 100ms
            this.money += currentRate;
            if (this.money > this.maxMoney) this.money = this.maxMoney;
            this.moneyTimer = 0;
            this.updateUI();
        }

        // Update Entities
        this.playerBase.update(deltaTime);
        this.enemyBase.update(deltaTime);

        this.playerUnits.forEach(unit => unit.update(deltaTime));
        this.enemyUnits.forEach(unit => unit.update(deltaTime));

        this.projectiles.forEach(p => p.update(deltaTime));

        // Cleanup
        this.playerUnits = this.playerUnits.filter(unit => !unit.markedForDeletion);
        this.enemyUnits = this.enemyUnits.filter(unit => !unit.markedForDeletion);
        this.projectiles = this.projectiles.filter(p => !p.markedForDeletion);

        // Enemy Spawning
        const config = this.stageConfig[this.stage];
        this.enemySpawnTimer += deltaTime;
        if (this.enemySpawnTimer > config.spawnInterval) {
            this.spawnEnemy();
            this.enemySpawnTimer = 0;
        }
    }

    draw(ctx) {
        // Draw Background (Sky)
        const grad = ctx.createLinearGradient(0, 0, 0, this.height);
        grad.addColorStop(0, "#87CEEB");
        grad.addColorStop(1, "#E0F7FA");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Draw Ground
        ctx.fillStyle = '#C2B280';
        ctx.fillRect(0, this.groundLevel, this.width, 50);

        ctx.beginPath();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.moveTo(0, this.groundLevel);
        ctx.lineTo(this.width, this.groundLevel);
        ctx.stroke();

        // Draw Bases
        this.playerBase.draw(ctx);
        this.enemyBase.draw(ctx);

        // Draw Units
        this.playerUnits.forEach(unit => unit.draw(ctx));
        this.enemyUnits.forEach(unit => unit.draw(ctx));

        // Draw Projectiles
        this.projectiles.forEach(p => p.draw(ctx));
    }

    spawnUnit(type) {
        if (this.gameOverFlag) return;

        let u;
        // Configs: width, height, hp, speed, attack, range, cooldown, cost
        switch (type) {
            case '1': // Basic
                u = { w: 40, h: 40, hp: 100, spd: 2, atk: 10, rng: 5, cd: 500, cost: 50, type: '1' }; break;
            case '2': // Tank
                u = { w: 50, h: 60, hp: 400, spd: 1, atk: 5, rng: 5, cd: 2000, cost: 200, type: '2' }; break;
            case '3': // Ranged
                u = { w: 30, h: 30, hp: 60, spd: 3, atk: 20, rng: 200, cd: 1500, cost: 150, type: '3' }; break;

            // SPECIALS
            case '4': // Titan (Tanky Melee)
                u = { w: 60, h: 80, hp: 2500, spd: 1, atk: 400, rng: 10, cd: 5000, cost: 1500, type: '4' }; break;
            case '5': // Wizard (Area Ranged)
                u = { w: 35, h: 50, hp: 150, spd: 2, atk: 120, rng: 250, cd: 3000, cost: 800, type: '5' }; break;
            case '6': // Ninja (Speed)
                u = { w: 30, h: 30, hp: 300, spd: 6, atk: 150, rng: 5, cd: 1000, cost: 600, type: '6' }; break;
            case '7': // Sniper (Long Range)
                u = { w: 20, h: 30, hp: 100, spd: 1, atk: 600, rng: 500, cd: 6000, cost: 1200, type: '7' }; break;
            case '8': // Freezer (Slow Effect)
                u = { w: 35, h: 35, hp: 200, spd: 2, atk: 50, rng: 200, cd: 2500, cost: 900, type: '8' }; break;

            default: return;
        }

        if (this.money >= u.cost) {
            this.money -= u.cost;
            const newUnit = new Unit(this,
                this.playerBase.x + this.playerBase.width + 10,
                this.groundLevel - u.h,
                u.w, u.h,
                'player',
                u.hp, u.spd, u.atk, u.rng, u.cd, u.cost,
                u.type
            );
            this.playerUnits.push(newUnit);
            this.soundManager.playSpawn();
        }
    }

    spawnEnemy() {
        const config = this.stageConfig[this.stage];
        const type = config.types[Math.floor(Math.random() * config.types.length)];

        let u;
        switch (type) {
            case '1':
                u = { w: 40, h: 40, hp: 100, spd: 2, atk: 10, rng: 5, cd: 1000, cost: 50, type: '1' }; break;
            case '2':
                u = { w: 50, h: 60, hp: 400, spd: 1, atk: 5, rng: 5, cd: 2000, cost: 200, type: '2' }; break;
            case '3':
                u = { w: 30, h: 30, hp: 60, spd: 3, atk: 20, rng: 200, cd: 1500, cost: 150, type: '3' }; break;
            // Add Titan as possible enemy for stage 5
            case '4':
                u = { w: 60, h: 80, hp: 2500, spd: 1, atk: 400, rng: 10, cd: 5000, cost: 1500, type: '4' }; break;
        }

        if (u) {
            const newUnit = new Unit(this,
                this.enemyBase.x - 10 - u.w,
                this.groundLevel - u.h,
                u.w, u.h,
                'enemy',
                u.hp, u.spd, u.atk, u.rng, u.cd, u.cost,
                u.type
            );
            this.enemyUnits.push(newUnit);
        }
    }

    updateUI() {
        const moneyEl = document.getElementById('money-display');
        const hpEl = document.getElementById('base-hp-display');
        const costEl = document.getElementById('upgrade-cost');
        const upgradeBtn = document.getElementById('upgrade-wallet');

        if (moneyEl) moneyEl.innerText = Math.floor(this.money) + " / " + this.maxMoney;
        if (hpEl) hpEl.innerText = `城HP: ${Math.max(0, this.playerBase.hp)}/${this.playerBase.maxHp}`;

        if (costEl && upgradeBtn) {
            if (this.incomeLevel >= this.maxIncomeLevel) {
                costEl.innerText = "MAX";
                upgradeBtn.disabled = true;
            } else {
                const cost = this.getUpgradeCost();
                costEl.innerText = `Lv.${this.incomeLevel} -> ${this.incomeLevel + 1} (${cost}円)`;
                upgradeBtn.disabled = this.money < cost;
            }
        }
    }

    gameOver(result) {
        this.gameOverFlag = true;
        this.soundManager.stopBgm();
        const screen = document.getElementById('game-over-screen');
        const msg = document.getElementById('game-over-message');
        const restartBtn = document.getElementById('restart-btn');
        const nextBtn = document.getElementById('next-stage-btn');

        screen.classList.remove('hidden');

        restartBtn.classList.remove('hidden');
        nextBtn.classList.add('hidden');

        if (result === 'WIN') {
            msg.innerText = "VICTORY!";
            msg.style.color = "#ffcc00";

            if (this.stage < this.maxStage) {
                nextBtn.classList.remove('hidden');
            } else {
                msg.innerText = "ALL CLEARED!";
            }
        } else {
            msg.innerText = "DEFEAT...";
            msg.style.color = "#ff3333";
        }
    }

    nextLevel() {
        if (this.stage < this.maxStage) {
            this.loadLevel(this.stage + 1);
        }
    }
}
