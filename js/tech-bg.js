(function () {
    'use strict';

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }

    const ICONS = {
        monitor:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="2" y="3" width="20" height="14" rx="2"/>' +
                '<path d="M8 21h8M12 17v4"/>' +
                '<path d="M6 8h6M6 11h10M6 14h4"/>' +
                '<circle cx="17.5" cy="8" r="1.2" fill="currentColor"/>' +
            '</svg>',
        laptop:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v10H4V5z"/>' +
                '<path d="M1.5 17h21l-1.6 3.2H3.1L1.5 17z"/>' +
                '<path d="M8 8.5l2.5 2L8 12.5M12.5 12.5H16"/>' +
            '</svg>',
        cpu:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="5" y="5" width="14" height="14" rx="2"/>' +
                '<rect x="9" y="9" width="6" height="6" rx="1"/>' +
                '<circle cx="12" cy="12" r="1.3" fill="currentColor"/>' +
                '<path d="M9 1.5V5M15 1.5V5M9 19v3.5M15 19v3.5M1.5 9H5M1.5 15H5M19 9h3.5M19 15h3.5"/>' +
            '</svg>',
        terminal:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="2.5" y="3.5" width="19" height="17" rx="2.5"/>' +
                '<path d="M6.5 9l3.5 3-3.5 3M12.5 15H17"/>' +
                '<line x1="2.5" y1="7" x2="21.5" y2="7" opacity="0.5"/>' +
            '</svg>',
        server:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="3" y="3" width="18" height="7" rx="1.5"/>' +
                '<rect x="3" y="14" width="18" height="7" rx="1.5"/>' +
                '<circle cx="7" cy="6.5" r="1" fill="currentColor"/>' +
                '<circle cx="7" cy="17.5" r="1" fill="currentColor"/>' +
                '<path d="M12 6.5h5M12 17.5h5M12 10v4"/>' +
            '</svg>',
        code:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
                '<polyline points="16.5 18 22 12 16.5 6"/>' +
                '<polyline points="7.5 6 2 12 7.5 18"/>' +
                '<line x1="14" y1="4" x2="10" y2="20"/>' +
            '</svg>'
    };

    const FLOATERS = [
        { type: 'laptop',   top: '10%', size: 58, dur: 28, delay: -3,  dir: 'right', opacity: 0.22 },
        { type: 'cpu',      top: '21%', size: 48, dur: 24, delay: -12, dir: 'left',  opacity: 0.20 },
        { type: 'monitor',  top: '35%', size: 64, dur: 33, delay: -19, dir: 'right', opacity: 0.19 },
        { type: 'terminal', top: '49%', size: 50, dur: 25, delay: -8,  dir: 'left',  opacity: 0.21 },
        { type: 'code',     top: '63%', size: 54, dur: 30, delay: -16, dir: 'right', opacity: 0.20 },
        { type: 'server',   top: '76%', size: 48, dur: 26, delay: -5,  dir: 'left',  opacity: 0.21 },
        { type: 'cpu',      top: '87%', size: 44, dur: 22, delay: -14, dir: 'right', opacity: 0.19 }
    ];

    function initNetworkCanvas(layer) {
        const canvas = document.createElement('canvas');
        canvas.className = 'tech-network-canvas';
        canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
        layer.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        const nodes = [];
        const mouse = { x: -9999, y: -9999 };

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const targetCount = Math.min(46, Math.max(22, Math.floor((width * height) / 36000)));
            while (nodes.length < targetCount) {
                nodes.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    vx: (Math.random() - 0.5) * 0.55,
                    vy: (Math.random() - 0.5) * 0.55,
                    r: 1.8 + Math.random() * 2.1,
                    pulse: Math.random() * Math.PI * 2
                });
            }
            if (nodes.length > targetCount) nodes.length = targetCount;
        }

        window.addEventListener('resize', resize);
        window.addEventListener('mousemove', function (e) {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        }, { passive: true });
        window.addEventListener('mouseleave', function () {
            mouse.x = -9999;
            mouse.y = -9999;
        });

        resize();

        function tick() {
            ctx.clearRect(0, 0, width, height);

            for (let i = 0; i < nodes.length; i++) {
                const n = nodes[i];
                n.x += n.vx;
                n.y += n.vy;
                n.pulse += 0.04;

                if (n.x < 0 || n.x > width) n.vx *= -1;
                if (n.y < 0 || n.y > height) n.vy *= -1;

                // Subtle interactive attraction near cursor
                const dxM = mouse.x - n.x;
                const dyM = mouse.y - n.y;
                const distM = Math.hypot(dxM, dyM);
                if (distM > 1 && distM < 160) {
                    n.x += (dxM / distM) * 0.25;
                    n.y += (dyM / distM) * 0.25;
                }
            }

            // Draw futuristic data-mesh links
            const linkDist = 155;
            for (let i = 0; i < nodes.length; i++) {
                const a = nodes[i];
                for (let j = i + 1; j < nodes.length; j++) {
                    const b = nodes[j];
                    const dist = Math.hypot(a.x - b.x, a.y - b.y);
                    if (dist < linkDist) {
                        const alpha = (1 - dist / linkDist) * 0.26;
                        ctx.strokeStyle = 'rgba(138, 16, 42, ' + alpha.toFixed(3) + ')';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.stroke();
                    }
                }

                // Connect nearby nodes to cursor for interactive HUD feel
                const distCursor = Math.hypot(a.x - mouse.x, a.y - mouse.y);
                if (distCursor < 180) {
                    const alphaC = (1 - distCursor / 180) * 0.35;
                    ctx.strokeStyle = 'rgba(190, 18, 60, ' + alphaC.toFixed(3) + ')';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(mouse.x, mouse.y);
                    ctx.stroke();
                }
            }

            // Draw glowing nodes
            for (let i = 0; i < nodes.length; i++) {
                const n = nodes[i];
                const glow = 0.35 + Math.sin(n.pulse) * 0.2;
                ctx.fillStyle = 'rgba(138, 16, 42, ' + glow.toFixed(3) + ')';
                ctx.beginPath();
                ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
                ctx.fill();
            }

            requestAnimationFrame(tick);
        }

        requestAnimationFrame(tick);
    }

    function mountBackdrop() {
        if (document.querySelector('.tech-backdrop')) return;

        const layer = document.createElement('div');
        layer.className = 'tech-backdrop no-print';
        layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0;';
        layer.setAttribute('aria-hidden', 'true');

        // 1. Cyber perspective grid
        const gridEl = document.createElement('div');
        gridEl.className = 'tech-grid-layer';
        gridEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
        layer.appendChild(gridEl);

        // 2. Interactive animated network mesh canvas
        initNetworkCanvas(layer);

        // 3. Brighter PCB circuit trace lines + HUD rings + fast glowing data pulses
        const circuitSvg = document.createElement('div');
        circuitSvg.className = 'tech-circuit-layer';
        circuitSvg.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
        circuitSvg.innerHTML =
            '<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none">' +
                '<g class="circuit-static">' +
                    '<path d="M-20 110 H260 L320 170 H620 L660 130 H820"/>' +
                    '<path d="M1460 190 H1140 L1080 250 H800"/>' +
                    '<path d="M-20 520 H180 L230 470 H420"/>' +
                    '<path d="M-20 740 H230 L290 680 H560"/>' +
                    '<path d="M1460 660 H1180 L1110 730 H860"/>' +
                    '<circle cx="820" cy="130" r="5"/>' +
                    '<circle cx="800" cy="250" r="5"/>' +
                    '<circle cx="420" cy="470" r="4"/>' +
                    '<circle cx="560" cy="680" r="5"/>' +
                    '<circle cx="860" cy="730" r="5"/>' +
                '</g>' +
                '<g class="circuit-pulse">' +
                    '<path d="M-20 110 H260 L320 170 H620 L660 130 H820" class="pulse-line p1"/>' +
                    '<path d="M1460 190 H1140 L1080 250 H800" class="pulse-line p2"/>' +
                    '<path d="M-20 520 H180 L230 470 H420" class="pulse-line p3"/>' +
                    '<path d="M-20 740 H230 L290 680 H560" class="pulse-line p4"/>' +
                    '<path d="M1460 660 H1180 L1110 730 H860" class="pulse-line p2"/>' +
                '</g>' +
                '<g class="hud-rings">' +
                    '<circle cx="1320" cy="140" r="78" class="hud-ring-outer"/>' +
                    '<circle cx="1320" cy="140" r="56" class="hud-ring-inner"/>' +
                    '<circle cx="120" cy="780" r="68" class="hud-ring-outer"/>' +
                    '<circle cx="120" cy="780" r="46" class="hud-ring-inner"/>' +
                '</g>' +
            '</svg>';
        layer.appendChild(circuitSvg);

        // 4. Clearly visible glowing floating computer hardware icons
        FLOATERS.forEach(item => {
            const el = document.createElement('div');
            el.className = 'tech-floater drift-' + item.dir;
            el.style.position = 'absolute';
            el.style.pointerEvents = 'none';
            el.style.top = item.top;
            el.style.width = item.size + 'px';
            el.style.height = item.size + 'px';
            el.style.opacity = String(item.opacity);
            el.style.animationDuration = item.dur + 's';
            el.style.animationDelay = item.delay + 's';
            el.innerHTML = ICONS[item.type];
            layer.appendChild(el);
        });

        document.body.insertBefore(layer, document.body.firstChild);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountBackdrop);
    } else {
        mountBackdrop();
    }
})();
