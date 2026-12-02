import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useVigilStore } from "../store/store";
import { CandleTable } from "./CandleTable";
import { ReducedMotionContext, useSceneReducedMotion } from "./reducedMotion";

export const BACKGROUND = "#0b0a14";

export function detectWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function Scene() {
  const links = useVigilStore((s) => s.links);
  const webglAvailable = useVigilStore((s) => s.webglAvailable);
  const setWebglUnavailable = useVigilStore((s) => s.setWebglUnavailable);
  const reducedMotion = useSceneReducedMotion();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!detectWebGL()) setWebglUnavailable();
    setChecked(true);
  }, [setWebglUnavailable]);

  if (!checked || !webglAvailable) return null;

  return (
    <div
      className="w-full max-w-full overflow-hidden rounded"
      style={{ height: "45vh", minHeight: 240, maxHeight: 520 }}
    >
      <Canvas camera={{ position: [0, 6, 10], fov: 55 }} style={{ background: BACKGROUND }}>
        <ReducedMotionContext.Provider value={reducedMotion}>
          <color attach="background" args={[BACKGROUND]} />
          <fog attach="fog" color={BACKGROUND} near={14} far={40} />
          <pointLight position={[-3, 5, 2]} intensity={60} color="#f2a93b" />
          <pointLight position={[3, 5, -2]} intensity={36} color="#ffd9a0" />
          <CandleTable links={links} />
        </ReducedMotionContext.Provider>
      </Canvas>
    </div>
  );
}
