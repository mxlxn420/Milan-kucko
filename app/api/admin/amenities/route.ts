import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AMENITIES_DEFAULTS } from "@/lib/contentDefaults";
import { requireAdmin } from "@/lib/adminAuth";
import { revalidatePublicPages } from "@/lib/revalidate";

const DEFAULTS = { id: "singleton", ...AMENITIES_DEFAULTS };

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const amenities = await prisma.amenitiesContent.findUnique({ where: { id: "singleton" } });
    return NextResponse.json({ success: true, data: amenities ?? DEFAULTS });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const { subtitle, heading, description, items } = body;

    if (!subtitle || !heading || !description || !items) {
      return NextResponse.json({ success: false, error: "Hi\u00E1nyz\u00F3 k\u00F6telez\u0151 mez\u0151k" }, { status: 400 });
    }

    const amenities = await prisma.amenitiesContent.upsert({
      where:  { id: "singleton" },
      update: { subtitle, heading, description, items },
      create: { id: "singleton", subtitle, heading, description, items },
    });

    revalidatePublicPages();
    return NextResponse.json({ success: true, data: amenities });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message }, { status: 500 });
  }
}
