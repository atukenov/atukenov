"use client";

import { RoundedBox, Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CanvasTexture,
  Color,
  RepeatWrapping,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type PointLight,
  type MeshBasicMaterial,
  type Texture,
} from "three";
import { deskActions, deskStore, useDesk, type Weather } from "../store";
import { FONT, NEON, damp, useHotspot } from "./common";
import { DESK } from "./Room";

export const WALL = { back: -1.25, side: 2.4, height: 5 };
const AVATAR = "/assets/cyber/avatar.glb";

export const WINDOW = { x: -1.4, y: 1.25, w: 1.3, h: 0.95 };

/** Seeded random so the painted textures look the same on every visit. */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

/** Dark metal wall panels with seams, rivets and a little grime. */
function useWallTexture(repeatX: number, repeatY: number) {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const { c, g } = canvas(512, 512);
    const r = rng(7);
    g.fillStyle = "#14141f";
    g.fillRect(0, 0, 512, 512);
    // panels
    for (let px = 0; px < 2; px++) {
      for (let py = 0; py < 2; py++) {
        const x = px * 256;
        const y = py * 256;
        const shade = 18 + Math.floor(r() * 8);
        g.fillStyle = `rgb(${shade},${shade},${shade + 12})`;
        g.fillRect(x + 4, y + 4, 248, 248);
        // grime
        for (let i = 0; i < 260; i++) {
          g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
          g.fillRect(x + r() * 248, y + r() * 248, 2 + r() * 10, 1 + r() * 3);
        }
        // vents on some panels
        if ((px + py) % 2 === 0) {
          g.fillStyle = "rgba(0,0,0,0.35)";
          for (let v = 0; v < 6; v++) g.fillRect(x + 40, y + 180 + v * 9, 70, 4);
        }
        // rivets
        g.fillStyle = "rgba(160,170,200,0.25)";
        [
          [14, 14],
          [238, 14],
          [14, 238],
          [238, 238],
        ].forEach(([rx, ry]) => {
          g.beginPath();
          g.arc(x + rx, y + ry, 3, 0, Math.PI * 2);
          g.fill();
        });
      }
    }
    // seams
    g.fillStyle = "#07070c";
    g.fillRect(0, 254, 512, 4);
    g.fillRect(254, 0, 4, 512);
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [repeatX, repeatY]);
}

