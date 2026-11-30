# Web del Lic. Agustín Sartuqui en Cloudflare Pages (gratis)

## Qué contiene
- `index.html` y `foto-agustin-sartuqui.jpg`: la web.
- `functions/api/reserva.js`: servidor (Cloudflare Pages Function). Recibe la solicitud de cita y la envía por WhatsApp (API Cloud de Meta) y por correo (Resend).
- `.env.example`: lista de variables que hay que cargar en Cloudflare.

La carpeta `functions` tiene que quedar en la raíz del proyecto, junto a `index.html`.

## 1. Publicar en Cloudflare Pages
1. Creá una cuenta en cloudflare.com (no hace falta tarjeta para el plan gratuito).
2. Subí esta carpeta a un repositorio privado de GitHub: github.com, "New repository", y después "Add file", "Upload files" (subí también la carpeta `functions`).
3. En Cloudflare, andá a "Workers & Pages", "Create", elegí **Pages** y "Connect to Git". Elegí el repositorio.
4. En la configuración de compilación dejá vacíos el comando de build y el framework. Como carpeta de salida poné `/` (o dejá el valor por defecto si ya sirve la raíz). Tocá "Save and Deploy".
5. Al terminar te da una dirección `tu-sitio.pages.dev` con la web funcionando.

Alternativa sin GitHub: con Node.js instalado, ejecutá `npx wrangler pages deploy .` dentro de la carpeta. La carga arrastrando archivos en el panel no compila las funciones, por eso no sirve para este caso.

Los nombres de los menús de Cloudflare cambian con frecuencia. Si algo no coincide, buscá "Pages" y "Functions" en developers.cloudflare.com.

## 2. Cargar las variables secretas
En el proyecto: Settings, Variables and Secrets (o "Environment variables"). Agregá cada variable de `.env.example` como **secreto** y volvé a desplegar:
`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TO`, `WHATSAPP_TEMPLATE`, `RESEND_API_KEY`, `MAIL_TO`.

## 3. Correo con Resend
1. Creá una cuenta en resend.com con `agustin.sartuqui@gmail.com`.
2. Generá una API key y cargala como `RESEND_API_KEY`.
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
Con la web publicada, y una fecha hábil con más de 2 días de anticipación:

```
curl -X POST https://TU-SITIO.pages.dev/api/reserva \
  -H "Content-Type: application/json" \
  -d '{"fecha":"2026-12-07","hora":"10:00","email":"prueba@correo.com","celular":"+54 9 11 2345 6789","area":"Ansiedad","motivo":"Prueba de reserva desde la web"}'
```

Respuesta esperada: `{"ok":true,"whatsapp":true,"email":true}`. Los errores de Meta o Resend aparecen en los logs del proyecto (Cloudflare, "Functions", "Real-time logs").

## Límites y cuidados
- El plan gratuito de Cloudflare cuenta las solicitudes de las funciones dentro de un cupo diario compartido (100.000 por día según su documentación). Para un consultorio sobra.
- No hay base de datos: la web no sabe qué horarios ya fueron tomados, así que dos pacientes pueden pedir el mismo turno. El profesional los confirma a mano.
- No hay CAPTCHA ni límite por persona. Para evitar spam conviene sumar Cloudflare Turnstile.
- Los mensajes llevan datos de salud de pacientes. Revisá la Ley 25.326 de protección de datos personales y las políticas de WhatsApp y Resend antes de salir a producción.
- Los pagos siguen siendo informativos: la web no cobra.
