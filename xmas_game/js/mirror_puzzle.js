const MirrorPuzzleGame = {
    isActive: false,
    canvas: null,
    ctx: null,
    debugEl: null,
    mirrors: [], 
    particles: [], 
    
    // State
    laserHitReceiver: false,
    lastSTime: 0,
    lastSpawnTime: 0,
    animationFrameId: null,

    //--- Configuration ---
    f2p: (num, den) => (num / den) * 100,
    d2r: (deg) => deg * (Math.PI / 180), // Helper for degrees to radians

    config: {
        laserStart: { x: null, y: null },
        obstacles: [], 
        receiver: { x1: null, y1: null, x2: null, y2: null },
        
        mirrorWidthPct: 3, 
        rotationStep: 22.5 * (Math.PI / 180),
        maxBounces: 100,
        laserColor: '#33d641',
        laserWidth: 4,
        mirrorColor: '#99d1d0',
        mirrorThickness: 3
    },

    // Special Ghost Mirror Definition
    ghostMirror: { x: 53.50, y: 52.36, angle: 203 * (Math.PI / 180) },

    initConstants() {
        this.config.laserStart.x = 10.8051;
        this.config.laserStart.y = 50.0610;

        this.config.obstacles = [
            { x: 25.3390, y: 47.6829, w: 16.9068, h: 17.6829 },
            { x: 65.3814, y: 55.4268, w: 6.6102, h: 6.7683 }
        ];

        this.config.receiver.x1 = 77.5847;
        this.config.receiver.y1 = 47.4390;
        this.config.receiver.x2 = 75.1695;
        this.config.receiver.y2 = 55.0610;

        this.initialized = true;
    },

    handleSceneChange(scene) {
        if (!this.initialized) this.initConstants();
        this.isActive = (scene.gameId === 'mirror');
        this.canvas = document.getElementById('mirror-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.debugEl = document.getElementById('mirror-debug');

        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);

        if (this.isActive) {
            this.canvas.style.display = 'block';
            this.debugEl.style.display = 'block';
            this.laserHitReceiver = false;
            this.particles = [];
            this.lastSpawnTime = 0;

            // Initialize Pre-placed Mirrors ONLY if empty
            if (this.mirrors.length === 0) {
                this.mirrors = [
                    // Rotatable
                    { x: 22.29, y: 49.95, angle: this.d2r(338) },
                    
                    // Fixed (0 degrees)
                    { x: 32.43, y: 46.59, angle: this.d2r(0), fixed: true },
                    { x: 36.87, y: 40.61, angle: this.d2r(0), fixed: true },
                    { x: 28.71, y: 40.61, angle: this.d2r(0), fixed: true },
                    { x: 40.96, y: 46.28, angle: this.d2r(0), fixed: true },
                    { x: 45.19, y: 40.29, angle: this.d2r(0), fixed: true },
                    
                    // Rotatable
                    { x: 66.04, y: 70.73, angle: this.d2r(113) },
                    { x: 59.63, y: 60.91, angle: this.d2r(158) },
                    { x: 76.69, y: 37.88, angle: this.d2r(135) },
                    { x: 78.29, y: 68.31, angle: this.d2r(330.5) },
                ];
            }

            const startLoop = () => {
                this.resizeCanvas();
                this.loop();
            };

            if (Game.bg.complete && Game.bg.naturalWidth !== 0) {
                startLoop();
            } else {
                Game.bg.onload = startLoop;
            }
        } else {
            this.canvas.style.display = 'none';
            this.debugEl.style.display = 'none';
            this.mirrors = []; 
        }
        this.updateDebug();
    },

    onKeyUp(key) {
        if (key === 's') {
            const now = Date.now();
            if (now - this.lastSTime < 500) {
                const c = this.config;
                const p1 = this.pctToPx(c.receiver.x1, c.receiver.y1);
                const p2 = this.pctToPx(c.receiver.x2, c.receiver.y2);
                this.spawnStars((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
            }
            this.lastSTime = now;
        }
    },

    resizeCanvas() {
        const bgRect = Game.bg.getBoundingClientRect();
        if (bgRect.width === 0) return; 
        this.canvas.width = bgRect.width;
        this.canvas.height = bgRect.height;
        this.canvas.style.width = bgRect.width + 'px';
        this.canvas.style.height = bgRect.height + 'px';
        this.canvas.style.left = bgRect.left + 'px';
        this.canvas.style.top = bgRect.top + 'px';
    },

    loop() {
        if (!this.isActive) return;
        this.update();
        this.draw();
        this.animationFrameId = requestAnimationFrame(() => this.loop());
    },

    update() {
        const now = Date.now();
        
        if (this.laserHitReceiver) {
            if (now - this.lastSpawnTime > 2000) {
                const c = this.config;
                const p1 = this.pctToPx(c.receiver.x1, c.receiver.y1);
                const p2 = this.pctToPx(c.receiver.x2, c.receiver.y2);
                this.spawnStars((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
                this.lastSpawnTime = now;
            }
        }

        this.spawnSmoke();

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 1;
            
            if (p.type === 'smoke') {
                p.alpha = (p.life / 60) * 0.5;
            } else {
                p.alpha = p.life / 90; 
            }
            
            if (p.life <= 0) this.particles.splice(i, 1);
        }
    },

    spawnSmoke() {
        if (Math.random() > 0.1) return;

        const m = this.ghostMirror;
        const center = this.pctToPx(m.x, m.y);
        const halfLen = ((this.config.mirrorWidthPct / 100) * this.canvas.width) / 2;
        
        const r = (Math.random() - 0.5) * 2; 
        const spawnX = center.x + Math.cos(m.angle) * halfLen * r;
        const spawnY = center.y + Math.sin(m.angle) * halfLen * r;

        this.particles.push({
            x: spawnX, y: spawnY,
            vx: (Math.random() - 0.5) * 0.5, 
            vy: -Math.random() * 1.5, 
            life: 60 + Math.random() * 30,
            size: Math.random() * 4 + 2,
            color: `rgba(100, 100, 100, 1)`,
            alpha: 0.5,
            type: 'smoke'
        });
    },

    spawnStars(x, y) {
        for (let i = 0; i < 30; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 2 + 1;
            this.particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 90, 
                size: Math.random() * 3 + 1,
                color: `hsl(${Math.random() * 60 + 40}, 100%, 70%)`,
                alpha: 1,
                type: 'star'
            });
        }
    },

    pctToPx(pctX, pctY) {
        return {
            x: (pctX / 100) * this.canvas.width,
            y: (pctY / 100) * this.canvas.height
        };
    },
    
    evtToPct(e) {
        const rect = this.canvas.getBoundingClientRect();
        const clientX = e.clientX || (e.touches ? e.touches[0].clientX : 0);
        const clientY = e.clientY || (e.touches ? e.touches[0].clientY : 0);
        return {
            x: ((clientX - rect.left) / rect.width) * 100,
            y: ((clientY - rect.top) / rect.height) * 100
        };
    },

    getIntersection(rayOrigin, rayDir, segA, segB) {
        const v1 = { x: rayOrigin.x - segA.x, y: rayOrigin.y - segA.y };
        const v2 = { x: segB.x - segA.x, y: segB.y - segA.y };
        const v3 = { x: -rayDir.y, y: rayDir.x };

        const dot = v2.x * v3.x + v2.y * v3.y;
        if (Math.abs(dot) < 0.000001) return null;

        const t1 = (v2.x * v1.y - v2.y * v1.x) / dot;
        const t2 = (v1.x * v3.x + v1.y * v3.y) / dot;

        if (t1 >= 0 && (t2 >= 0 && t2 <= 1)) {
            return {
                x: rayOrigin.x + (t1 * rayDir.x),
                y: rayOrigin.y + (t1 * rayDir.y),
                dist: t1
            };
        }
        return null;
    },

    getMirrorSegment(m) { 
        const center = this.pctToPx(m.x, m.y);
        const halfLen = ((this.config.mirrorWidthPct / 100) * this.canvas.width) / 2;
        return {
            a: {
                x: center.x - Math.cos(m.angle) * halfLen,
                y: center.y - Math.sin(m.angle) * halfLen
            },
            b: {
                x: center.x + Math.cos(m.angle) * halfLen,
                y: center.y + Math.sin(m.angle) * halfLen
            }
        };
    },

    findMirrorAtLocation(pctX, pctY) {
        const hitRadiusSq = 1.5 * 1.5; 
        for (let i = 0; i < this.mirrors.length; i++) {
            const m = this.mirrors[i];
            const dx = m.x - pctX;
            const dy = m.y - pctY;
            if ((dx * dx + dy * dy) < hitRadiusSq) return i;
        }
        return -1;
    },

    isNearGhost(pctX, pctY) {
        const hitRadiusSq = 1.5 * 1.5;
        const dx = this.ghostMirror.x - pctX;
        const dy = this.ghostMirror.y - pctY;
        return (dx * dx + dy * dy) < hitRadiusSq;
    },

    onClick(e) {
        if (!this.isActive) return;
        e.preventDefault();
        const clickPos = this.evtToPct(e);

        if (this.isNearGhost(clickPos.x, clickPos.y)) return;

        const mirrorIndex = this.findMirrorAtLocation(clickPos.x, clickPos.y);

        if (mirrorIndex !== -1) {
            if (this.mirrors[mirrorIndex].fixed) return;
            this.mirrors[mirrorIndex].angle -= this.config.rotationStep;
        }
        this.updateDebug();
    },

    onDoubleClick(e) {
        if (!this.isActive || e.target !== this.canvas) return;
        e.preventDefault();
    },

    updateDebug() {
        if (!this.isActive || !this.debugEl) return;
        this.debugEl.innerText = "";
    },

    draw() {
        if (!this.canvas.width || !this.canvas.height) return;
        const ctx = this.ctx;
        const c = this.config;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 3. Draw Ghost Mirror
        ctx.strokeStyle = 'gray';
        ctx.lineWidth = c.mirrorThickness;
        const ghostSeg = this.getMirrorSegment(this.ghostMirror);
        ctx.beginPath();
        ctx.moveTo(ghostSeg.a.x, ghostSeg.a.y);
        ctx.lineTo(ghostSeg.b.x, ghostSeg.b.y);
        ctx.stroke();

        // 4. Mirrors
        ctx.lineWidth = c.mirrorThickness;
        for(let i=0; i<this.mirrors.length; i++) {
            const m = this.mirrors[i];
            const seg = this.getMirrorSegment(m);
            ctx.beginPath();
            ctx.moveTo(seg.a.x, seg.a.y);
            ctx.lineTo(seg.b.x, seg.b.y);
            ctx.strokeStyle = m.fixed ? 'gray' : c.mirrorColor;
            ctx.stroke();
        }

        // 5. Laser
        this.castLaser();

        // 6. Particles
        this.drawParticles(ctx);
    },

    drawParticles(ctx) {
        this.particles.forEach(p => {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha;
            ctx.beginPath();
            
            if (p.type === 'smoke') {
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            } else {
                ctx.moveTo(p.x, p.y - p.size);
                ctx.lineTo(p.x + p.size, p.y);
                ctx.lineTo(p.x, p.y + p.size);
                ctx.lineTo(p.x - p.size, p.y);
            }
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;
    },

    castLaser() {
        const ctx = this.ctx;
        const c = this.config;
        let start = this.pctToPx(c.laserStart.x, c.laserStart.y);
        let angle = 0; 
        
        // Laser Color Pulse Logic
        if (this.laserHitReceiver) {
            const time = Date.now();
            const factor = (Math.sin(time / 100) + 1) / 2; // 0 to 1
            
            // Interpolate between Green (#33d641 -> 51, 214, 65) 
            // and Yellow (#ffff00 -> 255, 255, 0)
            const r = Math.floor(51 + (255 - 51) * factor);
            const g = Math.floor(214 + (255 - 214) * factor);
            const b = Math.floor(65 + (0 - 65) * factor);
            
            ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
        } else {
            ctx.strokeStyle = c.laserColor;
        }

        ctx.lineWidth = c.laserWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);

        let bounces = 0;
        let hitReceiverNow = false;
        let hitPoint = null;

        const wallSegments = [
            { a: {x:0, y:0}, b: {x:this.canvas.width, y:0}, type: 'wall' },
            { a: {x:this.canvas.width, y:0}, b: {x:this.canvas.width, y:this.canvas.height}, type: 'wall' },
            { a: {x:this.canvas.width, y:this.canvas.height}, b: {x:0, y:this.canvas.height}, type: 'wall' },
            { a: {x:0, y:this.canvas.height}, b: {x:0, y:0}, type: 'wall' }
        ];

        c.obstacles.forEach(obs => {
            const pos = this.pctToPx(obs.x, obs.y);
            const w = (obs.w / 100) * this.canvas.width;
            const h = (obs.h / 100) * this.canvas.height;
            wallSegments.push(
                { a: {x:pos.x, y:pos.y}, b: {x:pos.x+w, y:pos.y}, type: 'wall' },
                { a: {x:pos.x+w, y:pos.y}, b: {x:pos.x+w, y:pos.y+h}, type: 'wall' },
                { a: {x:pos.x+w, y:pos.y+h}, b: {x:pos.x, y:pos.y+h}, type: 'wall' },
                { a: {x:pos.x, y:pos.y+h}, b: {x:pos.x, y:pos.y}, type: 'wall' }
            );
        });

        const r1 = this.pctToPx(c.receiver.x1, c.receiver.y1);
        const r2 = this.pctToPx(c.receiver.x2, c.receiver.y2);
        wallSegments.push({ a: r1, b: r2, type: 'receiver' });

        while (bounces < c.maxBounces) {
            let closest = null;
            let dir = { x: Math.cos(angle), y: Math.sin(angle) };

            for (let seg of wallSegments) {
                const hit = this.getIntersection(start, dir, seg.a, seg.b);
                if (hit && (!closest || hit.dist < closest.dist)) {
                    closest = { ...hit, type: seg.type };
                }
            }

            for (let i = 0; i < this.mirrors.length; i++) {
                const seg = this.getMirrorSegment(this.mirrors[i]);
                const hit = this.getIntersection(start, dir, seg.a, seg.b);
                if (hit && (!closest || hit.dist < closest.dist)) {
                    if (hit.dist > 1) { 
                        closest = { ...hit, type: 'mirror', index: i };
                    }
                }
            }

            if (!closest) break;

            ctx.lineTo(closest.x, closest.y);
            
            if (closest.type === 'receiver') {
                hitReceiverNow = true;
                hitPoint = { x: closest.x, y: closest.y };
                break;
            } 
            
            if (closest.type === 'wall') break;

            if (closest.type === 'mirror') {
                const mAngle = this.mirrors[closest.index].angle;
                angle = 2 * mAngle - angle;
                start = { x: closest.x + Math.cos(angle) * 0.1, y: closest.y + Math.sin(angle) * 0.1 };
                bounces++;
            }
        }
        ctx.stroke();

        if (hitReceiverNow && !this.laserHitReceiver) {
            this.laserHitReceiver = true;
            this.triggerWin(hitPoint);
        }
    },

    triggerWin(hitPoint) {
        Game.nextBtn.style.display = 'block';
        if (hitPoint) this.spawnStars(hitPoint.x, hitPoint.y);
        this.lastSpawnTime = Date.now();
    }
};