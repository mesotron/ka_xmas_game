// A modal with wobbly, hand-drawn edges, used by the "Read up on cuneiform"
// button on the coordinates puzzle. The border and the close button's ring
// are SVG paths with small random wobbles, drawn twice like a pen going over
// a line, so it matches the rest of the hand-drawn art.
const SketchModal = {
    init() {
        if (this.el) return;
        this.el = document.getElementById('numbers-modal');
        this.box = this.el.querySelector('.sketch-box');
        this.border = this.el.querySelector('.sketch-border');
        this.closeBtn = document.getElementById('numbers-close');
        this.ring = this.closeBtn.querySelector('svg');

        this.closeBtn.onclick = () => this.close();
        // Clicking the dark backdrop (outside the box) also closes it.
        this.el.addEventListener('click', (e) => { if (e.target === this.el) this.close(); });
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen()) this.close();
        });
        window.addEventListener('resize', () => { if (this.isOpen()) this.draw(); });
        this.box.querySelector('img').addEventListener('load', () => { if (this.isOpen()) this.draw(); });
    },

    isOpen() {
        return this.el && !this.el.classList.contains('hidden');
    },

    open() {
        this.init();
        this.el.classList.remove('hidden');
        this.draw();
        this.closeBtn.focus({ preventScroll: true });
    },

    close() {
        if (this.el) this.el.classList.add('hidden');
    },

    // Seeded random numbers, so the wobble is the same every time it opens.
    rng(seed) {
        let s = seed;
        return () => {
            s = (s * 16807) % 2147483647;
            return s / 2147483647;
        };
    },

    // A wobbly closed path through the four corners of a w x h rectangle.
    roughRect(w, h, inset, wobble, seed) {
        const rand = this.rng(seed);
        const j = () => (rand() - 0.5) * 2 * wobble;
        const corners = [[inset, inset], [w - inset, inset], [w - inset, h - inset], [inset, h - inset]];
        const pts = [];
        for (let c = 0; c < 4; c++) {
            const [x1, y1] = corners[c];
            const [x2, y2] = corners[(c + 1) % 4];
            const len = Math.hypot(x2 - x1, y2 - y1);
            const steps = Math.max(2, Math.round(len / 90));
            for (let i = 0; i < steps; i++) {
                const t = i / steps;
                pts.push([x1 + (x2 - x1) * t + j(), y1 + (y2 - y1) * t + j()]);
            }
        }
        return this.smooth(pts);
    },

    // A wobbly circle (for the close button).
    roughCircle(cx, cy, r, wobble, seed) {
        const rand = this.rng(seed);
        const pts = [];
        const n = 10;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const rr = r + (rand() - 0.5) * 2 * wobble;
            pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
        }
        return this.smooth(pts);
    },

    // Closed Catmull-Rom curve through the points, as an SVG path.
    smooth(pts) {
        const n = pts.length;
        const p = (i) => pts[(i + n) % n];
        let d = `M${p(0)[0].toFixed(1)},${p(0)[1].toFixed(1)}`;
        for (let i = 0; i < n; i++) {
            const [x0, y0] = p(i - 1), [x1, y1] = p(i), [x2, y2] = p(i + 1), [x3, y3] = p(i + 2);
            const c1x = x1 + (x2 - x0) / 6, c1y = y1 + (y2 - y0) / 6;
            const c2x = x2 - (x3 - x1) / 6, c2y = y2 - (y3 - y1) / 6;
            d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
        }
        return d + 'Z';
    },

    draw() {
        const w = this.box.offsetWidth, h = this.box.offsetHeight;
        this.border.setAttribute('viewBox', `0 0 ${w} ${h}`);
        this.border.innerHTML =
            `<path d="${this.roughRect(w, h, 8, 6, 7)}" fill="#fff" stroke="#000" stroke-width="5" stroke-linejoin="round"/>` +
            `<path d="${this.roughRect(w, h, 9, 7, 31)}" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>`;

        const s = this.closeBtn.offsetWidth;
        this.ring.setAttribute('viewBox', `0 0 ${s} ${s}`);
        this.ring.innerHTML =
            `<path d="${this.roughCircle(s / 2, s / 2, s / 2 - 5, 3, 11)}" fill="#fff" stroke="#000" stroke-width="4"/>` +
            `<path d="${this.roughCircle(s / 2, s / 2, s / 2 - 5, 4, 53)}" fill="none" stroke="#000" stroke-width="2"/>`;
    }
};
