export class Entity {
    constructor(game, x, y, width, height, team, hp) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.team = team; // 'player' or 'enemy'
        this.hp = hp;
        this.maxHp = hp;
        this.markedForDeletion = false;
    }

    update(deltaTime) {
        // Override in subclasses
    }

    draw(ctx) {
        // Apply camera offset
        const screenX = this.x - this.game.camera.x;

        // Optimization: Don't draw if off-screen
        if (screenX + this.width < 0 || screenX > this.game.width) return;

        // Base draw method (rectangle)
        ctx.fillStyle = this.team === 'player' ? 'blue' : 'red';
        ctx.fillRect(screenX, this.y, this.width, this.height);

        // Debug HP
        // ctx.fillStyle = 'black';
        // ctx.fillText(this.hp, screenX, this.y - 5);
    }
}
