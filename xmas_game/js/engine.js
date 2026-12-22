const Game = {
    currentIndex: 0,
    scenes: [
        { type: 'static', image: 'images/00.png' },
        { type: 'static', image: 'images/01.png' },
        { type: 'static', image: 'images/02.png' },
        { type: 'static', image: 'images/03.png' },
        { type: 'static', image: 'images/04.png' },
        { type: 'static', image: 'images/05.png' },
        { type: 'static', image: 'images/06.png' },
        { type: 'static', image: 'images/07.png' },
        { 
            type: 'minigame', 
            image: 'images/ouija_board.png', 
            gameId: 'ouija', 
            message: "LOOK BEHIND THE BUSH YOU KNOW THAT ONE WITH THE LEAVES" 
        },
        { type: 'minigame', image: 'images/junkheap_bottle_hidden.png', gameId: 'rubbish' },
        { type: 'static', image: 'images/08.png' },
        { type: 'static', image: 'images/09.png' },
        { type: 'static', image: 'images/10.png' },
        { type: 'static', image: 'images/11.png' },
        { type: 'static', image: 'images/12.png' },
        { type: 'minigame', image: 'images/mirror_puzzle.png', gameId: 'mirror' },
        { type: 'minigame', image: 'images/14.png', gameId: 'research' },
        { type: 'minigame', image: 'images/coordinates_puzzle.png', gameId: 'coordinates' },
        { type: 'static', image: 'images/15.png' },
        { type: 'static', image: 'images/16.png' },
        { type: 'static', image: 'images/17.png' },
        { type: 'static', image: 'images/18.png' },
        { type: 'static', image: 'images/19.png' },
        { type: 'static', image: 'images/20.png' },
        { type: 'static', image: 'images/21.png' },
        { type: 'minigame', image: 'images/21.png', gameId: 'anchors' },
        { type: 'static', image: 'images/22.png' },
        // Placeholder ending until the final scenes exist
        { type: 'static', image: 'images/13.png' }
    ],

    lastKeyTime: 0,
    lastQTime: 0,

    init() {
        this.bg = document.getElementById('bg-image');
        this.nextBtn = document.getElementById('next-btn');
        this.backBtn = document.getElementById('back-btn');
        
        ['mousedown', 'touchstart'].forEach(evt => 
            window.addEventListener(evt, (e) => this.onInputStart(e), { passive: false })
        );
        ['mouseup', 'touchend'].forEach(evt => 
            window.addEventListener(evt, (e) => this.onInputEnd(e))
        );
        ['mousemove', 'touchmove'].forEach(evt => 
            window.addEventListener(evt, (e) => this.onInputMove(e), { passive: false })
        );
        window.addEventListener('dblclick', (e) => this.onDoubleClick(e));

        window.addEventListener('keyup', (e) => this.handleGlobalKeys(e));

        window.addEventListener('resize', () => this.render());
        this.render();
    },

    handleGlobalKeys(e) {
        const key = e.key.toLowerCase();
        const now = Date.now();
        if (key === 'q') {
            if (now - this.lastQTime < 500) this.openSceneSelect();
            this.lastQTime = now;
        }
        const sceneId = this.scenes[this.currentIndex].gameId;
        if (sceneId === 'mirror') MirrorPuzzleGame.onKeyUp(key);
    },

    openSceneSelect() {
        const modal = document.getElementById('scene-select-modal');
        const select = document.getElementById('scene-dropdown');
        select.innerHTML = '';
        this.scenes.forEach((scene, index) => {
            const opt = document.createElement('option');
            opt.value = index;
            let label = `${index + 1}: ${scene.type}`;
            if (scene.gameId) label += ` (${scene.gameId})`;
            else label += ` (${scene.image.split('/').pop()})`;
            opt.innerText = label;
            select.appendChild(opt);
        });
        select.value = this.currentIndex;
        select.onchange = () => {
            this.jumpToScene(parseInt(select.value));
            this.closeModal();
        };
        modal.classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('scene-select-modal').classList.add('hidden');
    },

    jumpToScene(index) {
        this.currentIndex = index;
        this.render();
    },

    onInputStart(e) {
        // Leave the reading pane and the answer boxes to the browser
        // (scrolling, typing, buttons).
        if (e.target.closest && e.target.closest('#research-viewer, #numbers-modal, #anchor-game, input, button, select')) return;

        if (e.target.tagName === 'IMG' || e.target.tagName === 'CANVAS') e.preventDefault();

        const scene = this.scenes[this.currentIndex];
        
        // Return immediately after scene change to prevent click bleed-through
        if (scene.type === 'static' && e.target === this.bg) {
            this.nextScene();
            return; 
        }

        OuijaGame.onInputStart(e);
        RubbishGame.onClick(e);
        MirrorPuzzleGame.onClick(e);
        ResearchGame.onClick(e);
    },

    onInputEnd(e) { OuijaGame.onInputEnd(); },
    onInputMove(e) { RubbishGame.onMouseMove(e); ResearchGame.onMouseMove(e); },
    onDoubleClick(e) { MirrorPuzzleGame.onDoubleClick(e); },

    render() {
        const scene = this.scenes[this.currentIndex];

        // 1. UPDATE MODULES FIRST
        // This ensures 'isActive', 'won', and other states are correct for the NEW scene
        OuijaGame.handleSceneChange(scene);
        RubbishGame.handleSceneChange(scene);
        MirrorPuzzleGame.handleSceneChange(scene);
        ResearchGame.handleSceneChange(scene);
        CoordinatesGame.handleSceneChange(scene);
        AnchorsGame.handleSceneChange(scene);

        // 2. SET BACKGROUND
        // Only update BG if Rubbish isn't overriding it with a win-state image
        if (!RubbishGame.isActive || !RubbishGame.won) {
             this.bg.src = scene.image;
        }
        this.bg.style.cursor = 'default';

        // 3. NAVIGATION VISIBILITY
        this.backBtn.style.display = (this.currentIndex > 0) ? 'block' : 'none';
        
        // Show next button if Static OR Rubbish Won OR Ouija Solved
        let showNext = false;
        
        if (scene.type === 'static') {
            showNext = true;
        } else if (scene.gameId === 'rubbish' && RubbishGame.won) {
            showNext = true;
        } else if (scene.gameId === 'ouija' && OuijaGame.isSolved) {
            showNext = true;
        } else if (scene.gameId === 'research') {
            showNext = true;
        } else if (scene.gameId === 'coordinates' && CoordinatesGame.isSolved) {
            showNext = true;
        } else if (scene.gameId === 'anchors' && AnchorsGame.isSolved) {
            showNext = true;
        }

        this.nextBtn.style.display = showNext ? 'block' : 'none';
        
        // Refresh button logic (handled by modules, but default to hidden)
        document.getElementById('refresh-btn').style.display = 'none';
        
        // Re-trigger module UI updates if needed (e.g., Ouija showing refresh button)
        if (scene.gameId === 'ouija' && OuijaGame.isSolved) {
            document.getElementById('refresh-btn').style.display = 'block';
        }
    },

    nextScene() {
        if (this.currentIndex < this.scenes.length - 1) {
            this.currentIndex++;
            this.render();
        }
    },
    
    prevScene() {
        if (this.currentIndex > 0) {
            this.currentIndex--;
            this.render();
        }
    },

    restartScene() {
        const sceneId = this.scenes[this.currentIndex].gameId;
        if (sceneId === 'ouija') OuijaGame.restart();
    }
};