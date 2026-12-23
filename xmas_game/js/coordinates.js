// Scene 19: type in the coordinates decoded from the proto-cuneiform message.
// Answer: 40° 30' 39" N, 75° 47' 21" W (see protocuneiform.txt).
// Each box is a degrees-minutes-seconds template, __° __' __", whose blanks
// fill in as digits are typed (see mask()).
const CoordinatesGame = {
    isActive: false,
    isSolved: false,

    target: { lat: 40 + 30 / 60 + 39 / 3600, lon: 75 + 47 / 60 + 21 / 3600 },
    // Half a second of arc: the seconds must be exactly right.
    tolerance: 0.5 / 3600,

    // The two answer boxes on images/coordinates_puzzle.png, in percent
    // (printed by tools/letter_scenes.py).
    boxes: {
        lat: { x: 67.63, y: 72.93, w: 25.59, h: 10.0 },
        lon: { x: 67.63, y: 83.66, w: 25.59, h: 10.0 }
    },

    init() {
        if (this.latInput) return;
        this.latInput = document.getElementById('lat-input');
        this.lonInput = document.getElementById('lon-input');
        this.readBtn = document.getElementById('read-up-btn');
        [this.latInput, this.lonInput].forEach(inp => {
            inp.dataset.digits = '';
            inp.addEventListener('input', () => {
                inp.classList.remove('wrong');
                this.mask(inp);
                // On to the longitude once the latitude is full.
                if (inp === this.latInput && inp.dataset.digits.length === 6 && !this.isSolved) this.lonInput.focus();
                // Once both are full, say straight away if one is wrong.
                const full = this.latInput.dataset.digits.length === 6 && this.lonInput.dataset.digits.length === 6;
                this.check(full);
            });
            inp.addEventListener('keydown', (e) => {
                e.stopPropagation();
                if (e.key === 'Enter') this.check(true);
            });
            inp.addEventListener('keyup', (e) => e.stopPropagation());
            inp.addEventListener('blur', () => this.check(true));
        });
        this.readBtn.onclick = () => SketchModal.open();
        window.addEventListener('resize', () => this.position());
    },

    handleSceneChange(scene) {
        this.init();
        this.isActive = (scene.gameId === 'coordinates');
        const show = this.isActive ? 'block' : 'none';
        this.latInput.style.display = show;
        this.lonInput.style.display = show;
        this.readBtn.style.display = show;
        if (!this.isActive) return;

        if (Game.bg.complete && Game.bg.naturalWidth !== 0 && Game.bg.src.endsWith('coordinates_puzzle.png')) {
            this.position();
        } else {
            Game.bg.onload = () => this.position();
        }
    },

    position() {
        if (!this.isActive) return;
        const r = Game.bg.getBoundingClientRect();
        const place = (inp, b) => {
            inp.style.left = (r.left + r.width * b.x / 100) + 'px';
            inp.style.top = (r.top + r.height * b.y / 100) + 'px';
            inp.style.width = (r.width * b.w / 100) + 'px';
            inp.style.height = (r.height * b.h / 100) + 'px';
            inp.style.fontSize = (r.height * b.h / 100 * 0.42) + 'px';
        };
        place(this.latInput, this.boxes.lat);
        place(this.lonInput, this.boxes.lon);
        // Button sits in the empty space below-left of the message box.
        this.readBtn.style.left = (r.left + r.width * 0.2) + 'px';
        this.readBtn.style.top = (r.top + r.height * 0.8) + 'px';
        this.readBtn.style.fontSize = Math.max(14, r.height * 0.028) + 'px';
    },

    // Keep only the digits typed (at most six: DD MM SS) and show them in the
    // __° __' __" template, with the caret after the last one. Paste works
    // too: any digits in the pasted text fill the blanks in order.
    mask(inp) {
        const prev = inp.dataset.digits;
        let d = inp.value.replace(/\D/g, '');
        // Backspace over a ° ' or " removes no digit: treat it as removing the last one.
        if (d === prev && inp.value.length < this.format(prev).length) d = prev.slice(0, -1);
        d = d.slice(0, 6);
        inp.dataset.digits = d;
        inp.value = this.format(d);
        const slots = [0, 1, 4, 5, 8, 9];
        const at = d.length ? slots[d.length - 1] + 1 : 0;
        inp.setSelectionRange(at, at);
    },

    format(d) {
        if (!d) return '';
        const c = i => d[i] || '_';
        return `${c(0)}${c(1)}° ${c(2)}${c(3)}' ${c(4)}${c(5)}"`;
    },

    // Returns signed decimal degrees, or null if it can't be read.
    parse(text) {
        const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
        if (nums.length === 0 || nums.length > 3) return null;
        const [d, m = 0, s = 0] = nums;
        if (m >= 60 || s >= 60) return null;
        let value = d + m / 60 + s / 3600;
        if (/^\s*-|[SsWw]\s*$|^\s*[SsWw]/.test(text)) value = -value;
        return value;
    },

    isRight() {
        // Every blank has to be filled in.
        if (this.latInput.dataset.digits.length < 6 || this.lonInput.dataset.digits.length < 6) return { lat: false, lon: false };
        const lat = this.parse(this.latInput.value);
        const lon = this.parse(this.lonInput.value);
        if (lat === null || lon === null) return { lat: false, lon: false };
        // Latitude must be north. Longitude is west; accept it written as
        // negative, with a W, or as a plain number.
        const latOk = lat > 0 && Math.abs(lat - this.target.lat) <= this.tolerance;
        const lonOk = !/[Ee]\s*$/.test(this.lonInput.value) &&
            Math.abs(Math.abs(lon) - this.target.lon) <= this.tolerance;
        return { lat: latOk, lon: lonOk };
    },

    check(showErrors) {
        if (this.isSolved) return;
        const ok = this.isRight();
        if (ok.lat && ok.lon) {
            this.solve();
            return;
        }
        if (!showErrors) return;
        // Only complain once both boxes have something in them.
        if (!this.latInput.value.trim() || !this.lonInput.value.trim()) return;
        [[this.latInput, ok.lat], [this.lonInput, ok.lon]].forEach(([inp, good]) => {
            if (good) return;
            inp.classList.remove('wrong');
            void inp.offsetWidth; // restart the shake animation
            inp.classList.add('wrong');
        });
    },

    solve() {
        this.isSolved = true;
        [this.latInput, this.lonInput].forEach(inp => {
            inp.classList.remove('wrong');
            inp.classList.add('right');
            inp.readOnly = true;
        });
        Game.nextBtn.style.display = 'block';
    }
};
