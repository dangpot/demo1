// Waste Intelligence Assistant — Apple Liquid Glass Dashboard
let wasteParticles = [];
let waves = [];
let flowDots = [];

let recycleCount = 0;
let landfillCount = 0;
let totalWaste = 0;

let displayRecycleRate = 0;
let displayLandfillRate = 0;
let displayBarRecycle = 0;
let displayBarLandfill = 0;
let displayCO2 = 0;
let displayEnergy = 0;
let displayLeakage = 0;
let displayDiverted = 0;

let recycleBtn;
let landfillBtn;
let lastChoice = null;

let layoutMode = "landscape";
let uiScale = 1;
let L = {};
let PATHS = { recycle: [], landfill: [] };
let lastCanvasW = 0;
let lastCanvasH = 0;
let t = 0;

const PATH_NORM = {
    landscape: {
        recycle: [
            { nx: 0.5, ny: 0.42, label: "Plastic Bottle" },
            { nx: 0.6, ny: 0.3, label: "Optical Sorting" },
            { nx: 0.72, ny: 0.2, label: "Recycling Plant" },
            { nx: 0.85, ny: 0.15, label: "New Packaging" }
        ],
        landfill: [
            { nx: 0.5, ny: 0.42, label: "Plastic Bottle" },
            { nx: 0.6, ny: 0.52, label: "Mixed Collection" },
            { nx: 0.72, ny: 0.68, label: "Landfill" },
            { nx: 0.85, ny: 0.76, label: "Plastic Leakage" }
        ]
    },
    portrait: {
        recycle: [
            { nx: 0.5, ny: 0.44, label: "Plastic Bottle" },
            { nx: 0.63, ny: 0.35, label: "Optical Sorting" },
            { nx: 0.78, ny: 0.25, label: "Recycling Plant" },
            { nx: 0.88, ny: 0.18, label: "New Packaging" }
        ],
        landfill: [
            { nx: 0.5, ny: 0.44, label: "Plastic Bottle" },
            { nx: 0.63, ny: 0.53, label: "Mixed Collection" },
            { nx: 0.78, ny: 0.65, label: "Landfill" },
            { nx: 0.88, ny: 0.73, label: "Plastic Leakage" }
        ]
    }
};

function ts(s) { return s * uiScale; }

function floatY(base, amp, speed, phase) {
    return base + sin(t * speed + phase) * amp;
}

function computeLayout() {
    const aspect = width / max(height, 1);
    layoutMode = aspect >= 0.92 ? "landscape" : "portrait";
    uiScale = constrain(min(width / 1920, height / 1080), 0.45, 1.5);

    if (layoutMode === "landscape") {
        L = {
            headerY1: height * 0.072,
            headerY2: height * 0.118,
            analytics: {
                x: width * 0.032, y: height * 0.155,
                w: width * 0.255, h: height * 0.62,
                cx: width * 0.16, barBaseY: height * 0.68, barMaxH: height * 0.14
            },
            waste: {
                cx: width * 0.5, cy: height * 0.4,
                w: width * 0.24, h: height * 0.48,
                emojiY: height * 0.36, titleY: height * 0.5, subY: height * 0.545
            },
            destRecycle: {
                x: width * 0.735, y: height * 0.12,
                w: width * 0.22, h: height * 0.2,
                cx: width * 0.845, cy: height * 0.19
            },
            destLandfill: {
                x: width * 0.735, y: height * 0.64,
                w: width * 0.22, h: height * 0.2,
                cx: width * 0.845, cy: height * 0.71
            },
            btnY: height * 0.78, btnGap: width * 0.014, btnOffset: width * 0.11
        };
    } else {
        L = {
            headerY1: height * 0.042, headerY2: height * 0.072,
            analytics: {
                x: width * 0.04, y: height * 0.095,
                w: width * 0.92, h: height * 0.17,
                cx: width * 0.5, barBaseY: height * 0.235, barMaxH: height * 0.05
            },
            waste: {
                cx: width * 0.5, cy: height * 0.43,
                w: min(width * 0.78, 360), h: height * 0.28,
                emojiY: height * 0.41, titleY: height * 0.49, subY: height * 0.52
            },
            destRecycle: {
                x: width * 0.04, y: height * 0.77,
                w: width * 0.44, h: height * 0.105,
                cx: width * 0.26, cy: height * 0.822
            },
            destLandfill: {
                x: width * 0.52, y: height * 0.77,
                w: width * 0.44, h: height * 0.105,
                cx: width * 0.74, cy: height * 0.822
            },
            btnY: height * 0.62, btnGap: width * 0.02, btnOffset: min(width * 0.2, 105)
        };
    }
}

