const OuijaGame = {
    letterCoords: {
        A: { x: 20.9, y: 51.4 }, B: { x: 26.3, y: 46.1 }, C: { x: 31.9, y: 42.5 },
        D: { x: 36.0, y: 39.5 }, E: { x: 42.3, y: 36.1 }, F: { x: 46.4, y: 35.4 },
        G: { x: 51.2, y: 35.4 }, H: { x: 56.9, y: 36.5 }, I: { x: 62.6, y: 37.7 },
        J: { x: 67.5, y: 40.4 }, K: { x: 72.6, y: 44.5 }, L: { x: 75.8, y: 48.7 },
        M: { x: 81.0, y: 53.5 }, N: { x: 21.8, y: 64.5 }, O: { x: 27.0, y: 60.6 },
        P: { x: 31.7, y: 56.0 }, Q: { x: 37.1, y: 53.1 }, R: { x: 41.9, y: 52.2 },
        S: { x: 46.4, y: 51.8 }, T: { x: 51.1, y: 51.4 }, U: { x: 55.9, y: 52.5 },
        V: { x: 60.9, y: 54.4 }, W: { x: 65.6, y: 57.5 }, X: { x: 69.6, y: 59.9 },
        Y: { x: 74.0, y: 62.2 }, Z: { x: 77.2, y: 67.3 },
        GOODBYE_START: { x: 36.4, y: 85.5 }, GOODBYE_END: { x: 60.1, y: 84.8 }
    },
    
    isActive: false,
    isMouseDown: false,
    isMouseOver: false,
    hasStarted: false,
    isSolved: false, // New persistent state
    speed: 150,
    dwellTime: 100,

    handleSceneChange(scene) {
        this.pointer = document.getElementById('ouija-pointer');
        this.instructions = document.getElementById('ouija-instructions');
        
        this.isActive = (scene.gameId === 'ouija');
        
        // Reset transient state
        this.pointer.style.display = 'none';
        this.instructions.style.display = 'none';
        this.hasStarted = false;
        this.isMouseDown = false;
        this.isMouseOver = false;

        if (this.isActive) {
            // Only show instructions if NOT solved
            if (!this.isSolved) {
                this.instructions.style.display = 'block';
            }
            
            const ready = () => {
                if (!this.isActive) return;
                this.resetPointer();
                this.pointer.style.display = 'block'; 
            };

            if (Game.bg.complete && Game.bg.naturalWidth !== 0) {
                ready();
            } else {
                Game.bg.onload = ready;
            }
            
            this.pointer.onmouseenter = () => this.isMouseOver = true;
            this.pointer.onmouseleave = () => this.isMouseOver = false;
        }
    },

    resetPointer() {
        if (!this.isActive) return;
        const bgRect = Game.bg.getBoundingClientRect();
        const pointerPixelWidth = bgRect.width * 0.15;
        this.pointer.style.width = pointerPixelWidth + 'px';
        const pHeight = (this.pointer.naturalHeight / this.pointer.naturalWidth) * pointerPixelWidth || 100;
        this.pointer.style.left = (bgRect.left + bgRect.width/2 - pointerPixelWidth/2) + 'px';
        this.pointer.style.top = (bgRect.top + bgRect.height/2 - pHeight/2) + 'px';
    },

    onInputStart(e) {
        if (!this.isActive) return;
        this.isMouseDown = true;

        if (this.instructions.style.display !== 'none') {
            this.instructions.style.display = 'none';
        }
        
        if (e.type === 'touchstart') {
            const touch = e.touches[0];
            const rect = this.pointer.getBoundingClientRect();
            this.isMouseOver = (touch.clientX >= rect.left && touch.clientX <= rect.right && 
                               touch.clientY >= rect.top && touch.clientY <= rect.bottom);
        }

        if (this.isMouseOver && !this.hasStarted) {
            this.hasStarted = true;
            this.runSequence(Game.scenes[Game.currentIndex].message);
        }
    },

    onInputEnd() { this.isMouseDown = false; },

    async checkContact() {
        while (true) {
            if (!this.isActive) return false;
            if (this.isMouseDown && this.isMouseOver) return true;
            await new Promise(r => setTimeout(r, 50));
        }
    },

    async moveTo(tx, ty) {
        while (true) {
            const stillActive = await this.checkContact();
            if (!stillActive && !this.isActive) return; 

            const bg = Game.bg.getBoundingClientRect();
            const p = this.pointer.getBoundingClientRect();
            
            const destX = bg.left + (tx/100 * bg.width) - p.width/2;
            const destY = bg.top + (ty/100 * bg.height) - p.height/2;
            const curX = parseFloat(this.pointer.style.left);
            const curY = parseFloat(this.pointer.style.top);

            const dx = destX - curX;
            const dy = destY - curY;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < 4) {
                this.pointer.style.left = destX + 'px';
                this.pointer.style.top = destY + 'px';
                break;
            }

            const angle = Math.atan2(dy, dx);
            this.pointer.style.left = (curX + Math.cos(angle) * (this.speed/60)) + 'px';
            this.pointer.style.top = (curY + Math.sin(angle) * (this.speed/60)) + 'px';
            await new Promise(r => requestAnimationFrame(r));
        }
    },

    async bounce() {
        const startY = parseFloat(this.pointer.style.top);
        for (let i = 0; i < 20; i++) {
            const stillActive = await this.checkContact();
            if (!stillActive && !this.isActive) return;

            const offset = Math.sin((i / 20) * Math.PI) * 25;
            this.pointer.style.top = (startY - offset) + 'px';
            await new Promise(r => requestAnimationFrame(r));
        }
        this.pointer.style.top = startY + 'px';
    },

    async runSequence(msg) {
        const chars = msg.toUpperCase().replace(/\s/g, '').split('');
        for (let i = 0; i < chars.length; i++) {
            if (!this.isActive) return;

            const char = chars[i];
            await this.moveTo(this.letterCoords[char].x, this.letterCoords[char].y);
            
            const startDwell = Date.now();
            while (Date.now() - startDwell < this.dwellTime) {
                const stillActive = await this.checkContact();
                if (!stillActive && !this.isActive) return;
                await new Promise(r => setTimeout(r, 10));
            }

            if (i < chars.length - 1 && chars[i+1] === char) {
                await this.bounce();
            }
        }
        
        if (!this.isActive) return;

        await this.moveTo(this.letterCoords.GOODBYE_START.x, this.letterCoords.GOODBYE_START.y);
        await this.moveTo(this.letterCoords.GOODBYE_END.x, this.letterCoords.GOODBYE_END.y);
        
        if (!this.isActive) return;

        // Mark as solved
        this.isSolved = true;

        Game.nextBtn.style.display = 'block';
        document.getElementById('refresh-btn').style.display = 'block';
    },

    restart() {
        this.hasStarted = false;
        // Don't reset isSolved if we just want to replay? 
        // Typically restart implies re-doing it, so we can keep isSolved true OR set to false.
        // Based on user request "Next button ALWAYS visible if returned", keeping it true is safer.
        document.getElementById('refresh-btn').style.display = 'none';
        this.instructions.style.display = 'block';
        this.resetPointer();
    }
};