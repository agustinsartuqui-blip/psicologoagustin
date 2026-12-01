# Web del Lic. Agustín Sartuqui en Cloudflare (gratis)

## Qué contiene
- `public/`: la web (`index.html` y la foto).
- `src/index.js`: servidor (Cloudflare Worker). Responde en `/api/reserva`, recibe la solicitud de cita y la envía por WhatsApp (API Cloud de Meta) y por correo (Resend).
- `wrangler.jsonc`: configuración del proyecto. El nombre `psicologoagustin-web` debe coincidir con el nombre del proyecto en Cloudflare.
- `.env.example`: lista de variables secretas que hay que cargar en Cloudflare.

## 1. Publicar
1. En Cloudflare: Workers & Pages, Create, "Import a repository" y elegí este repositorio.
2. Dejá el nombre `psicologoagustin-web`. El comando de build va vacío y el de deploy es `npx wrangler deploy`.
3. Tocá Deploy. Si aparece un error 5xx de Cloudflare, esperá unos minutos y reintentá.
4. Al terminar te da una dirección `psicologoagustin-web.<tu-cuenta>.workers.dev` con la web funcionando.

## 2. Cargar las variables secretas
En el proyecto: Settings, Variables and Secrets. Agregá cada variable de `.env.example` como **Secret** y volvé a desplegar:
`RESEND_API_KEY`, `MAIL_TO` (para el correo) y, cuando las tengas, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TO`, `WHATSAPP_TEMPLATE`.

## 3. Correo con Resend
1. Creá una cuenta en resend.com con `agustin.sartuqui@gmail.com`.
2. Generá una API key y cargala como `RESEND_API_KEY`. En `MAIL_TO` poné el mismo correo.
3. Con el remitente de prueba `onboarding@resend.dev` los avisos llegan solo al correo con el que abriste la cuenta. Alcanza para este caso.

## 4. WhatsApp con la API Cloud de Meta
1. En developers.facebook.com creá una app de tipo Business y agregale el producto WhatsApp.
2. En la configuración de la API vas a ver un número de prueba, su **ID de número de teléfono** (`WHATSAPP_PHONE_ID`) y un token temporal. Agregá `+54 9 11 2637-9636` como destinatario de prueba y verificalo con el código que le llega.
3. Cargá `WHATSAPP_TOKEN` y `WHATSAPP_PHONE_ID`. Con `WHATSAPP_TEMPLATE=hello_world` llega el mensaje de prueba de Meta, sin los datos de la cita.
4. Para recibir los datos reales, creá una plantilla de mensaje (categoría Utilidad, idioma español) con este texto y esperá la aprobación de Meta:

   `Nueva solicitud de cita. Fecha: {{1}}. Correo: {{2}}. Celular: {{3}}. Consulta: {{4}}. Motivo: {{5}}.`

   Después poné su nombre en `WHATSAPP_TEMPLATE`.
5. El token temporal dura horas. Para uso real creá un token permanente con un usuario del sistema en Business Manager. Si usás tu número personal como emisor, deja de funcionar en la app común de WhatsApp: lo más simple es un número aparte para los avisos.

## 5. Probar
Con una fecha hábil con más de 2 días de anticipación:

```
curl -X POST https://TU-DIRECCION.workers.dev/api/reserva \
  -H "Content-Type: application/json" \
  -d '{"fecha":"2026-12-07","hora":"10:00","nombre":"Ana Prueba","email":"prueba@correo.com","celular":"+54 9 11 2345 6789","area":"Ansiedad","motivo":"Prueba de reserva desde la web"}'
```

Respuesta esperada: `{"ok":true,"whatsapp":true,"email":true}` (o `false` en el medio que todavía no configuraste). Los errores de Meta o Resend aparecen en los logs del Worker.

## Límites y cuidados
- El plan gratuito de Cloudflare Workers tiene un cupo diario de solicitudes (100.000 por día según su documentación). Para un consultorio sobra.
- No hay base de datos: la web no sabe qué horarios ya fueron tomados, así que dos pacientes pueden pedir el mismo turno. El profesional los confirma a mano.
- No hay CAPTCHA ni límite por persona. Para evitar spam conviene sumar Cloudflare Turnstile.
- Los mensajes llevan datos de salud de pacientes. Revisá la Ley 25.326 de protección de datos personales y las políticas de WhatsApp y Resend antes de salir a producción.
- Los pagos siguen siendo informativos: la web no cobra.

## WhatsApp automático sin Meta (CallMeBot)
Alternativa gratuita y no oficial para recibir el aviso en el propio WhatsApp:
1. Agendá el número +34 644 52 74 88 y enviale por WhatsApp: `I allow callmebot to send me messages`.
2. Te responde con una clave (apikey).
3. En Cloudflare cargá como Secret `CALLMEBOT_APIKEY` (la clave) y `WHATSAPP_TO` (`5491126379636`). No cargues `WHATSAPP_TOKEN`.
No es un servicio oficial de WhatsApp: puede fallar o cambiar. Para algo estable usá la API Cloud de Meta (sección 4).
