import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { submitToIndexNow } from "@/lib/indexnow";
import sitemap from "@/app/sitemap";

// A sitemap összes URL-jének kézi beküldése az IndexNow-nak (pl. első bekötés vagy nagyobb átalakítás után).
export async function POST() {
  const denied = await requireAdmin();
  if (denied) return denied;

  const urls = sitemap().map((entry) => entry.url);
  const result = await submitToIndexNow(urls);

  return NextResponse.json({ success: result.ok, data: result }, { status: result.ok ? 200 : 502 });
}