function buildPaths() {
    const norm = PATH_NORM[layoutMode];
    for (const key of ["recycle", "landfill"]) {
        PATHS[key] = norm[key].map((p) => ({
            x: p.nx * width, y: p.ny * height, label: p.label
        }));
    }
}

function segmentProgress(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay;
    const len = sqrt(dx * dx + dy * dy);
    if (len < 0.001) return 1;
    return constrain(((px - ax) * dx + (py - ay) * dy) / (len * len), 0, 1);
}

function remapParticles() {
    for (const p of wasteParticles) {
        const path = PATHS[p.pathKey];
        if (!path?.length) continue;
        p.waypoints = path;
        p.speed = 4.5 * uiScale;
        const idx = constrain(p.stageIndex, 0, path.length - 1);
        const next = min(idx + 1, path.length - 1);
        const prog = segmentProgress(path[idx].x, path[idx].y, path[next].x, path[next].y, p.x, p.y);
        p.x = lerp(path[idx].x, path[next].x, prog);
        p.y = lerp(path[idx].y, path[next].y, prog);
    }
    const origin = PATHS.recycle[0];
    for (const w of waves) { w.x = origin.x; w.y = origin.y; }
}

function positionButtons() {
    if (!recycleBtn) return;
    const cx = L.waste.cx;
    recycleBtn.position(cx - L.btnOffset - L.btnGap, L.btnY);
    landfillBtn.position(cx + L.btnGap, L.btnY);
}

function applyResize() {
    resizeCanvas(windowWidth, windowHeight);
    computeLayout();
    buildPaths();
    remapParticles();
    positionButtons();
    lastCanvasW = width;
    lastCanvasH = height;
}

// ─── Classes ──────────────────────────────────────────────────────
class WasteParticle {
    constructor(waypoints, type) {
        this.pathKey = type;
        this.waypoints = waypoints;
        this.type = type;
        this.stageIndex = 0;
        this.x = waypoints[0].x;
        this.y = waypoints[0].y;
        this.speed = 4.5 * uiScale;
        this.trail = [];
        this.hue = type === "recycle" ? [100, 195, 255] : [175, 180, 190];
    }

    currentTarget() {
        const n = this.stageIndex + 1;
        return n < this.waypoints.length ? this.waypoints[n] : null;
    }

    update() {
        const target = this.currentTarget();
        if (!target) return;
        const dx = target.x - this.x, dy = target.y - this.y;
        const dist = sqrt(dx * dx + dy * dy);
        if (dist < max(2.5, 3 * uiScale)) {
            this.x = target.x; this.y = target.y; this.stageIndex++; return;
        }
        const step = min(this.speed / dist, 1);
        this.x += dx * step; this.y += dy * step;
        if (frameCount % 2 === 0) {
            this.trail.push({ x: this.x, y: this.y, a: 220 });
            if (this.trail.length > 20) this.trail.shift();
        }
        for (const tr of this.trail) tr.a *= 0.9;
    }

    isFinished() { return this.stageIndex >= this.waypoints.length - 1; }

    show() {
        for (let i = 0; i < this.trail.length; i++) {
            const tr = this.trail[i];
            noStroke();
            fill(this.hue[0], this.hue[1], this.hue[2], tr.a * 0.3);
            ellipse(tr.x, tr.y, ts(8 + i * 0.2));
        }
        noStroke();
        fill(this.hue[0], this.hue[1], this.hue[2], 60);
        ellipse(this.x, this.y, ts(26));
        fill(this.hue[0], this.hue[1], this.hue[2], 240);
        ellipse(this.x, this.y, ts(12));
        fill(255, 255, 255, 200);
        ellipse(this.x - ts(2), this.y - ts(2), ts(3));
    }
}

