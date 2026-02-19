import { Entity } from './Entity.js';
import { Projectile } from './Projectile.js';

export class Unit extends Entity {
    constructor(game, x, y, width, height, team, hp, speed, attack, range, cooldown, cost, type) {
        super(game, x, y, width, height, team, hp);
        this.speed = speed;
        this.attack = attack;
        this.range = range;
        this.maxCooldown = cooldown;
        this.cooldown = 0;
        this.cost = cost;
        this.type = type; // '1'...'8'
        this.state = 'WALK';
        this.target = null;
        this.flash = 0;
        this.slowTimer = 0; // If > 0, speed is halved
    }

    update(deltaTime) {
        if (this.hp <= 0) {
            this.markedForDeletion = true;
            return;
        }

        if (this.cooldown > 0) {
            this.cooldown -= deltaTime;
        }

        if (this.slowTimer > 0) {
            this.slowTimer -= deltaTime;
        }

        // Search for target
        this.target = this.findTarget();

        if (this.target) {
            // Check distance
            let distToTarget = 0;
            if (this.team === 'player') {
                distToTarget = this.target.x - (this.x + this.width);
            } else {
                distToTarget = this.x - (this.target.x + this.target.width);
            }

            if (distToTarget <= this.range) {
                this.state = 'ATTACK';
                if (this.cooldown <= 0) {
                    this.performAttack();
                }
            } else {
                this.state = 'WALK';
            }
        } else {
            this.state = 'WALK';
        }

        if (this.state === 'WALK') {
            // Calculate actual speed (affected by slow)
            let currentSpeed = this.speed;
            if (this.slowTimer > 0) currentSpeed *= 0.5;

            if (this.team === 'player') {
                this.x += currentSpeed;
            } else {
                this.x -= currentSpeed;
            }
        }
    }

    findTarget() {
        let nearest = null;
        let minDist = Infinity;

        const opponents = this.team === 'player' ?
            [this.game.enemyBase, ...this.game.enemyUnits] :
            [this.game.playerBase, ...this.game.playerUnits];

        for (const unit of opponents) {
            if (unit.hp <= 0) continue;

            let dist = 0;
            if (this.team === 'player') {
                if (unit.x > this.x) {
                    dist = unit.x - this.x;
                } else {
                    continue;
                }
            } else {
                if (unit.x < this.x) {
                    dist = this.x - unit.x;
                } else {
                    continue;
                }
            }

            if (dist < minDist) {
                minDist = dist;
                nearest = unit;
            }
        }
        return nearest;
    }

    performAttack() {
        if (this.target) {
            this.cooldown = this.maxCooldown;
            const tX = this.target.x + this.target.width / 2;
            const tY = this.target.y + this.target.height / 2;
            const pX = this.x + this.width / 2;
            const pY = this.y + this.height / 2;

            // Attack logic based on type
            // 1, 2, 4, 6: Melee
            // 3, 5, 7, 8: Ranged (Projectile)

            this.game.soundManager.playAttack(this.type);

            if (['3', '5', '7', '8'].includes(this.type)) {
                // Ranged
                let area = 0;
                let freeze = 0;

                if (this.type === '5') area = 150; // Wizard Area
                if (this.type === '8') freeze = 3000; // Freezer Slow (3s)

                this.game.projectiles.push(new Projectile(
                    this.game, pX, pY, tX, tY, this.team, this.attack, area, freeze
                ));
            } else {
                // Melee direct damage
                this.target.hp -= this.attack;
                this.target.flash = 10;
            }
        }
    }

