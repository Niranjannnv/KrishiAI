import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from "react";
import { isLoaderOpen } from "../lib/loader.js";
import { glideIn } from "./glide";
import "./landing.css";

const Spiral = lazy(() => import("./Spiral"));

/** Small screens on their side are too short for the pinned scroll, so they get the still layout. */
export const MOVING = "(prefers-reduced-motion: no-preference) and (min-height: 500px)";

/** Shows the still picture if WebGL is missing or the 3D code fails. */
class Fallback extends Component<{ children: ReactNode; to: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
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

type Props = {
  active?: boolean;
  /** Called once when the cards can move without a stop. Without it, they open by themselves. */
  onReady?: () => void;
  onProgress?: (part: number) => void;
};

/** The card spiral with its glow. It fills the nearest positioned parent and is decoration only. */
export default function SpiralScene({ active = true, onReady, onProgress }: Props) {
  const [scene, setScene] = useState<Scene | null>(null);
  const told = useRef(false);
  const [visible, setVisible] = useState(isLoaderOpen); // Under the loading screen nobody sees the cards start
  const ready = () => {
    if (told.current) return;
    told.current = true;
    setVisible(true);
    if (onReady) onReady();
    else if (window.matchMedia(MOVING).matches) glideIn();
  };

  useEffect(() => {
    setScene({
      webgl: hasWebGL(),
      small: window.matchMedia("(max-width: 767px)").matches,
      still: !window.matchMedia(MOVING).matches,
    });
  }, []);

  const picture = (
    <img src="/fan.webp" alt="" onLoad={ready} onError={ready} className="absolute right-0 h-full w-full object-contain object-right" />
  );

  return (
    <>
      <div className="glow" />
      <div className="canvas" aria-hidden="true">
        {scene && !scene.webgl && picture}
        {scene?.webgl && (
          <Fallback to={picture} onFail={ready}>
            <Suspense fallback={null}>
              <div className="size-full transition-opacity duration-500" style={{ opacity: visible ? 1 : 0.01 }}>
                <Spiral
                  count={scene.small ? 12 : 24}
                  parallax={!scene.small && !scene.still}
                  still={scene.still}
                  active={active}
                  onReady={ready}
                  onProgress={onProgress}
                />
              </div>
            </Suspense>
          </Fallback>
        )}
      </div>
    </>
  );
}
