import { useEffect, useRef, useState } from 'react';

export const PIPELINE_STAGES = [
  { label: 'Saved', theta: 0.35, phi: 0.48, ring: 0, company: 'Richpanel', role: 'SWE Intern' },
  { label: 'Applied', theta: 1.48, phi: -0.22, ring: 1, company: 'Postman', role: 'Platform Intern' },
  { label: 'OA', theta: 2.55, phi: 0.32, ring: 0, company: 'Razorpay', role: 'Backend Intern' },
  { label: 'Phone', theta: 3.68, phi: -0.38, ring: 2, company: 'Zepto', role: 'Frontend Intern' },
  { label: 'Onsite', theta: 4.82, phi: 0.24, ring: 1, company: 'Groww', role: 'Product Intern' },
  { label: 'Offer', theta: 5.78, phi: -0.08, ring: 0, company: 'BrowserStack', role: 'Full-Stack Intern' },
];

const RING_TILTS = [
  { rx: 0.4, rz: -0.18, radiusMul: 1.04, dashed: false, accent: true },
  { rx: -0.66, rz: 0.34, radiusMul: 1.24, dashed: true, accent: false },
  { rx: 0.92, rz: 0.48, radiusMul: 0.84, dashed: false, accent: false },
];

function rotatePoint(x, y, z, rx, ry, rz = 0) {
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;

  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  if (!rz) return { x: x1, y: y2, z: z2 };

  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  return {
    x: x1 * cosZ - y2 * sinZ,
    y: x1 * sinZ + y2 * cosZ,
    z: z2,
  };
}

function projectPoint(p, cx, cy, fov) {
  const dist = fov + p.z;
  const scale = fov / Math.max(dist, 40);
  return {
    x: cx + p.x * scale,
    y: cy + p.y * scale,
    scale,
    z: p.z,
  };
}

/**
 * Interactive 3D perspective orbital radar & internship pipeline stage telemetry scene.
 * Supports drag-to-orbit inertia, pointer tilt parallax, floor grid depth,
 * and stage targeting via `selectedStage` / `onSelectStage`.
 */
