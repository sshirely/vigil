import { AdditiveBlending } from "three";
import type { LinkRecord } from "../core/types";
import { SMOKE_GREY } from "./flameState";
import { useReducedMotionGate } from "./reducedMotion";
import { SMOKE_BASE_Y, useCandleAnimation } from "./useCandleAnimation";

/** Candles are modelled at ~0.2 radius and scaled up so they fill the canvas. */
export const CANDLE_SCALE = 1.5;

export interface CandleProps {
  link: LinkRecord;
  position: [number, number, number];
}

export function Candle({ link, position }: CandleProps) {
  const flame = useCandleAnimation(link.status, useReducedMotionGate());
  return (
    <group position={position} scale={CANDLE_SCALE}>
      <mesh>
        <cylinderGeometry args={[0.15, 0.17, 1.2, 12]} />
        <meshStandardMaterial color="#e9dcc3" />
      </mesh>
      <mesh ref={flame.meshRef} position={[0, 0.75, 0]}>
        <coneGeometry args={[0.07, 0.25, 8]} />
        <meshStandardMaterial
          ref={flame.materialRef}
          color={flame.color}
          emissive={flame.color}
          transparent
        />
      </mesh>
      {/* Glow halo: additive translucent sphere, no extra scene lights. */}
      <mesh ref={flame.haloMeshRef} position={[0, 0.78, 0]}>
        <sphereGeometry args={[0.32, 16, 12]} />
        <meshBasicMaterial
          ref={flame.haloMaterialRef}
          color={flame.color}
          transparent
          opacity={0}
          blending={AdditiveBlending}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      {/* Smoke wisp for snuffed (Dead) candles. */}
      <mesh ref={flame.smokeMeshRef} position={[0, SMOKE_BASE_Y, 0]} scale={[1, 2.2, 1]} visible={false}>
        <sphereGeometry args={[0.09, 10, 8]} />
        <meshBasicMaterial
          ref={flame.smokeMaterialRef}
          color={SMOKE_GREY}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
