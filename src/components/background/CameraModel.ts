import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type XYZ = [number, number, number];
const smooth = T.MathUtils.smoothstep;

// All dimensions share one optical axis (+Z). The lens carriage transports
// the seated optics together for the final bayonet turn.
export function createCamera(compact: boolean) {
  const root = new T.Group();
  const carriage = new T.Group();
  root.add(carriage);
  const segments = compact ? 40 : 72;
  const parts: {
    node: T.Group;
    home: T.Vector3;
    offset: T.Vector3;
    tilt: XYZ;
    start: number;
    end: number;
  }[] = [];
  const geometries = new Set<T.BufferGeometry>();
  const materials: T.Material[] = [];
  const textures: T.Texture[] = [];

  function finish(color: number, metalness: number, roughness: number) {
    const m = new T.MeshStandardMaterial({ color, metalness, roughness });
    materials.push(m);
    return m;
  }
  const enamel = finish(0x181716, 0.72, 0.34);
  const alloy = finish(0x51483d, 0.86, 0.3);
  const chrome = finish(0xc2b8a5, 0.93, 0.22);
  const rubber = finish(0x282726, 0.06, 0.82);
  const black = finish(0x101114, 0.34, 0.46);
  const brass = finish(0xd29b35, 0.81, 0.32);
  const board = finish(0x342417, 0.39, 0.5);
  const coating = new T.MeshPhysicalMaterial({
    color: 0x4a3020,
    metalness: 0.74,
    roughness: 0.085,
    clearcoat: 1,
    iridescence: 0.8,
    iridescenceIOR: 1.4,
  });
  materials.push(coating);

  const grain = new Uint8Array(64 * 64 * 4);
  let seed = 12;
  for (let i = 0; i < grain.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain.fill(seed >>> 24, i, i + 3);
    grain[i + 3] = 255;
  }
  const bump = new T.DataTexture(grain, 64, 64);
  bump.wrapS = bump.wrapT = T.RepeatWrapping;
  bump.repeat.set(5, 5);
  bump.magFilter = T.LinearFilter;
  bump.needsUpdate = true;
  rubber.bumpMap = bump;
  rubber.bumpScale = 0.022;
  textures.push(bump);

  function part(name: string, home: XYZ, offset: XYZ, tilt: XYZ, start: number, end: number, parent = root) {
    const node = new T.Group();
    node.name = name;
    parent.add(node);
    parts.push({ node, home: new T.Vector3(...home), offset: new T.Vector3(...offset), tilt, start, end });
    return node;
  }
  function mesh(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
    geometries.add(geometry);
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function box(p: T.Group, w: number, h: number, d: number, m: T.Material, x = 0, y = 0, z = 0, r = 0.045) {
    return mesh(p, new RoundedBoxGeometry(w, h, d, compact ? 1 : 2, r), m, x, y, z);
  }
  // A revolved cross section gives each collar a hollow bore and bevels.
  function turn(p: T.Group, profile: number[][], m: T.Material, x = 0, y = 0, z = 0) {
    const geo = new T.LatheGeometry(
      profile.map(([radius, depth]) => new T.Vector2(radius, depth)),
      segments,
    );
    geo.rotateX(Math.PI / 2);
    return mesh(p, geo, m, x, y, z);
  }
  function collar(p: T.Group, outer: number, inner: number, depth: number, m: T.Material, z = 0) {
    return turn(
      p,
      [
        [inner, 0],
        [outer - 0.016, 0],
        [outer, 0.018],
        [outer, depth - 0.018],
        [outer - 0.016, depth],
        [inner, depth],
        [inner, 0],
      ],
      m,
      0,
      0,
      z,
    );
  }
  function shell(p: T.Group, depth: number, m: T.Material) {
    const s = new T.Shape();
    s.moveTo(-1.84, -0.88);
    s.lineTo(1.45, -0.88);
    s.quadraticCurveTo(1.58, -0.88, 1.58, -0.73);
    s.lineTo(1.58, 0.61);
    s.quadraticCurveTo(1.58, 0.77, 1.43, 0.79);
    s.lineTo(0.64, 0.79);
    s.lineTo(0.46, 1.08);
    s.lineTo(-0.41, 1.08);
    s.lineTo(-0.63, 0.82);
    s.lineTo(-1.67, 0.82);
    s.quadraticCurveTo(-1.91, 0.82, -1.91, 0.56);
    s.lineTo(-1.91, -0.73);
    s.closePath();
    const bore = new T.Path();
    bore.absarc(0, 0, 0.64, 0, 2 * Math.PI, true);
    s.holes.push(bore);
    mesh(
      p,
      new T.ExtrudeGeometry(s, {
        depth,
        bevelThickness: 0.035,
        bevelSize: 0.035,
        bevelSegments: 2,
        curveSegments: segments / 4,
      }),
      m,
    );
  }
  shell(
    part('Magnesium chassis', [0, 0, -0.35], [-1, 0.38, -0.7], [0.12, -0.3, 0.08], 0.25, 0.36),
    0.55,
    enamel,
  );
  const plate = part('Front plate', [0, 0, 0.23], [0.72, -0.68, 0.94], [-0.14, 0.36, 0.12], 0.29, 0.4);
  shell(plate, 0.09, alloy);
  turn(
    plate,
    [
      [0, 0],
      [0.085, 0],
      [0.085, 0.03],
      [0.065, 0.045],
      [0, 0.045],
    ],
    black,
    1.29,
    0.54,
    0.12,
  );
  turn(
    plate,
    [
      [0, 0],
      [0.12, 0],
      [0.11, 0.065],
      [0, 0.07],
    ],
    alloy,
    0.99,
    -0.37,
    0.12,
  );
  for (let i = 0; i < 5; i++)
    mesh(plate, new T.CircleGeometry(0.021, 8), black, 0.86 + i * 0.064, 0.58, 0.132);
  const rear = part(
    'Rear plate and display',
    [0, 0, -0.45],
    [-1.1, 0.83, -1.6],
    [-0.2, -0.36, -0.08],
    0.27,
    0.39,
  );
  shell(rear, 0.07, black);
  box(rear, 2.36, 1.45, 0.08, black, -0.12, -0.03, -0.04);
  box(rear, 2.16, 1.24, 0.035, coating, -0.12, -0.03, -0.095);
  const grip = part(
    'Leatherette grip',
    [-1.48, -0.06, 0.23],
    [-1.4, -0.62, 0.3],
    [0.28, -0.44, -0.18],
    0.3,
    0.4,
  );
  box(grip, 0.88, 1.72, 1.05, rubber, 0, 0, 0, 0.23);
  box(grip, 0.76, 0.27, 0.9, enamel, 0, 0.72, 0.01, 0.12);
  turn(
    grip,
    [
      [0, 0],
      [0.21, 0],
      [0.19, 0.08],
      [0.14, 0.11],
      [0, 0.11],
    ],
    chrome,
    -0.04,
    0.84,
    0.17,
  ).rotation.x = -1.25;

  const pcb = part('Logic board', [0, 0, -0.26], [-0.85, 1.4, -0.7], [0.2, -0.46, 0.16], 0.4, 0.49);
  box(pcb, 1.44, 1.05, 0.06, board);
  for (let i = 0; i < 8; i++) {
    const x = ((i % 4) - 1.5) * 0.32,
      y = i < 4 ? -0.25 : 0.25;
    mesh(pcb, new T.BoxGeometry(0.22, 0.16, 0.05), black, x, y, 0.05);
    mesh(pcb, new T.BoxGeometry(0.18, 0.023, 0.01), brass, x, y + 0.13, 0.037);
  }
  const sensor = part('Image sensor', [0, 0, -0.07], [0.52, -1.25, 1.35], [0.2, 0.45, -0.12], 0.42, 0.51);
  box(sensor, 1.13, 0.84, 0.075, chrome);
  box(sensor, 0.95, 0.65, 0.03, coating, 0, 0, 0.055);
  const shutter = part(
    'Focal plane shutter',
    [0, 0, 0.06],
    [-0.47, 0.96, 1.65],
    [-0.25, 0.21, 0.21],
    0.45,
    0.53,
  );
  for (let i = 0; i < 5; i++)
    box(shutter, 0.99, 0.15, 0.023, i % 2 ? enamel : black, 0, (i - 2) * 0.135, i * 0.012, 0.009);
  const mount = part('Steel bayonet', [0, 0, 0.35], [0.43, -0.42, 1.95], [0.25, -0.36, 0.45], 0.46, 0.55);
  collar(mount, 0.86, 0.61, 0.095, chrome);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    turn(
      mount,
      [
        [0, 0],
        [0.034, 0],
        [0.034, 0.012],
        [0, 0.012],
      ],
      black,
      0.755 * Math.cos(a),
      0.755 * Math.sin(a),
      0.095,
    );
  }
  const barrel = part(
    'Lens barrel',
    [0, 0, 0],
    [0.48, 0.27, 0.58],
    [0.19, -0.25, 0.32],
    0.55,
    0.66,
    carriage,
  );
  turn(
    barrel,
    [
      [0.59, 0],
      [0.72, 0],
      [0.74, 0.15],
      [0.85, 0.26],
      [0.86, 0.85],
      [0.89, 0.9],
      [0.89, 1.15],
      [0.84, 1.19],
      [0.73, 1.19],
      [0.69, 0.8],
      [0.59, 0],
    ],
    enamel,
  );
  collar(barrel, 0.867, 0.84, 0.085, alloy, 0.32);
  // Machined fluting is one periodic surface, avoiding a draw call per ridge.
  function fluted(radius: number, depth: number, count: number) {
    const geo = new T.CylinderGeometry(radius, radius, depth, count * 4, 1, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const k = (i % (count * 4 + 1)) % 4;
      const f = k === 1 || k === 2 ? 1 : 0.977;
      pos.setXYZ(i, pos.getX(i) * f, pos.getY(i), pos.getZ(i) * f);
    }
    geo.computeVertexNormals();
    return geo;
  }
  mesh(barrel, fluted(0.886, 0.35, compact ? 48 : 80), rubber, 0, 0, 0.64).rotation.x = Math.PI / 2;
  function optic(name: string, r: number, z: number, offset: XYZ, start: number, end: number) {
    const lens = part(name, [0, 0, z], offset, [0.16, -0.23, 0.18], start, end, carriage);
    const glass = coating.clone();
    glass.transparent = true;
    glass.opacity = 0.56;
    glass.depthWrite = false;
    materials.push(glass);
    turn(
      lens,
      [
        [0, -0.04],
        [r * 0.7, -0.035],
        [r, -0.01],
        [r, 0.02],
        [r * 0.82, 0.075],
        [r * 0.48, 0.115],
        [0, 0.13],
      ],
      glass,
    );
    collar(lens, r + 0.045, r - 0.013, 0.055, black);
    return lens;
  }
  optic('Rear lens element', 0.57, 0.18, [-0.34, -0.65, 1.42], 0.56, 0.64);
  optic('Internal optical group', 0.65, 0.54, [0.24, 0.57, 1.67], 0.58, 0.68);
  const front = optic('Coated front element', 0.72, 1.03, [0.5, -0.34, 2.1], 0.61, 0.7);
  // Recessed iris and anti-reflection baffles remain visible through the front glass.
  const aperture = part(
    'Aperture diaphragm',
    [0, 0, 0.88],
    [0.28, -0.48, 1.85],
    [0.21, 0.09, -0.25],
    0.59,
    0.69,
    carriage,
  );
  turn(
    aperture,
    [
      [0.26, 0],
      [0.7, 0],
      [0.7, 0.04],
      [0.56, 0.045],
      [0.46, 0.065],
      [0.26, 0.08],
      [0.26, 0],
    ],
    black,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    const blade = new T.Shape();
    blade.moveTo(0.25, 0);
    blade.lineTo(0.53, 0.15);
    blade.quadraticCurveTo(0.44, 0.37, 0.23, 0.24);
    blade.lineTo(0.25 * Math.cos(0.7), 0.25 * Math.sin(0.7));
    blade.closePath();
    mesh(aperture, new T.ShapeGeometry(blade), i % 2 ? alloy : enamel, 0, 0, 0.082).rotation.z = a;
  }
  collar(front, 0.88, 0.73, 0.09, black, 0.09);
  // Engraved scale, focal length and alignment marks on the front bezel.
  const label = document.createElement('canvas');
  label.width = label.height = 512;
  const ctx = label.getContext('2d')!;
  ctx.translate(256, 256);
  ctx.fillStyle = '#cec9be';
  ctx.font = '500 15px sans-serif';
  ctx.textAlign = 'center';
  function engraving(word: string, center: number) {
    [...word].forEach((c, i) => {
      ctx.save();
      ctx.rotate(center + (i - (word.length - 1) / 2) * 0.055);
      ctx.fillText(c, 0, -228);
      ctx.restore();
    });
  }
  engraving('SNAP STORIES', 0);
  engraving('35mm   1:1.8   •   Ø67', Math.PI);
  for (let i = 0; i < 11; i++) {
    ctx.save();
    ctx.rotate(1.07 + i * 0.086);
    ctx.fillRect(0, -240, 2, i % 5 === 0 ? 12 : 6);
    ctx.restore();
  }
  const ink = new T.CanvasTexture(label);
  ink.colorSpace = T.SRGBColorSpace;
  textures.push(ink);
  const print = new T.MeshBasicMaterial({ map: ink, transparent: true, depthWrite: false });
  materials.push(print);
  mesh(front, new T.PlaneGeometry(1.76, 1.76), print, 0, 0, 0.183);

  const finder = part(
    'Viewfinder housing',
    [0, 0.97, -0.02],
    [0.15, 1.34, -0.53],
    [-0.3, 0.4, -0.12],
    0.71,
    0.82,
  );
  box(finder, 1.03, 0.39, 0.84, enamel, 0, 0, 0, 0.095);
  box(finder, 0.69, 0.36, 0.16, rubber, 0, -0.02, -0.46);
  box(finder, 0.45, 0.21, 0.035, coating, 0, -0.02, -0.55);
  box(finder, 0.57, 0.045, 0.41, chrome, 0, 0.22, -0.04, 0.01);
  for (const [x, i] of [
    [1.04, 0],
    [-1.18, 1],
  ]) {
    const dial = part(
      'Knurled control dial',
      [x, 0.86, -0.06],
      [i ? -0.83 : 0.91, 1.04, 0.21],
      [0.28, 0.45, 0.25],
      0.72 + i * 0.025,
      0.84,
    );
    mesh(dial, fluted(0.28, 0.18, 32), alloy);
    turn(
      dial,
      [
        [0, 0],
        [0.277, 0],
        [0.25, 0.028],
        [0, 0.028],
      ],
      black,
      0,
      0.09,
      0,
    ).rotation.x = -Math.PI / 2;
    box(dial, 0.027, 0.014, 0.1, chrome, 0, 0.12, 0.16, 0.004);
  }
  return {
    root,
    update(p: number) {
      const reveal = smooth(p, 0.1, 0.25);
      for (const { node, home, offset, tilt, start, end } of parts) {
        const away = 1 - smooth(p, start, end);
        node.position.copy(home).addScaledVector(offset, away * (1.22 - 0.22 * reveal));
        node.rotation.set(tilt[0] * away, tilt[1] * away, tilt[2] * away);
        node.scale.setScalar(0.86 + 0.14 * reveal);
      }
      const dock = 1 - smooth(p, 0.7, 0.84);
      carriage.position.set(0.36 * dock, 0.08 * dock, 0.46 + 1.1 * dock);
      carriage.rotation.z = -0.4 * dock;
      root.rotation.set(
        0.15 + 0.07 * reveal,
        -0.7 - 0.16 * smooth(p, 0.25, 0.55) + 0.54 * smooth(p, 0.82, 0.95),
        -0.06 + 0.07 * smooth(p, 0.55, 0.95),
      );
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
