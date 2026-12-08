# PetMatch & Care

Plataforma web y móvil para la gestión veterinaria y la comercialización de productos por clínica en Lima Metropolitana.

**Autor y responsable del proyecto** — Gabriel Haro Vargas · [@gabrielharo-dotcom](https://github.com/gabrielharo-dotcom)
**Contexto** — Proyecto de fin de carrera, Diseño y Desarrollo de Software, Instituto Superior Tecnológico Tecsup.
**Estado** — Prototipo funcional de pretesis. Los escenarios de sustentación se ejecutaron con datos de prueba.

## 1. Propósito y alcance

PetMatch & Care reúne las operaciones de recepción, atención y seguimiento en un panel de clínica. El propietario puede consultar información de sus mascotas, solicitar citas y comunicarse con el establecimiento. Cada clínica administra su catálogo y sus pedidos bajo su propia identidad.

El diagnóstico exploratorio partió de consultas a dos veterinarias. Se documentaron los procesos actuales, se diseñaron los flujos en BPMN y las interfaces en Figma, y se desarrolló un prototipo web. Después se incorporaron un backend compartido con PostgreSQL y un cliente Flutter. La integración se comprobó mediante recorridos reproducibles y capturas.

| Perfil | Operaciones principales |
| --- | --- |
| Administración | Configuración de la clínica, equipo, invitaciones, permisos y tienda. |
| Recepción | Agenda, confirmación, reprogramación, lista de espera, pedidos y comunicación. |
| Personal clínico | Pacientes, atenciones, vacunación por lote, laboratorio, presupuestos y entrega de turno. |
| Propietario | Citas, historial, PDF, mensajes, pedidos, presupuestos y consentimiento para compartir antecedentes. |

## 2. Arquitectura

```mermaid
flowchart LR
    WEB["Panel web, tienda y portal<br/>React + Vite"] -->|REST / HTTPS| API["Backend modular<br/>Node.js + Express"]
    APP["App del propietario<br/>Flutter / Dart"] -->|REST / HTTPS| API
    API -->|SQL y transacciones| DB[("PostgreSQL<br/>cuentas, sesiones y registros por clínica")]
    API -->|HTTPS| AI["Gemini API<br/>asistente de uso"]
    API -->|Checkout y webhook| PAY["Mercado Pago<br/>integración opcional"]
```

- **Aplicación web.** React, Vite y Tailwind CSS. Lucide proporciona iconos, jsPDF genera documentos y QRCode genera códigos para los accesos compartidos. Vite prerenderiza la portada en la compilación.
- **API.** Express concentra autenticación, autorización y operaciones por módulo. La cuenta y su rol determinan qué información y acciones están disponibles. La aplicación del propietario filtra los registros por clínica y por mascota vinculada.
- **Persistencia.** El motor es PostgreSQL con el controlador `pg`. La inicialización aplica `server/schema.sql` y la migración de registros de `server/records.js`. Las colecciones se guardan por módulo con identificadores de clínica y registro, campos variables en JSONB y control de revisión. El estado base mantiene datos de configuración.
- **Cliente móvil.** Flutter y Dart. El propietario activa la cuenta por invitación y consume la misma API que la web. Usa `url_launcher` para abrir enlaces y `share_plus` para compartir archivos. Android se probó en emulador. La distribución en iOS requiere firma y verificación en macOS.
- **Integraciones.** El servidor consulta a Gemini para asistencia de uso. Mercado Pago Checkout Pro se habilita por configuración y admite comercios por clínica. El servidor valida la firma del webhook y comprueba el estado, monto, moneda y pedido con el proveedor.

## 3. Estructura del repositorio

| Ruta | Responsabilidad |
| --- | --- |
| `src/` | Pantallas, componentes, sesión, datos de demostración y flujos web. |
| `server/` | API Express, autenticación, autorización, operaciones de dominio y PostgreSQL. |
| `api/petmatch-chat.js` | Adaptador del asistente. Express lo usa en modo integrado y Vite lo monta en modo de demostración. |
| `mobile/` | Cliente Flutter, proyectos Android e iOS y pruebas de interfaz. |
| `public/` | Recursos de marca, fuentes, imágenes y metadatos públicos. |
| `scripts/` | Prerenderizado y comprobaciones de backend y pagos. |
| `docs/sustentacion/` | Monografía, presentación y grabación de demostración. |

## 4. Entorno local

**Requisitos.** Node.js compatible con Vite 8, por ejemplo Node.js 24 LTS, y pnpm 10.11.0. El modo integrado requiere PostgreSQL. Para móvil se requiere Flutter con Dart 3.9 o posterior y un entorno Android o iOS operativo.

```sh
git clone https://github.com/gabrielharo-dotcom/petmatch-and-care.git
cd petmatch-and-care
pnpm install --frozen-lockfile
```

### Demostración web

```sh
pnpm dev
```

Abre la URL que imprime Vite y usa **Abrir demo** en la pantalla de acceso. Este modo usa datos de demostración y persistencia en el navegador. La base del servidor opera como un entorno separado.

### Web conectada a PostgreSQL

1. Crea una base PostgreSQL dedicada y un usuario con permisos para inicializar su esquema.
2. Crea un archivo local `.env.backend.local` y configura `DATABASE_URL` con la conexión a tu base. Consulta la tabla de configuración operativa para las variables opcionales. Usa `ENABLE_DEMO=true` solamente si necesitas el acceso de demostración en desarrollo.
3. Inicia el backend con `pnpm backend`. En otra terminal, ejecuta `pnpm dev:backend`.
4. Abre la URL de Vite. El proxy del proyecto apunta a `127.0.0.1:3001`. Comprueba el servidor en `/api/health`.

Para probar la compilación integrada con Express, ejecuta `pnpm build:backend`, inicia Express con `pnpm backend` y abre `http://127.0.0.1:3001`. Para probar la web de demostración compilada, usa `pnpm build` y `pnpm preview`.

### Aplicación móvil

Con Express en marcha, inicia un emulador Android y ejecuta:

```sh
cd mobile
flutter pub get
flutter run --dart-define=PETMATCH_API_URL=http://10.0.2.2:3001
```

Genera la invitación de propietario desde la ficha del paciente. Actívala en la app para vincular la cuenta con la mascota. Para un dispositivo físico usa una URL de la API que sea accesible desde el dispositivo. Para distribución usa HTTPS. Consulta el [README móvil](mobile/README.md).

## 5. Configuración operativa

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión a PostgreSQL. Requerida en Express. |
| `BACKEND_PORT`, `BACKEND_HOST` | Puerto y dirección de escucha. El desarrollo web usa el puerto 3001 por defecto. |
| `VITE_SITE_URL` | Origen público para metadatos, `robots.txt` y `sitemap.xml`. |
| `APP_ORIGIN`, `COOKIE_SECURE` | Origen público del backend y cookies seguras cuando se opera sobre HTTPS. |
| `ENABLE_DEMO` | Habilita la cuenta de demostración en el backend. Mantener en `false` en el entorno de una clínica. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Credencial de servidor e identificador del modelo habilitado en la cuenta. |
| `PAYMENTS_MODE`, `MP_CLINIC_ID`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` | Configuración de cobros para un comercio. Para configurar varios, usar `MP_MERCHANTS_JSON` en el servidor. |
| `PETMATCH_API_URL` | Dirección pública de la API suministrada al compilar o ejecutar Flutter. |

Las credenciales se inyectan en el servidor. Los archivos de entorno se mantienen fuera del control de versiones. Usa datos ficticios en pruebas y demos. La base de datos y el almacenamiento del navegador requieren sus propios respaldos si se deben conservar registros.

### API y comprobaciones

| Punto de entrada | Uso |
| --- | --- |
| `GET /api/health` | Salud de Express y conexión con PostgreSQL. |
| `/api/auth/*` | Registro, sesión, inicio, cierre y aceptación de invitaciones. |
| `/api/clinic/*` | Estado y operaciones autorizadas del personal. |
| `/api/owner/*` | Portal, citas, pedidos, mensajes e historial del propietario autenticado. |
| `GET /api/shared/:token` | Lectura de antecedentes autorizados, sujeta a vigencia y revocación. |
| `POST /api/petmatch-chat` | Asistente de uso. |
| `POST /api/payments/webhook/:clinic` | Notificación del proveedor para el comercio de la clínica. |

```sh
pnpm build
pnpm build:backend
node --env-file=.env.backend.local scripts/check-backend.mjs
node --env-file=.env.backend.local scripts/check-payments.mjs
cd mobile
flutter analyze
flutter test
```

Ejecuta los scripts contra una base de pruebas. El control de backend crea registros de verificación. El control de pagos usa respuestas simuladas del proveedor.

## 6. Verificación, límites y entrega

La pretesis documenta la confirmación de una misma cita entre Android y web, la reasignación de un cupo tras una cancelación y la trazabilidad de una vacuna con reducción de stock. También se muestra la exportación del historial clínico. Las consultas iniciales fueron exploratorias. El uso durante un piloto, la disposición de pago, el despliegue y la operación comercial quedan por validar.

La integración de cobros requiere credenciales por comercio y comprobación del webhook en un entorno controlado. Antes de operar con registros reales queda pendiente definir el despliegue, la supervisión, los respaldos y la gestión de incidentes.

- [Monografía de pretesis](docs/sustentacion/Monografia-PetMatch.docx)
- [Presentación de sustentación](docs/sustentacion/Sustentacion-PetMatch.pptx)
- [Grabación del prototipo web](docs/sustentacion/Demo-prototipo-web.mp4)
