# PetMatch & Care para propietarios

Cliente Flutter para Android e iOS, con la misma API que usa el panel web. La clínica genera una invitación desde la ficha del paciente. El propietario pega el enlace en la aplicación, elige su contraseña y accede a las mascotas vinculadas a su cuenta.

- Consulta y solicita citas con disponibilidad calculada por el servidor.
- Visualiza atenciones y vacunas, comparte el PDF clínico de su mascota y responde presupuestos.
- Consulta el catálogo, registra pedidos y abre Mercado Pago si su clínica tiene los cobros en línea habilitados.
- Conversa con la clínica y gestiona el consentimiento de lectura de antecedentes.

## Ejecutar

Inicia el servidor desde la carpeta web con `pnpm backend`. Para Android Studio con un emulador, ejecuta desde esta carpeta:

```powershell
flutter pub get
flutter run --dart-define=PETMATCH_API_URL=http://10.0.2.2:3001
```

Para dispositivos físicos y compilaciones de distribución, indica la URL HTTPS del servidor. `PETMATCH_API_URL` es una dirección pública de la API. Las credenciales de PostgreSQL, Gemini y Mercado Pago permanecen en Express. La app mantiene la sesión en memoria y pide iniciar sesión al volver a abrirla.

```powershell
flutter analyze
flutter test
flutter build apk --debug --dart-define=PETMATCH_API_URL=http://10.0.2.2:3001
```

Para distribuir en iOS, compila el proyecto en macOS con Xcode, un identificador de aplicación y la firma del equipo.
