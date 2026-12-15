"use client";

import { RoundedBox, Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Mesh as THREE_Mesh } from "three";
import { useDesk } from "../store";
import { CanvasTexture, Color, Matrix4, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace, type InstancedMesh } from "three";
import { deskActions, deskStore } from "../store";
import { FONT, useHotspot } from "./common";

const ROWS = 5;
const COLS = 14;
const K = 0.054;
const GAP = 0.009;
const BASE = { w: COLS * (K + GAP) + 0.03, d: (ROWS + 1) * (K + GAP) + 0.03 };

/** A rainbow strip that scrolls under the keys, like per-key RGB in a wave. */
function rainbow() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 4;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 256, 0);
  ["#ff0040", "#ff7a00", "#f3e600", "#00ff8c", "#00f0ff", "#4a5bff", "#c000ff", "#ff0040"].forEach((col, i, a) =>
    grad.addColorStop(i / (a.length - 1), col)
  );
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 4);
  const tex = new CanvasTexture(c);
  tex.wrapS = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export default function Keyboard({ label }: { label: string }) {
  const keys = useRef<InstancedMesh>(null);
  const press = useRef(new Float32Array(ROWS * COLS));
  const lastPulse = useRef(0);
  const m = useMemo(() => new Matrix4(), []);
  const glow = useMemo(() => new MeshBasicMaterial({ color: "#000", map: rainbow(), toneMapped: false }), []);
  const tmp = useMemo(() => new Color(), []);
  const roller = useRef<THREE_Mesh>(null);

  const open = useCallback(() => deskActions.openMonitor(window.innerWidth < 768), []);
  const hot = useHotspot(label, open);

  // Each typed character pushes a random key down.
  useEffect(
    () =>
      deskStore.subscribe(() => {
        const { keyPulse } = deskStore.get();
        if (keyPulse !== lastPulse.current) {
          lastPulse.current = keyPulse;
          press.current[Math.floor(Math.random() * ROWS * COLS)] = 1;
        }
      }),
    []
  );

  const place = (i: number, depth: number) => {
    const r = Math.floor(i / COLS);
    const c = i % COLS;
    m.makeTranslation(
      -BASE.w / 2 + 0.015 + K / 2 + c * (K + GAP),
      0.042 - depth * 0.012,
      -BASE.d / 2 + 0.015 + K / 2 + r * (K + GAP)
    );
    keys.current!.setMatrixAt(i, m);
  };

  useEffect(() => {
    if (!keys.current) return;
    for (let i = 0; i < ROWS * COLS; i++) place(i, 0);
    keys.current.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(({ clock }, dt) => {
    const s = deskStore.get();
    if (keys.current) {
      let dirty = false;
      for (let i = 0; i < press.current.length; i++) {
        if (press.current[i] > 0) {
          press.current[i] = Math.max(0, press.current[i] - dt * 7);
          place(i, press.current[i]);
          dirty = true;
        }
      }
      if (dirty) keys.current.instanceMatrix.needsUpdate = true;
    }
    const lvl = s.power === "on" ? 1 : s.power === "booting" ? 0.4 : 0;
    if (glow.map && !s.reducedMotion) glow.map.offset.x = (clock.elapsedTime * 0.12) % 1;
    tmp.setScalar(1);
    glow.color.setRGB(0.02, 0.02, 0.03).lerp(tmp, lvl);
  });

  return (
    <group position={[-0.05, 0, 0.22]} {...hot}>
      {/* brushed aluminium top plate, keys "float" above it */}
      <RoundedBox args={[BASE.w, 0.022, BASE.d]} radius={0.006} smoothness={2} position={[0, 0.013, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1b1c22" metalness={0.85} roughness={0.32} />
      </RoundedBox>
      {/* per-key RGB wave showing between the keys */}
      <mesh position={[0, 0.0245, 0.015]} material={glow}>
        <boxGeometry args={[BASE.w - 0.02, 0.001, BASE.d - 0.05]} />
      </mesh>
      <instancedMesh ref={keys} args={[undefined, undefined, ROWS * COLS]} castShadow>
        <boxGeometry args={[K, 0.024, K]} />
        <meshStandardMaterial color="#101014" roughness={0.7} />
      </instancedMesh>
      {/* space bar and its neighbours */}
      <mesh position={[0, 0.042, BASE.d / 2 - 0.015 - K / 2]}>
        <boxGeometry args={[K * 6, 0.024, K]} />
        <meshStandardMaterial color="#101014" roughness={0.7} />
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * (K * 3 + GAP + K * 1.2), 0.042, BASE.d / 2 - 0.015 - K / 2]}>
          <boxGeometry args={[K * 2.2, 0.024, K]} />
          <meshStandardMaterial color="#101014" roughness={0.7} />
        </mesh>
      ))}
      <Oled x={BASE.w / 2 - 0.11} z={-BASE.d / 2 + 0.012} />
      {/* metal media roller and button */}
      <mesh ref={roller} position={[BASE.w / 2 - 0.03, 0.03, -BASE.d / 2 + 0.012]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.012, 0.012, 0.01, 20]} />
        <meshStandardMaterial color="#9a9ca8" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position={[BASE.w / 2 - 0.05, 0.026, -BASE.d / 2 + 0.012]}>
        <cylinderGeometry args={[0.006, 0.006, 0.006, 16]} />
        <meshStandardMaterial color="#9a9ca8" metalness={1} roughness={0.25} />
      </mesh>
      {/* magnetic wrist rest */}
      <RoundedBox args={[BASE.w - 0.01, 0.018, 0.085]} radius={0.008} smoothness={3} position={[0, 0.009, BASE.d / 2 + 0.05]} castShadow receiveShadow>
        <meshStandardMaterial color="#141418" roughness={0.95} />
      </RoundedBox>
    </group>
  );
}

