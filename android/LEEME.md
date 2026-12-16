# App Android @luP@ CRM

App que abre https://crm-campo-henry.vercel.app a pantalla completa, sin la barra de Chrome.
Los cambios de la página llegan solos; solo hay que reinstalar si cambia esta app.

- WhatsApp, llamadas, Google Calendar y mapas se abren en sus propias apps.
- Fotos: galería o cámara. Ubicación: pide permiso la primera vez.
- Descarga: https://crm-campo-henry.vercel.app/app/
- Al abrir revisa `/app/version.json`; si `versionCode` es mayor, ofrece descargar la nueva versión.

## Nueva versión
1. Sube `android:versionCode` y `versionName` en `AndroidManifest.xml`.
2. `FIRMA=/ruta/a/firma-apk ./build.sh` (la firma no está en el repositorio).
3. Actualiza `public/app/version.json` con el mismo `versionCode` y sube los cambios.
