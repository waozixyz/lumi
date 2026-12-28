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
          s * 0.075 * Math.sin(2.45 * time() - 0.8) +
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
          s * 0.306 + 0.026 * glance(time()),
          0.012 - 0.038 * look(),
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
          {oval("#ffffff", -0.053, 0.08, 0.055, 0.038, 0.04, 0.018, 0, true)}
          {oval("#e0ffff", 0.053, -0.078, 0.054, 0.014, 0.016, 0.012, 0, true)}
          {oval("#271326", 0, 0.009, -0.015, 0.165, 0.199, 0.052)}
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
      {oval("#ffedd2", s * 0.499, -0.125, 0.613, 0.022, 0.017, 0.014, 0, true)}
      {oval("#ffebc6", s * 0.559, -0.145, 0.574, 0.013, 0.012, 0.011, 0, true)}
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
  const beat = () => time() * 12 + 0.8 * Math.sin(time() * 2.45);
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

// Open both palms in a soft arc, pausing between gestures. The wrist and
// fingertips trail the elbow, then curl back in as Lumi listens.
function openPalm(t: number) {
  const phase = (t + 12) % 12;
  const center = phase < 6 ? 2.18 : 8.82;
  const distance = Math.min(
    1,
    Math.abs(phase - center) / (phase < center ? 1.4 : 2.04),
  );
  return 0.5 + 0.5 * Math.cos(distance * Math.PI);
}

function hand(s: number, time: () => number, look: () => number) {
  const relax = () => openPalm(time() - 0.21) * (1 - 0.65 * look());
  const curl = () =>
    0.31 -
    0.35 * openPalm(time() - 0.32) +
    0.16 * look() +
    0.065 * Math.sin(2.45 * time() - 1.2);
  const mitten = "#995226";
  return (
    <group
      position={[s * 0.181, 0, 0]}
      rotation={[
        -0.27 + 0.44 * relax(),
        s * (-0.18 + 0.09 * relax()),
        s * (0.05 + 0.13 * Math.sin(2.45 * time() - 0.93) + 0.12 * relax()),
      ]}
    >
      {oval(mitten, s * 0.066, 0, 0, 0.144, 0.119, 0.099, 0, false, creamMap)}
      <group
        position={[s * 0.034, 0.065, 0.046]}
        rotation={[0, 0, s * (0.56 + 0.34 * relax())]}
      >
        {oval(mitten, s * 0.046, 0, 0, 0.086, 0.054, 0.054, 0, false, creamMap)}
      </group>
      <group position={[s * 0.124, 0, 0]} rotation={[0, -s * curl(), 0]}>
        {oval(
          mitten,
          s * 0.049,
          0.046,
          0,
          0.083,
          0.064,
          0.078,
          s * 0.14,
          false,
          creamMap,
        )}
        {oval(
          mitten,
          s * 0.042,
          -0.037,
          0,
          0.079,
          0.063,
          0.074,
          -s * 0.09,
          false,
          creamMap,
        )}
      </group>
    </group>
  );
}

// Reflect the same shoulder, elbow and wrist about the torso's centreline.
// Each joint sits inside both adjoining volumes, including at full extension.
function arm(s: number, time: () => number, look: () => number) {
  const reach = () => openPalm(time()) * (1 - 0.65 * look());
  const swing = () => -0.65 + 0.095 * Math.sin(time() * 2.45) + 0.19 * reach();
  return (
    <group position={[s * 0.318, 0.192, 0.158]} rotation={[0, 0, s * swing()]}>
      <group rotation={[0, -s * 0.69, 0]}>
        {oval(cocoa, s * 0.157, 0, 0, 0.251, 0.11, 0.113)}
        <group position={[s * 0.314, 0, 0]} rotation={[0, s * 0.69, 0]}>
          <group rotation={[0, 0, -s * swing()]}>
            <group
              rotation={[
                0,
                s * (-2.22 + 1.48 * reach() - 0.13 * look()),
                s *
                  (0.14 +
                    0.27 * reach() +
                    0.12 * Math.sin(time() * 2.45 - 0.52)),
              ]}
            >
              {oval(cocoa, s * 0.088, 0, 0, 0.182, 0.098, 0.099)}
              {hand(s, time, look)}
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
            0.108 * Math.sin(time() * 1.38) + 0.073 * glance(time() - 0.3),
            0.043 * Math.sin(time() * 2.45),
          ]}
        >
          {wing(-1, time)}
          {wing(1, time)}
          <group
            position={[0, -0.583, -0.05]}
            rotation={[0.19 + 0.045 * Math.sin(time() * 2.45 - 0.82), 0, 0]}
          >
            {oval(cocoa, -0.164, -0.484, 0.012, 0.113, 0.211, 0.128, -0.13)}
            {oval(cocoa, 0.164, -0.484, 0.012, 0.113, 0.211, 0.128, 0.13)}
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
            {arm(-1, time, look)}
            {arm(1, time, look)}
          </group>
          <group
            position={[0, 0.212, 0]}
            rotation={[
              0.042 * Math.sin(2.45 * time() + 0.4) + 0.21 * look(),
              0.19 * glance(time() - 0.15),
              0.112 * Math.sin(1.55 * time()) + 0.086 * look(),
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
