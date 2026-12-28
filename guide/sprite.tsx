import { signal } from "ziran";
import type { Element, Resource } from "ziran";
import { Canvas, DoubleSide } from "ziran/three/fiber";
import { readSystemTheme } from "ziran/theme/system";

import { face, feeler, iris, lid, petal, smile, surface } from "./surfaces";
import creamMap from "./materials/cream.webp";
import honeyMap from "./materials/honey.webp";
import irisMap from "./materials/iris.webp";
import wingMap from "./materials/wing.webp";

const chatClock = signal(0);
const attention = signal(0);
const guideClock = signal(0);
const cocoa = "#743b16";

// Radii in model space. Keep the small parts inexpensive at message size.
function oval(
  color: string,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  roll = 0,
  glow = false,
  map?: Resource,
) {
  const n = rx > 0.4 ? 28 : rx > 0.12 ? 16 : 10;
  return (
    <mesh position={[x, y, z]} rotation={[0, 0, roll]} scale={[rx, ry, rz]}>
      <sphereGeometry args={[1, n, n / 2]} />
      {glow ? (
        <meshBasicMaterial color={color} />
      ) : (
        <meshStandardMaterial
          color={color}
          map={color === cocoa ? creamMap : map}
          roughness={0.68}
        />
      )}
    </mesh>
  );
}

// Close quickly, then open more slowly. A short second blink occasionally
// follows a glance. The eyes lead the head into each turn.
function eyelids(t: number) {
  const phase = t % 18;
  const at =
    phase < 4
      ? 2.3
      : phase < 7
        ? 6.5
        : phase < 10
          ? 7.15
          : phase < 14
            ? 11.8
            : 16.3;
  const age = phase - at;
  const progress = Math.min(1, Math.abs(age) / (age < 0 ? 0.11 : 0.19));
  return 0.501 - 0.499 * Math.cos(progress * Math.PI);
}

function glance(t: number) {
  const phase = t % 12;
  const distance = Math.abs(phase - (phase < 6 ? 3.45 : 9.15));
  const u = Math.min(1, Math.max(0, (distance - 0.54) / 0.62));
  return (phase < 6 ? -1 : 0.68) * (1 - u * u * (3 - 2 * u));
}

function side(s: number, time: () => number, look: () => number) {
  return (
    <group>
      <group
        position={[s * 0.31, 0.63, 0]}
        rotation={[
          0,
          0,
          s * 0.075 * Math.sin(2.45 * time() - 0.8 + s * 0.3) +
            0.045 * Math.sin(4.2 * time()),
        ]}
      >
        <mesh rotation={[0, s < 0 ? Math.PI : 0, 0]}>
          {surface(feeler)}
          <meshStandardMaterial
            color={cocoa}
            map={creamMap}
            side={DoubleSide}
          />
        </mesh>
        {oval("#ff9900", s * 0.62, 0.015, 0, 0.164, 0.164, 0.164)}
        {oval(
          "#fff7a1",
          s * 0.62 - 0.035,
          0.055,
          0.114,
          0.092,
          0.092,
          0.065,
          0,
          true,
        )}
      </group>
      <group
        position={[
          s * 0.313 + 0.026 * glance(time()),
          0.025 - 0.038 * look(),
          0.683,
        ]}
        rotation={[0, s * 0.27, 0]}
      >
        <group
          scale={[
            Math.min(1, 8 * eyelids(time())),
            eyelids(time()),
            Math.min(1, 8 * eyelids(time())),
          ]}
        >
          {oval("#ffffff", -0.053, 0.08, 0.055, 0.033, 0.036, 0.018, 0, true)}
          {oval("#e0ffff", 0.053, -0.078, 0.054, 0.014, 0.016, 0.012, 0, true)}
          {oval("#271326", 0, 0.009, -0.015, 0.158, 0.193, 0.052)}
          <mesh sceneImmutable={true}>
            {surface(iris)}
            <meshBasicMaterial map={irisMap} />
          </mesh>
        </group>
        <mesh scale={[1, Math.max(0.001, 1 - 3 * eyelids(time())), 1]}>
          {surface(lid)}
          <meshBasicMaterial color="#301724" />
        </mesh>
      </group>
      <mesh
        position={[s * 0.329, 0.27 + 0.03 * look(), 0.621]}
        rotation={[0, s * 0.29, -s * 0.14]}
        scale={[0.68, 0.71, 0.31]}
      >
        {surface(lid)}
        <meshStandardMaterial color="#874318" />
      </mesh>
    </group>
  );
}

