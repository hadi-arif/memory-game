let cards = ["🤖", "👾", "👽️", "👻", "🤡", "🧛‍♂️", "🧟‍♂️", "🧟‍♀️"];
let NUM_COLS = 4;
let NUM_ROWS = 4;
let board = [];
let flippedTiles = [];
let twoCardsFlipped = false;

// ---------------------------------------------------------------
// Pengaturan tampilan & animasi
// ---------------------------------------------------------------
const TILE_SIZE = 100; // harus 100 (dicek oleh test)
const TILE_GAP = 16;
const BOARD_PAD = 36;

const FLIP_MS = 280; // durasi membalik kartu
const DEAL_MS = 520; // durasi satu kartu "dibagikan" di awal
const DEAL_STAGGER_MS = 45; // jeda antar kartu saat dibagikan
const MISMATCH_MS = 1100; // kartu salah otomatis menutup setelah ini

const COLORS = {
    back: "#4B33A8",
    backEdge: "#7A5CF0",
    pattern: "#FF6FA5",
    face: "#FFF1D6",
    faceEdge: "#E4C98F",
    ink: "#2A1750",
    match: "#FFD166",
    miss: "#FF5C7A",
    focus: "#9EE7FF",
    shadow: "rgba(8, 4, 24, 0.45)",
};
const PARTICLE_COLORS = ["#FFD166", "#FF6FA5", "#8B6CFF", "#7FE3F0", "#FFF1D6"];

// ---------------------------------------------------------------
// State tambahan (hanya dipakai di browser)
// ---------------------------------------------------------------
let tileFx = new Map(); // state animasi tiap tile (tile sendiri tetap polos)
let particles = [];
let hoverTile = null;
let pointerIn = false;
let canvasEl = null;
let reduceMotion = false;

let moves = 0;
let startTime = null;
let finishTime = null;
let won = false;
let winAt = 0;
let winShown = false;
let introEnd = 0;
let resetTimer = null;
let focusIndex = 0;
let best = null;
let hud = {};
let lastHud = {};

// ---------------------------------------------------------------
// Fungsi inti (sesuai Readme & dicek oleh test/test.js)
// ---------------------------------------------------------------
function setup() {
    reduceMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const cnv = createCanvas(canvasWidth(), canvasHeight());
    cnv.parent("game");
    cnv.mouseOver(() => (pointerIn = true));
    cnv.mouseOut(() => (pointerIn = false));
    canvasEl = cnv.elt;
    canvasEl.setAttribute("tabindex", "0");
    canvasEl.setAttribute("role", "application");
    canvasEl.setAttribute(
        "aria-label",
        "Papan memory game 4 kali 4. Gunakan tombol panah untuk memilih kartu, Enter atau Spasi untuk membalik."
    );
    canvasEl.addEventListener("keydown", handleKey);

    textSize(50);
    textAlign(CENTER, CENTER);

    cacheHud();
    loadBest();
    newGame();
}

function draw() {
    const dt = Math.min(deltaTime, 50);
    const now = millis();

    clear();
    hoverTile = findHoverTile();

    board.forEach((tile) => {
        updateTileFx(tile, dt, now);
    });
    board.forEach((tile) => {
        drawTile(tile);
    });

    updateParticles(dt);
    drawParticles();

    if (won && !winShown && now >= winAt) {
        showWin();
    }
    updateHud(now);
    updateCursor();
}

function createBoard() {
    const pairCount = (NUM_COLS * NUM_ROWS) / 2;
    const faces = cards.slice(0, pairCount);
    const deck = faces.concat(faces);

    // Fisher-Yates shuffle (pakai Math.random & Math.floor sesuai catatan Readme)
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = deck[i];
        deck[i] = deck[j];
        deck[j] = temp;
    }

    const tiles = [];
    for (let row = 0; row < NUM_ROWS; row++) {
        for (let col = 0; col < NUM_COLS; col++) {
            const x = BOARD_PAD + col * (TILE_SIZE + TILE_GAP);
            const y = BOARD_PAD + row * (TILE_SIZE + TILE_GAP);
            tiles.push(createTile(x, y, deck[row * NUM_COLS + col]));
        }
    }
    return tiles;
}

function createTile(x, y, face) {
    return {
        x: x,
        y: y,
        size: TILE_SIZE,
        face: face,
        isFaceUp: false,
        isMatch: false,
    };
}

