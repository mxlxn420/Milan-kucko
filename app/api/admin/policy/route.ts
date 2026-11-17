import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/adminAuth";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const policies = await prisma.bookingPolicy.findMany({
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ success: true, data: policies });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { name, depositPercent, freeCancelDays } = await req.json();
    if (!name) return NextResponse.json({ success: false, error: "Név megadása kötelező" }, { status: 400 });

    const policy = await prisma.bookingPolicy.create({
      data: {
        name,
        depositPercent: Number(depositPercent) || 30,
        freeCancelDays: Number(freeCancelDays) || 7,
      },
    });
    return NextResponse.json({ success: true, data: policy });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message }, { status: 500 });
  }
}
