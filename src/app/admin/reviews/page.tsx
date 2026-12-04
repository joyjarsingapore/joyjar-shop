import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { ensureReviews } from "@/lib/reviews";
import { AdminBar } from "../AdminBar";
import { ReviewsClient } from "./ReviewsClient";

export const dynamic = "force-dynamic";

export default async function ReviewsAdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");
  await ensureReviews();
  const [reviews, products] = await Promise.all([
    prisma.review.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    prisma.product.findMany({ select: { id: true, flavorEn: true, flavorZh: true } }),
  ]);
  const names = Object.fromEntries(products.map((p) => [p.id, `${p.flavorEn} ${p.flavorZh}`]));
  return (
    <>
      <AdminBar />
      <ReviewsClient rows={reviews.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), flavour: names[r.productId] || r.productId }))} />
    </>
  );
}
