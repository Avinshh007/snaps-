import { useEffect, useRef } from 'react';
import './cinematic.css';

export function CinematicBackground() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = layer.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if (
      device.connection?.saveData ||
      (device.deviceMemory ?? 8) <= 2 ||
      (device.hardwareConcurrency || 8) <= 2
    )
      return;

    let scene: ReturnType<typeof import('./CameraAssemblyScene').mountCamera> | undefined;
    let canvas: HTMLCanvasElement | undefined;
    let loading = false,
      failed = false,
      disposed = false,
      frame = 0;
    let lastProgress = -1,
      lastWidth = 0,
      lastHeight = 0;
    function release() {
      canvas?.removeEventListener('webglcontextlost', fallback);
      scene?.dispose();
      canvas?.remove();
      canvas = undefined;
      scene = undefined;
      lastProgress = -1;
    }
    function fallback() {
      failed = true;
      element.classList.remove('cinematic-motion');
      release();
    }
    async function load() {
      loading = true;
      try {
        const { mountCamera } = await import('./CameraAssemblyScene');
        if (disposed || motion.matches || document.hidden) return;
        canvas = document.createElement('canvas');
        scene = mountCamera(canvas);
        canvas.addEventListener('webglcontextlost', fallback);
        element.append(canvas);
        schedule();
      } catch {
        fallback();
      } finally {
        loading = false;
      }
    }
    function draw() {
      frame = 0;
      if (disposed || document.hidden || motion.matches || failed) return;
      const range = document.documentElement.scrollHeight - innerHeight;
      const progress = Math.max(0, Math.min(1, range > 0 ? scrollY / range : 0));
      if (!scene) {
        if (!loading && progress > 0.065 && progress < 1) void load();
        return;
      }
      if (progress === lastProgress && innerWidth === lastWidth && innerHeight === lastHeight) return;
      lastProgress = progress;
      lastWidth = innerWidth;
      lastHeight = innerHeight;
      try {
        scene.paint(progress);
      } catch {
        fallback();
      }
    }
    function schedule() {
      if (!frame && !document.hidden && !motion.matches && !failed) frame = requestAnimationFrame(draw);
    }
    function sync() {
      element.classList.toggle('cinematic-motion', !motion.matches && !failed && !document.hidden);
      cancelAnimationFrame(frame);
      frame = 0;
      if (motion.matches) release();
      schedule();
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      release();
    };
  }, []);
  return (
    <div aria-hidden="true" className="cinematic-backdrop" ref={layer}>
      <i />
      <i />
    </div>
  );
}
