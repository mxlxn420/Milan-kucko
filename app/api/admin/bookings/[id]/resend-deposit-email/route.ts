import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseStoredExtraServices } from "@/lib/utils";
import { format } from "date-fns";
import { requireAdmin } from "@/lib/adminAuth";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const { id } = await params;
  try {
    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return NextResponse.json({ success: false, error: "Foglalás nem található" }, { status: 404 });
    }
    if (!booking.depositPaidAt) {
      return NextResponse.json({ success: false, error: "Az előleg még nincs rögzítve" }, { status: 400 });
    }

    const checkInDate = new Date(booking.checkIn);
    const periodRule = await prisma.pricingRule.findFirst({
      where: { isActive: true, dateFrom: { not: null, lte: checkInDate }, dateTo: { not: null, gte: checkInDate } },
      orderBy: { priority: "desc" },
      include: { policy: true },
    });
    const applicableRule = periodRule ?? await prisma.pricingRule.findFirst({
      where: { isActive: true, dateFrom: null, dateTo: null },
      orderBy: { priority: "desc" },
      include: { policy: true },
    });
    const depositPercent = applicableRule?.policy?.depositPercent ?? 30;
    const freeCancelDays = applicableRule?.policy?.freeCancelDays ?? 11;

    const { sendDepositConfirmationEmail } = await import("@/lib/email");
    await sendDepositConfirmationEmail({
      guestName:             booking.guestName,
      guestEmail:            booking.guestEmail,
      guestPhone:            booking.guestPhone     ?? undefined,
      guestAddress:          booking.guestAddress   ?? undefined,
      checkIn:               format(new Date(booking.checkIn),  "yyyy-MM-dd"),
      checkOut:              format(new Date(booking.checkOut), "yyyy-MM-dd"),
      nights:                booking.nights,
      guests:                booking.numberOfGuests,
      numberOfAdults:        booking.numberOfAdults        ?? undefined,
      numberOfTeens:         booking.numberOfTeens         ?? undefined,
      numberOfBabies:        booking.numberOfBabies        ?? undefined,
      numberOfChildren2to6:  booking.numberOfChildren2to6  ?? undefined,
      numberOfChildren6to12: booking.numberOfChildren6to12 ?? undefined,
      totalPrice:            booking.totalPrice,
      depositAmount:         booking.depositPaidAmount ?? booking.depositAmount,
      depositPercent,
      freeCancelDays,
      depositMethod:         booking.depositPaidMethod,
      depositPaidAt:         format(new Date(booking.depositPaidAt), "yyyy. MM. dd."),
      bookingId:             booking.id,
      basePrice:             booking.basePrice       ?? undefined,
      touristTax:            booking.touristTax      ?? undefined,
      childPrice2to6:        booking.childPrice2to6  ?? undefined,
      childPrice6to12:       booking.childPrice6to12 ?? undefined,
      extraServices: Array.isArray(booking.extraServices)
        ? parseStoredExtraServices(booking.extraServices)
        : undefined,
      discountPercent: booking.discountPercent ?? undefined,
      discountAmount:  booking.discountAmount  ?? undefined,
      notes:           booking.notes,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error)?.message ?? "Email küldési hiba" }, { status: 500 });
  }
}
