// app/api/reserva-vip/enlace/route.js
// Firma un enlace de reserva con monto personalizado. Solo para la administradora del panel.
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/requireAdmin";
import { crearEnlaceMonto } from "@/lib/pagos.mjs";

export async function POST(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const secreto = process.env.RESERVA_VIP_SECRET;
  if (!secreto) {
    return NextResponse.json({ error: "Falta configurar RESERVA_VIP_SECRET en el servidor." }, { status: 500 });
  }

  const { plan, monto } = await req.json().catch(() => ({}));
  const base = process.env.NEXT_PUBLIC_BASE_URL || new URL(req.url).origin;
  const url = crearEnlaceMonto({ base, plan, monto: String(monto ?? ""), secreto });
  if (!url) {
    return NextResponse.json({ error: "Escribe un monto entre 1 y 10.000 USD, con hasta dos decimales." }, { status: 400 });
  }
  return NextResponse.json({ url });
}