class AIWave {
    constructor(x, y) {
        this.x = x; this.y = y;
        this.radius = ts(6);
        this.alpha = 255;
        this.w = ts(2);
    }
    update() { this.radius += 3.8 * uiScale; this.alpha -= 3.8; this.w *= 0.99; }
    show() {
        noFill();
        for (let i = 0; i < 4; i++) {
            const r = this.radius - i * ts(16);
            if (r <= 0) continue;
            stroke(60, 150, 255, this.alpha * (0.4 - i * 0.08));
            strokeWeight(this.w + i * 0.5);
            ellipse(this.x, this.y, r * 2);
        }
    }
    finished() { return this.alpha <= 0; }
}

// ─── Liquid Glass rendering ───────────────────────────────────────
function drawAtmosphere() {
    const ctx = drawingContext;
    const grd = ctx.createLinearGradient(0, 0, 0, height);
    grd.addColorStop(0, "#060a16");
    grd.addColorStop(0.45, "#0a1220");
    grd.addColorStop(1, "#040810");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, width, height);

    noStroke();
    const blobs = [
        { x: 0.2, y: 0.15, r: 0.35, c: [0, 80, 220, 18] },
        { x: 0.75, y: 0.25, r: 0.28, c: [80, 40, 200, 12] },
        { x: 0.5, y: 0.85, r: 0.4, c: [0, 60, 160, 10] },
        { x: 0.85, y: 0.7, r: 0.22, c: [40, 100, 255, 14] }
    ];
    for (const b of blobs) {
        const pulse = 1 + sin(t * 0.8 + b.x * 10) * 0.06;
        fill(b.c[0], b.c[1], b.c[2], b.c[3]);
        ellipse(width * b.x, height * b.y, width * b.r * pulse, width * b.r * 0.7 * pulse);
    }

    fill(0, 122, 255, 5);
    ellipse(width * 0.5, height * 0.45, min(width, height) * 0.85);

    for (let i = 0; i < 40; i++) {
        const sx = (sin(i * 7.3 + t * 0.3) * 0.5 + 0.5) * width;
        const sy = (cos(i * 5.1 + t * 0.2) * 0.5 + 0.5) * height;
        fill(255, 255, 255, 8 + sin(t + i) * 5);
        ellipse(sx, sy, 1.5);
    }
}

function drawLiquidGlass(x, y, w, h, r, opts = {}) {
    const {
        glow = false,
        glowHue = [0, 122, 255],
        floatPhase = 0,
        depth = 0
    } = opts;

    const fy = floatPhase ? sin(t * 1.2 + floatPhase) * ts(4) : 0;
    y += fy;
    const lift = depth * ts(3);

    if (glow) {
        noFill();
        for (let i = 3; i >= 0; i--) {
            const phase = t * 1.5 + floatPhase;
            stroke(
                glowHue[0] + sin(phase + i) * 20,
                glowHue[1] + cos(phase) * 30,
                glowHue[2],
                12 + i * 8
            );
            strokeWeight(ts(1.5));
            rect(x - i * ts(3) - lift, y - i * ts(3) - lift, w + i * ts(6), h + i * ts(6), r + i * 2);
        }
    }

    // Shadow layer
    noStroke();
    fill(0, 0, 0, 35);
    rect(x + ts(2), y + ts(6) + lift, w, h, r);

    // Glass body — layered translucency
    fill(255, 255, 255, 6);
    rect(x - lift, y - lift, w, h, r);
    fill(255, 255, 255, 10);
    rect(x + ts(1) - lift, y + ts(1) - lift, w - ts(2), h - ts(2), r - 2);

    // Frosted tint
    fill(180, 210, 255, 4);
    rect(x - lift, y - lift, w, h * 0.55, r, r, 0, 0);

    // Specular highlight (top edge refraction)
    noStroke();
    fill(255, 255, 255, 28);
    rect(x + ts(8) - lift, y + ts(6) - lift, w - ts(16), ts(1.5), ts(4));
    fill(255, 255, 255, 12);
    rect(x + ts(12) - lift, y + ts(10) - lift, w - ts(24), h * 0.22, ts(8));

    // Inner bottom shadow
    fill(0, 20, 60, 18);
    rect(x - lift, y + h * 0.65 - lift, w, h * 0.35, 0, 0, r, r);

    // Crystal border
    noFill();
    stroke(255, 255, 255, 45);
    strokeWeight(ts(0.8));
    rect(x - lift, y - lift, w, h, r);
    stroke(255, 255, 255, 18);
    strokeWeight(ts(0.5));
    rect(x + ts(1) - lift, y + ts(1) - lift, w - ts(2), h - ts(2), r - 1);

    // Chromatic edge shimmer
    const shim = sin(t * 2 + floatPhase) * 0.5 + 0.5;
    stroke(lerp(100, 200, shim), lerp(180, 230, shim), 255, 35);
    strokeWeight(ts(1));
    arc(x + w * 0.5 - lift, y + ts(2) - lift, w * 0.6, ts(4), PI, TWO_PI);
    noStroke();
}

