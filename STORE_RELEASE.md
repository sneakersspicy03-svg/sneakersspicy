# Preparación para Google Play y App Store

## Google Play Store

- Crear una cuenta de desarrollador de Google Play y pagar la tarifa única de **$25 USD**.
- Completar la prueba cerrada requerida de **14 días** antes de solicitar el acceso a producción.
- Revisar la ficha de tienda, privacidad, clasificación de contenido y declaraciones de seguridad de datos.
- Generar el paquete firmado con `npm run build:android:aab`; conservar la clave de firma y sus propiedades en un lugar seguro.

## Apple App Store

- Crear una cuenta Apple Developer por **$99 USD al año**.
- Completar la firma y configuración de certificados/perfiles en macOS con Xcode o mediante Codemagic.
- Configurar la capacidad de **Sign in with Apple** y probar ese flujo en el proyecto iOS antes de enviar la app.
- Completar la ficha, privacidad y requisitos de revisión de App Store Connect.

## Pendientes de producto y cumplimiento

- Probar en dispositivos Android e iOS la eliminación de cuenta, incluidos los casos de sesión no reciente, y validar qué datos asociados deben eliminarse.
- Publicar las reglas de Firestore actualizadas antes de distribuir la función de eliminación; no se han desplegado desde este proyecto.
- Publicar una política de privacidad accesible y una URL pública para solicitar la eliminación de cuenta para la ficha de Google Play.
- Revisar si el flujo de eliminación con **Sign in with Apple** debe revocar también el token de Apple antes de cada envío.
- Confirmar las versiones, identificadores y credenciales de firma definitivos antes de cada envío.