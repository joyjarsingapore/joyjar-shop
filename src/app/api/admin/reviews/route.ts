import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { ensureReviews } from "@/lib/reviews";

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
