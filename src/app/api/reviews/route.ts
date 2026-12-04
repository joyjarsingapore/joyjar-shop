import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jarsByProduct } from "@/lib/orders";
import { ensureReviews, publicName, normOrderNum, digits } from "@/lib/reviews";

export const dynamic = "force-dynamic";

// GET /api/reviews?product=pandan  -> summary + latest reviews (hidden ones left out)
export async function GET(req: Request) {
  const product = new URL(req.url).searchParams.get("product") || "";
  await ensureReviews();
  const rows = await prisma.review.findMany({
    where: { productId: product, hidden: false },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, name: true, rating: true, body: true, createdAt: true, orderNum: true },
  });
  const dist = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const r of rows) { dist[r.rating - 1]++; sum += r.rating; }
  return NextResponse.json({
    count: rows.length,
    avg: rows.length ? Math.round((sum / rows.length) * 10) / 10 : 0,
    dist,
    // never send order numbers to the browser, only where the review came from
    reviews: rows.slice(0, 60).map(({ orderNum, ...r }) => ({ ...r, via: orderNum.startsWith("WA-") ? "whatsapp" : "order" })),
  });
}

// POST { productId, orderNum, contact, name, rating, body }
// Only a paid order that included this flavour can leave a review (one per flavour per order).
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const productId = String(b.productId || "");
  const num = normOrderNum(b.orderNum);
  const contact = String(b.contact || "").trim().toLowerCase();
  const rating = Math.round(Number(b.rating));
  const body = String(b.body || "").trim().replace(/\s+\n/g, "\n").slice(0, 800);
  const name = String(b.name || "").trim().slice(0, 60);

  if (!(rating >= 1 && rating <= 5)) return NextResponse.json({ error: "Please tap a star rating." }, { status: 400 });
  if (body.length < 8) return NextResponse.json({ error: "Tell us a little more (at least a few words)." }, { status: 400 });
  if (!num || !contact) return NextResponse.json({ error: "Please fill in your order number and email or phone." }, { status: 400 });

  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) return NextResponse.json({ error: "Unknown flavour." }, { status: 404 });

  const notFound = NextResponse.json({ error: "We couldn't match that order. Check the order number (e.g. JJ-123456AB) and the email or phone you ordered with." }, { status: 404 });
  const order = await prisma.order.findUnique({ where: { num } });
  if (!order || order.status !== "paid") return notFound;

  let cd: any = {};
  try { cd = JSON.parse(order.customerDetails || "{}"); } catch {}
  const emailOk = contact.includes("@") && String(cd.email || "").trim().toLowerCase() === contact;
  const phoneOk = !contact.includes("@") && digits(contact).length >= 8 && digits(cd.phone) === digits(contact);
  if (!emailOk && !phoneOk) return notFound;

  let items: any[] = [];
  try { items = JSON.parse(order.items || "[]"); } catch {}
  const bundles = await prisma.bundle.findMany({ select: { id: true, qty: true } });
  if (!jarsByProduct(items, bundles)[productId]) {
    return NextResponse.json({ error: "That order didn't include this flavour. You can review the flavours you ordered." }, { status: 400 });
  }

  await ensureReviews();
  try {
    const r = await prisma.review.create({
      data: { productId, orderNum: num, rating, body, name: publicName(name || cd.name) },
      select: { id: true, name: true, rating: true, body: true, createdAt: true },
    });
    return NextResponse.json({ ok: true, review: { ...r, via: "order" } });
  } catch (e: any) {
    if (e?.code === "P2002") return NextResponse.json({ error: "You've already reviewed this flavour for this order. Thank you!" }, { status: 409 });
    throw e;
  }
}