    draw(ctx) {
        const screenX = this.x - this.game.camera.x;

        // Hit flash
        if (this.flash > 0) {
            ctx.globalAlpha = 0.5;
            this.flash--;
        }

        // Base Colors
        const isPlayer = this.team === 'player';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 3;

        // --- DRAWING LOGIC BY TYPE ---

        if (this.type === '1') { // Basic (Square)
            ctx.fillStyle = isPlayer ? 'white' : '#FF4444';
            ctx.fillRect(screenX, this.y, this.width, this.height);
            ctx.strokeRect(screenX, this.y, this.width, this.height);
            // Face
            ctx.fillStyle = 'black';
            ctx.beginPath();
            ctx.arc(screenX + (isPlayer ? this.width - 15 : 15), this.y + 15, 3, 0, Math.PI * 2);
            ctx.fill();

        } else if (this.type === '2') { // Tank (Rect)
            ctx.fillStyle = isPlayer ? '#EEE' : '#FF6666';
            ctx.fillRect(screenX, this.y, this.width, this.height);
            ctx.strokeRect(screenX, this.y, this.width, this.height);
            ctx.strokeRect(screenX + 5, this.y + 5, this.width - 10, this.height - 10);

        } else if (this.type === '3') { // Ranged (Triangle)
            ctx.fillStyle = isPlayer ? '#FFFFCC' : '#FF9999';
            ctx.beginPath();
            if (isPlayer) {
                ctx.moveTo(screenX, this.y);
                ctx.lineTo(screenX + this.width, this.y + this.height / 2);
                ctx.lineTo(screenX, this.y + this.height);
                ctx.lineTo(screenX, this.y);
            } else {
                ctx.moveTo(screenX + this.width, this.y);
                ctx.lineTo(screenX, this.y + this.height / 2);
                ctx.lineTo(screenX + this.width, this.y + this.height);
                ctx.lineTo(screenX + this.width, this.y);
            }
            ctx.fill();
            ctx.stroke();

        } else if (this.type === '4') { // Titan (Big Rect + Muscles)
            ctx.fillStyle = isPlayer ? '#8E44AD' : '#5B2C6F'; // Purple
            ctx.fillRect(screenX, this.y, this.width, this.height);
            ctx.strokeRect(screenX, this.y, this.width, this.height);
            // Muscles (Circles on shoulders)
            ctx.beginPath();
            ctx.arc(screenX - 5, this.y + 10, 10, 0, Math.PI * 2);
            ctx.arc(screenX + this.width + 5, this.y + 10, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

        } else if (this.type === '5') { // Wizard (Star/Hat shape)
            ctx.fillStyle = isPlayer ? '#F39C12' : '#D35400'; // Orange
            // Draw Robe (Triangle up)
            ctx.beginPath();
            ctx.moveTo(screenX + this.width / 2, this.y); // Top
            ctx.lineTo(screenX + this.width, this.y + this.height); // Bottom R
            ctx.lineTo(screenX, this.y + this.height); // Bottom L
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Hat rim
            ctx.beginPath();
            ctx.moveTo(screenX - 5, this.y + 15);
            ctx.lineTo(screenX + this.width + 5, this.y + 15);
            ctx.stroke();

        } else if (this.type === '6') { // Ninja (Fast, sleek black)
            ctx.fillStyle = '#333';
            ctx.fillRect(screenX, this.y + 10, this.width, this.height - 10); // Low posture
            ctx.strokeRect(screenX, this.y + 10, this.width, this.height - 10);
            // Headband
            ctx.fillStyle = 'red';
            ctx.fillRect(screenX, this.y + 15, this.width, 5);

        } else if (this.type === '7') { // Sniper (Gun barrel)
            ctx.fillStyle = isPlayer ? '#3498DB' : '#2980B9'; // Blue
            ctx.fillRect(screenX, this.y, this.width, this.height);
            ctx.strokeRect(screenX, this.y, this.width, this.height);
            // Long Barrel
            ctx.fillStyle = '#000';
            if (isPlayer) {
                ctx.fillRect(screenX + this.width, this.y + 10, 20, 5);
            } else {
                ctx.fillRect(screenX - 20, this.y + 10, 20, 5);
            }

        } else if (this.type === '8') { // Freezer (Ice Crystal)
            ctx.fillStyle = '#A9DFBF'; // Light Green/Cyanish
            // Diamond shape
            ctx.beginPath();
            ctx.moveTo(screenX + this.width / 2, this.y); // Top
            ctx.lineTo(screenX + this.width, this.y + this.height / 2); // Right
            ctx.lineTo(screenX + this.width / 2, this.y + this.height); // Bottom
            ctx.lineTo(screenX, this.y + this.height / 2); // Left
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        ctx.globalAlpha = 1.0;

        // Draw Health Bar
        const hpRatio = Math.max(0, this.hp / this.maxHp);
        ctx.fillStyle = '#333';
        ctx.fillRect(screenX, this.y - 12, this.width, 6);
        ctx.fillStyle = '#00FF00';
        ctx.fillRect(screenX + 1, this.y - 11, (this.width - 2) * hpRatio, 4);

        // Draw Status Effect (Slow)
        if (this.slowTimer > 0) {
            ctx.fillStyle = 'rgba(0, 255, 255, 0.5)';
            ctx.font = '10px Arial';
            ctx.fillText("SLOW", screenX, this.y - 20);
        }
    }
}