function drawTile(tile) {
    const fx = getFx(tile);
    const now = millis();

    const dealt = (now - fx.dealAt) / DEAL_MS;
    if (dealt <= 0) return; // belum giliran dibagikan

    const enter = easeOutBack(constrain(dealt, 0, 1));
    const half = tile.size / 2;
    const faceUp = fx.flip > 0.5;
    const flipScale = Math.max(Math.abs(Math.cos(easeInOut(fx.flip) * Math.PI)), 0.001);

    // getar saat pasangan salah
    let dx = 0;
    let missing = false;
    const shakeElapsed = now - fx.shakeAt;
    if (fx.shakeAt > 0 && shakeElapsed >= 0 && shakeElapsed < 420) {
        dx = Math.sin(shakeElapsed * 0.05) * 7 * (1 - shakeElapsed / 420);
        missing = true;
    }

    // membesar sebentar saat cocok, lalu bercahaya
    let bump = 1;
    let glow = 0;
    const matchElapsed = now - fx.matchAt;
    if (fx.matched && matchElapsed >= 0) {
        if (matchElapsed < 450) {
            bump = 1 + 0.14 * Math.sin((Math.PI * matchElapsed) / 450);
        }
        glow = Math.max(0.45, 1 - matchElapsed / 900);
    }

    const lift = fx.hover * -5;
    const scl = Math.max(enter, 0.001) * bump;

    push();
    translate(tile.x + half + dx, tile.y + half + (1 - enter) * -70 + lift);
    rotate((1 - enter) * -0.5);
    scale(flipScale * scl, scl);

    const ctx = drawingContext;
    if (glow > 0) {
        ctx.shadowColor = COLORS.match;
        ctx.shadowBlur = 30 * glow;
        ctx.shadowOffsetY = 0;
    } else {
        ctx.shadowColor = COLORS.shadow;
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 6;
    }

    strokeWeight(3);
    if (faceUp) {
        fill(COLORS.face);
        stroke(missing ? COLORS.miss : tile.isMatch ? COLORS.match : COLORS.faceEdge);
        if (tile.isMatch) strokeWeight(4);
        rect(-half, -half, tile.size, tile.size, 16);

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        noStroke();
        fill(COLORS.ink);
        textSize(50);
        textAlign(CENTER, CENTER);
        text(tile.face, 0, 4);
    } else {
        fill(COLORS.back);
        stroke(COLORS.backEdge);
        rect(-half, -half, tile.size, tile.size, 16);

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        noFill();
        stroke(255, 255, 255, 38);
        strokeWeight(2);
        rect(-half + 9, -half + 9, tile.size - 18, tile.size - 18, 10);

        noStroke();
        fill(COLORS.pattern);
        push();
        rotate(Math.PI / 4);
        rectMode(CENTER);
        rect(0, 0, 24, 24, 5);
        pop();
        fill(255, 255, 255, 90);
        circle(-30, 0, 5);
        circle(30, 0, 5);
        circle(0, -30, 5);
        circle(0, 30, 5);
    }

    // cincin fokus untuk pengguna keyboard
    if (isKeyboardFocus(tile)) {
        ctx.shadowBlur = 0;
        noFill();
        stroke(COLORS.focus);
        strokeWeight(3);
        rect(-half - 7, -half - 7, tile.size + 14, tile.size + 14, 21);
    }
    pop();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
}

function mouseClicked(event) {
    // abaikan klik di luar canvas (tombol, overlay, dll.)
    if (event && event.target !== canvasEl) return;
    handleSelect(mouseX, mouseY);
}

function isUnderMouse(tile, mouseX, mouseY) {
    return (
        mouseX >= tile.x &&
        mouseX <= tile.x + tile.size &&
        mouseY >= tile.y &&
        mouseY <= tile.y + tile.size
    );
}

function resetUnmatchedTiles(board) {
    board.forEach((tile) => {
        if (!tile.isMatch) {
            tile.isFaceUp = false;
        }
    });
    return { flippedTiles: [], twoCardsFlipped: false };
}

function checkTiles(board, flippedTiles, mouseX, mouseY) {
    const flipped = flippedTiles.slice();
    let pending = false;

    for (const tile of board) {
        if (isUnderMouse(tile, mouseX, mouseY) && flipped.length < 2 && !tile.isFaceUp) {
            tile.isFaceUp = true;
            flipped.push(tile);
            break;
        }
    }

    if (flipped.length === 2) {
        if (flipped[0].face === flipped[1].face) {
            flipped[0].isMatch = true;
            flipped[1].isMatch = true;
            flipped.length = 0;
        } else {
            pending = true;
        }
    }

    return { flippedTiles: flipped, twoCardsFlipped: pending };
}

