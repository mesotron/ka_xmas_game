// Hand-drawn look for the game's pop-ups. Sketch.decorate(root) draws wobbly
// SVG outlines for everything inside root that asks for one:
//   .sketch-box   -> its .sketch-border (the modal's edge)
//   .sketch-close -> a wobbly ring round the X
//   .sketch-tab   -> a wobbly outline, filled yellow when .active
// Lines are drawn twice, like a pen going over them, and the wobble is
// seeded so a modal looks the same every time it opens.
const Sketch = {
    rng(seed) {
        let s = seed;
        return () => {
            s = (s * 16807) % 2147483647;
            return s / 2147483647;
        };
    },

    // A wobbly closed path through the four corners of a w x h rectangle.
    roughRect(w, h, inset, wobble, seed, spacing = 90) {
        const rand = this.rng(seed);
        const j = () => (rand() - 0.5) * 2 * wobble;
        const corners = [[inset, inset], [w - inset, inset], [w - inset, h - inset], [inset, h - inset]];
        const pts = [];
        for (let c = 0; c < 4; c++) {
            const [x1, y1] = corners[c];
            const [x2, y2] = corners[(c + 1) % 4];
            const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / spacing));
            for (let i = 0; i < steps; i++) {
                const t = i / steps;
                pts.push([x1 + (x2 - x1) * t + j(), y1 + (y2 - y1) * t + j()]);
            }
        }
        return this.smooth(pts);
    },

    roughCircle(cx, cy, r, wobble, seed) {
        const rand = this.rng(seed);
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            const rr = r + (rand() - 0.5) * 2 * wobble;
            pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
        }
        return this.smooth(pts);
    },

    // Closed Catmull-Rom curve through the points, as an SVG path.
    smooth(pts) {
        const n = pts.length;
        const p = (i) => pts[(i + n) % n];
        const f = (v) => v.toFixed(1);
        let d = `M${f(p(0)[0])},${f(p(0)[1])}`;
        for (let i = 0; i < n; i++) {
            const [x0, y0] = p(i - 1), [x1, y1] = p(i), [x2, y2] = p(i + 1), [x3, y3] = p(i + 2);
            d += ` C${f(x1 + (x2 - x0) / 6)},${f(y1 + (y2 - y0) / 6)} ${f(x2 - (x3 - x1) / 6)},${f(y2 - (y3 - y1) / 6)} ${f(x2)},${f(y2)}`;
        }
        return d + 'Z';
    },

    svgFor(el) {
        let svg = el.querySelector(':scope > svg');
        if (!svg) {
            svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('aria-hidden', 'true');
            el.prepend(svg);
        }
        const w = el.offsetWidth, h = el.offsetHeight;
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        return { svg, w, h };
    },

    decorate(root) {
        root.querySelectorAll('.sketch-box').forEach((box, i) => {
            const svg = box.querySelector('.sketch-border');
            const w = box.offsetWidth, h = box.offsetHeight;
            svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
            svg.innerHTML =
                `<path d="${this.roughRect(w, h, 8, 6, 7 + i)}" fill="#fff" stroke="#000" stroke-width="5" stroke-linejoin="round"/>` +
                `<path d="${this.roughRect(w, h, 9, 7, 31 + i)}" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>`;
        });
        root.querySelectorAll('.sketch-close').forEach((btn, i) => {
            const { svg, w } = this.svgFor(btn);
            svg.innerHTML =
                `<path d="${this.roughCircle(w / 2, w / 2, w / 2 - 5, 3, 11 + i)}" fill="#fff" stroke="#000" stroke-width="4"/>` +
                `<path d="${this.roughCircle(w / 2, w / 2, w / 2 - 5, 4, 53 + i)}" fill="none" stroke="#000" stroke-width="2"/>`;
        });
        root.querySelectorAll('.sketch-tab').forEach((tab, i) => {
            const { svg, w, h } = this.svgFor(tab);
            const fill = tab.classList.contains('active') ? '#ffe680' : '#fff';
            svg.innerHTML =
                `<path d="${this.roughRect(w, h, 4, 3, 101 + i * 7, 40)}" fill="${fill}" stroke="#000" stroke-width="3.5" stroke-linejoin="round"/>` +
                `<path d="${this.roughRect(w, h, 5, 3.5, 203 + i * 7, 40)}" fill="none" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>`;
        });
    },

    // Wire up a .sketch-modal element: close button, click outside, Esc,
    // and redraw on resize. Returns { open, close, isOpen, redraw }.
    modal(el, { onClose } = {}) {
        const isOpen = () => !el.classList.contains('hidden');
        const redraw = () => { if (isOpen()) this.decorate(el); };
        const close = () => {
            if (!isOpen()) return;
            el.classList.add('hidden');
            if (onClose) onClose();
        };
        const open = () => {
            el.classList.remove('hidden');
            this.decorate(el);
            const x = el.querySelector('.sketch-close');
            if (x) x.focus({ preventScroll: true });
        };
        el.querySelector('.sketch-close').addEventListener('click', close);
        el.addEventListener('click', (e) => { if (e.target === el) close(); });
        window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(); });
        window.addEventListener('resize', redraw);
        el.querySelectorAll('img').forEach(img => img.addEventListener('load', redraw));
        return { open, close, isOpen, redraw };
    }
};

// The "Read up on cuneiform" pop-up on the coordinates puzzle.
const SketchModal = {
    init() {
        if (!this.m) this.m = Sketch.modal(document.getElementById('numbers-modal'));
    },
    open() { this.init(); this.m.open(); },
    close() { if (this.m) this.m.close(); },
    isOpen() { return !!this.m && this.m.isOpen(); }
};
