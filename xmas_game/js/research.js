// Scene 18: the laptop. Clicking its screen opens the Wikipedia pages
// (proto-cuneiform and sexagesimal numbers) the players need to decode the
// message in the bottle. The pages can also be reopened from the
// coordinates puzzle via the "Read up" button.
const ResearchGame = {
    isActive: false,

    // Laptop screen on images/14.png, in percent of the scene
    // (printed by tools/letter_scenes.py).
    screenRect: { x: 31.61, y: 39.94, w: 34.96, h: 25.91 },

    pages: {
        protocuneiform: 'images/wiki_protocuneiform.jpg',
        sexagesimal: 'images/wiki_sexagesimal.jpg'
    },
    scrollPos: {},
    current: 'protocuneiform',

    init() {
        if (this.viewer) return;
        this.viewer = document.getElementById('research-viewer');
        this.img = document.getElementById('rv-img');
        this.scroller = document.getElementById('rv-scroll');
        this.hint = document.getElementById('research-hint');
        this.viewer.querySelectorAll('[data-page]').forEach(btn => {
            btn.onclick = () => this.showPage(btn.dataset.page);
        });
        document.getElementById('rv-close').onclick = () => this.close();
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen()) this.close();
        });
    },

    handleSceneChange(scene) {
        this.init();
        this.isActive = (scene.gameId === 'research');
        this.hint.style.display = this.isActive ? 'block' : 'none';
        if (!this.isActive && scene.gameId !== 'coordinates') this.close();
    },

    getPercentage(e) {
        const rect = Game.bg.getBoundingClientRect();
        const p = e.touches ? e.touches[0] : e;
        return {
            x: ((p.clientX - rect.left) / rect.width) * 100,
            y: ((p.clientY - rect.top) / rect.height) * 100
        };
    },

    onClick(e) {
        if (!this.isActive || this.isOpen()) return;
        const p = this.getPercentage(e);
        const r = this.screenRect;
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
            this.open();
        }
    },

    onMouseMove(e) {
        if (!this.isActive || this.isOpen()) return;
        const p = this.getPercentage(e);
        const r = this.screenRect;
        const over = p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
        Game.bg.style.cursor = over ? 'pointer' : 'default';
    },

    isOpen() {
        return this.viewer && !this.viewer.classList.contains('hidden');
    },

    open(page) {
        this.init();
        this.viewer.classList.remove('hidden');
        this.showPage(page || this.current);
    },

    close() {
        if (!this.viewer) return;
        this.scrollPos[this.current] = this.scroller.scrollTop;
        this.viewer.classList.add('hidden');
    },

    showPage(page) {
        if (this.isOpen() && this.img.getAttribute('src')) {
            this.scrollPos[this.current] = this.scroller.scrollTop;
        }
        this.current = page;
        this.viewer.querySelectorAll('[data-page]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.page === page);
        });
        const restore = () => { this.scroller.scrollTop = this.scrollPos[page] || 0; };
        if (this.img.getAttribute('src') !== this.pages[page]) {
            this.img.onload = restore;
            this.img.src = this.pages[page];
        } else {
            restore();
        }
    }
};
