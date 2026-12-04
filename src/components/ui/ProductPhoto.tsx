import React from "react";
import { Jar } from "./Jars";

export const photoUrl = (p: { id: string; imageVer?: number }) => `/api/product-image/${encodeURIComponent(p.id)}?v=${p.imageVer || 0}`;

// Official flavour photos (in /public/flavours), used everywhere a flavour is shown.
const FLAVOUR_PHOTOS: Record<string, string> = {
  pandan: "/flavours/pandan-v3.jpg",
  noir: "/flavours/noir-v3.jpg",
  calm: "/flavours/calm-v3.jpg",
  rose: "/flavours/rose-v3.jpg",
};

// The official flavour photo, else a photo uploaded in the admin, otherwise the illustrated jar.
export function ProductPhoto({ p, size = 0.7, floating = false, className = "" }: { p: any; size?: number; floating?: boolean; className?: string }) {
  const official = p && (FLAVOUR_PHOTOS[p.tone] || FLAVOUR_PHOTOS[p.id]);
  if (official) {
    return <img className={`product-photo ${className}`} src={official} alt={`${p.flavorEn || p.name} fish maw collagen pudding`} loading="lazy" decoding="async" />;
  }
  if (p && p.imageVer > 0) {
    return <img className={`product-photo ${className}`} src={photoUrl(p)} alt={`${p.flavorEn || p.name} fish maw dessert`} loading="lazy" decoding="async" />;
  }
  return <Jar tone={p ? p.tone : "matcha"} size={size} floating={floating} label="小胶傲" labelEn={p ? p.cap : "JOYJAR"} />;
}
