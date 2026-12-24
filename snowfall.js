(() => {
    const panel = document.querySelector(".panel");
    const canvas = panel?.querySelector(".v3-snowfall");
    const context = canvas?.getContext("2d");
    if (!panel || !canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let flakes = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let previousTime = 0;
    let snowDepth = new Float32Array(0);
    let segmentWidth = 12;

    function createFlake(randomY = true) {
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : -8,
            radius: 1.2 + Math.random() * 2.8,
            speed: 24 + Math.random() * 42,
            drift: (Math.random() - 0.5) * 22,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.32 + Math.random() * 0.5
        };
    }

    function resize() {
        const bounds = panel.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        width = Math.max(1, bounds.width);
        height = Math.max(1, bounds.height);
        const previousDepth = snowDepth;
        const previousSegmentWidth = segmentWidth;
        segmentWidth = 12;
        snowDepth = new Float32Array(Math.ceil(width / segmentWidth));
        if (previousDepth.length) {
            for (let i = 0; i < snowDepth.length; i += 1) {
                const x = Math.min(previousDepth.length - 1, Math.floor((i * segmentWidth / width) * previousDepth.length));
                snowDepth[i] = previousDepth[x] || 0;
            }
            if (!previousSegmentWidth) snowDepth.fill(0);
        }
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        const count = Math.max(110, Math.min(250, Math.round(width / 7)));
        flakes = Array.from({ length: count }, () => createFlake());
        draw(0, 0);
    }

    function draw(time, delta) {
        context.clearRect(0, 0, width, height);
        for (const flake of flakes) {
            if (!reducedMotion.matches) {
                flake.y += flake.speed * delta;
                flake.x += (flake.drift + Math.sin(time / 900 + flake.phase) * 8) * delta;
                const segment = Math.max(0, Math.min(snowDepth.length - 1, Math.floor(flake.x / segmentWidth)));
                const moundTop = height - snowDepth[segment];
                if (flake.y + flake.radius >= moundTop) {
                    snowDepth[segment] = Math.min(62, snowDepth[segment] + 0.45 + flake.radius * 0.22);
                    Object.assign(flake, createFlake(false));
                }
                if (flake.x < -8) flake.x = width + 8;
                if (flake.x > width + 8) flake.x = -8;
            }
            context.globalAlpha = flake.alpha;
            context.fillStyle = "#eaf8ff";
            context.beginPath();
            context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
            context.fill();
        }

        drawSnowLayers();
        context.globalAlpha = 1;
    }

    function drawSnowLayers() {
        if (!snowDepth.length) return;
        const layers = [
            { scale: 0.48, color: "rgba(135, 194, 226, .62)", offset: 0 },
            { scale: 0.72, color: "rgba(207, 237, 252, .86)", offset: 1.5 },
            { scale: 1, color: "rgba(247, 253, 255, .97)", offset: 3 }
        ];
        layers.forEach(layer => {
            context.beginPath();
            context.moveTo(0, height);
            for (let i = 0; i < snowDepth.length; i += 1) {
                const x = i * segmentWidth;
                const y = height - snowDepth[i] * layer.scale - layer.offset;
                context.lineTo(x, y);
            }
            context.lineTo(width, height - snowDepth[snowDepth.length - 1] * layer.scale - layer.offset);
            context.lineTo(width, height);
            context.closePath();
            context.fillStyle = layer.color;
            context.fill();
        });
    }

    function animate(time) {
        if (document.hidden) {
            frame = 0;
            previousTime = 0;
            return;
        }
        const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
        previousTime = time;
        draw(time, delta);
        frame = requestAnimationFrame(animate);
    }

    function start() {
        if (!frame && !document.hidden) frame = requestAnimationFrame(animate);
    }

    document.addEventListener("visibilitychange", start);
    window.addEventListener("resize", resize, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(panel);
    reducedMotion.addEventListener?.("change", () => draw(0, 0));
    resize();
    start();
})();
