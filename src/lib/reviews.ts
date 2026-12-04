import { prisma } from "./db";

// Creates the Review table the first time it's needed (matches the Prisma model exactly),
// so the live database doesn't need a manual `prisma db push`.
let ready: Promise<void> | null = null;
export function ensureReviews() {
  if (!ready) {
    ready = (async () => {
      await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "Review" (
        "id" TEXT NOT NULL,
        "productId" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "rating" INTEGER NOT NULL,
        "body" TEXT NOT NULL,
        "orderNum" TEXT NOT NULL,
        "hidden" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
      )`);
      await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "Review_orderNum_productId_key" ON "Review"("orderNum", "productId")`);
      await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Review_productId_hidden_idx" ON "Review"("productId", "hidden")`);
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// "Mei Ling Tan" -> "Mei Ling T."
export function publicName(raw: string) {
  const parts = String(raw || "").trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (!parts.length) return "JoyJar customer";
  if (parts.length === 1) return parts[0].slice(0, 24);
  const last = parts.pop()!;
  return (parts.join(" ").slice(0, 24) + " " + last[0].toUpperCase() + ".").trim();
}

export function normOrderNum(raw: string) {
  let s = String(raw || "").toUpperCase().replace(/[\s#]/g, "");
  if (s && !s.startsWith("JJ-")) s = "JJ-" + s.replace(/^JJ/, "");
  return s.slice(0, 20);
}

export const digits = (s: string) => String(s || "").replace(/\D/g, "").slice(-8);