function drawHeader() {
    textAlign(CENTER);
    fill(255, 255, 255, 240);
    textSize(ts(layoutMode === "portrait" ? 22 : 34));
    textStyle(BOLD);
    text("Waste Intelligence Assistant", width / 2, L.headerY1);
    textStyle(NORMAL);
    fill(160, 170, 190, 200);
    textSize(ts(layoutMode === "portrait" ? 11 : 15));
    text("AI-Powered Environmental Decision Intelligence", width / 2, L.headerY2);
}

function drawWasteCard() {
    const w = L.waste;
    const x = w.cx - w.w / 2;
    const y = w.cy - w.h / 2;

    drawLiquidGlass(x, y, w.w, w.h, ts(36), {
        glow: true,
        glowHue: [80, 160, 255],
        floatPhase: 0,
        depth: 2
    });

    textAlign(CENTER);
    textSize(ts(layoutMode === "portrait" ? 56 : 80));
    text("🧴", w.cx, floatY(w.emojiY, ts(3), 1.5, 0));
    fill(255, 255, 255, 245);
    textSize(ts(layoutMode === "portrait" ? 19 : 24));
    text("Plastic Bottle", w.cx, w.titleY);
    fill(140, 180, 255, 200);
    textSize(ts(11));
    text("AI Classification Ready", w.cx, w.subY);

    // AI scan line microanimation
    const scanY = y + ts(20) + (sin(t * 2) * 0.5 + 0.5) * (w.h - ts(40));
    stroke(100, 200, 255, 40);
    strokeWeight(ts(1));
    line(x + ts(16), scanY, x + w.w - ts(16), scanY);
    noStroke();
}

function drawDestinations() {
    const rec = L.destRecycle;
    const land = L.destLandfill;
    const compact = layoutMode === "portrait";

    drawLiquidGlass(rec.x, rec.y, rec.w, rec.h, ts(28), {
        glow: lastChoice === "recycle",
        glowHue: [60, 180, 255],
        floatPhase: 1.2,
        depth: 1
    });
    drawLiquidGlass(land.x, land.y, land.w, land.h, ts(28), {
        glow: lastChoice === "landfill",
        glowHue: [140, 150, 170],
        floatPhase: 2.4,
        depth: 1
    });

    textAlign(CENTER);
    fill(255, 255, 255, 240);
    textSize(ts(compact ? 11 : 17));
    text("♻ Circular Economy", rec.cx, rec.cy - ts(compact ? 14 : 20));
    textSize(ts(compact ? 8 : 11));
    fill(120, 200, 255, 200);
    text("Optical Sorting · 90% Recycled", rec.cx, rec.cy + ts(compact ? 0 : 2));
    fill(160, 175, 195, 180);
    text("10% Waste-to-Energy", rec.cx, rec.cy + ts(compact ? 14 : 22));

    fill(255, 255, 255, 240);
    textSize(ts(compact ? 11 : 17));
    text("🗑 Landfill System", land.cx, land.cy - ts(compact ? 14 : 20));
    textSize(ts(compact ? 8 : 11));
    fill(180, 185, 195, 200);
    text("Mixed Collection · 70% Landfilled", land.cx, land.cy + ts(compact ? 0 : 2));
    fill(160, 165, 175, 180);
    text("High Plastic Leakage Risk", land.cx, land.cy + ts(compact ? 14 : 22));
}