// ---------------------------------------------------------------
// Alur permainan
// ---------------------------------------------------------------
function newGame() {
    clearTimeout(resetTimer);
    resetTimer = null;

    board = createBoard();
    flippedTiles = [];
    twoCardsFlipped = false;
    tileFx = new Map();
    particles = [];
    moves = 0;
    startTime = null;
    finishTime = null;
    won = false;
    winShown = false;
    focusIndex = 0;

    const now = millis();
    board.forEach((tile, i) => {
        const fx = getFx(tile);
        fx.dealAt = reduceMotion ? now : now + i * DEAL_STAGGER_MS;
    });
    introEnd = reduceMotion ? now : now + board.length * DEAL_STAGGER_MS + DEAL_MS;

    hideWin();
}

function handleSelect(px, py) {
    const now = millis();
    if (won || now < introEnd) return;

    // klik saat dua kartu salah masih terbuka: tutup dulu (sesuai Readme)
    if (twoCardsFlipped) {
        clearTimeout(resetTimer);
        autoReset();
        return;
    }

    const prevCount = flippedTiles.length;
    const result = checkTiles(board, flippedTiles, px, py);
    flippedTiles = result.flippedTiles;
    twoCardsFlipped = result.twoCardsFlipped;

    const nowFlipped = flippedTiles.length;
    const anyFlip = nowFlipped > prevCount || (prevCount === 1 && nowFlipped === 0);
    if (!anyFlip) return;

    if (startTime === null) startTime = now;

    // kartu kedua dibuka -> hitung 1 langkah
    if (prevCount === 1 && (twoCardsFlipped || nowFlipped === 0)) {
        moves++;
    }

    if (twoCardsFlipped) {
        flippedTiles.forEach((tile) => {
            getFx(tile).shakeAt = now + FLIP_MS;
        });
        resetTimer = setTimeout(autoReset, MISMATCH_MS);
    }

    board.forEach((tile) => {
        const fx = getFx(tile);
        if (tile.isMatch && !fx.matched) {
            fx.matched = true;
            fx.matchAt = now + FLIP_MS;
        }
    });

    if (board.every((tile) => tile.isMatch)) {
        won = true;
        finishTime = now + FLIP_MS;
        winAt = now + FLIP_MS + 900;
    }
}

function autoReset() {
    resetTimer = null;
    if (!twoCardsFlipped || won) return;
    const result = resetUnmatchedTiles(board);
    flippedTiles = result.flippedTiles;
    twoCardsFlipped = result.twoCardsFlipped;
}

// ---------------------------------------------------------------
// Animasi per tile
// ---------------------------------------------------------------
function getFx(tile) {
    let fx = tileFx.get(tile);
    if (!fx) {
        fx = {
            flip: tile.isFaceUp ? 1 : 0,
            hover: 0,
            dealAt: 0,
            shakeAt: 0,
            matchAt: 0,
            matched: false,
            burst: false,
        };
        tileFx.set(tile, fx);
    }
    return fx;
}

function updateTileFx(tile, dt, now) {
    const fx = getFx(tile);

    const target = tile.isFaceUp ? 1 : 0;
    const step = reduceMotion ? 1 : dt / FLIP_MS;
    fx.flip =
        target > fx.flip
            ? Math.min(target, fx.flip + step)
            : Math.max(target, fx.flip - step);

    const hoverTarget = hoverTile === tile ? 1 : 0;
    fx.hover += (hoverTarget - fx.hover) * Math.min(1, dt / 90);

    if (fx.matched && !fx.burst && now >= fx.matchAt) {
        fx.burst = true;
        spawnBurst(tile.x + tile.size / 2, tile.y + tile.size / 2, 16);
    }
}

function findHoverTile() {
    if (!pointerIn || won) return null;
    for (const tile of board) {
        if (!tile.isFaceUp && isUnderMouse(tile, mouseX, mouseY)) return tile;
    }
    return null;
}

function updateCursor() {
    if (!canvasEl) return;
    canvasEl.style.cursor = hoverTile ? "pointer" : "default";
}

function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ---------------------------------------------------------------
// Partikel (percikan saat cocok, konfeti saat menang)
// ---------------------------------------------------------------
function spawnBurst(x, y, count) {
    if (reduceMotion) return;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 4;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.5,
            g: 0.14,
            life: 1,
            decay: 0.014 + Math.random() * 0.01,
            size: 4 + Math.random() * 5,
            color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
            rot: Math.random() * 6,
            vr: (Math.random() - 0.5) * 0.3,
            shape: i % 2,
        });
    }
}

function spawnConfetti() {
    if (reduceMotion) return;
    for (let i = 0; i < 140; i++) {
        particles.push({
            x: Math.random() * width,
            y: -Math.random() * 220,
            vx: (Math.random() - 0.5) * 2,
            vy: 1 + Math.random() * 3,
            g: 0.05,
            life: 1,
            decay: 0.004 + Math.random() * 0.003,
            size: 6 + Math.random() * 6,
            color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
            rot: Math.random() * 6,
            vr: (Math.random() - 0.5) * 0.35,
            shape: 1,
        });
    }
}

