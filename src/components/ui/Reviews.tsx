"use client";

import React, { useEffect, useState } from "react";

type Review = { id: string; name: string; rating: number; body: string; createdAt: string; via?: string };
type Data = { count: number; avg: number; dist: number[]; reviews: Review[] };

// one shared fetch per flavour, so the summary under the title and the section below agree
const cache: Record<string, Promise<Data>> = {};
function load(productId: string, fresh = false) {
  if (fresh || !cache[productId]) {
    cache[productId] = fetch(`/api/reviews?product=${encodeURIComponent(productId)}`)
      .then((r) => (r.ok ? r.json() : { count: 0, avg: 0, dist: [0, 0, 0, 0, 0], reviews: [] }))
      .catch(() => ({ count: 0, avg: 0, dist: [0, 0, 0, 0, 0], reviews: [] }));
  }
  return cache[productId];
}
function useReviews(productId: string) {
  const [data, setData] = useState<Data | null>(null);
  const [v, setV] = useState(0);
  useEffect(() => { let on = true; setData(null); load(productId, v > 0).then((d) => on && setData(d)); return () => { on = false; }; }, [productId, v]);
  return { data, reload: () => setV((x) => x + 1) };
}

export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  return (
    <span className="rv-stars" style={{ fontSize: size }} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="rv-star"><span style={{ width: `${Math.max(0, Math.min(1, value - i + 1)) * 100}%` }}>★</span>★</span>
      ))}
    </span>
  );
}

/* small line under the product name */
export function ReviewSummary({ productId }: { productId: string }) {
  const { data } = useReviews(productId);
  if (!data) return <a href="#reviews" className="rv-summary is-loading">&nbsp;</a>;
  return (
    <a href="#reviews" className="rv-summary" data-nofish="1">
      {data.count ? <><Stars value={data.avg} size={16} /> <b>{data.avg.toFixed(1)}</b> · {data.count} review{data.count > 1 ? "s" : ""}</> : <>☆ Be the first to review</>}
    </a>
  );
}

const when = (iso: string) => new Date(iso).toLocaleDateString("en-SG", { month: "short", year: "numeric" });

export function ProductReviews({ productId, flavour, flavourZh }: { productId: string; flavour: string; flavourZh?: string }) {
  const { data, reload } = useReviews(productId);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(6);
  const [sort, setSort] = useState<"new" | "high" | "low">("new");
  const [prefill, setPrefill] = useState("");
  useEffect(() => {
    const o = new URLSearchParams(window.location.search).get("review");
    if (o) { setPrefill(o); setOpen(true); setTimeout(() => document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" }), 400); }
  }, []);

  const list = (data?.reviews || []).slice().sort((a, b) =>
    sort === "high" ? b.rating - a.rating : sort === "low" ? a.rating - b.rating : 0);

  return (
    <section className="rv" id="reviews">
      <div className="rv-head">
        <div>
          <p className="rv-kicker">Reviews · 顾客评价</p>
          <h2 className="rv-title">What people say about <em>{flavour}</em>{flavourZh ? <span> {flavourZh}</span> : null}</h2>
        </div>
        <button type="button" className="rv-write" data-nofish="1" onClick={() => setOpen((o) => !o)}>{open ? "Close" : "✍️ Write a review"}</button>
      </div>

      {open && <ReviewForm productId={productId} flavour={flavour} initialOrder={prefill} onDone={() => { reload(); }} />}

      {!data ? (
        <div className="rv-empty">Loading reviews…</div>
      ) : data.count === 0 ? (
        <div className="rv-empty">
          <b>No reviews yet for {flavour}.</b>
          <span>Tried it? Be the first! You&apos;ll just need your order number. 欢迎留下第一条评价！</span>
        </div>
      ) : (
        <>
          <div className="rv-sumbox">
            <div className="rv-big">
              <b>{data.avg.toFixed(1)}</b>
              <Stars value={data.avg} size={22} />
              <span>{data.count} review{data.count > 1 ? "s" : ""} from real customers</span>
            </div>
            <div className="rv-bars">
              {[5, 4, 3, 2, 1].map((n) => (
                <div key={n} className="rv-bar">
                  <span>{n}★</span>
                  <i><b style={{ width: `${(data.dist[n - 1] / data.count) * 100}%` }} /></i>
                  <em>{data.dist[n - 1]}</em>
                </div>
              ))}
            </div>
          </div>

          <div className="rv-sort">
            {([["new", "Newest"], ["high", "Highest"], ["low", "Lowest"]] as const).map(([k, l]) => (
              <button key={k} type="button" data-nofish="1" className={sort === k ? "is-on" : ""} onClick={() => setSort(k)}>{l}</button>
            ))}
          </div>

          <div className="rv-list">
            {list.slice(0, shown).map((r) => (
              <article key={r.id} className="rv-card">
                <Stars value={r.rating} size={16} />
                <p>{r.body}</p>
                <footer><b>{r.name}</b> {r.via === "whatsapp" ? <span className="rv-verified rv-wa">💬 Shared via WhatsApp</span> : <span className="rv-verified">✓ Verified buyer</span>} <span className="rv-date">{when(r.createdAt)}</span></footer>
              </article>
            ))}
          </div>
          {list.length > shown && <button type="button" className="rv-more" data-nofish="1" onClick={() => setShown((s) => s + 6)}>Show more reviews</button>}
        </>
      )}
    </section>
  );
}

function ReviewForm({ productId, flavour, initialOrder = "", onDone }: { productId: string; flavour: string; initialOrder?: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [orderNum, setOrderNum] = useState(initialOrder);
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await fetch("/api/reviews", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, rating, body, name, orderNum, contact }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok) { setMsg({ ok: true, text: "Thank you! Your review is up 🎉 谢谢你的评价！" }); setRating(0); setBody(""); onDone(); }
    else setMsg({ ok: false, text: d.error || "Something went wrong. Please try again." });
  };

  const labels = ["", "Not for me", "It's okay", "Good", "Really good", "Love it!"];
  return (
    <form className="rv-form" onSubmit={submit}>
      <p className="rv-form-note">Only customers who ordered {flavour} can review it, so every review here is real. 只有购买过的顾客才能评价。</p>
      <div className="rv-pick" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" data-nofish="1" aria-label={`${i} star${i > 1 ? "s" : ""}`}
            className={(hover || rating) >= i ? "is-on" : ""} onMouseEnter={() => setHover(i)} onClick={() => setRating(i)}>★</button>
        ))}
        <span>{labels[hover || rating] || "Tap to rate"}</span>
      </div>
      <label>Your review<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={800} placeholder={`How was the ${flavour}? Texture, sweetness, cold or warm…`} required /></label>
      <div className="rv-row">
        <label>Name shown<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Mei Ling T." /></label>
        <label>Order number<input value={orderNum} onChange={(e) => setOrderNum(e.target.value)} placeholder="JJ-123456AB" required autoCapitalize="characters" /></label>
      </div>
      <label>Email or phone you ordered with<input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="So we know it's really you (not shown)" required /></label>
      {msg && <p className={`rv-msg ${msg.ok ? "is-ok" : "is-err"}`}>{msg.text}</p>}
      <button type="submit" className="rv-submit" data-nofish="1" disabled={busy}>{busy ? "Posting…" : "Post my review"}</button>
    </form>
  );
}
