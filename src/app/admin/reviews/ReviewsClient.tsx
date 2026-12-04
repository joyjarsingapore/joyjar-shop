"use client";

import { useState } from "react";

type Row = { id: string; productId: string; flavour: string; name: string; rating: number; body: string; orderNum: string; hidden: boolean; createdAt: string };

export function ReviewsClient({ rows: initial }: { rows: Row[] }) {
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
      {rows.length === 0 && <p className="adm-muted">No reviews yet. They&apos;ll show here as customers post them.</p>}
      <div className="rv-adm-list">
        {rows.map((r) => (
          <div key={r.id} className={`rv-adm ${r.hidden ? "is-hidden" : ""}`}>
            <div className="rv-adm-top">
              <b>{"★".repeat(r.rating)}<span>{"★".repeat(5 - r.rating)}</span></b>
              <strong>{r.flavour}</strong>
              <span className="adm-muted">{r.name} · {r.orderNum} · {new Date(r.createdAt).toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" })}</span>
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