function wing(s: number, time: () => number) {
  const beat = () => time() * 12 + 0.8 * Math.sin(time() * 2.45) + 0.1 * s;
  return (
    <group
      position={[s * 0.25, -0.27, -0.33]}
      rotation={[
        0,
        s * (0.27 + 0.55 * Math.sin(beat())),
        s * 0.09 * Math.cos(beat()),
      ]}
    >
      <group rotation={[0, s < 0 ? Math.PI : 0, 0]}>
        <mesh
          position={[0.57, 0.04, 0]}
          rotation={[0, 0, 0.13]}
          scale={[0.58, 0.213, 1]}
        >
          {surface(petal)}
          <meshStandardMaterial
            map={wingMap}
            emissive="#6c8b9d"
            color="#bce5fc"
            side={DoubleSide}
            roughness={0.32}
            transparent
            opacity={0.78}
          />
        </mesh>
        <mesh
          position={[0.695, 0.42, 0.063]}
          rotation={[0, 0, 0.56]}
          scale={[0.765, 0.279, 1]}
        >
          {surface(petal)}
          <meshStandardMaterial
            map={wingMap}
            emissive="#6c8b9d"
            side={DoubleSide}
            roughness={0.29}
            transparent
            opacity={0.89}
          />
        </mesh>
      </group>
    </group>
  );
}

function hand(raised: boolean, time: () => number) {
  return (
    <group
      position={[0.18, 0, 0]}
      scale={raised ? 1 : 0.94}
      rotation={[
        raised ? 0.22 : -0.45,
        0,
        raised ? 0.13 + 0.12 * Math.sin(time() * 2.45 - 1.23) : -0.14,
      ]}
    >
      {oval(cocoa, 0.07, 0.007, 0, 0.147, 0.116, 0.097)}
      {oval(cocoa, 0.066, 0.095, 0.048, 0.087, 0.055, 0.057, 0.68)}
      {oval(cocoa, 0.171, 0.043, 0.006, 0.083, 0.058, 0.074, 0.19)}
      {oval(cocoa, 0.173, -0.034, 0.007, 0.073, 0.056, 0.069, -0.08)}
    </group>
  );
}

