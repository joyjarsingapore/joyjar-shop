"use client";

import React from "react";
import { ProductPhoto, photoUrl } from "./ProductPhoto";
import Link from "next/link";
import { Label, Btn, Wave } from "./components";
import { WellnessGiftBox } from "./GiftBox3D";
import { JingleInline } from "./Jingle";
import { Burst, Squiggle } from "./Fun";
import { BENEFITS, DISCLAIMER, DISCLAIMER_ZH } from "@/lib/constants";

export function priceStr(n: number) {
  return "$" + (Number.isInteger(n) ? n : Number(n).toFixed(2));
}

function HeroVideo() {
  const ref = React.useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      v.pause();
      setPaused(true);
      return;
    }
    v.play()?.catch(() => setPaused(true));
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.play()?.catch(() => {});
    } else {
      v.pause();
    }
  };

  return (
    <div className="hero-video">
      <video
        ref={ref}
        src="/video/joyjar-hero-v3.mp4"
        poster="/video/joyjar-hero-v3-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="A woman savouring a spoonful of JoyJar fish maw pudding, jar in hand"
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
      />
      <div className="hero-stickers" aria-hidden="true">
        <Burst>Pop!<small>film it · $5 off</small></Burst>
        <span className="fun-dot-sticker"><span><b>Gold</b>spoon free with Box of 6<small>$68</small></span></span>
      </div>
      <button
        type="button"
        className="hero-video-toggle"
        onClick={toggle}
        aria-label={paused ? "Play video" : "Pause video"}
      >
        {paused ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2l10 6-10 6z" /></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" /></svg>
        )}
      </button>
    </div>
  );
}

export function Hero({ heroLayout = "split", bundles, deliveryConfig }: any) {
  const six = bundles.find((b: any) => b.qty > 1) || bundles[0] || { price: 68 };
  const one = bundles.find((b: any) => b.qty === 1) || bundles[0] || { price: 15.8 };
  return (
    <section className={`hero hero-${heroLayout}`}>
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <Label zh="鲜炖花胶 · 新加坡制作">Fresh fish maw, in a jar</Label>
          <h1 className="hero-title">
            <span className="fun-blob">Joy to</span> <em>the World!<Squiggle /></em>
          </h1>
          <p className="hero-zh">一罐花胶，满满胶傲</p>
          <JingleInline />
          <p className="hero-lede">
            Golden fish maw, double-boiled for a full hour with real ingredients and fresh milk.
            Four flavours, no preservatives, made fresh in Singapore.
          </p>
          <div className="hero-cta">
            <Btn onClick={() => {
              document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
            }}>Shop the jars · 选购</Btn>
            <Btn variant="ghost" onClick={() => {
              document.getElementById("kitchen")?.scrollIntoView({ behavior: "smooth" });
            }}>See how it&apos;s made · 制作过程</Btn>
          </div>
          <div className="hero-meta">
            <span><strong>{priceStr(six.price)}</strong> / box of 6</span>
            <span className="dot">·</span>
            <span>{priceStr(one.price)} / single jar</span>
            <span className="dot">·</span>
            <span>Free delivery over {priceStr(deliveryConfig?.freeThreshold || 50)}</span>
          </div>
        </div>
        <div className="hero-art hero-art-video">
          <HeroVideo />
        </div>
      </div>
    </section>
  );
}

export function BundleCard({ b, deliveryConfig }: any) {
  const free = b.price >= (deliveryConfig?.freeThreshold || 50);
  return (
    <div className={`bundle-card ${b.featured ? "is-featured" : ""}`}>
      {b.featured && <span className="ribbon">最超值 · Best Value</span>}
      {b.imageVer > 0 && <div className="bundle-photo"><img src={photoUrl(b)} alt={b.title} loading="lazy" /></div>}
      <div className="bundle-top">
        <span className="bundle-zh">{b.titleZh}</span>
        <h3 className="bundle-title">{b.title}</h3>
      </div>
      <div className="bundle-price">
        <span className="bundle-amt">{priceStr(b.price)}</span>
        <span className="bundle-unit">/ {b.qty} {b.qty > 1 ? "jars" : "jar"}</span>
      </div>
      <p className="bundle-note">{b.note}</p>
      <p className="bundle-ship">{free ?
        "Free delivery 免运费" :
        `+ ${priceStr(deliveryConfig?.baseFee || 6)} delivery · free over ${priceStr(deliveryConfig?.freeThreshold || 50)}`}</p>
      <Link href={`/product/${b.id}`} passHref legacyBehavior>
        <Btn variant={b.featured ? "primary" : "ghost"} as="a">Choose · 选择</Btn>
      </Link>
    </div>
  );
}

export function FlavorCard({ p }: any) {
  return (
    <Link href={`/product/${p.id}`} className="flavor-card" data-nofish="1">
      <div className="flavor-jar"><ProductPhoto p={p} size={0.72} /></div>
      <div className="flavor-body">
        <h3 className="flavor-name">{p.flavorEn}</h3>
        <p className="flavor-zh">{p.flavorZh}</p>
        <p className="flavor-blurb">{p.blurb}</p>
        <span className="flavor-cta">View jar · 查看 →</span>
      </div>
    </Link>
  );
}

export function Benefits() {
  return (
    <section className="benefits" id="benefits">
      <div className="wrap">
        <div className="section-head">
          <Label zh="海八珍">The Eight Treasures of the Sea</Label>
          <h2 className="section-title">Why we love fish maw</h2>
          <p className="section-lede">
            Fish maw has been a treasured ingredient in Chinese kitchens for generations.
            We keep it simple: good maw, real ingredients, slow heat and nothing artificial.
          </p>
        </div>
        <div className="benefit-grid">
          {BENEFITS.map((b: any, i: number) =>
            <div className="benefit-card" key={i}>
              <span className="benefit-num">{String(i + 1).padStart(2, "0")}</span>
              <h4 className="benefit-zh">{b.zh}</h4>
              <p className="benefit-en-title">{b.en}</p>
              <p className="benefit-body">{b.body}</p>
            </div>
          )}
        </div>
        <p className="benefit-disclaimer">{DISCLAIMER}<br /><span>{DISCLAIMER_ZH}</span></p>
      </div>
    </section>
  );
}

export function GiftBlock({ bundles }: any) {
  const boxBundle = bundles.find((b: any) => b.qty > 1) || bundles[0] || {};
  return (
    <section className="gift" id="gift">
      <div className="wrap gift-inner">
        <div className="gift-art">
          <WellnessGiftBox />
        </div>
        <div className="gift-copy">
          <Label zh="送礼 · 心意">A Gift of Wellness</Label>
          <h2 className="section-title">Joy to <em>your friends!</em></h2>
          <p className="section-lede">
            Six jars, mixed and matched, gift-ready with free delivery. For the friend who works too late,
            the mum who never rests, and you.
          </p>
          <Link href={`/product/${boxBundle.id}`} passHref legacyBehavior>
            <Btn as="a">Send a box · 送出礼盒</Btn>
          </Link>
        </div>
      </div>
    </section>
  );
}
