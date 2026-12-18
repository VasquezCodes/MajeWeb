# Plataforma de alumnas: plan

**Fecha:** 2026-12-18 · **Origen:** reunión con Maje del 5 de diciembre de 2026 · **Referencia:** Fabinance Academy

Objetivo: que la alumna entre con usuario y contraseña después de comprar y tenga en un solo sitio sus programas, el material, las grabaciones, las llamadas y el contacto con Maje, sin WhatsApp ni gestión manual y sin pagar Hotmart.

## 1. Lo que hay hoy (comprobado en el repo)

- Next.js 16 (App Router, JS/JSX), desplegado en Vercel. Contenido en Sanity, datos en Firebase (Firestore), pagos con Stripe Checkout y un webhook (`app/api/stripe/webhook/route.js`) que guarda `orders` y `bookings` y manda correos con Resend.
- Firebase Auth ya se usa con email y contraseña para el login de `/admin`. `firebase-admin` ya está instalado y configurado en el servidor.
- **Servidor gratuito:** el repo no dice qué plan de Vercel se usa y no tengo acceso a la cuenta. Si es Hobby (el gratuito), sus condiciones solo permiten uso personal o no comercial, y la web ya cobra con Stripe. Hobby aguanta las páginas de la plataforma, pero **no sirve para vídeo** (cada respuesta de una función tiene un límite de 4,5 MB y el ancho de banda es limitado), así que los vídeos irán siempre directos desde un servicio de vídeo, nunca a través de Vercel.
- **Base de datos:** ya existe, es Firestore. En el plan gratuito (Spark) aguanta de sobra el volumen previsto (1 GiB, 50.000 lecturas al día). Lo que **no** tiene el plan gratuito es Cloud Storage: desde febrero de 2026 hace falta el plan Blaze (de pago por uso, con cuota gratuita) para guardar archivos en Firebase. No sé en qué plan está el proyecto; hay que mirarlo en la consola.
- **Riesgo que ya existe y conviene arreglar aparte:** las rutas `app/api/admin/*` (reservas, días bloqueados, reserva manual) no comprueban quién llama. Cualquiera que conozca la URL puede leer las reservas con nombre, email y teléfono de las clientas, y borrarlas. La plataforma no repetirá ese patrón: todo se comprueba en el servidor.

## 2. Dónde vive: dentro de esta misma app

En `/alumnas` dentro de este mismo proyecto, no en una app aparte.

- Comparte lo que ya funciona: Firebase Auth, Firestore, el webhook de Stripe y los correos de Resend. Una app aparte obligaría a duplicar el webhook o a sincronizar dos bases de datos.
- Un solo despliegue y un solo repo para un equipo de una persona.
- Si más adelante se quiere `campus.dominio.com`, se apunta un subdominio a la misma app sin rehacer nada.
- La plataforma no toca las páginas públicas: vive en su propia carpeta (`app/alumnas`, `app/api/alumnas`, `lib/alumnas`).

## 3. Alta de la alumna y relación con Stripe

Modelo de datos en Firestore, solo accesible desde el servidor:

- `programs/{programId}`: título, `accessDays` (60 por defecto, configurable por programa) y la lista de materiales descargables.
- `enrollments/{uid}_{programId}`: alumna, programa, `startsAt`, `expiresAt` y el `orderId` de Stripe que la originó.

Flujo:

1. La alumna paga con Stripe Checkout como hoy. La sesión de Checkout lleva en `metadata` un `program_id`.
2. El webhook actual, al recibir `checkout.session.completed` con `program_id`, llama a una sola función `concederAcceso({ email, nombre, programId, orderId })`:
   - crea la usuaria en Firebase Auth si no existe (sin contraseña),
   - crea o amplía su matrícula: `expiresAt = hoy + accessDays` del programa en ese momento,
   - le envía por Resend un enlace para elegir su contraseña (enlace estándar de Firebase, la contraseña nunca viaja por correo).
3. El webhook ya evita duplicados por `orderId`, así que un reintento de Stripe no crea dos matrículas.

