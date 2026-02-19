import { Game } from './Game.js';
import { SoundManager } from './SoundManager.js';

window.addEventListener('load', function () {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    // Screens
    const titleScreen = document.getElementById('title-screen');
    const stageSelectScreen = document.getElementById('stage-select-screen');
    const mainLayout = document.getElementById('main-layout');

    // Bottom panel height is 120px + padding?
    const panelHeight = 130;
    let game = null;
    let animationId = null;

    // Audio
    const soundManager = new SoundManager();

    // Volume Sliders
    const bgmSlider = document.getElementById('bgm-slider');
    const seSlider = document.getElementById('se-slider');

    bgmSlider.addEventListener('input', (e) => {
        soundManager.setBgmVolume(parseFloat(e.target.value));
    });
    seSlider.addEventListener('input', (e) => {
        soundManager.setSeVolume(parseFloat(e.target.value));
        // Test sound
        if (Math.random() > 0.5) soundManager.playSpawn();
    });

    // Audio Context Resume (User Interaction)
    document.body.addEventListener('click', () => {
        soundManager.resume();
    }, { once: true });

    document.body.addEventListener('touchstart', () => {
        soundManager.resume();
    }, { once: true });


    function resize() {
        if (!mainLayout.classList.contains('hidden')) {
            canvas.width = canvas.clientWidth;
            canvas.height = canvas.clientHeight;

            if (game) {
                game.width = canvas.width;
                game.height = canvas.height;
                game.levelWidth = canvas.width; // Keep fitting to screen
                game.groundLevel = canvas.height - 50;
                // Update base positions
                game.playerBase.y = game.groundLevel - 150;
                game.enemyBase.x = game.levelWidth - 200; // Update enemy base X
                game.enemyBase.y = game.groundLevel - 150;
                // Update unit positions
                game.playerUnits.forEach(u => u.y = game.groundLevel - u.height);
                game.enemyUnits.forEach(u => u.y = game.groundLevel - u.height);

                game.clampCamera();
            }
        }
    }

    // Initialize Game
    function initGame(stageNum) {
        mainLayout.classList.remove('hidden');
        // Force resize to set canvas dimensions correctly now that it's visible
        canvas.width = canvas.clientWidth || window.innerWidth;
        canvas.height = canvas.clientHeight || (window.innerHeight - panelHeight);

        // Start BGM
        soundManager.startBgm();

        if (!game) {
            game = new Game(canvas.width, canvas.height, soundManager);
        } else {
            // If game exists, update dimensions just in case
            game.width = canvas.width;
            game.height = canvas.height;
            game.groundLevel = canvas.height - 50;
            game.soundManager = soundManager; // Ensure it's set
        }

        game.loadLevel(stageNum);

        if (!animationId) animate(0);
    }



    // Scene Transitions
    function showTitle() {
        titleScreen.classList.remove('hidden');
        stageSelectScreen.classList.add('hidden');
        mainLayout.classList.add('hidden');
    }

    function showStageSelect() {
        titleScreen.classList.add('hidden');
        stageSelectScreen.classList.remove('hidden');
        mainLayout.classList.add('hidden');
    }

    function startGame(stage) {
        titleScreen.classList.add('hidden');
        stageSelectScreen.classList.add('hidden');
        initGame(stage);
    }

    // Bind Controls
    const bindBtn = (id, callback) => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.addEventListener('click', callback);
            btn.addEventListener('touchstart', (e) => { e.preventDefault(); callback(); }, { passive: false });
        }
    };

    // Title -> Stage Select
    bindBtn('start-btn', () => showStageSelect());

    // Stage Select -> Game
    const stageBtns = document.querySelectorAll('.stage-btn');
    stageBtns.forEach(btn => {
        btn.addEventListener('click', () => startGame(parseInt(btn.dataset.stage)));
        btn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            startGame(parseInt(btn.dataset.stage));
        }, { passive: false });
    });

    bindBtn('back-to-title-btn', () => showTitle());

    // In-Game Controls
    bindBtn('spawn-unit-1', () => game && game.spawnUnit('1'));
    bindBtn('spawn-unit-2', () => game && game.spawnUnit('2'));
    bindBtn('spawn-unit-3', () => game && game.spawnUnit('3'));

    // Specials
    bindBtn('spawn-unit-4', () => game && game.spawnUnit('4')); // Titan
    bindBtn('spawn-unit-5', () => game && game.spawnUnit('5')); // Wizard
    bindBtn('spawn-unit-6', () => game && game.spawnUnit('6')); // Ninja
    bindBtn('spawn-unit-7', () => game && game.spawnUnit('7')); // Sniper
    bindBtn('spawn-unit-8', () => game && game.spawnUnit('8')); // Freezer
    bindBtn('upgrade-wallet', () => game && game.upgradeWallet());

    bindBtn('restart-btn', () => game && game.loadLevel(game.stage));
    bindBtn('next-stage-btn', () => game && game.nextLevel());

    bindBtn('return-map-btn', () => showStageSelect());

    let lastTime = 0;
    function animate(timeStamp) {
        if (mainLayout.classList.contains('hidden')) {
            // Pause loop if not in game
            animationId = requestAnimationFrame(animate);
            return;
        }

        const deltaTime = timeStamp - lastTime;
        lastTime = timeStamp;

        if (game) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            game.update(deltaTime);
            game.draw(ctx);
        }

        animationId = requestAnimationFrame(animate);
    }

    // Start at title
    showTitle();
    // Start loop for whenever game starts
    requestAnimationFrame(animate);

    window.addEventListener('resize', resize);
});
