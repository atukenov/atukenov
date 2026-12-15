"use client";

import { RoundedBox } from "@react-three/drei";
import { useCallback, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { paintSamuraiMat } from "./samuraiMat";
import { deskActions, useDesk } from "../store";
import { NEON, useHotspot } from "./common";

export const DESK = { width: 3.4, depth: 1.5, top: 0, floor: -1.45, z: -0.1 };

/** Desk, floor and the room light switch (walls live in Walls.tsx). */
export default function Room({ switchLabel }: { switchLabel: string }) {
  const roomLights = useDesk((s) => s.roomLights);
  const onSwitch = useCallback(() => deskActions.toggleRoomLights(), []);
  const switchHot = useHotspot(switchLabel, onSwitch);
  const mat = useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    paintSamuraiMat(c);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, []);

  const legH = DESK.top - DESK.floor - 0.06;
  const legX = DESK.width / 2 - 0.12;
  const legZ = DESK.depth / 2 - 0.12;

  return (
    <group>
      {/* floor */}
      <mesh rotation-x={-Math.PI / 2} position={[0, DESK.floor, 0]} receiveShadow>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial color="#0b0b14" roughness={0.85} />
      </mesh>

      {/* desk top */}
      <RoundedBox
        args={[DESK.width, 0.08, DESK.depth]}
        radius={0.02}
        smoothness={2}
        position={[0, DESK.top - 0.04, DESK.z]}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial color="#1a1a24" roughness={0.6} metalness={0.2} />
      </RoundedBox>
      {/* LED strip along the front edge */}
      <mesh position={[0, DESK.top - 0.085, DESK.z + DESK.depth / 2 - 0.01]}>
        <boxGeometry args={[DESK.width - 0.06, 0.012, 0.012]} />
        <meshBasicMaterial color={NEON.magenta} toneMapped={false} />
      </mesh>
      <pointLight
        color={NEON.magenta}
        intensity={2}
        distance={2.6}
        decay={2}
        position={[0, DESK.top - 0.3, DESK.z + DESK.depth / 2 + 0.2]}
      />

      {/* legs */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * legX, DESK.top - 0.08 - legH / 2, DESK.z + sz * legZ]}
            castShadow
          >
            <boxGeometry args={[0.07, legH, 0.07]} />
            <meshStandardMaterial color="#0d0d14" metalness={0.6} roughness={0.4} />
          </mesh>
        ))
      )}

      {/* desk mat: white with an ink samurai print */}
      <RoundedBox
        args={[2.0, 0.006, 0.6]}
        radius={0.003}
        smoothness={2}
        position={[0.1, DESK.top + 0.003, 0.2]}
        receiveShadow
      >
        <meshStandardMaterial color="#1c1c20" roughness={0.95} />
      </RoundedBox>
      <mesh position={[0.1, DESK.top + 0.0062, 0.2]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[1.99, 0.59]} />
        <meshStandardMaterial map={mat as Texture | null} roughness={0.95} />
      </mesh>

      {/* room light switch on the wall */}
      <group position={[2.05, 0.55, -1.22]} {...switchHot}>
        <RoundedBox args={[0.16, 0.24, 0.025]} radius={0.01} smoothness={2}>
          <meshStandardMaterial color="#d8d8e0" roughness={0.5} />
        </RoundedBox>
        <mesh position={[0, roomLights ? 0.03 : -0.03, 0.02]} rotation-x={roomLights ? -0.3 : 0.3}>
          <boxGeometry args={[0.05, 0.08, 0.03]} />
          <meshStandardMaterial color={roomLights ? "#ffffff" : "#b0b0bc"} />
        </mesh>
        <mesh position={[0, -0.095, 0.014]}>
          <circleGeometry args={[0.008, 12]} />
          <meshBasicMaterial color={roomLights ? NEON.cyan : NEON.magenta} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
