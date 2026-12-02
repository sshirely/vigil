import { createContext, useContext, useEffect, useState } from "react";
import { prefersReducedMotion } from "./useCandleAnimation";

/** Scene-level reduced-motion gate. undefined = no provider (hook falls back to OS preference). */
export const ReducedMotionContext = createContext<boolean | undefined>(undefined);

export function useReducedMotionGate(): boolean {
  const useIt = useContext(ReducedMotionContext);
  return useIt ?? prefersReducedMotion();
}

/** Tracks the OS prefers-reduced-motion setting, updating on change. */
export function useSceneReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mql.matches);
    onChange();
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}
