// Cloudflare Worker: responde en /api/reserva y entrega la web (carpeta public).
// Recibe la solicitud de cita y la envía por WhatsApp (API Cloud de Meta) y por correo (Resend).
// Sin dependencias. Los secretos viven en las variables del proyecto, nunca en la web.

const HORARIOS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00"];
const AREAS = ["Ansiedad", "Depresión", "Adicciones", "Ludopatía", "Terapia de pareja", "Otro motivo"];
const PAGOS = ["Tarjeta de débito", "Tarjeta de crédito", "PayPal", "Transferencia"];
const DIAS_ANTICIPACION = 2;
const DIAS_MAXIMO = 90;
const TZ = "America/Argentina/Buenos_Aires";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function hoyEnBuenosAires(now = new Date()) {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(iso + "T00:00:00Z");
}

function limpiar(t, max) {
  return String(t == null ? "" : t).replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max);
}

function validar(b, now = new Date()) {
  if (!b || typeof b !== "object") return "Solicitud inválida.";
  const fecha = limpiar(b.fecha, 10), hora = limpiar(b.hora, 5);
  const nombre = limpiar(b.nombre, 80), email = limpiar(b.email, 120), celular = limpiar(b.celular, 30);
  const area = limpiar(b.area, 40), motivo = limpiar(b.motivo, 600);
  const pagoIn = limpiar(b.pago, 30), pago = PAGOS.includes(pagoIn) ? pagoIn : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "Fecha inválida.";
  const d = new Date(fecha + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== fecha) return "Fecha inválida.";
  const dias = Math.round((d - hoyEnBuenosAires(now)) / 86400000);
  if (dias < DIAS_ANTICIPACION) return "La cita debe reservarse con al menos dos días de anticipación.";
  if (dias > DIAS_MAXIMO) return "La fecha está fuera del período de reserva.";
  const wd = d.getUTCDay();
  if (wd === 0 || wd === 6) return "Solo se atiende de lunes a viernes.";
  if (!HORARIOS.includes(hora)) return "Horario inválido.";
  if (nombre.length < 3 || !/\s/.test(nombre)) return "Ingresá nombre y apellido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "Correo electrónico inválido.";
  const dig = celular.replace(/\D/g, "");
  if (dig.length < 8 || dig.length > 15 || /[^\d\s+()\-]/.test(celular)) return "Celular inválido.";
  if (!AREAS.includes(area)) return "Motivo de consulta inválido.";
  if (motivo.length < 10) return "El motivo de consulta es muy corto.";
  return { fecha, hora, nombre, email, celular, area, motivo, pago };
}

function fechaLarga(f) {
  const d = new Date(f + "T00:00:00Z");
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

function resumen(c) {
  return [
    "Solicitud de cita con el Lic. Agustín Sartuqui",
    `Fecha: ${fechaLarga(c.fecha)}`,
    `Hora: ${c.hora} h (Buenos Aires, GMT-3)`,
    `Paciente: ${c.nombre}`,
    `Correo: ${c.email}`,
    `Celular: ${c.celular}`,
    `Consulta: ${c.area}`,
    `Motivo: ${c.motivo}`,
    ...(c.pago ? [`Medio de pago preferido: ${c.pago}`] : []),
  ].join("\n");
}

async function enviarWhatsAppCallMeBot(c, env) {
  const tel = String(env.WHATSAPP_TO || "").replace(/\D/g, "");
  const url = "https://api.callmebot.com/whatsapp.php?phone=" + tel +
    "&text=" + encodeURIComponent(resumen(c)) + "&apikey=" + encodeURIComponent(env.CALLMEBOT_APIKEY);
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("CallMeBot " + r.status + " " + (await r.text()).slice(0, 200));
}

async function enviarWhatsApp(c, env) {
  if (env.CALLMEBOT_APIKEY && env.WHATSAPP_TO && !env.WHATSAPP_TOKEN) return enviarWhatsAppCallMeBot(c, env);
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TO } = env;
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID || !WHATSAPP_TO) throw new Error("WhatsApp sin configurar");
  const plantilla = env.WHATSAPP_TEMPLATE || "hello_world";
  const idioma = env.WHATSAPP_LANG || (plantilla === "hello_world" ? "en_US" : "es");
  const template = { name: plantilla, language: { code: idioma } };
  if (plantilla !== "hello_world") {
    // La plantilla debe tener 5 variables: {{1}} fecha y hora, {{2}} correo, {{3}} celular, {{4}} consulta, {{5}} motivo.
    const vals = [`${fechaLarga(c.fecha)}, ${c.hora} h`, `${c.nombre} (${c.email})`, c.celular, c.area, c.motivo + (c.pago ? ` | Pago: ${c.pago}` : "")];
    template.components = [{ type: "body", parameters: vals.map((text) => ({ type: "text", text: limpiar(text, 500) })) }];
  }
  const version = env.WHATSAPP_API_VERSION || "v21.0";
  const r = await fetch(`https://graph.facebook.com/${version}/${WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: String(WHATSAPP_TO).replace(/\D/g, ""), type: "template", template }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("WhatsApp " + r.status + " " + (await r.text()).slice(0, 300));
}

async function enviarCorreo(c, env) {
  const { RESEND_API_KEY, MAIL_TO } = env;
  if (!RESEND_API_KEY || !MAIL_TO) throw new Error("Correo sin configurar");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.MAIL_FROM || "Reservas web <onboarding@resend.dev>",
      to: [MAIL_TO],
      reply_to: c.email,
      subject: `Solicitud de cita: ${fechaLarga(c.fecha)}, ${c.hora} h`,
      text: resumen(c),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("Correo " + r.status + " " + (await r.text()).slice(0, 300));
}

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });
}

async function reservar(request, env) {
  let body = null;
  try { body = await request.json(); } catch { body = null; }
  const c = validar(body);
  if (typeof c === "string") return json({ ok: false, error: c }, 400);

  const [wa, mail] = await Promise.allSettled([enviarWhatsApp(c, env), enviarCorreo(c, env)]);
  if (wa.status === "rejected") console.error(wa.reason.message);
  if (mail.status === "rejected") console.error(mail.reason.message);
  const whatsapp = wa.status === "fulfilled", email = mail.status === "fulfilled";
  if (!whatsapp && !email) return json({ ok: false, error: "No se pudo enviar la solicitud." }, 502);
  return json({ ok: true, whatsapp, email });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/reserva") {
      if (request.method === "POST") return reservar(request, env);
      return json({ ok: false, error: "Método no permitido." }, 405, { Allow: "POST" });
    }
    return env.ASSETS.fetch(request);
  },
};
