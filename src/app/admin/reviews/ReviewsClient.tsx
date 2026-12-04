"use client";

import { useState } from "react";

type Row = { id: string; productId: string; flavour: string; name: string; rating: number; body: string; orderNum: string; hidden: boolean; createdAt: string };

export function ReviewsClient({ rows: initial, flavours }: { rows: Row[]; flavours: { id: string; label: string }[] }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState("");

  const toggle = async (r: Row) => {
    setBusy(r.id);
    const res = await fetch("/api/admin/reviews", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, hidden: !r.hidden }) });
    if (res.ok) setRows((p) => p.map((x) => (x.id === r.id ? { ...x, hidden: !x.hidden } : x)));
    setBusy("");
  };
  const remove = async (r: Row) => {
    if (!window.confirm(`Delete ${r.name}'s review for good? This can't be undone.`)) return;
    setBusy(r.id);
    const res = await fetch(`/api/admin/reviews?id=${encodeURIComponent(r.id)}`, { method: "DELETE" });
    if (res.ok) setRows((p) => p.filter((x) => x.id !== r.id));
    setBusy("");
  };

  return (
    <main className="adm-wrap adm-main">
      <div className="adm-head">
        <div>
          <h1>Reviews · 评价</h1>
          <p className="adm-muted">Only customers with a paid order of that flavour can post. Reviews go up straight away. Hide one to take it off the shop (you can show it again), or delete it for good.</p>
        </div>
      </div>
      <AddReview flavours={flavours} onAdded={(r) => setRows((p) => [r, ...p])} />
      {rows.length === 0 && <p className="adm-muted">No reviews yet. They&apos;ll show here as customers post them.</p>}
      <div className="rv-adm-list">
        {rows.map((r) => (
          <div key={r.id} className={`rv-adm ${r.hidden ? "is-hidden" : ""}`}>
            <div className="rv-adm-top">
              <b>{"★".repeat(r.rating)}<span>{"★".repeat(5 - r.rating)}</span></b>
              <strong>{r.flavour}</strong>
              <span className="adm-muted">{r.name} · {r.orderNum.startsWith("WA-") ? "added by you (WhatsApp)" : r.orderNum} · {new Date(r.createdAt).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}</span>
              {r.hidden && <em>Hidden</em>}
            </div>
            <p>{r.body}</p>
            <div className="rv-adm-btns">
              <button type="button" className="adm-btn" disabled={busy === r.id} onClick={() => toggle(r)}>{r.hidden ? "Show on shop" : "Hide"}</button>
              <button type="button" className="adm-btn rv-adm-del" disabled={busy === r.id} onClick={() => remove(r)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

function AddReview({ flavours, onAdded }: { flavours: { id: string; label: string }[]; onAdded: (r: Row) => void }) {
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState(flavours[0]?.id || "");
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true); setErr("");
    const res = await fetch("/api/admin/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, name, rating, body }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(d.error || "Couldn't save.");
    onAdded({ ...d.review, flavour: flavours.find((f) => f.id === productId)?.label || productId });
    setBody(""); setName(""); setOk(false); setRating(5);
  };

  if (!open) return <p><button type="button" className="adm-btn" onClick={() => setOpen(true)}>+ Add a review a customer sent you (WhatsApp, IG…)</button></p>;
  return (
    <div className="rv-adm rv-adm-add">
      <p className="adm-muted">Paste a real customer&apos;s words exactly as they sent them. It shows on the shop as <b>&quot;Shared via WhatsApp&quot;</b>, not &quot;Verified buyer&quot;.</p>
      <div className="rv-adm-fields">
        <label>Flavour<select value={productId} onChange={(e) => setProductId(e.target.value)}>{flavours.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
        <label>Stars<select value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}</select></label>
        <label>Customer&apos;s name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mei Ling Tan (shown as Mei Ling T.)" /></label>
      </div>
      <label className="rv-adm-body">What they said<textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      <label className="rv-adm-ok"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> This is a real customer&apos;s message and they&apos;re OK with it being shown</label>
      {err && <p style={{ color: "#a3220a" }}>{err}</p>}
      <div className="rv-adm-btns">
        <button type="button" className="adm-btn" disabled={!ok || busy || !body.trim()} onClick={save}>{busy ? "Saving…" : "Add to shop"}</button>
        <button type="button" className="adm-btn rv-adm-del" onClick={() => setOpen(false)}>Close</button>
      </div>
    </div>
  );
}
