import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { ensureReviews, publicName } from "@/lib/reviews";
import crypto from "crypto";

// PUT { id, hidden }  -> hide / show a review
export async function PUT(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  await ensureReviews();
  await prisma.review.update({ where: { id: String(b.id || "") }, data: { hidden: !!b.hidden } });
  return NextResponse.json({ ok: true });
}

// DELETE ?id=...
export async function DELETE(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id") || "";
  await ensureReviews();
  await prisma.review.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

// POST { productId, name, rating, body } -> add a real review a customer sent another way (e.g. WhatsApp).
// Shown on the shop as "Shared via WhatsApp", not "Verified buyer".
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const productId = String(b.productId || "");
  const rating = Math.round(Number(b.rating));
  const body = String(b.body || "").trim().slice(0, 1200);
  if (!(rating >= 1 && rating <= 5) || body.length < 2) return NextResponse.json({ error: "Add a star rating and the customer's words." }, { status: 400 });
  const p = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!p) return NextResponse.json({ error: "Pick a flavour." }, { status: 400 });
  await ensureReviews();
  const r = await prisma.review.create({
    data: { productId, rating, body, name: publicName(String(b.name || "")), orderNum: "WA-" + crypto.randomBytes(6).toString("hex") },
  });
  return NextResponse.json({ ok: true, review: { ...r, createdAt: r.createdAt.toISOString() } });
}
