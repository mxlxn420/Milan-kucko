import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HERO_DEFAULTS } from "@/lib/contentDefaults";
import { requireAdmin } from "@/lib/adminAuth";
import { revalidatePublicPages } from "@/lib/revalidate";

const DEFAULTS = { id: "singleton", ...HERO_DEFAULTS };

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const hero = await prisma.heroContent.findUnique({ where: { id: "singleton" } });
    return NextResponse.json({ success: true, data: hero ?? DEFAULTS });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const body = await req.json();
    const { subtitle, titleBefore, titleEmphasis, titleAfter, description, highlights, slides } = body;

    if (!subtitle || !titleBefore || !titleEmphasis || !titleAfter || !description || !highlights || !slides) {
      return NextResponse.json({ success: false, error: "Hiányzó kötelező mezők" }, { status: 400 });
    }

    const hero = await prisma.heroContent.upsert({
      where:  { id: "singleton" },
      update: { subtitle, titleBefore, titleEmphasis, titleAfter, description, highlights, slides },
      create: { id: "singleton", subtitle, titleBefore, titleEmphasis, titleAfter, description, highlights, slides },
    });

    revalidatePublicPages();
    return NextResponse.json({ success: true, data: hero });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message }, { status: 500 });
  }
}
