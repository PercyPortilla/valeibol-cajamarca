"use client";

import { useEffect } from "react";

/** Reveals public home sections only after they approach the viewport. */
export function CaxasScrollMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".platform-home");
    if (!root || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-caxas-reveal]"));
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      }),
      { threshold: 0.14, rootMargin: "0px 0px -36px" },
    );
    targets.forEach((target) => {
      if (target.getBoundingClientRect().top < window.innerHeight) target.classList.add("is-revealed");
      else observer.observe(target);
    });
    root.dataset.caxasMotionReady = "true";
    const onMotionChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      targets.forEach((target) => target.classList.add("is-revealed"));
      observer.disconnect();
      delete root.dataset.caxasMotionReady;
    };
    motion.addEventListener("change", onMotionChange);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotionChange);
      delete root.dataset.caxasMotionReady;
    };
  }, []);

  return null;
}
