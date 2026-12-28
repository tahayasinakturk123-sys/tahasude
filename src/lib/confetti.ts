const PASTEL_COLORS = ['#F2BFD1', '#E593B0', '#CFC0F5', '#B09AE9', '#FDE2B8', '#B8E8D2', '#FFD6E5'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  shape: 'rect' | 'circle' | 'heart';
}

export function triggerConfetti(durationMs = 2400): void {
  if (typeof window === 'undefined') return;
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const originX = canvas.width * 0.5;
  const originY = canvas.height * 0.38;
  const particles: Particle[] = Array.from({ length: 85 }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 8;
    const shapes: Particle['shape'][] = ['rect', 'circle', 'heart'];
    return {
      x: originX + (Math.random() - 0.5) * 120,
      y: originY + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4.5,
      size: 5 + Math.random() * 6,
      color: PASTEL_COLORS[Math.floor(Math.random() * PASTEL_COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.2,
      shape: shapes[Math.floor(Math.random() * shapes.length)],
    };
  });

  const start = performance.now();

  const frame = (now: number) => {
    const elapsed = now - start;
    const progress = elapsed / durationMs;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.vx *= 0.99;
      p.rotation += p.vr;

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(progress, 1.8));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'heart') {
        const s = p.size * 0.55;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.3);
        ctx.bezierCurveTo(-s, -s * 0.4, -s * 0.5, -s * 1.2, 0, -s * 0.4);
        ctx.bezierCurveTo(s * 0.5, -s * 1.2, s, -s * 0.4, 0, s * 0.3);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      }
      ctx.restore();
    }

    if (elapsed < durationMs) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  };

  requestAnimationFrame(frame);
}

export function triggerFloatingHearts(originX?: number, originY?: number): void {
  if (typeof window === 'undefined') return;
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const startX = originX ?? canvas.width * 0.5;
  const startY = originY ?? canvas.height * 0.28;
  const heartColors = ['#F28FB3', '#E56D9B', '#B09AE9', '#F9B8CE', '#D6B8FA', '#FFB5C9'];

  const hearts = Array.from({ length: 18 }, (_, i) => ({
    x: startX + (Math.random() - 0.5) * 90,
    y: startY + (Math.random() - 0.5) * 20,
    vx: (Math.random() - 0.5) * 2.1,
    vy: -(1.8 + Math.random() * 2.8),
    swayAmp: 0.6 + Math.random() * 1.4,
    swayPhase: Math.random() * Math.PI * 2 + i * 0.3,
    size: 8 + Math.random() * 10,
    color: heartColors[i % heartColors.length],
  }));

  const durationMs = 2200;
  const t0 = performance.now();

  const draw = (now: number) => {
    const elapsed = now - t0;
    const progress = elapsed / durationMs;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const h of hearts) {
      h.x += h.vx + Math.sin(elapsed * 0.006 + h.swayPhase) * h.swayAmp;
      h.y += h.vy;

      const s = h.size * 0.55;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(progress, 1.5));
      ctx.translate(h.x, h.y);
      ctx.fillStyle = h.color;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(-s, -s * 0.4, -s * 0.5, -s * 1.2, 0, -s * 0.42);
      ctx.bezierCurveTo(s * 0.5, -s * 1.2, s, -s * 0.4, 0, s * 0.35);
      ctx.fill();
      ctx.restore();
    }

    if (elapsed < durationMs) {
      requestAnimationFrame(draw);
    } else {
      canvas.remove();
    }
  };

  requestAnimationFrame(draw);
}

export function triggerSparkleBurst(originX?: number, originY?: number): void {
  if (typeof window === 'undefined') return;
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const startX = originX ?? canvas.width * 0.5;
  const startY = originY ?? canvas.height * 0.4;
  const colors = ['#F2BFD1', '#CFC0F5', '#FDE2B8', '#FFFFFF', '#E593B0', '#B09AE9'];

  const sparks = Array.from({ length: 14 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
    const speed = 1.6 + Math.random() * 2.8;
    return {
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 4 + Math.random() * 5,
      color: colors[i % colors.length],
      rotation: Math.random() * Math.PI,
      star: i % 2 === 0,
    };
  });

  const durationMs = 950;
  const t0 = performance.now();

  const draw = (now: number) => {
    const elapsed = now - t0;
    const progress = elapsed / durationMs;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const s of sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.96;
      s.vy *= 0.96;
      s.rotation += 0.06;
      const scale = Math.max(0, 1 - progress * 0.85);

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.pow(progress, 1.4));
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rotation);
      ctx.fillStyle = s.color;

      if (s.star) {
        const r = s.size * scale;
        ctx.beginPath();
        for (let k = 0; k < 4; k += 1) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.32), Math.sin(a + Math.PI / 4) * (r * 0.32));
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, s.size * 0.42 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (elapsed < durationMs) {
      requestAnimationFrame(draw);
    } else {
      canvas.remove();
    }
  };

  requestAnimationFrame(draw);
}
