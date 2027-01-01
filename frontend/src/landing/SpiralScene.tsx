import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { openFan } from "./openFan";
import "./landing.css";

const Spiral = lazy(() => import("./Spiral"));

/** Small screens on their side are too short for the pinned scroll, so they get the still layout. */
export const MOVING = "(prefers-reduced-motion: no-preference) and (min-height: 500px)";

/** Shows the still picture if WebGL is missing or the 3D code fails. */
class Fallback extends Component<{ children: ReactNode; to: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.to : this.props.children;
  }
}

function hasWebGL() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

type Scene = { webgl: boolean; small: boolean; still: boolean };

/** The card spiral with its glow. It fills the nearest positioned parent and is decoration only. */
export default function SpiralScene({ active = true }: { active?: boolean }) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setScene({
      webgl: hasWebGL(),
      small: window.matchMedia("(max-width: 767px)").matches,
      still: !window.matchMedia(MOVING).matches,
    });
  }, []);

  const picture = <img src="/fan.webp" alt="" className="absolute right-0 h-full w-full object-contain object-right" />;

  return (
    <>
      <div className="glow" />
      <div className="canvas" aria-hidden="true">
        {scene && !scene.webgl && picture}
        {scene?.webgl && (
          <Fallback to={picture}>
            {!ready && <div className="loader" />}
            <Suspense fallback={null}>
              <Spiral
                count={scene.small ? 12 : 24}
                parallax={!scene.small && !scene.still}
                still={scene.still}
                active={active}
                onReady={() => {
                  setReady(true);
                  if (!scene.still) openFan();
                }}
              />
            </Suspense>
          </Fallback>
        )}
      </div>
    </>
  );
}