**Encaje con el otro worker (reserva VIP y Asesoría Express):** no toco sus páginas ni sus checkouts. Mi parte es `concederAcceso` y la rama del webhook que la llama cuando ve `program_id`. Si alguno de sus productos debe dar acceso a la plataforma, basta con que su sesión de Checkout añada `program_id` a la `metadata`; el resto lo hace el webhook. Si los dos tocamos el webhook, el cambio mío es una rama nueva al principio del manejador, fácil de fusionar.

Mientras no se decida qué producto da acceso a qué programa, Maje o Roberto pueden dar de alta a mano con un script (`scripts/alta-alumna.mjs`) que llama a la misma función.

## 4. Fases

| Fase | Qué entra |
|------|-----------|
| **1. Acceso y mis programas** | Login con email y contraseña (Firebase Auth), recuperar contraseña, alta automática tras el pago (sección 3) y script de alta manual, vista "Mis programas" con días restantes y material descargable. Todo comprobado en el servidor. |
| **2. Cursos y grabaciones** | Lecciones en vídeo por programa y la grabación de la llamada de cada alumna, servidas con URLs firmadas que caducan. Panel sencillo en `/admin` para crear programas, subir material y ver alumnas. |
| **3. Llamadas y chat** | Calendario para reservar la próxima llamada (sábados y domingos) y chat privado alumna–Maje para correcciones con fotos. |
| **4. Comunidad y clases en vivo** | Muro de prácticas con fotos y comentarios; clases en vivo visibles solo para quien compró ese módulo. |
| **5. Tienda interna** | Productos adicionales con Stripe Checkout, reutilizando el patrón de pago que ya existe. |

## 5. Vídeos (unos 100 vídeos de 1 GB, unos 100 GB)

Supuestos para el coste: los 100 GB son unas 75 horas de vídeo (4.500 minutos). Las alumnas ven en total unas 500 horas al mes (por ejemplo, 50 alumnas activas a 10 horas cada una), unos 750 GB de tráfico. Precios leídos en las páginas de cada proveedor en diciembre de 2026, en dólares.

| | **Bunny Stream** | **Cloudflare Stream** | **Firebase / Google Cloud Storage** |
|---|---|---|---|
| Cómo cobra | Por GB guardado y servido | Por minuto guardado y servido | Por GB guardado y servido |
| Guardar 100 GB | ~2–4 $/mes (0,01 $/GB; guarda varias calidades) | 25 $/mes (5 bloques de 1.000 min a 5 $) | ~2–3 $/mes |
| Servir 500 h/mes | ~8–20 $/mes (0,01 $/GB EE. UU.; 0,045 $/GB Sudamérica) o ~4 $ en red "Volume" | 30 $/mes (1 $ por 1.000 min) | ~80 $/mes (0,12 $/GB tras los 100 GB gratis) |
| Total estimado | **~10–25 $/mes** (mínimo 1 $) | **~55 $/mes** | **~85 $/mes** |
| Reproductor y calidades | Incluido, adapta la calidad a la conexión | Incluido, adapta la calidad | No: se descarga el archivo entero, va mal en móvil |
| Solo alumnas con acceso | Sí, enlace firmado que caduca, generado por nuestro servidor tras comprobar la matrícula | Sí, igual (token firmado) | Sí, URL firmada, pero el archivo se puede descargar entero |
| Directo (clases en vivo) | Sí | Sí | No |

**Recomendación: Bunny Stream.** Es la más barata con diferencia, cobra lo que se usa y protege el vídeo igual que Cloudflare. Cloudflare Stream es la alternativa si se prefiere una factura más predecible.

## 6. Qué resolver con un servicio en vez de construirlo

