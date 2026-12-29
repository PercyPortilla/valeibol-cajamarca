"use client";

import { useEffect } from "react";

/**
 * Adds one small, dependency-free entrance treatment to public Caxas pages.
 * It deliberately excludes San Sebastián: that page owns its cinematic motion.
 */
export function CaxasInterfaceMotion() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const candidates = Array.from(document.querySelectorAll<HTMLElement>(
      ".platform-page main > section, .platform-public-premium main > section, .platform-sport-landing main > section",
    )).filter((element) => !element.closest(".ss-cinema-world, .platform-home"));

    if (reduceMotion || !("IntersectionObserver" in window)) {
      candidates.forEach((element) => element.classList.add("caxas-entered"));
      return;
    }

    candidates.forEach((element) => element.classList.add("caxas-enter"));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("caxas-entered");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -36px" });

    candidates.forEach((element) => {
      if (element.getBoundingClientRect().top < window.innerHeight * 0.9) element.classList.add("caxas-entered");
      else observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  return null;
}
