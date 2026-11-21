const RubbishGame = {
    isActive: false,
    won: false,
    commentary: null,

    rects: [
        { x: 75.6356, y: 32.8049, w: 8.0932, h: 8.2317 },
        { x: 77.2458, y: 26.7683, w: 6.8220, h: 5.6098 }
    ],

    handleSceneChange(scene) {
        const isNowActive = (scene.gameId === 'rubbish');
        this.commentary = document.getElementById('rubbish-commentary');

        // Only reset state if we are ENTERING the scene from a different one
        if (isNowActive && !this.isActive) {
            this.won = false;
            Game.bg.src = 'images/junkheap_bottle_hidden.png';
            this.commentary.style.display = 'block';
        } else if (!isNowActive) {
            this.commentary.style.display = 'none';
        }

        this.isActive = isNowActive;
    },

    getPercentage(e) {
        const rect = Game.bg.getBoundingClientRect();
        return {
            x: ((e.clientX - rect.left) / rect.width) * 100,
            y: ((e.clientY - rect.top) / rect.height) * 100
        };
    },

    checkHit(p) {
        for (let r of this.rects) {
            if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
                return true;
            }
        }
        return false;
    },

    onMouseMove(e) {
        if (!this.isActive || this.won) return;
        
        const p = this.getPercentage(e);
        if (this.checkHit(p)) {
            Game.bg.src = 'images/junkheap_bottle_hidden_highlight.png';
            Game.bg.style.cursor = 'pointer';
        } else {
            Game.bg.src = 'images/junkheap_bottle_hidden.png';
            Game.bg.style.cursor = 'default';
        }
    },

    onClick(e) {
        if (!this.isActive || this.won) return;
        
        const p = this.getPercentage(e);
        if (this.checkHit(p)) {
            this.won = true;
            Game.bg.src = 'images/junk_heap_with_bottle.png';
            Game.bg.style.cursor = 'default';
            // Force a render update to show the Next button
            Game.render();
        }
    }
};