function drawAnalytics() {
    const a = L.analytics;
    const compact = layoutMode === "portrait";

    drawLiquidGlass(a.x, a.y, a.w, a.h, ts(32), {
        glow: true,
        glowHue: [40, 120, 255],
        floatPhase: 0.5,
        depth: 1
    });

    textAlign(CENTER);
    fill(255, 255, 255, 235);
    textSize(ts(compact ? 13 : 18));
    text("Environmental Impact", a.cx, a.y + (compact ? ts(20) : ts(34)));

    fill(100, 200, 255);
    textSize(ts(compact ? 26 : 44));
    const y1 = compact ? a.y + ts(48) : a.y + ts(95);
    text(displayRecycleRate.toFixed(1) + "%", a.cx, y1);
    fill(160, 175, 200, 200);
    textSize(ts(10));
    text("Recycling Rate", a.cx, y1 + ts(18));

    fill(210, 215, 225);
    textSize(ts(compact ? 20 : 30));
    const y2 = y1 + (compact ? ts(42) : ts(65));
    text(displayLandfillRate.toFixed(1) + "%", a.cx, y2);
    textSize(ts(10));
    text("Landfill Rate", a.cx, y2 + ts(16));

    if (!compact) {
        fill(255, 255, 255, 230);
        textSize(ts(30));
        text(String(totalWaste), a.cx, a.y + ts(248));
        fill(160, 175, 200, 180);
        textSize(ts(10));
        text("Total Processed", a.cx, a.y + ts(268));

        // Real-time impact metrics
        const my = a.y + ts(300);
        textAlign(LEFT);
        textSize(ts(10));
        fill(120, 210, 180, 220);
        text("CO₂ Avoided", a.x + ts(20), my);
        fill(255, 255, 255, 220);
        textSize(ts(14));
        text(displayCO2.toFixed(1) + " kg", a.x + ts(20), my + ts(18));

        fill(120, 180, 255, 220);
        textSize(ts(10));
        text("Energy Recovered", a.x + ts(20), my + ts(42));
        fill(255, 255, 255, 220);
        textSize(ts(14));
        text(displayEnergy.toFixed(1) + " kWh", a.x + ts(20), my + ts(60));

        fill(255, 180, 140, 220);
        textSize(ts(10));
        text("Leakage Risk Index", a.x + ts(155), my);
        fill(255, 255, 255, 220);
        textSize(ts(14));
        text(displayLeakage.toFixed(0) + "%", a.x + ts(155), my + ts(18));

        fill(180, 200, 255, 220);
        textSize(ts(10));
        text("Waste Diverted", a.x + ts(155), my + ts(42));
        fill(255, 255, 255, 220);
        textSize(ts(14));
        text(displayDiverted.toFixed(1) + "%", a.x + ts(155), my + ts(60));
        textAlign(CENTER);
    }

    const barW = ts(compact ? 36 : 52);
    const barBaseY = a.barBaseY;
    const barMaxH = a.barMaxH;
    const barL = a.cx - barW - ts(10);
    const barR = a.cx + ts(10);
    const sc = barMaxH / 100;

    fill(255, 255, 255, 10);
    rect(barL, barBaseY - barMaxH, barW, barMaxH, ts(8));
    rect(barR, barBaseY - barMaxH, barW, barMaxH, ts(8));

    fill(80, 190, 255, 200);
    rect(barL, barBaseY - displayBarRecycle * sc, barW, max(displayBarRecycle * sc, ts(2)), ts(8));
    fill(170, 178, 195, 200);
    rect(barR, barBaseY - displayBarLandfill * sc, barW, max(displayBarLandfill * sc, ts(2)), ts(8));

    fill(255, 255, 255, 200);
    textSize(ts(compact ? 8 : 10));
    text("Recycle (" + recycleCount + ")", barL + barW / 2, barBaseY + ts(14));
    text("Landfill (" + landfillCount + ")", barR + barW / 2, barBaseY + ts(14));

    if (compact) {
        textSize(ts(12));
        text("Total: " + totalWaste + "  ·  CO₂: " + displayCO2.toFixed(1) + "kg", a.cx, a.y + a.h - ts(8));
    }
}

function drawFlowPaths() {
    drawAnimatedPath(PATHS.recycle, [80, 170, 255], lastChoice === "recycle");
    drawAnimatedPath(PATHS.landfill, [160, 168, 185], lastChoice === "landfill");
}

