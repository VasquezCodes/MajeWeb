import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/requireAdmin";
import { resolverReserva } from "@/lib/pagos.mjs";

export async function POST(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const datos = await req.json().catch(() => null);
  const vip = datos?.plan && resolverReserva(datos);
  if (!vip) {
    return NextResponse.json({ error: "Selecciona un programa VIP de precio fijo." }, { status: 400 });
  }
  const base = process.env.NEXT_PUBLIC_BASE_URL || new URL(req.url).origin;
  return NextResponse.json({ url: new URL(`/reserva-vip?plan=${vip.plan}`, base).href });
}
