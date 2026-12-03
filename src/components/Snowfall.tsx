import { useEffect, useRef } from 'react';

export function Snowfall({ on }: { on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!on || !canvas || !ctx) return;

    let w = 0;
    let h = 0;
    let raf = 0;
    let flakes: { x: number; y: number; r: number; vy: number; sway: number; ph: number; a: number }[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(140, Math.round((w * h) / 11000));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 2.4,
        vy: 0.25 + Math.random() * 0.9,
        sway: 0.2 + Math.random() * 0.6,
        ph: Math.random() * Math.PI * 2,
        a: 0.35 + Math.random() * 0.55,
      }));
    };

    const tick = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      // 흰 지도·밝은 패널 위에서도 보이도록 살짝 푸른 눈
      ctx.fillStyle = '#9fc3e6';
      for (const f of flakes) {
        f.y += f.vy;
        f.x += Math.sin(t / 1400 + f.ph) * f.sway;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = Math.random() * w;
        }
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };

    resize();
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      ctx.clearRect(0, 0, w, h);
    };
  }, [on]);

  return <canvas ref={ref} className="snow" aria-hidden="true" />;
}