function drawAnimatedPath(waypoints, rgb, active) {
    if (!waypoints?.length) return;
    const alpha = active ? 120 : 45;
    const wt = active ? ts(2.5) : ts(1.2);

    stroke(rgb[0], rgb[1], rgb[2], alpha * 0.4);
    strokeWeight(wt + ts(4));
    noFill();
    beginShape();
    for (const p of waypoints) vertex(p.x, p.y);
    endShape();

    stroke(rgb[0], rgb[1], rgb[2], alpha);
    strokeWeight(wt);
    beginShape();
    for (const p of waypoints) vertex(p.x, p.y);
    endShape();

    if (active) {
        for (let i = 0; i < waypoints.length - 1; i++) {
            const a = waypoints[i], b = waypoints[i + 1];
            const prog = (t * 0.8 + i * 0.3) % 1;
            const px = lerp(a.x, b.x, prog);
            const py = lerp(a.y, b.y, prog);
            noStroke();
            fill(rgb[0], rgb[1], rgb[2], 180);
            ellipse(px, py, ts(6));
            fill(255, 255, 255, 120);
            ellipse(px, py, ts(2));
        }
    }

    for (let i = 1; i < waypoints.length; i++) {
        const p = waypoints[i];
        const isActive = active;
        noStroke();
        if (isActive) {
            fill(rgb[0], rgb[1], rgb[2], 40);
            ellipse(p.x, p.y, ts(20));
        }
        fill(255, 255, 255, isActive ? 120 : 50);
        ellipse(p.x, p.y, ts(7));

        textAlign(CENTER);
        textSize(ts(layoutMode === "portrait" ? 7 : 9));
        fill(160, 175, 195, isActive ? 220 : 120);
        const dy = waypoints === PATHS.recycle ? -ts(16) : ts(16);
        const lbl = p.label.length > 20 ? p.label.slice(0, 18) + "…" : p.label;
        text(lbl, p.x, p.y + dy);
    }
}

function updateDisplayMetrics() {
    const ease = 0.1;
    const tr = totalWaste > 0 ? (recycleCount / totalWaste) * 100 : 0;
    const tl = totalWaste > 0 ? (landfillCount / totalWaste) * 100 : 0;
    const mb = max(totalWaste, 1);

    displayRecycleRate = lerp(displayRecycleRate, tr, ease);
    displayLandfillRate = lerp(displayLandfillRate, tl, ease);
    displayBarRecycle = lerp(displayBarRecycle, map(recycleCount, 0, mb, 0, 100), ease);
    displayBarLandfill = lerp(displayBarLandfill, map(landfillCount, 0, mb, 0, 100), ease);
    displayCO2 = lerp(displayCO2, recycleCount * 2.1, ease);
    displayEnergy = lerp(displayEnergy, recycleCount * 0.85, ease);
    displayLeakage = lerp(displayLeakage, landfillCount * 18, ease);
    displayDiverted = lerp(displayDiverted, tr * 0.9, ease);
}

function handleChoice(choice) {
    totalWaste++;
    lastChoice = choice;
    const origin = PATHS.recycle[0];
    waves.push(new AIWave(origin.x, origin.y));
    waves.push(new AIWave(origin.x, origin.y));

    if (choice === "recycle") {
        recycleCount++;
        wasteParticles.push(new WasteParticle(PATHS.recycle, "recycle"));
    } else {
        landfillCount++;
        wasteParticles.push(new WasteParticle(PATHS.landfill, "landfill"));
    }
}

function setup() {
    const cnv = createCanvas(windowWidth, windowHeight);
    cnv.style("display", "block");
    pixelDensity(min(2, window.devicePixelRatio || 1));

    recycleBtn = createButton("♻ Recycle");
    recycleBtn.class("glass-btn recycle");
    recycleBtn.mousePressed(() => handleChoice("recycle"));

    landfillBtn = createButton("🗑 Landfill");
    landfillBtn.class("glass-btn landfill");
    landfillBtn.mousePressed(() => handleChoice("landfill"));

    applyResize();
}

function draw() {
    if (width !== lastCanvasW || height !== lastCanvasH) applyResize();
    t = millis() * 0.001;

    drawAtmosphere();
    drawFlowPaths();
    drawHeader();
    drawAnalytics();
    drawDestinations();
    drawWasteCard();

    updateDisplayMetrics();
    for (let i = wasteParticles.length - 1; i >= 0; i--) {
        wasteParticles[i].update();
        wasteParticles[i].show();
        if (wasteParticles[i].isFinished()) wasteParticles.splice(i, 1);
    }
    for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].update();
        waves[i].show();
        if (waves[i].finished()) waves.splice(i, 1);
    }
}

function windowResized() { applyResize(); }
