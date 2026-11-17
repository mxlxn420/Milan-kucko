import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rules = await prisma.pricingRule.findMany({
      where:   { isActive: true },
      orderBy: { priority: "desc" },
      include: { policy: true },
    });

    const data = rules.map((r) => ({
      id:              r.id,
      name:            r.name,
      pricePerNight:   r.pricePerNight,
      price3:          r.price3          ?? 0,
      price4:          r.price4          ?? 0,
      weekendPrice:    r.weekendPrice    ?? 0,
      weekendPrice3:   r.weekendPrice3   ?? 0,
      weekendPrice4:   r.weekendPrice4   ?? 0,
      childPrice2to6:  r.childPrice2to6  ?? 0,
      childPrice6to12: r.childPrice6to12 ?? 0,
      dateFrom:        r.dateFrom?.toISOString()  ?? null,
      dateTo:          r.dateTo?.toISOString()    ?? null,
      minNights:       r.minNights,
      minAdvanceDays:  r.minAdvanceDays,
      isActive:        r.isActive,
      priority:        r.priority,
      depositPercent:  r.policy?.depositPercent ?? 30,
    }));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Pricing API hiba:", error);
    return NextResponse.json(
      { success: false, error: (error as Error)?.message },
      { status: 500 }
    );
  }
}