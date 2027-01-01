import gsap from "gsap";
import { motion } from "./motion";

/** The cards open from a deck into the fan. Runs once the pictures are ready. */
export function openFan() {
  gsap.fromTo(motion, { spread: 0 }, { spread: 1, duration: 2, ease: "expo.out", overwrite: "auto" });
  gsap.fromTo(motion, { speed: 28 }, { speed: 1, duration: 2.4, ease: "expo.out", overwrite: "auto" });
}
