// One interleaved mesh, in machine space. +Y is up, +Z faces the player.
const tau = Math.PI * 2;
type Point = [number, number, number];
type Profile = [radius: number, height: number][];
const blue = 0,
  chrome = 1,
  recess = 2,
  led = 3;

let cachedGeometry: { vertices: Float32Array; indices: Uint16Array; solidCount: number } | undefined;

export function machineGeometry() {
  if (cachedGeometry) return cachedGeometry;
  const vertices: number[] = [];
  const indices: number[] = [];
  function grid(
    cols: number,
    rows: number,
    material: number,
    sample: (u: number, v: number) => number[],
  ) {
    const first = vertices.length / 8;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, nx, ny, nz, detail = 0] = sample(i / cols, j / rows);
        vertices.push(x, y, z, nx, ny, nz, material, detail);
        if (i && j) {
          const d = first + j * (cols + 1) + i,
            a = d - cols - 2;
          indices.push(a, a + 1, d, a, d, d - 1);
        }
      }
  }

  // Revolve bevel profiles around the vertical axis or the dial's spindle.
  function lathe(points: Profile, material: number, dial = false) {
    grid(80, points.length - 1, material, (u, v) => {
      const j = Math.round(v * (points.length - 1));
      const [r, h] = points[j],
        prev = points[Math.max(0, j - 1)],
        next = points[Math.min(points.length - 1, j + 1)];
      const a = u * tau,
        x = Math.sin(a),
        z = Math.cos(a),
        nr = next[1] - prev[1],
        ny = prev[0] - next[0];
      return dial
        ? [r * x, -0.56 + r * z, h, nr * x, nr * z, ny]
        : [r * x, h, r * z, nr * x, ny, nr * z];
    });
  }
  // Rounded rectangular extrusions with a continuous polished lip.
  function panel(
    center: Point,
    w: number,
    h: number,
    r: number,
    depth: number,
    material: number,
    angle = 0,
    tilt = 0,
  ) {
    const [x, y, z] = center,
      c = Math.cos(angle),
      s = Math.sin(angle),
      ct = Math.cos(tilt),
      st = Math.sin(tilt);
    const bevel = Math.min(depth * 0.45, r * 0.72);
    const layers = [
      [0, -depth, 1, 0],
      [0, -bevel, 1, 0],
      [bevel * 0.3, -bevel * 0.3, 0.71, 0.71],
      [bevel, 0, 0, 1],
      [r, 0, 0, 1],
    ];
    grid(36, 4, material, (u, v) => {
      const i = Math.round(36 * u) % 36,
        k = Math.floor(i / 9),
        a = ((k + (i % 9) / 8) * tau) / 4;
      const [inset, d, side, top] = layers[v * 4];
      const nx = Math.cos(a),
        ny = Math.sin(a);
      const px = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - r) + (r - inset) * nx;
      const py = (k < 2 ? 1 : -1) * (h / 2 - r) + (r - inset) * ny;
      const xx = px * ct - py * st,
        yy = px * st + py * ct;
      const dx = (nx * ct - ny * st) * side;
      return [
        x + xx * c + d * s,
        y + yy,
        z + d * c - xx * s,
        dx * c + top * s,
        (nx * st + ny * ct) * side,
        top * c - dx * s,
      ];
    });
    grid(1, 1, material, (u, v) => {
      const px = (u - 0.5) * (w - 2 * r),
        py = (v - 0.5) * (h - 2 * r),
        xx = px * ct - py * st;
      return [x + xx * c, y + px * st + py * ct, z - xx * s, s, 0, c];
    });
  }

  lathe(
    [
      [0, -1.96],
      [0.8, -1.96],
      [0.86, -1.95],
      [0.89, -1.91],
      [0.89, -1.81],
      [0.87, -1.78],
      [0.8, -1.76],
      [0.78, -1.7],
    ],
    blue,
  );
  lathe(
    [
      [0.87, -1.93],
      [0.894, -1.92],
      [0.894, -1.905],
    ],
    led,
  );
  lathe(
    [
      [0.79, -1.79],
      [0.84, -1.77],
      [0.84, -1.72],
      [0.8, -1.69],
    ],
    chrome,
  );
  lathe(
    [
      [0.01, -1.73],
      [0.72, -1.73],
      [0.81, -1.71],
      [0.88, -1.66],
      [0.915, -1.58],
      [0.92, -1.48],
      [0.92, -0.24],
      [0.9, -0.13],
      [0.84, -0.05],
      [0.75, -0.025],
      [0, -0.025],
    ],
    blue,
  );
  lathe(
    [
      [0.65, -0.09],
      [0.78, -0.045],
      [0.78, -0.012],
      [0.74, 0.01],
      [0.65, 0.025],
      [0, 0.025],
    ],
    chrome,
  );
  lathe(
    [
      [0.77, -0.023],
      [0.79, -0.02],
      [0.79, -0.003],
      [0.76, 0.005],
    ],
    led,
  );
  lathe(
    [
      [0, 1.69],
      [0.61, 1.69],
      [0.68, 1.715],
      [0.69, 1.74],
      [0.69, 1.81],
      [0.67, 1.855],
      [0.59, 1.9],
      [0.43, 1.938],
      [0.22, 1.956],
      [0, 1.96],
    ],
    blue,
  );
  lathe(
    [
      [0.65, 1.694],
      [0.687, 1.705],
      [0.687, 1.72],
    ],
    led,
  );

  lathe(
    [
      [0.36, 0.795],
      [0.388, 0.885],
      [0.389, 0.934],
      [0.377, 0.967],
      [0.355, 0.978],
      [0.331, 0.97],
      [0.318, 0.95],
      [0, 0.95],
    ],
    chrome,
    true,
  );
  lathe(
    [
      [0.31, 0.94],
      [0.335, 0.958],
      [0.332, 0.978],
      [0, 0.978],
    ],
    recess,
    true,
  );
  lathe(
    [
      [0.3, 0.975],
      [0.315, 0.99],
      [0.304, 1.017],
      [0.28, 1.022],
      [0, 1.023],
    ],
    chrome,
    true,
  );
  panel([0, -0.56, 1.09], 0.112, 0.574, 0.055, 0.09, chrome, 0, -0.19);
  panel([0, -1.265, 0.955], 0.76, 0.635, 0.094, 0.18, blue);
  panel([0, -1.265, 0.97], 0.687, 0.571, 0.074, 0.052, recess);
  panel([0, -1.195, 1.006], 0.586, 0.342, 0.042, 0.067, chrome);
  panel([0, -1.036, 1.035], 0.561, 0.061, 0.027, 0.055, chrome);
  panel([0, -1.489, 0.984], 0.445, 0.014, 0.006, 0.012, led);
  panel([0, -0.88, -0.942], 0.85, 1.17, 0.12, 0.18, recess, Math.PI);
  panel([0, -0.88, -0.966], 0.812, 1.13, 0.1, 0.06, blue, Math.PI);
  for (let j = 0; j < 5; j++)
    panel([0, -0.73 - j * 0.092, -0.972], 0.55, 0.039, 0.019, 0.015, recess, Math.PI);
  for (const x of [-0.312, 0.312])
    for (const y of [-0.43, -1.33])
      panel([x, y, -0.985], 0.048, 0.048, 0.023, 0.025, chrome, Math.PI);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      panel(
        [side * 0.926, -0.71 - j * 0.123, 0],
        0.42,
        0.048,
        0.022,
        0.055,
        j === 1 ? led : chrome,
        (side * Math.PI) / 2,
        0.36,
      );
  }

  // Exactly 100 display capsules: 70 Spark, 20 Orbit, 8 Nova, 2 Eclipse.
  // These illustrate the odds; only the program selects a real result.
  let capsuleIndex = 0;
  // Stagger the capsule layers so every viewing angle has a different silhouette.
  const layers = [
    [0.2, 0.555, 14],
    [0.512, 0.756, 18],
    [0.875, 0.855, 22],
    [1.2, 0.745, 17],
    [0.57, 0.31, 8],
    [0.9, 0.435, 10],
    [1.22, 0.325, 9],
    [1.395, 0.12, 2],
  ];
  layers.forEach(([y, r, count], row) => {
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + row * 1.72;
      const cy = y + 0.097 * Math.sin(3 * a + 0.45) + 0.048 * Math.cos(5 * a + row);
      const radius = Math.min(r, Math.sqrt(0.898 ** 2 - (cy - 0.85) ** 2));
      const cx = radius * Math.sin(a),
        cz = radius * Math.cos(a);
      const lean = Math.sin(a * 4 + row) * 0.43,
        tilt = 0.4 * Math.cos(i * 5 + row);
      const display = (capsuleIndex++ * 37) % 100;
      const tier = display < 70 ? 0 : display < 90 ? 1 : display < 98 ? 2 : 3;
      grid(18, 12, 4 + tier, (u, v) => {
        const t = (v - 0.5) * Math.PI,
          x = Math.sin(u * tau) * Math.cos(t),
          z = Math.cos(u * tau) * Math.cos(t),
          h = Math.sin(t);
        return [cx + x * 0.17, cy + h * 0.17, cz + z * 0.17, x, h, z, h + x * lean + z * tilt];
      });
    }
  });
  const solidCount = indices.length;
  grid(96, 48, 8, (u, v) => {
    const a = u * tau,
      b = -0.856 + v * 1.798,
      x = Math.sin(a) * Math.cos(b),
      z = Math.cos(a) * Math.cos(b),
      y = Math.sin(b);
    return [1.11 * x, 0.85 + 1.11 * y, 1.11 * z, x, y, z];
  });
  cachedGeometry = { vertices: new Float32Array(vertices), indices: new Uint16Array(indices), solidCount };
  return cachedGeometry;
}
