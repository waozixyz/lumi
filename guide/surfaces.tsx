// Build each patch once. A square grid gives the illustrator's maps a front-on
// projection without a pole or seam down the face.
type Point = [number, number, number];
function patch(
  cols: number,
  rows: number,
  shape: (u: number, v: number) => Point,
  blush = false,
) {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = (2 * i) / cols - 1;
      const v = (2 * j) / rows - 1;
      const p = shape(u, v);
      positions.push(p[0], p[1], p[2]);
      uv.push((u + 1) / 2, (v + 1) / 2);
      if (blush) {
        const x = (Math.abs(p[0]) - 0.504) / 0.128;
        const y = (p[1] + 0.136) / 0.093;
        const tint = Math.exp(-x * x - y * y);
        colors.push(1, 1 - 0.73 * tint, 1 - 0.69 * tint);
      }
      // Central differences keep the normals continuous around curved rims.
      const a = shape(u - 0.001, v),
        b = shape(u + 0.001, v);
      const c = shape(u, v - 0.001),
        d = shape(u, v + 0.001);
      const ax = b[0] - a[0],
        ay = b[1] - a[1],
        az = b[2] - a[2];
      const bx = d[0] - c[0],
        by = d[1] - c[1],
        bz = d[2] - c[2];
      const x = ay * bz - az * by,
        y = az * bx - ax * bz,
        z = ax * by - ay * bx;
      const length = Math.max(1e-12, Math.sqrt(x * x + y * y + z * z));
      normals.push(x / length, y / length, z / length);
      if (i < cols && j < rows) {
        const k = j * (cols + 1) + i;
        indices.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
      }
    }
  }
  return { positions, normals, colors, uv, indices };
}

function disk(u: number, v: number): Point {
  const x = u * Math.sqrt(1 - v * v * 0.5),
    y = v * Math.sqrt(1 - u * u * 0.5);
  return [x, y, x * x + y * y];
}

// The heart-shaped mask rolls back into the honey hood along its entire rim.
export const face = patch(
  32,
  24,
  (u: number, v: number): Point => {
    const p = disk(u, v);
    const x = 0.766 * p[0];
    const y =
      0.58 * p[1] -
      0.06 -
      0.177 * Math.exp(-25 * x * x) * Math.max(0, p[1]) ** 3;
    return [x, y, 0.71 - 0.38 * x * x - 0.49 * y * y - 0.215 * p[2] ** 7];
  },
  true,
);

// A single bent tube per antenna, tangent to the crown and the light.
export const feeler = patch(18, 8, (u: number, v: number): Point => {
  const arc = ((1 - u) * Math.PI) / 2;
  const turn = v * Math.PI;
  const radius = 0.31 + 0.043 * Math.cos(turn);
  return [
    0.31 + radius * Math.cos(arc),
    radius * Math.sin(arc),
    -0.043 * Math.sin(turn),
  ];
});

export const iris = patch(20, 20, (u: number, v: number): Point => {
  const p = disk(u, v);
  return [0.15 * p[0], 0.17 * p[1], 0.052 * (1 - p[2])];
});

// A soft teal crescent below a dark pupil. Bake it into the dome once so
// fine texture detail cannot shimmer as the eyes move at chat size.
for (let i = 0; i < iris.positions.length; i += 3) {
  const y = iris.positions[i + 1] / 0.17;
  const radius2 = 1 - iris.positions[i + 2] / 0.052;
  const ring = Math.exp(-22 * (radius2 - 0.61) ** 2);
  const light = ring * (0.5 - 0.5 * y);
  iris.colors.push(0.009 + 0.012 * light, 0.005 + 0.34 * light, 0.017 + 0.31 * light);
}

export const lid = patch(12, 2, (u, v) => [
  0.146 * u,
  0.037 * (1 - u * u) + 0.021 * v * (1 - 0.82 * u * u),
  0.075 - 0.019 * u * u,
]);

export const smile = patch(18, 5, (u: number, v: number): Point => {
  const y = -0.144 + 0.035 * u * u - 0.059 * (1 - v) * (1 - u * u);
  return [0.148 * u, y, 0.726 - 0.011 * u * u - 0.47 * y * y];
});

export const petal = patch(16, 8, (u: number, v: number): Point => {
  const p = disk(u, v);
  return [
    p[0],
    p[1] * (0.87 + 0.26 * p[0]),
    0.118 * (1 - p[2]) + 0.047 * p[0] * p[1],
  ];
});

export function surface(data: typeof face) {
  return (
    <bufferGeometry>
      <bufferAttribute
        attach="attributes-position"
        args={[data.positions, 3]}
      />
      <bufferAttribute attach="attributes-normal" args={[data.normals, 3]} />
      <bufferAttribute attach="attributes-uv" args={[data.uv, 2]} />
      {data.colors.length ? (
        <bufferAttribute attach="attributes-color" args={[data.colors, 3]} />
      ) : undefined}
      <bufferAttribute attach="index" args={[data.indices, 1]} />
    </bufferGeometry>
  );
}