export default function RadarScene3D({
  variant = 'hero',
  className = '',
  showReadout = true,
  interactiveStages = false,
  selectedStage,
  onSelectStage,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [internalStage, setInternalStage] = useState('Offer');
  const [reducedMotion, setReducedMotion] = useState(false);

  const activeStage = selectedStage ?? internalStage;
  const activeStageRef = useRef(activeStage);
  activeStageRef.current = activeStage;

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(Boolean(mq?.matches));
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let rafId = 0;

    // Geodesic Fibonacci point sphere
    const dotPoints = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const count = variant === 'hero' ? 168 : 110;
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      dotPoints.push({
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        accent: i % 9 === 0,
      });
    }

    // Telemetry packets flowing along orbital rings
    const packets = [
      { ring: 0, offset: 0.0, speed: 0.9 },
      { ring: 0, offset: 3.1, speed: 0.9 },
      { ring: 1, offset: 1.2, speed: -0.65 },
      { ring: 2, offset: 2.3, speed: 1.15 },
    ];

    const drag = {
      isDown: false,
      lastX: 0,
      lastY: 0,
      offsetX: 0.14,
      offsetY: -0.25,
      velX: 0,
      velY: 0,
      hoverX: 0,
      hoverY: 0,
    };

    let spin = 0.55;
    let lastTime = performance.now();
    let stageTick = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(240, rect.width);
      height = Math.max(240, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handlePointerDown = (e) => {
      if (e.target !== canvas) return;
      drag.isDown = true;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      drag.hoverY = nx * 0.36;
      drag.hoverX = ny * 0.22;

      if (drag.isDown) {
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.velY = dx * 0.0065;
        drag.velX = dy * 0.0055;
        drag.offsetY += drag.velY;
        drag.offsetX = Math.max(-0.85, Math.min(0.85, drag.offsetX + drag.velX));
      }
    };

    const handlePointerUp = () => {
      drag.isDown = false;
    };

    const handlePointerLeave = () => {
      drag.isDown = false;
      drag.hoverX = 0;
      drag.hoverY = 0;
    };

    const drawScene = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!reducedMotion) {
        spin += dt * 0.26;
        if (!drag.isDown) {
          drag.offsetY += drag.velY;
          drag.offsetX = Math.max(-0.85, Math.min(0.85, drag.offsetX + drag.velX));
          drag.velX *= 0.93;
          drag.velY *= 0.93;
        }
        if (!selectedStage) {
          stageTick += dt;
          if (stageTick > 2.6) {
            stageTick = 0;
            setInternalStage((prev) => {
              const idx = PIPELINE_STAGES.findIndex((n) => n.label === prev);
              return PIPELINE_STAGES[(idx + 1) % PIPELINE_STAGES.length].label;
            });
          }
        }
      }

      const cx = width * 0.5;
      const cy = height * (interactiveStages ? 0.46 : 0.49);
      const baseRadius = Math.min(width, height) * (variant === 'hero' ? 0.29 : 0.29);
      const fov = Math.min(width, height) * 1.45;
      const camRx = 0.2 + drag.offsetX + drag.hoverX * 0.45;
      const camRy = spin + drag.offsetY + drag.hoverY * 0.55;

      ctx.clearRect(0, 0, width, height);

      // Core radial bloom in pale lime
      const bgGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.05, cx, cy, baseRadius * 1.65);
      bgGrad.addColorStop(0, 'rgba(218, 250, 156, 0.12)');
      bgGrad.addColorStop(0.5, 'rgba(218, 250, 156, 0.03)');
      bgGrad.addColorStop(1, 'rgba(15, 15, 15, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 3D receding spatial grid floor underneath sphere
      const floorY = baseRadius * 1.18;
      const floorSpan = baseRadius * 2.1;
      const gridLines = 7;
      ctx.save();
      for (let i = -gridLines; i <= gridLines; i++) {
        const t = i / gridLines;
        const pos = t * floorSpan;
        const p1 = projectPoint(rotatePoint(pos, floorY, -floorSpan, 0.16, camRy * 0.18), cx, cy, fov);
        const p2 = projectPoint(rotatePoint(pos, floorY, floorSpan, 0.16, camRy * 0.18), cx, cy, fov);
        const alpha = (1 - Math.abs(t) * 0.72) * 0.075;
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        const h1 = projectPoint(rotatePoint(-floorSpan, floorY, pos, 0.16, camRy * 0.18), cx, cy, fov);
        const h2 = projectPoint(rotatePoint(floorSpan, floorY, pos, 0.16, camRy * 0.18), cx, cy, fov);
        ctx.beginPath();
        ctx.moveTo(h1.x, h1.y);
        ctx.lineTo(h2.x, h2.y);
        ctx.stroke();
      }
      ctx.restore();

      // Inner translucent pulse core sphere
      const corePulse = reducedMotion ? 1 : 0.94 + Math.sin(now * 0.0022) * 0.06;
      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseRadius * 0.42 * corePulse);
      coreGrad.addColorStop(0, 'rgba(218, 250, 156, 0.22)');
      coreGrad.addColorStop(0.6, 'rgba(218, 250, 156, 0.05)');
      coreGrad.addColorStop(1, 'rgba(218, 250, 156, 0)');
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.42 * corePulse, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      // 3D wireframe latitude & longitude lines on sphere
      const meridians = 10;
      const parallels = 6;
      const steps = 44;

      for (let m = 0; m < meridians; m++) {
        const lon = (m / meridians) * Math.PI;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const lat = (s / steps) * Math.PI * 2;
          const rp = rotatePoint(
            Math.cos(lat) * Math.cos(lon) * baseRadius,
            Math.sin(lat) * baseRadius,
            Math.cos(lat) * Math.sin(lon) * baseRadius,
            camRx,
            camRy
          );
          const pp = projectPoint(rp, cx, cy, fov);
          if (s === 0) ctx.moveTo(pp.x, pp.y);
          else ctx.lineTo(pp.x, pp.y);
        }
        ctx.strokeStyle = m % 2 === 0 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.035)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      for (let p = 1; p < parallels; p++) {
        const lat = (p / parallels - 0.5) * Math.PI * 0.86;
        const rLat = Math.cos(lat) * baseRadius;
        const yLat = Math.sin(lat) * baseRadius;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const lon = (s / steps) * Math.PI * 2;
          const rp = rotatePoint(Math.cos(lon) * rLat, yLat, Math.sin(lon) * rLat, camRx, camRy);
          const pp = projectPoint(rp, cx, cy, fov);
          if (s === 0) ctx.moveTo(pp.x, pp.y);
          else ctx.lineTo(pp.x, pp.y);
        }
        ctx.strokeStyle = p === Math.floor(parallels / 2)
          ? 'rgba(218, 250, 156, 0.24)'
          : 'rgba(255, 255, 255, 0.055)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Depth-sorted geodesic dot cloud
      const projectedDots = dotPoints
        .map((pt) => {
          const rp = rotatePoint(
            pt.x * baseRadius,
            pt.y * baseRadius,
            pt.z * baseRadius,
            camRx,
            camRy
          );
          const pp = projectPoint(rp, cx, cy, fov);
          return { ...pp, accent: pt.accent };
        })
        .sort((a, b) => b.z - a.z);

      for (const dot of projectedDots) {
        const depthAlpha = Math.max(0.12, Math.min(0.95, 0.54 - dot.z / (baseRadius * 2)));
        const r = (dot.accent ? 2.4 : 1.35) * dot.scale;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, r, 0, Math.PI * 2);
        ctx.fillStyle = dot.accent
          ? `rgba(218, 250, 156, ${Math.min(1, depthAlpha + 0.16)})`
          : `rgba(255, 255, 255, ${depthAlpha * 0.65})`;
        ctx.fill();
      }

      // 3D tilted orbital rings + radar sweep pulse
      RING_TILTS.forEach((ring, idx) => {
        const rRing = baseRadius * ring.radiusMul;
        const segments = 72;
        ctx.save();
        if (ring.dashed) ctx.setLineDash([4, 6]);
        ctx.beginPath();
        for (let s = 0; s <= segments; s++) {
          const a = (s / segments) * Math.PI * 2;
          const local = rotatePoint(Math.cos(a) * rRing, 0, Math.sin(a) * rRing, ring.rx, 0, ring.rz);
          const rp = rotatePoint(local.x, local.y, local.z, camRx * 0.78, camRy * (idx === 1 ? -0.58 : 0.85));
          const pp = projectPoint(rp, cx, cy, fov);
          if (s === 0) ctx.moveTo(pp.x, pp.y);
          else ctx.lineTo(pp.x, pp.y);
        }
        ctx.strokeStyle = ring.accent
          ? 'rgba(218, 250, 156, 0.45)'
          : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = ring.accent ? 1.5 : 1;
        ctx.stroke();
        ctx.restore();

        if (idx === 0) {
          const sweepSpan = 0.9;
          const headAngle = spin * 2.15;
          ctx.beginPath();
          for (let s = 0; s <= 18; s++) {
            const a = headAngle - (1 - s / 18) * sweepSpan;
            const local = rotatePoint(Math.cos(a) * rRing, 0, Math.sin(a) * rRing, ring.rx, 0, ring.rz);
            const rp = rotatePoint(local.x, local.y, local.z, camRx * 0.78, camRy * 0.85);
            const pp = projectPoint(rp, cx, cy, fov);
            if (s === 0) ctx.moveTo(pp.x, pp.y);
            else ctx.lineTo(pp.x, pp.y);
          }
          ctx.strokeStyle = '#dafa9c';
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
      });

      // Moving orbital telemetry packets
      packets.forEach((pkt) => {
        const ring = RING_TILTS[pkt.ring];
        const rPkt = baseRadius * ring.radiusMul;
        const angle = pkt.offset + (reducedMotion ? 0 : spin * pkt.speed * 1.8);
        const local = rotatePoint(Math.cos(angle) * rPkt, 0, Math.sin(angle) * rPkt, ring.rx, 0, ring.rz);
        const rp = rotatePoint(local.x, local.y, local.z, camRx * 0.78, camRy * (pkt.ring === 1 ? -0.58 : 0.85));
        const pp = projectPoint(rp, cx, cy, fov);
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 2.2 * pp.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#dafa9c';
        ctx.fill();
      });

      // Stage constellation nodes in 3D space
      const currentTarget = activeStageRef.current;
      const stageNodesProjected = PIPELINE_STAGES.map((node) => {
        const ring = RING_TILTS[node.ring];
        const rNode = baseRadius * ring.radiusMul;
        const a = node.theta + (reducedMotion ? 0 : spin * 0.42);
        const local = rotatePoint(
          Math.cos(a) * rNode,
          Math.sin(node.phi) * baseRadius * 0.08,
          Math.sin(a) * rNode,
          ring.rx,
          0,
          ring.rz
        );
        const rp = rotatePoint(local.x, local.y, local.z, camRx * 0.78, camRy * (node.ring === 1 ? -0.58 : 0.85));
        const pp = projectPoint(rp, cx, cy, fov);
        return { ...pp, label: node.label, isSelected: node.label === currentTarget };
      }).sort((a, b) => b.z - a.z);

      // Targeting vector line from core to active stage node
      const selectedNode = stageNodesProjected.find((n) => n.isSelected);
      if (selectedNode) {
        ctx.save();
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(selectedNode.x, selectedNode.y);
        ctx.strokeStyle = 'rgba(218, 250, 156, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // Stage constellation links
      ctx.beginPath();
      stageNodesProjected.forEach((node, i) => {
        if (i === 0) ctx.moveTo(node.x, node.y);
        else ctx.lineTo(node.x, node.y);
      });
      ctx.strokeStyle = 'rgba(218, 250, 156, 0.15)';
      ctx.lineWidth = 1;
      ctx.stroke();

      for (const node of stageNodesProjected) {
        const inFront = node.z < baseRadius * 0.25;
        const alpha = node.isSelected ? 1 : inFront ? 0.92 : 0.44;

        if (node.isSelected || inFront) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, (node.isSelected ? 14 : 9) * node.scale, 0, Math.PI * 2);
          ctx.fillStyle = node.isSelected
            ? 'rgba(218, 250, 156, 0.24)'
            : `rgba(255, 255, 255, ${0.07 * alpha})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(node.x, node.y, (node.isSelected ? 5.2 : 3.4) * node.scale, 0, Math.PI * 2);
        ctx.fillStyle = node.isSelected || inFront ? `rgba(218, 250, 156, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
        ctx.fill();

        if (node.isSelected || node.z < baseRadius * 0.14) {
          ctx.font = '500 11px "JetBrains Mono", monospace';
          const textW = ctx.measureText(node.label).width;
          const lx = node.x + 11;
          const ly = node.y - 10;

          ctx.fillStyle = 'rgba(15, 15, 15, 0.9)';
          ctx.strokeStyle = node.isSelected ? 'rgba(218, 250, 156, 0.65)' : 'rgba(255, 255, 255, 0.15)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(lx, ly, textW + 14, 20, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = node.isSelected ? '#dafa9c' : '#e5e5e5';
          ctx.fillText(node.label, lx + 7, ly + 13.5);
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawScene);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    canvas.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    container.addEventListener('pointerleave', handlePointerLeave);

    if (reducedMotion) {
      drawScene(performance.now());
    } else {
      rafId = requestAnimationFrame(drawScene);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      container.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [variant, reducedMotion, interactiveStages, selectedStage]);

  const currentStageMeta =
    PIPELINE_STAGES.find((s) => s.label === activeStage) || PIPELINE_STAGES[0];

  const chooseStage = (stageLabel) => {
    setInternalStage(stageLabel);
    onSelectStage?.(stageLabel);
  };

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-[20px] border border-white/[0.1] bg-[#141414] select-none ${className}`}
      aria-label="Interactive 3D internship pipeline orbital radar"
    >
      {/* Top corner telemetry readout */}
      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex items-center justify-between text-[12px] text-[#9a9a9a] font-mono">
        <span className="inline-flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#dafa9c]" />
          <span className="text-[#d4d4d4]">3D Pipeline Radar</span>
        </span>
        <span>Drag to orbit</span>
      </div>

      <canvas ref={canvasRef} className="block w-full h-full cursor-grab active:cursor-grabbing" />

      {showReadout && (
        <div className="absolute inset-x-4 bottom-4 z-10 rounded-[12px] border border-white/[0.1] bg-[#0f0f0f]/90 p-3 backdrop-blur-md">
          {interactiveStages ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-[#9a9a9a]">Target node</span>
                  <span className="font-medium text-[#dafa9c]">{currentStageMeta.label}</span>
                  <span className="text-[#525252]">·</span>
                  <span className="text-white">{currentStageMeta.company}</span>
                  <span className="hidden sm:inline text-[#9a9a9a]">({currentStageMeta.role})</span>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {PIPELINE_STAGES.map((stage) => {
                  const active = stage.label === activeStage;
                  return (
                    <button
                      key={stage.label}
                      type="button"
                      onClick={() => chooseStage(stage.label)}
                      className={`h-7 rounded-[6px] font-mono text-[11px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#dafa9c] text-[#0f0f0f] font-semibold'
                          : 'bg-[#1a1a1a] text-[#9a9a9a] hover:text-white border border-white/[0.06]'
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[12px] text-[#9a9a9a]">Active stage</span>
                <span className="font-mono text-[12px] font-medium text-[#dafa9c]">{activeStage}</span>
              </div>
              <span className="font-mono text-[12px] text-[#9a9a9a]">Drag or move pointer</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
