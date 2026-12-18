import { NextResponse } from "next/server";
import { Resend } from "resend";
import { validarAplicacion } from "@/lib/aplicacion";

// Las aplicaciones llegan por correo a la dueña (OWNER_EMAIL), igual que los avisos de reservas.
const EMAIL_FROM = process.env.EMAIL_FROM || "Maje Nails Academy <onboarding@resend.dev>";
const OWNER_EMAIL = process.env.OWNER_EMAIL || "";
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const escapar = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const result = validarAplicacion(body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  if (!resend || !OWNER_EMAIL) {
    console.error("Aplicación sin enviar: faltan RESEND_API_KEY u OWNER_EMAIL");
    return NextResponse.json({ error: "No pudimos enviar tu aplicación. Escríbenos por WhatsApp." }, { status: 503 });
  }

  const { nombre, whatsapp, email, programa, experiencia } = result.data;
  const filas = [
    ["Nombre", nombre],
    ["WhatsApp", whatsapp],
    ["Correo", email || "—"],
    ["Programa", programa],
    ["Experiencia", experiencia],
  ]
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0"><strong>${k}</strong></td><td>${escapar(v)}</td></tr>`)
    .join("");

  try {
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: OWNER_EMAIL,
      replyTo: email || undefined,
      subject: `Nueva aplicación: ${programa} — ${nombre}`,
      html: `<p>Nueva aplicación desde la web:</p><table>${filas}</table>`,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("Error enviando aplicación:", e);
    return NextResponse.json({ error: "No pudimos enviar tu aplicación. Escríbenos por WhatsApp." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
