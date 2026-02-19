import { Entity } from './Entity.js';

export class Base extends Entity {
    constructor(game, x, y, width, height, team, hp) {
        super(game, x, y, width, height, team, hp);
    }

    update(deltaTime) {
        if (this.hp <= 0) {
            this.game.gameOver(this.team === 'player' ? 'LOSE' : 'WIN');
        }
    }

    draw(ctx) {
        const screenX = this.x - this.game.camera.x;

        ctx.fillStyle = this.team === 'player' ? '#444' : '#622'; // distinct colors
        ctx.fillRect(screenX, this.y, this.width, this.height);

        // Roof
        ctx.beginPath();
        ctx.moveTo(screenX, this.y);
        ctx.lineTo(screenX + this.width / 2, this.y - 40);
        ctx.lineTo(screenX + this.width, this.y);
        ctx.fill();

        // HP Bar Display
        const hpRatio = this.hp / this.maxHp;
        ctx.fillStyle = 'black';
        ctx.fillRect(screenX, this.y - 50, this.width, 10);
        ctx.fillStyle = this.team === 'player' ? 'green' : 'red';
        ctx.fillRect(screenX, this.y - 50, this.width * hpRatio, 10);

        ctx.fillStyle = 'white';
        ctx.font = '12px Arial';
        ctx.fillText(`${this.hp}/${this.maxHp}`, screenX, this.y - 55);
    }
}
