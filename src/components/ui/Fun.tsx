"use client";

import React from "react";

/* 12-point burst sticker (the JoyJar "Pop") */
export function Burst({ children, className = "", color = "#c8340f", ink = "#fdf1dc" }: {
  children: React.ReactNode; className?: string; color?: string; ink?: string;
}) {
  const pts: string[] = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 === 0 ? 50 : 40;
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <span className={`fun-burst ${className}`} style={{ color: ink }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <polygon points={pts.join(" ")} fill={color} stroke="#2c2823" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <span className="fun-burst-text">{children}</span>
    </span>
  );
}

/* Hand-drawn squiggle used under section titles */
export function Squiggle({ className = "" }: { className?: string }) {
  return (
    <svg className={`fun-squiggle ${className}`} viewBox="0 0 160 14" aria-hidden="true">
      <path d="M2 8 Q 12 1 22 8 T 42 8 T 62 8 T 82 8 T 102 8 T 122 8 T 142 8 T 158 8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/* Page-wide playful behaviour: confetti pop on buttons + pop-in on scroll */
export function FunLayer() {
  React.useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    // Pop-in section heads, cards and stickers as they scroll into view
    const targets = document.querySelectorAll<HTMLElement>(
      ".fun .section-head, .fun .bundle-card, .fun .flav-card, .fun .benefit, .fun-reveal"
    );
    let io: IntersectionObserver | null = null;
    if (!reduce && "IntersectionObserver" in window) {
      targets.forEach((el) => el.classList.add("fun-hidden"));
      io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add("fun-in");
            io?.unobserve(e.target);
          }
        });
      }, { threshold: 0.15 });
      targets.forEach((el) => io?.observe(el));
    }

    // Confetti "pop" from every button click
    const colors = ["#c8340f", "#f5b21b", "#2f4a34", "#f3a6be", "#c29642"];
    const onClick = (ev: MouseEvent) => {
      if (reduce) return;
      const t = (ev.target as HTMLElement | null)?.closest(".btn, .flavor-cta, .fun-pop");
      if (!t) return;
      const x = ev.clientX, y = ev.clientY;
      for (let i = 0; i < 14; i++) {
        const p = document.createElement("span");
        p.className = "fun-confetti";
        const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
        const dist = 40 + Math.random() * 50;
        p.style.left = x + "px";
        p.style.top = y + "px";
        p.style.background = colors[i % colors.length];
        p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
        p.style.setProperty("--dy", Math.sin(ang) * dist + "px");
        p.style.setProperty("--rot", Math.round(Math.random() * 360) + "deg");
        document.body.appendChild(p);
        window.setTimeout(() => p.remove(), 700);
      }
    };
    document.addEventListener("click", onClick);

    return () => {
      document.removeEventListener("click", onClick);
      io?.disconnect();
    };
  }, []);
  return null;
}
