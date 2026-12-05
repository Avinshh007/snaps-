import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCamera } from './CameraModel';

export function mountCamera(canvas: HTMLCanvasElement) {
  const compact = innerWidth < 900;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !compact,
    powerPreference: 'low-power',
  });
  const scene = new T.Scene();
  const view = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  view.position.z = 20;
  let model: ReturnType<typeof createCamera> | undefined;
  let environment: T.WebGLRenderTarget | undefined;
  function dispose() {
    model?.dispose();
    environment?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  try {
    renderer.setClearColor(0, 0);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    const studio = new RoomEnvironment();
    const pmrem = new T.PMREMGenerator(renderer);
    try {
      environment = pmrem.fromScene(studio, 0, 0.1, 100, { size: compact ? 32 : 64 });
    } finally {
      studio.dispose();
      pmrem.dispose();
    }
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.78;
    const key = new T.DirectionalLight(0xfff5e8, 2.3);
    key.position.set(-3, 5, 6);
    const orangeRim = new T.DirectionalLight(0xff5a12, 3.3);
    orangeRim.position.set(-4, 1, -2);
    const goldRim = new T.DirectionalLight(0xffc22e, 3.5);
    goldRim.position.set(4, 2, -2);
    scene.add(key, orangeRim, goldRim);
    model = createCamera(compact);
    scene.add(model.root);
    let width = 0,
      height = 0;
    return {
      dispose,
      paint(p: number) {
        if (width !== innerWidth || height !== innerHeight) {
          width = innerWidth;
          height = innerHeight;
          renderer.setPixelRatio(Math.min(devicePixelRatio, width < 650 ? 0.8 : width < 900 ? 1 : 1.45));
          renderer.setSize(width, height, false);
          view.top = 4;
          view.bottom = -4;
          view.right = (4 * width) / height;
          view.left = -view.right;
          view.updateProjectionMatrix();
        }
        const reveal = T.MathUtils.smoothstep(p, 0.1, 0.25) * (1 - T.MathUtils.smoothstep(p, 0.95, 1));
        canvas.style.opacity = String(reveal);
        if (!reveal) return;
        model!.update(p);
        const half = view.right;
        const size = Math.min(width < 900 ? 0.78 : 1.08, half * 0.25);
        model!.root.scale.setScalar(size);
        model!.root.position.set(
          half * (0.59 + 0.05 * Math.sin(p * Math.PI * 2)),
          0.68 + 0.45 * Math.cos(p * Math.PI * 2),
          0,
        );
        renderer.render(scene, view);
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
