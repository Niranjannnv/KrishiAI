import gsap from "gsap";
import { motion } from "./motion";

/** The cards rush along the curve and slow down. Runs when the page opens. */
export function glideIn() {
  gsap.fromTo(motion, { speed: 22 }, { speed: 1, duration: 2.4, ease: "expo.out", overwrite: "auto" });
}