// All pivots live in the torso hierarchy. The shoulder is inside the chest,
// and each segment extends past its child pivot so flexion never opens a gap.
function arm(raised: boolean, time: () => number, look: () => number) {
  const length = raised ? 0.36 : 0.31;
  const sweep = raised ? -0.28 : -2.26;
  const reach = raised ? -0.55 : -0.72;
  const drift = () => 0.085 * Math.sin(time() * 2.45 - (raised ? 0.68 : 1.46));
  const bend = () =>
    raised
      ? 0.62 +
        0.17 * Math.sin(time() * 1.62 - 0.7) -
        0.26 * look() +
        0.17 * glance(time() - 0.5)
      : -0.07 + 0.1 * Math.sin(time() * 1.94 - 0.2) + 0.22 * look();
  return (
    <group position={raised ? [0.19, 0.357, 0.207] : [-0.29, 0.19, 0.24]}>
      <group rotation={[0, 0, 0.53]}>
        <group rotation={[-0.32, 0, 0]}>
          <group rotation={[0, 0, sweep + drift()]}>
            <group rotation={[0, reach, 0]}>
              {oval(
                cocoa,
                length * 0.5,
                0,
                0,
                length * 0.5 + 0.094,
                0.111,
                0.112,
              )}
              <group position={[length, 0, 0]} rotation={[0, -reach, 0]}>
                <group rotation={[0, 0, bend() - sweep]}>
                  <group rotation={[0, raised ? -0.33 : -0.62, 0]}>
                    {oval(cocoa, 0.088, 0, 0, 0.185, 0.096, 0.1)}
                    {hand(raised, time)}
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

export function LumiSprite(props: {
  compact?: boolean;
  still?: boolean;
  listening?: () => boolean;
  pose?: number;
  size?: number;
}): Element {
  const clock = props.compact ? chatClock : guideClock;
  const width = props.size || (props.compact ? 37 : 72);
  const height = props.size
    ? Math.round(width * 0.82)
    : props.compact
      ? 31
      : 59;
  const fixed = props.still || props.pose !== undefined;
  const system = fixed ? undefined : readSystemTheme();
  const reduced = system?.state === "ready" && system.theme.reducedMotion;
  const time = () => (fixed || reduced ? props.pose || 0 : clock.value);
  const look = () =>
    props.listening && !fixed && !reduced ? attention.value : 0;
  function advance(ms: number): false | { scene: true } {
    if (fixed || reduced || ms - clock.value * 1000 < 40) return false;
    if (props.listening) {
      const elapsed = Math.min(80, ms - clock.value * 1000);
      const target = props.listening() ? 1 : 0;
      attention.value +=
        ((target - attention.value) * elapsed) / (150 + elapsed);
    }
    clock.value = ms / 1000;
    return { scene: true };
  }
  return (
    <div
      style={{ width, height, flexShrink: 0, pointerEvents: "none" }}
      aria-hidden={true}
    >
      <Canvas
        flat
        style={{ width, height }}
        camera={{ position: [0, 0, 8], fov: 20, near: 4, far: 12 }}
        onFrame={advance}
      >
        <ambientLight intensity={1.48} color="#fff2ed" />
        <directionalLight
          position={[-3, 5, 4]}
          intensity={2.35}
          color="#fff9ed"
        />
        <directionalLight
          position={[2, 3, -4]}
          intensity={2.4}
          color="#fff4bb"
        />
        <group
          position={[
            0.038 * Math.sin(time() * 1.3),
            0.058 * Math.sin(time() * 2.45) + 0.022 * Math.sin(time() * 3.83),
            0,
          ]}
          rotation={[
            0,
            0.26 +
              0.077 * Math.sin(time() * 1.38) +
              0.09 * glance(time() - 0.3),
            -0.13 + 0.048 * Math.sin(time() * 2.45 - 0.6),
          ]}
        >
          {wing(-1, time)}
          {wing(1, time)}
          <group
            position={[-0.2, -0.65, -0.05]}
            rotation={[0.32, 0, -0.53 + 0.084 * Math.sin(time() * 2.45 - 1.1)]}
          >
            {oval(cocoa, -0.16, -0.48, 0, 0.105, 0.242, 0.116, -0.13)}
            {oval(cocoa, 0.16, -0.48, 0, 0.105, 0.242, 0.116, 0.13)}
            {oval("#fff3dc", 0, 0, 0, 0.5, 0.574, 0.435, 0, false, honeyMap)}
            {oval(
              "#ffed99",
              0,
              -0.071,
              0.19,
              0.45,
              0.485,
              0.339,
              0,
              false,
              creamMap,
            )}
            {oval(
              "#fffad1",
              0,
              -0.106,
              0.364,
              0.335,
              0.365,
              0.211,
              0,
              false,
              creamMap,
            )}
            {arm(false, time, look)}
            {arm(true, time, look)}
          </group>
          <group
            position={[0.08, 0.212, 0]}
            rotation={[
              0.042 * Math.sin(2.45 * time() + 0.4) + 0.21 * look(),
              0.19 * glance(time() - 0.15),
              0.065 * Math.cos(1.55 * time()) + 0.086 * look(),
            ]}
          >
            {oval("#ffe1ac", 0, 0, 0, 0.849, 0.703, 0.604, 0, false, honeyMap)}
            <mesh sceneImmutable={true}>
              {surface(face)}
              <meshStandardMaterial
                map={creamMap}
                vertexColors={true}
                roughness={0.88}
              />
            </mesh>
            {side(-1, time, look)}
            {side(1, time, look)}
            <mesh sceneImmutable={true}>
              {surface(smile)}
              <meshStandardMaterial color="#64202a" />
            </mesh>
            {oval("#ff786a", 0, -0.22, 0.704, 0.069, 0.029, 0.015)}
          </group>
        </group>
      </Canvas>
    </div>
  );
}
