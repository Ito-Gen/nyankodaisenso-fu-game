export class Projectile {
    constructor(game, x, y, targetX, targetY, team, damage, areaRadius = 0, freezeDuration = 0) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.targetX = targetX;
        this.targetY = targetY;
        this.team = team;
        this.damage = damage;
        this.areaRadius = areaRadius; // 0 = single target
        this.freezeDuration = freezeDuration; // 0 = no effect

        this.speed = 10;
        this.markedForDeletion = false;
        this.radius = areaRadius > 0 ? 8 : 6; // Bigger visual for area

        // Calculate velocity
        const dx = targetX - x;
        const dy = targetY - y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist === 0) {
            this.vx = this.speed;
            this.vy = 0;
        } else {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        }
    }

    update(deltaTime) {
        this.x += this.vx;
        this.y += this.vy;

        const opponents = this.team === 'player' ?
            [this.game.enemyBase, ...this.game.enemyUnits] :
            [this.game.playerBase, ...this.game.playerUnits];

        // Check for collision
        for (const unit of opponents) {
            if (unit.hp <= 0) continue;
            // AABB overlap check for direct hit
            if (this.x > unit.x && this.x < unit.x + unit.width &&
                this.y > unit.y && this.y < unit.y + unit.height) {

                this.explode(unit);
                this.markedForDeletion = true;
                return;
            }
        }

        // Remove if out of bounds
        if (this.x < 0 || this.x > this.game.levelWidth) {
            this.markedForDeletion = true;
        }
    }

    explode(directHitUnit) {
        const opponents = this.team === 'player' ?
            [this.game.enemyBase, ...this.game.enemyUnits] :
            [this.game.playerBase, ...this.game.playerUnits];

        if (this.areaRadius > 0) {
            // Area Damage
            this.game.soundManager.playExplosion();
            for (const unit of opponents) {
                if (unit.hp <= 0) continue;

                // Distance check from projectile center to unit center
                const ux = unit.x + unit.width / 2;
                const uy = unit.y + unit.height / 2;
                const dist = Math.sqrt((this.x - ux) ** 2 + (this.y - uy) ** 2);

                if (dist <= this.areaRadius + Math.max(unit.width, unit.height) / 2) {
                    this.applyEffect(unit);
                }
            }
        } else {
            // Single Target
            this.applyEffect(directHitUnit);
            this.game.soundManager.playHit();
        }
    }

    applyEffect(unit) {
        if (this.areaRadius > 0) {
            // If implicit area damage logic calling this, maybe play once in explode? 
            // Actually explode manages the sound better.
        }
        unit.hp -= this.damage;
        unit.flash = 5;
        if (this.freezeDuration > 0) {
            unit.slowTimer = this.freezeDuration;
        }
    }

    draw(ctx) {
        const sX = this.x - this.game.camera.x;

        ctx.beginPath();
        ctx.arc(sX, this.y, this.radius, 0, Math.PI * 2);

        // Color based on effect
        if (this.areaRadius > 0) {
            ctx.fillStyle = '#FF4500'; // Orange/Red for explosion
        } else if (this.freezeDuration > 0) {
            ctx.fillStyle = '#00FFFF'; // Cyan for freeze
        } else {
            ctx.fillStyle = '#FFFF00'; // Yellow for normal
        }

        ctx.fill();

        ctx.lineWidth = 2;
        ctx.strokeStyle = 'black';
        ctx.stroke();
    }
}
