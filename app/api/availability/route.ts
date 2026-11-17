import { NextResponse } from "next/server";
import { prisma }       from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [bookings, blocked] = await Promise.all([
      prisma.booking.findMany({
        where: {
          status:   { in: ["PENDING", "CONFIRMED", "PAID", "BLOCKED"] },
          checkOut: { gte: new Date() },
        },
        select: {
          checkIn:  true,
          checkOut: true,
          status:   true,
        },
      }),
      prisma.blockedPeriod.findMany({
        where: { dateTo: { gte: new Date() } },
        select: { dateFrom: true, dateTo: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        bookings: bookings.map((b) => ({
          checkIn:  b.checkIn.toISOString(),
          checkOut: b.checkOut.toISOString(),
          status:   b.status,
        })),
        blocked: blocked.map((b) => ({
          checkIn:  b.dateFrom.toISOString(),
          checkOut: b.dateTo.toISOString(),
          status:   "BLOCKED",
        })),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: (error as Error)?.message },
      { status: 500 }
    );
  }
}