function updateParticles(dt) {
    const k = dt / 16.7;
    particles.forEach((p) => {
        p.vy += p.g * k;
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.rot += p.vr * k;
        p.life -= p.decay * k;
    });
    particles = particles.filter((p) => p.life > 0 && p.y < height + 40);
}

function drawParticles() {
    noStroke();
    particles.forEach((p) => {
        const c = color(p.color);
        c.setAlpha(255 * Math.max(p.life, 0));
        fill(c);
        if (p.shape === 0) {
            circle(p.x, p.y, p.size);
        } else {
            push();
            translate(p.x, p.y);
            rotate(p.rot);
            rectMode(CENTER);
            rect(0, 0, p.size, p.size * 0.55, 1);
            pop();
        }
    });
}

// ---------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------
function handleKey(e) {
    const col = focusIndex % NUM_COLS;
    const row = Math.floor(focusIndex / NUM_COLS);

    if (e.key === "ArrowLeft" && col > 0) focusIndex -= 1;
    else if (e.key === "ArrowRight" && col < NUM_COLS - 1) focusIndex += 1;
    else if (e.key === "ArrowUp" && row > 0) focusIndex -= NUM_COLS;
    else if (e.key === "ArrowDown" && row < NUM_ROWS - 1) focusIndex += NUM_COLS;
    else if (e.key === "Enter" || e.key === " ") {
        const tile = board[focusIndex];
        handleSelect(tile.x + tile.size / 2, tile.y + tile.size / 2);
    } else {
        return;
    }
    e.preventDefault();
}

function isKeyboardFocus(tile) {
    if (!canvasEl || board[focusIndex] !== tile) return false;
    try {
        return canvasEl.matches(":focus-visible");
    } catch (err) {
        return false;
    }
}

// ---------------------------------------------------------------
// HUD (HTML di luar canvas) & layar menang
// ---------------------------------------------------------------
function canvasWidth() {
    return BOARD_PAD * 2 + NUM_COLS * TILE_SIZE + (NUM_COLS - 1) * TILE_GAP;
}

function canvasHeight() {
    return BOARD_PAD * 2 + NUM_ROWS * TILE_SIZE + (NUM_ROWS - 1) * TILE_GAP;
}

function cacheHud() {
    hud = {
        moves: document.getElementById("moves"),
        time: document.getElementById("time"),
        best: document.getElementById("best"),
        win: document.getElementById("win"),
        winMoves: document.getElementById("win-moves"),
        winTime: document.getElementById("win-time"),
        winNote: document.getElementById("win-note"),
        restart: document.getElementById("restart"),
        again: document.getElementById("again"),
    };
    hud.restart.addEventListener("click", newGame);
    hud.again.addEventListener("click", newGame);
}

function setHud(key, text) {
    if (lastHud[key] === text) return;
    lastHud[key] = text;
    hud[key].textContent = text;
}

function formatTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(total / 60);
    const seconds = String(total % 60).padStart(2, "0");
    return minutes + ":" + seconds;
}

function elapsedMs(now) {
    if (startTime === null) return 0;
    const end = finishTime !== null ? finishTime : now;
    return Math.max(0, end - startTime);
}

function updateHud(now) {
    setHud("moves", String(moves));
    setHud("time", formatTime(elapsedMs(now)));
    setHud("best", best ? String(best.moves) : "-");
}

function loadBest() {
    try {
        const saved = JSON.parse(localStorage.getItem("memory-game-best"));
        if (saved && typeof saved.moves === "number") best = saved;
    } catch (err) {
        best = null;
    }
}

function saveBestIfBetter(ms) {
    const hadRecord = best !== null;
    const better =
        !hadRecord || moves < best.moves || (moves === best.moves && ms < best.ms);
    if (better) {
        best = { moves: moves, ms: ms };
        try {
            localStorage.setItem("memory-game-best", JSON.stringify(best));
        } catch (err) {
            // penyimpanan tidak tersedia, abaikan saja
        }
    }
    return better && hadRecord;
}

function showWin() {
    winShown = true;
    const ms = elapsedMs(millis());
    const isNewRecord = saveBestIfBetter(ms);

    hud.winMoves.textContent = String(moves);
    hud.winTime.textContent = formatTime(ms);
    hud.winNote.textContent = isNewRecord ? "Rekor baru!" : "";
    hud.win.classList.add("show");
    hud.again.focus();
    spawnConfetti();
}

function hideWin() {
    if (hud.win) hud.win.classList.remove("show");
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        createBoard,
        createTile,
        isUnderMouse,
        resetUnmatchedTiles,
        checkTiles,
    };
}