/** The little white-on-black OLED strip in the keyboard's top-right corner. */
function Oled({ x, z }: { x: number; z: number }) {
  const power = useDesk((s) => s.power);
  return (
    <group position={[x, 0.0245, z]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.11, 0.024]} />
        <meshBasicMaterial color="#020203" />
      </mesh>
      {power !== "off" && (
        <Text font={FONT} fontSize={0.011} position={[0, 0.0006, 0]} rotation-x={-Math.PI / 2} anchorX="center" anchorY="middle" letterSpacing={0.12}>
          {power === "on" ? "AMAKENZI" : "BOOT..."}
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </Text>
      )}
    </group>
  );
}

/** Honeycomb shell: dark plastic with hexagonal holes that the RGB glows through. */
function honeycomb() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#111116";
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#ffffff";
  const r = 9;
  const dx = r * Math.sqrt(3) + 4;
  const dy = r * 1.5 + 3.5;
  for (let row = 0; row * dy < 256 + r; row++) {
    for (let col = 0; col * dx < 256 + r; col++) {
      const cx = col * dx + (row % 2 ? dx / 2 : 0);
      const cy = row * dy;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
      g.closePath();
      g.fill();
    }
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function Mouse() {
  const holes = useMemo(() => honeycomb(), []);
  const shell = useRef<import("three").MeshStandardMaterial>(null);
  const under = useMemo(() => new MeshBasicMaterial({ color: "#000", toneMapped: false }), []);
  const tmp = useMemo(() => new Color(), []);
  useFrame(({ clock }) => {
    const s = deskStore.get();
    const lvl = s.power === "on" ? 1 : s.power === "booting" ? 0.4 : 0;
    tmp.setHSL((0.55 + (s.reducedMotion ? 0 : clock.elapsedTime) * 0.08) % 1, 1, 0.5);
    if (shell.current) shell.current.emissive.copy(tmp).multiplyScalar(lvl * 0.35);
    under.color.setRGB(0, 0, 0).lerp(tmp, lvl);
  });
  return (
    <group position={[0.82, 0, 0.24]} rotation-y={0.08}>
      {/* lightweight perforated shell */}
      <mesh position={[0, 0.022, 0.005]} scale={[0.05, 0.026, 0.082]} castShadow>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial
          ref={shell}
          color="#2a2a30"
          map={holes}
          emissiveMap={holes}
          emissive="#000000"
          metalness={0.3}
          roughness={0.5}
        />
      </mesh>
      {/* split primary buttons and the scroll wheel */}
      <mesh position={[0, 0.043, -0.035]} rotation-x={-0.35}>
        <boxGeometry args={[0.002, 0.004, 0.05]} />
        <meshBasicMaterial color="#050507" />
      </mesh>
      <mesh position={[0, 0.046, -0.04]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.009, 0.009, 0.007, 16]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.6} />
      </mesh>
      {/* RGB glow along the bottom edge */}
      <mesh position={[0, 0.004, 0.005]} rotation-x={-Math.PI / 2} scale={[0.052, 0.084, 1]} material={under}>
        <ringGeometry args={[0.9, 1, 40]} />
      </mesh>
    </group>
  );
}
