import { signal } from "ziran";
import type { Element } from "ziran";
import { Canvas } from "ziran/three/fiber";
import { readSystemTheme } from "ziran/theme/system";

const chatClock = signal(0);
const attention = signal(0);
const guideClock = signal(0);
const cocoa = "#743b16";
const honey = "#e69624";
const cream = "#ffe5a1";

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
) {
  const n = rx > 0.4 ? 28 : rx > 0.12 ? 16 : 10;
  return (
    <mesh position={[x, y, z]} rotation={[0, 0, roll]} scale={[rx, ry, rz]}>
      <sphereGeometry args={[1, n, n / 2]} />
      {glow ? (
        <meshBasicMaterial color={color} />
      ) : (
        <meshStandardMaterial color={color} roughness={0.53} />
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
  return 0.55 - 0.45 * Math.cos(progress * Math.PI);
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
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const angle = ((i + 0.5) * Math.PI) / 8;
          return (
            <mesh
              key={i}
              position={[
                s * 0.31 * (1 - Math.cos(angle)),
                0.31 * Math.sin(angle),
                0,
              ]}
              rotation={[0, 0, -s * angle]}
            >
              <cylinderGeometry args={[0.048, 0.048, 0.148, 8]} />
              <meshStandardMaterial color={cocoa} />
            </mesh>
          );
        })}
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
          s * 0.313 + 0.032 * glance(time()),
          0.025 - 0.038 * look(),
          0.655,
        ]}
        rotation={[0, s * 0.31, 0]}
        scale={[1, eyelids(time()), 1]}
      >
        {oval("#35170e", 0, 0, 0, 0.134, 0.174, 0.087)}
        {oval("#fffdf3", -0.035, 0.064, 0.075, 0.046, 0.046, 0.025, 0, true)}
        {oval("#ffcf70", 0.052, -0.064, 0.073, 0.021, 0.021, 0.013, 0, true)}
      </group>
      {oval(
        cocoa,
        s * 0.36,
        0.29 + 0.032 * look(),
        0.604,
        0.092,
        0.025,
        0.024,
        -s * 0.21,
      )}
      {oval("#ff915b", s * 0.494, -0.118, 0.607, 0.103, 0.064, 0.046)}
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
      {oval("#a7d6e6", s * 0.59, 0.06, 0, 0.59, 0.203, 0.089, s * 0.17)}
      {oval("#d3f5ff", s * 0.71, 0.42, 0, 0.75, 0.25, 0.105, s * 0.56)}
      {oval("#ffffff", s * 0.92, 0.63, 0.071, 0.351, 0.046, 0.025, s * 0.56)}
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
            {oval(honey, 0, 0, 0, 0.5, 0.574, 0.435)}
            {oval("#ffc326", 0, -0.071, 0.19, 0.45, 0.485, 0.339)}
            {oval("#fff39d", 0, -0.106, 0.364, 0.335, 0.365, 0.211)}
          </group>
          {oval(cocoa, -0.43, -0.492, 0.405, 0.248, 0.115, 0.13, -0.43)}
          <group
            position={[0.376, -0.441, 0.425]}
            rotation={[
              0,
              0,
              0.42 + 0.09 * Math.sin(2.45 * time() + 0.8) - 0.19 * look(),
            ]}
          >
            {oval(cocoa, 0.255, 0, 0, 0.35, 0.121, 0.134)}
            {oval(cocoa, 0.497, 0.086, 0, 0.074, 0.095, 0.085)}
          </group>
          <group
            position={[0.08, 0.212, 0]}
            rotation={[
              0.042 * Math.sin(2.45 * time() + 0.4) + 0.21 * look(),
              0.19 * glance(time() - 0.15),
              0.065 * Math.cos(1.55 * time()) + 0.086 * look(),
            ]}
          >
            {oval("#c48225", 0, 0, 0, 0.849, 0.703, 0.604)}
            {oval(cream, -0.251, -0.066, 0.321, 0.487, 0.506, 0.35)}
            {oval(cream, 0.251, -0.066, 0.321, 0.487, 0.506, 0.35)}
            {oval(cream, 0, -0.175, 0.327, 0.682, 0.442, 0.36)}
            {side(-1, time, look)}
            {side(1, time, look)}
            <mesh position={[0, -0.126, 0.685]} scale={[0.152, 0.16, 0.042]}>
              <sphereGeometry
                args={[1, 20, 8, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2]}
              />
              <meshStandardMaterial color="#792717" />
            </mesh>
            {oval("#ff7357", 0, -0.231, 0.713, 0.081, 0.045, 0.018)}
          </group>
        </group>
      </Canvas>
    </div>
  );
}