/** A night skyline painted once: layered towers, lit windows, neon signs. */
function useCityTexture() {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const W = 1024;
    const H = 730;
    const { c, g } = canvas(W, H);
    const r = rng(2077);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#090418");
    sky.addColorStop(0.55, "#3a0c4a");
    sky.addColorStop(0.8, "#b0175a");
    sky.addColorStop(1, "#ff6a3d");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // haze moon
    const moon = g.createRadialGradient(780, 170, 10, 780, 170, 140);
    moon.addColorStop(0, "rgba(255,220,240,0.9)");
    moon.addColorStop(0.25, "rgba(255,120,190,0.35)");
    moon.addColorStop(1, "rgba(255,120,190,0)");
    g.fillStyle = moon;
    g.fillRect(600, 0, 400, 360);
    // stars
    for (let i = 0; i < 80; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`;
      g.fillRect(r() * W, r() * H * 0.4, 1.5, 1.5);
    }

    const neon = [NEON.cyan, NEON.magenta, NEON.yellow, "#7a5cff", "#3dff8a"];
    const layers = [
      { base: "#2a0f3a", min: 160, max: 330, lit: 0.12, w: [40, 90] },
      { base: "#170926", min: 230, max: 480, lit: 0.2, w: [50, 120] },
      { base: "#0a0512", min: 300, max: 620, lit: 0.3, w: [70, 160] },
    ];
    layers.forEach((L, li) => {
      let x = -20;
      while (x < W) {
        const bw = L.w[0] + r() * (L.w[1] - L.w[0]);
        const bh = L.min + r() * (L.max - L.min);
        const top = H - bh;
        g.fillStyle = L.base;
        g.fillRect(x, top, bw, bh);
        // antenna / spire
        if (r() > 0.6) {
          g.fillRect(x + bw / 2 - 2, top - 40 - r() * 60, 4, 60 + r() * 60);
          g.fillStyle = NEON.magenta;
          g.fillRect(x + bw / 2 - 3, top - 45 - r() * 60, 6, 6);
        }
        // lit windows
        for (let wy = top + 10; wy < H - 6; wy += 12) {
          for (let wx = x + 6; wx < x + bw - 8; wx += 10) {
            if (r() < L.lit) {
              g.fillStyle = r() > 0.7 ? "rgba(0,240,255,0.85)" : "rgba(255,214,120,0.8)";
              g.fillRect(wx, wy, 5, 6);
            }
          }
        }
        // neon signs on the nearest layers
        if (li > 0 && r() > 0.55) {
          const col = neon[Math.floor(r() * neon.length)];
          const vertical = r() > 0.5;
          const sw = vertical ? 14 + r() * 8 : 40 + r() * 50;
          const sh = vertical ? 60 + r() * 90 : 14 + r() * 10;
          const sx = x + r() * Math.max(bw - sw, 4);
          const sy = top + 20 + r() * Math.min(bh * 0.5, 200);
          g.shadowColor = col;
          g.shadowBlur = 18;
          g.fillStyle = col;
          g.fillRect(sx, sy, sw, sh);
          g.shadowBlur = 0;
          g.fillStyle = "rgba(0,0,0,0.55)";
          if (vertical) for (let k = sy + 6; k < sy + sh - 6; k += 12) g.fillRect(sx + 3, k, sw - 6, 5);
          else g.fillRect(sx + 4, sy + sh / 2 - 2, sw - 8, 4);
        }
        x += bw + 2 + r() * 10;
      }
    });
    // ground glow + haze
    const glow = g.createLinearGradient(0, H - 120, 0, H);
    glow.addColorStop(0, "rgba(255,42,109,0)");
    glow.addColorStop(1, "rgba(255,42,109,0.45)");
    g.fillStyle = glow;
    g.fillRect(0, H - 120, W, 120);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, []);
}

/** Streaks (rain) or soft dots (snow) that scroll down the glass. */
function usePrecipTexture(kind: "rain" | "snow") {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const { c, g } = canvas(256, 256);
    const r = rng(kind === "rain" ? 42 : 99);
    g.clearRect(0, 0, 256, 256);
    if (kind === "rain") {
      g.strokeStyle = "rgba(180,220,255,0.35)";
      g.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const x = r() * 256;
        const y = r() * 256;
        const l = 8 + r() * 18;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - 2, y + l);
        g.stroke();
      }
    } else {
      for (let i = 0; i < 140; i++) {
        const rad = 0.8 + r() * 2.2;
        g.fillStyle = `rgba(240,246,255,${0.45 + r() * 0.5})`;
        g.beginPath();
        g.arc(r() * 256, r() * 256, rad, 0, Math.PI * 2);
        g.fill();
      }
    }
    const tex = new CanvasTexture(c);
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(kind === "rain" ? 3 : 2, 2);
    return tex;
  }, [kind]);
}

/** Tint of the city for each weather, and how strong the haze is. */
const SKY: Record<Weather, { tint: string; haze: number }> = {
  rain: { tint: "#ffffff", haze: 0 },
  clear: { tint: "#ffffff", haze: 0 },
  snow: { tint: "#c8d8ff", haze: 0.18 },
  storm: { tint: "#8a8ab0", haze: 0.35 },
};

function CityWindow({ label }: { label: string }) {
  const weather = useDesk((s) => s.weather);
  const city = useCityTexture();
  const rain = usePrecipTexture("rain");
  const snow = usePrecipTexture("snow");
  const car = useRef<Mesh>(null);
  const car2 = useRef<Mesh>(null);
  const cityMat = useRef<MeshBasicMaterial>(null);
  const flash = useRef<PointLight>(null);
  const bolt = useRef<Mesh>(null);
  const strike = useRef({ t: 0, next: 3 });
  const tint = useMemo(() => new Color(), []);
  const cycle = useCallback(() => deskActions.setWeather(), []);
  const hot = useHotspot(label, cycle);

  useFrame(({ clock }, dt) => {
    const s = deskStore.get();
    const t = clock.elapsedTime;
    if (!s.reducedMotion) {
      if (rain) {
        rain.offset.y = (t * (s.weather === "storm" ? 1.4 : 0.6)) % 1;
        rain.offset.x = s.weather === "storm" ? (t * 0.25) % 1 : 0;
      }
      if (snow) {
        snow.offset.y = (t * 0.08) % 1;
        snow.offset.x = Math.sin(t * 0.6) * 0.03;
      }
      // two "flying cars" crossing the skyline
      if (car.current) car.current.position.x = ((t * 0.12) % 1.6) - 0.8;
      if (car2.current) car2.current.position.x = 0.8 - ((t * 0.07 + 0.5) % 1.6);
    }
    // lightning: a quick double flash every few seconds during a storm
    let f = 0;
    if (s.weather === "storm") {
      strike.current.t += dt;
      if (strike.current.t > strike.current.next) {
        strike.current.t = 0;
        strike.current.next = 2.5 + Math.random() * 4;
        if (bolt.current) bolt.current.position.x = (Math.random() - 0.5) * WINDOW.w * 0.7;
      }
      const k = strike.current.t;
      f = k < 0.08 ? 1 : k < 0.16 ? 0.15 : k < 0.24 ? 0.8 : Math.max(0, 1 - (k - 0.24) * 5) * 0.3;
      if (s.reducedMotion) f = 0;
    }
    if (cityMat.current) {
      tint.set(SKY[s.weather].tint);
      cityMat.current.color.lerp(tint, 1 - Math.exp(-4 * dt));
      if (f > 0) cityMat.current.color.setScalar(1 + f * 1.6);
    }
    if (flash.current) flash.current.intensity = f * 9;
    if (bolt.current) bolt.current.visible = f > 0.5;
  });

  const { x, y, w, h } = WINDOW;
  const frame = <meshStandardMaterial color="#0c0c14" metalness={0.8} roughness={0.35} />;
  const wet = weather === "rain" || weather === "storm";

  return (
    <group position={[x, y, WALL.back + 0.05]} {...hot}>
      {/* the view, set just in front of the wall plane */}
      <mesh position={[0, 0, -0.04]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial ref={cityMat} map={city as Texture | null} toneMapped={false} />
      </mesh>
      {weather === "clear" && (
        <group position={[-w * 0.3, h * 0.32, -0.036]}>
          <mesh>
            <circleGeometry args={[0.07, 32]} />
            <meshBasicMaterial color="#f4f0dc" toneMapped={false} />
          </mesh>
          <mesh position={[0.025, 0.012, 0.001]}>
            <circleGeometry args={[0.062, 32]} />
            <meshBasicMaterial color="#14102a" />
          </mesh>
        </group>
      )}
      <mesh ref={bolt} position={[0, h * 0.18, -0.035]} rotation-z={0.15} visible={false}>
        <planeGeometry args={[0.012, h * 0.55]} />
        <meshBasicMaterial color="#e8f0ff" toneMapped={false} />
      </mesh>
      <mesh ref={car} position={[0, 0.18, -0.035]}>
        <planeGeometry args={[0.03, 0.008]} />
        <meshBasicMaterial color={NEON.cyan} toneMapped={false} />
      </mesh>
      <mesh ref={car2} position={[0, 0.3, -0.035]}>
        <planeGeometry args={[0.02, 0.006]} />
        <meshBasicMaterial color="#ffb347" toneMapped={false} />
      </mesh>
      {/* haze for snow and storm */}
      <mesh position={[0, 0, -0.03]} visible={SKY[weather].haze > 0}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color="#9aa6c8" transparent opacity={SKY[weather].haze} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.02]} visible={wet || weather === "snow"}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial
          map={(weather === "snow" ? snow : rain) as Texture | null}
          transparent
          opacity={weather === "storm" ? 1 : 0.9}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* glass tint */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#1a2a40" transparent opacity={0.12} metalness={1} roughness={0.05} />
      </mesh>
      {/* frame + mullions */}
      <mesh position={[0, h / 2 + 0.03, 0]}>
        <boxGeometry args={[w + 0.12, 0.06, 0.08]} />
        {frame}
      </mesh>
      <mesh position={[0, -h / 2 - 0.04, 0.03]}>
        <boxGeometry args={[w + 0.2, 0.06, 0.16]} />
        {frame}
      </mesh>
      {/* snow piles up on the outside of the sill */}
      {weather === "snow" && (
        <mesh position={[0, -h / 2 + 0.012, -0.035]}>
          <boxGeometry args={[w, 0.025, 0.02]} />
          <meshStandardMaterial color="#e8eeff" roughness={0.9} />
        </mesh>
      )}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (w / 2 + 0.03), 0, 0]}>
          <boxGeometry args={[0.06, h + 0.12, 0.08]} />
          {frame}
        </mesh>
      ))}
      <mesh position={[w / 6, 0, 0]}>
        <boxGeometry args={[0.03, h, 0.05]} />
        {frame}
      </mesh>
      <mesh position={[0, h / 5, 0]}>
        <boxGeometry args={[w, 0.03, 0.05]} />
        {frame}
      </mesh>
      {/* neon trim under the sill */}
      <mesh position={[0, -h / 2 - 0.075, 0.11]}>
        <boxGeometry args={[w + 0.16, 0.008, 0.008]} />
        <meshBasicMaterial color={NEON.magenta} toneMapped={false} />
      </mesh>
      {/* city light spilling into the room, and the lightning flash */}
      <pointLight color={weather === "snow" ? "#b8c8ff" : "#ff4fa0"} intensity={2.2} distance={3.2} decay={2} position={[0, 0, 0.6]} />
      <pointLight ref={flash} color="#dde6ff" intensity={0} distance={6} decay={1.5} position={[0, 0.2, 0.8]} />
    </group>
  );
}

/** The door on the right wall: its size and where it sits along the wall. */
export const DOOR = { z: 0.9, w: 0.95, h: 2.15 };
const HALL = { depth: 1.6, width: 1.9, height: 2.5 };

/** The owner, standing in the hallway (the avatar.glb from public/assets/cyber). */
function Me({ label }: { label: string }) {
  const { scene } = useGLTF(AVATAR);
  const root = useRef<Group>(null);
  const say = useCallback(() => deskActions.openContact(), []);
  const hot = useHotspot(label, say);
  const model = useMemo(() => {
    const m = scene.clone();
    m.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) mesh.castShadow = true;
    });
    return m;
  }, [scene]);

  useFrame(({ clock }) => {
    if (!root.current || deskStore.get().reducedMotion) return;
    const t = clock.elapsedTime;
    // idle: breathe and glance around a little
    root.current.scale.y = 1 + Math.sin(t * 1.6) * 0.006;
    root.current.rotation.y = Math.sin(t * 0.5) * 0.12;
  });

  return (
    <group position={[0.75, DESK.floor + 0.95, 0]} rotation-y={-Math.PI / 2}>
      <group ref={root} {...hot}>
        <primitive object={model} />
      </group>
    </group>
  );
}

function Hallway({ open, label }: { open: boolean; label: string }) {
  const { depth, width, height } = HALL;
  const wall = <meshStandardMaterial color="#12121c" roughness={0.7} metalness={0.3} />;
  const y0 = DESK.floor;
  return (
    // starts at the wall plane and runs away from the room (+x)
    <group position={[WALL.side, 0, DOOR.z]}>
      <mesh position={[depth / 2, y0 + 0.001, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[depth, width]} />
        <meshStandardMaterial color="#0a0a12" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[depth / 2, y0 + height, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[depth, width]} />
        {wall}
      </mesh>
      <mesh position={[depth, y0 + height / 2, 0]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[width, height]} />
        {wall}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[depth / 2, y0 + height / 2, (sd * width) / 2]} rotation-y={sd > 0 ? Math.PI : 0}>
          <planeGeometry args={[depth, height]} />
          {wall}
        </mesh>
      ))}
      {/* neon tubes on the ceiling and a floor line that lead to the avatar */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[depth / 2, y0 + height - 0.02, sd * (width / 2 - 0.15)]}>
          <boxGeometry args={[depth, 0.02, 0.02]} />
          <meshBasicMaterial color={sd > 0 ? NEON.magenta : NEON.cyan} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[depth / 2, y0 + 0.004, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[depth, 0.02]} />
        <meshBasicMaterial color={NEON.yellow} toneMapped={false} />
      </mesh>
      <Text font={FONT} fontSize={0.09} letterSpacing={0.2} position={[depth - 0.01, y0 + 2.0, 0]} rotation-y={-Math.PI / 2} anchorX="center">
        {"HELLO, WORLD"}
        <meshBasicMaterial color={NEON.cyan} toneMapped={false} />
      </Text>
      {open && (
        <>
          <pointLight color="#ffffff" intensity={2.4} distance={3} decay={2} position={[0.2, y0 + 1.9, 0]} />
          <pointLight color={NEON.magenta} intensity={2} distance={2.2} decay={2} position={[1.2, y0 + 1.2, 0.7]} />
          <pointLight color={NEON.cyan} intensity={2} distance={2.2} decay={2} position={[1.2, y0 + 1.2, -0.7]} />
          <Suspense fallback={null}>
            <Me label={label} />
          </Suspense>
        </>
      )}
    </group>
  );
}

function Door({ label, meLabel }: { label: string; meLabel: string }) {
  const doorOpen = useDesk((s) => s.doorOpen);
  // the model only downloads once the door has been opened
  const [visited, setVisited] = useState(false);
  useEffect(() => {
    if (doorOpen) setVisited(true);
  }, [doorOpen]);
  const leaves = useRef<(Group | null)[]>([]);
  const amount = useRef(0);
  const led = useRef<MeshBasicMaterial>(null);
  const toggle = useCallback(() => deskActions.toggleDoor(), []);
  const hot = useHotspot(label, toggle);
  const H = DOOR.h;
  const W = DOOR.w;

  useFrame(({ clock }, dt) => {
    const s = deskStore.get();
    amount.current = s.reducedMotion ? (s.doorOpen ? 1 : 0) : damp(amount.current, s.doorOpen ? 1 : 0, 4, dt);
    leaves.current.forEach((g, i) => {
      if (!g) return;
      const side = i === 0 ? -1 : 1;
      g.position.x = (side * W) / 4 + side * amount.current * (W / 2 + 0.02);
    });
    if (led.current) {
      const blink = Math.sin(clock.elapsedTime * 2) > 0;
      led.current.color.set(s.doorOpen ? NEON.yellow : blink ? NEON.cyan : "#06464d");
    }
  });

  const panel = <meshStandardMaterial color="#3a3a52" metalness={0.45} roughness={0.45} />;
  return (
    <>
      {visited && <Hallway open={doorOpen} label={meLabel} />}
      <group position={[WALL.side - 0.005, DESK.floor + H / 2, DOOR.z]} rotation-y={-Math.PI / 2}>
        {/* frame: two jambs and a header, so the opening stays clear */}
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * (W / 2 + 0.04), 0, 0.02]}>
            <boxGeometry args={[0.08, H + 0.08, 0.06]} />
            <meshStandardMaterial color="#0a0a12" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, H / 2 + 0.02, 0.02]}>
          <boxGeometry args={[W + 0.16, 0.04, 0.06]} />
          <meshStandardMaterial color="#0a0a12" metalness={0.8} roughness={0.3} />
        </mesh>
        {/* dark gap behind the leaves before the hallway is built */}
        {!visited && (
          <mesh position={[0, 0, -0.01]}>
            <planeGeometry args={[W, H]} />
            <meshBasicMaterial color="#030306" />
          </mesh>
        )}
        {/* two sliding leaves */}
        {[-1, 1].map((sd, i) => (
          <group
            key={sd}
            ref={(g) => {
              leaves.current[i] = g;
            }}
            position={[(sd * W) / 4, 0, 0.045]}
            {...hot}
          >
            <RoundedBox args={[W / 2 - 0.01, H - 0.04, 0.03]} radius={0.01} smoothness={2}>
              {panel}
            </RoundedBox>
            <mesh position={[0, 0.25, 0.016]}>
              <boxGeometry args={[W / 2 - 0.12, 0.5, 0.004]} />
              <meshStandardMaterial color="#111119" metalness={0.6} roughness={0.5} />
            </mesh>
            {/* hazard stripes at the bottom */}
            {[0, 1, 2, 3].map((k) => (
              <mesh key={k} position={[-0.15 + k * 0.1, -H / 2 + 0.12, 0.017]} rotation-z={0.6}>
                <boxGeometry args={[0.04, 0.2, 0.002]} />
                <meshStandardMaterial color={NEON.yellow} />
              </mesh>
            ))}
            {/* glowing edge where the leaves meet */}
            <mesh position={[(-sd * (W / 2 - 0.01)) / 2, 0, 0.017]}>
              <boxGeometry args={[0.004, H - 0.06, 0.004]} />
              <meshBasicMaterial color={NEON.cyan} toneMapped={false} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, H / 2 + 0.06, 0.03]}>
          <boxGeometry args={[W + 0.1, 0.02, 0.03]} />
          <meshBasicMaterial color={NEON.cyan} toneMapped={false} />
        </mesh>
        <Text font={FONT} fontSize={0.05} letterSpacing={0.3} position={[0, H / 2 + 0.14, 0.03]} anchorX="center">
          EXIT // SECTOR 7
          <meshBasicMaterial color={NEON.magenta} toneMapped={false} />
        </Text>
        {/* keypad (also opens the door) */}
        <group position={[-W / 2 - 0.22, 0.05, 0.02]} {...hot}>
          <mesh>
            <boxGeometry args={[0.12, 0.2, 0.03]} />
            <meshStandardMaterial color="#0e0e16" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.06, 0.016]}>
            <planeGeometry args={[0.08, 0.04]} />
            <meshBasicMaterial ref={led} color={NEON.cyan} toneMapped={false} />
          </mesh>
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <mesh key={`${r}${c}`} position={[-0.03 + c * 0.03, 0.0 - r * 0.03, 0.017]}>
                <boxGeometry args={[0.02, 0.02, 0.006]} />
                <meshStandardMaterial color="#2a2a3a" />
              </mesh>
            ))
          )}
        </group>
        <pointLight color={NEON.cyan} intensity={1.2} distance={2} decay={2} position={[0, H / 2, 0.4]} />
      </group>
    </>
  );
}

/** Back wall (window + neon sign), side walls and the door. */
export default function Walls({ labels }: { labels: { door: string; window: string; me: string } }) {
  const backTex = useWallTexture(7, 2.5);
  const leftTex = useWallTexture(3, 2.5);
  // the right wall is three pieces around the door opening
  const top = DESK.floor + WALL.height;
  const doorTop = DESK.floor + DOOR.h;
  const z0 = WALL.back;
  const z1 = DOOR.z - DOOR.w / 2;
  const z2 = DOOR.z + DOOR.w / 2;
  const z3 = WALL.back + 6;
  const per = 0.5; // texture repeats per unit, same as the other side wall
  const rTexA = useWallTexture((z1 - z0) * per, 2.5);
  const rTexB = useWallTexture((z3 - z2) * per, 2.5);
  const rTexC = useWallTexture(DOOR.w * per, (top - doorTop) * per);
  const midY = DESK.floor + WALL.height / 2;
  const sideMat = (tex: Texture | null) => <meshStandardMaterial map={tex} color="#c4c8e8" roughness={0.85} metalness={0.2} />;
  const rightPieces: [Texture | null, number, number, number, number][] = [
    [rTexA as Texture | null, (z0 + z1) / 2, midY, z1 - z0, WALL.height],
    [rTexB as Texture | null, (z2 + z3) / 2, midY, z3 - z2, WALL.height],
    [rTexC as Texture | null, DOOR.z, (doorTop + top) / 2, DOOR.w, top - doorTop],
  ];

  return (
    <group>
      <mesh position={[0, midY, WALL.back]} receiveShadow>
        <planeGeometry args={[14, WALL.height]} />
        <meshStandardMaterial map={backTex as Texture | null} color="#c4c8e8" roughness={0.85} metalness={0.2} />
      </mesh>
      <mesh position={[-WALL.side, midY, 1.75]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[6, WALL.height]} />
        {sideMat(leftTex as Texture | null)}
      </mesh>
      {rightPieces.map(([tex, z, y, w, h], i) => (
        <mesh key={i} position={[WALL.side, y, z]} rotation-y={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[w, h]} />
          {sideMat(tex)}
        </mesh>
      ))}
      {/* neon strips: ceiling line and baseboard */}
      <mesh position={[0, 2.6, WALL.back + 0.01]}>
        <boxGeometry args={[WALL.side * 2, 0.012, 0.012]} />
        <meshBasicMaterial color={NEON.cyan} toneMapped={false} />
      </mesh>
      {/* corner pillars */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (WALL.side - 0.06), midY, WALL.back + 0.06]}>
          <boxGeometry args={[0.12, WALL.height, 0.12]} />
          <meshStandardMaterial color="#0d0d15" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}

      <CityWindow label={labels.window} />
      <Door label={labels.door} meLabel={labels.me} />

      {/* neon sign between the window and the shelves */}
      <group position={[-0.25, 1.42, WALL.back + 0.03]}>
        <Text font={FONT} fontSize={0.1} letterSpacing={0.06} anchorX="center" anchorY="middle">
          {"<AMAKENZI />"}
          <meshBasicMaterial color={NEON.yellow} toneMapped={false} />
        </Text>
        <Text font={FONT} fontSize={0.035} letterSpacing={0.35} position={[0, -0.1, 0]} anchorX="center">
          FULL-STACK // ATYRAU.KZ
          <meshBasicMaterial color={NEON.cyan} toneMapped={false} />
        </Text>
        <pointLight color={NEON.yellow} intensity={0.9} distance={2} decay={2} position={[0, 0, 0.3]} />
      </group>
    </group>
  );
}