| Pieza | Propuesta | Coste aprox. | Por qué |
|---|---|---|---|
| Calendario de llamadas | **Cal.com** (plan gratuito para una persona) incrustado en la plataforma, con disponibilidad solo sábados y domingos, conectado al Google Calendar de Maje. El enlace solo se muestra a alumnas con acceso vigente. | 0 $ (Calendly sería ~10–12 $/mes) | Recordatorios, zonas horarias (EE. UU. y Latinoamérica) y cambios de cita ya resueltos. Construirlo no aporta nada. |
| Videollamada y clases en vivo | **Zoom** (o Google Meet si Maje ya tiene Workspace). El enlace solo aparece a quien compró ese módulo; con registro de Zoom por email aprobado se evita que se comparta. La grabación se sube luego a Bunny. | Zoom Pro ~15 $/mes | Las alumnas ya lo conocen y permite interacción en directo. |
| Chat privado con Maje | **Construirlo** sobre Firestore (texto y fotos). | 0 $ extra (fotos en Firebase Storage, dentro de la cuota gratuita de Blaze) | Los servicios de chat para apps (TalkJS, Stream) cuestan desde ~100–280 $/mes y aquí hace falta un chat muy simple de uno a uno. |
| Comunidad de prácticas | **Construirla** sobre Firestore. | 0 $ extra | Circle o Skool cuestan ~90–100 $/mes y sacan a las alumnas fuera de la plataforma. |
| Tienda interna | **Stripe Checkout**, como el resto de la web. | Comisión de Stripe | Ya está integrado. |

## 7. Decisiones que necesito de Roberto

1. **Plan de Vercel.** ¿Está en Hobby? Si es así, recomiendo pasar a Pro (20 $/mes): la web ya cobra y Hobby no permite uso comercial, y la plataforma añade más uso.
2. **Plan de Firebase.** El material descargable (PDF) de la fase 1 necesita un almacén privado. Recomiendo **pasar Firebase a Blaze** y usar Firebase Storage: para PDFs seguirá costando 0 $ con la cuota gratuita, y luego sirve también para las fotos del chat y la comunidad. Alternativa sin Blaze: guardar los PDF en Bunny Storage (mínimo 1 $/mes). Hasta que se decida, la fase 1 se construye y se prueba con el emulador local de Firebase.
3. **Qué compra da acceso a qué programa.** ¿Qué mentorías (de las que hay en Sanity) y qué productos del otro worker abren un programa en la plataforma? Recomiendo empezar con las mentorías online y dar las demás de alta a mano con el script.
4. **Cuándo empiezan a contar los días.** Recomiendo desde el pago. Alternativa: desde el primer acceso.
5. **Compras repetidas.** Si una alumna vuelve a comprar un programa que ya tiene, recomiendo sumar los días al vencimiento actual en vez de reiniciarlos.
6. **Cambiar `accessDays` de un programa.** Recomiendo que solo afecte a las compras nuevas; las matrículas ya creadas guardan su propia fecha de vencimiento.
7. **Servicio de vídeo** (fase 2). Recomiendo Bunny Stream; hay que crear la cuenta (14 días de prueba sin tarjeta).
8. **Reglas de Firestore.** No están en el repo. Hay que confirmar que no son abiertas (`allow read, write: if true`); si lo fueran, cualquiera podría leer las matrículas desde el navegador. Recomiendo añadir las reglas al repo y bloquear `programs` y `enrollments` a los clientes.
9. **Rutas de admin sin protección** (sección 1). Recomiendo arreglarlo en un cambio aparte, antes de publicar la plataforma.

## 8. Fase 1 en detalle

- `/alumnas/login`: email y contraseña con Firebase Auth en el navegador; el servidor cambia el token por una cookie de sesión `httpOnly` (`createSessionCookie` de Firebase Admin). Enlace "olvidé mi contraseña".
- `/alumnas`: lee la cookie en el servidor, la verifica y consulta solo las matrículas con el `uid` de esa alumna. Muestra cada programa con los días restantes (o "acceso vencido") y su material.
- `/api/alumnas/material`: antes de dar un archivo comprueba en el servidor que la matrícula es de esa alumna y está vigente, y devuelve una URL firmada que caduca en minutos.
- Comprobación: pruebas automáticas del cálculo de días y del control de acceso, y una prueba manual con dos alumnas de prueba en el emulador: cada una entra, ve solo lo suyo, y la URL de material de una devuelve 403 a la otra.
