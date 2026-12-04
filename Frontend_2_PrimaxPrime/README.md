# Primax Prime

Aplicación de cliente web y Android vinculada al gateway de Primax Final. Membresía, saldo, recargas DEMO, vehículos, puntos e historial se consultan o mutan mediante API autenticada. La UI no altera el saldo financiero de forma local.

## Web local

Usa [instalación local](../README.md) para levantar el Compose y sus rutas del mismo origen. Desarrollo aislado:

```sh
npm ci --no-audit --no-fund
npm test
npm run build
npm run dev
```

El servidor de desarrollo sirve en loopback `127.0.0.1:5180`; en Compose, Nginx resuelve `/api/v1` hacia Backend por la red privada. El build estático queda en `www/`. Las pruebas de navegador móvil usan Playwright y requieren `@playwright/test` y Chromium; no se consideran cubiertas cuando ese runtime no está instalado.

El login conserva el JWT según la arquitectura existente y no persiste contraseñas. `PENDING`, `REJECTED`, `ERROR`, `UNKNOWN` y `PARTIAL` nunca se presentan como pagos completados.

## Android

El APK público usa el origen WebView fijo `https://localhost` y la API pública HTTPS. En Debian, con Node 22, el JDK y el SDK Android compatibles con Gradle, compila desde este directorio con:

```sh
npm ci --no-audit --no-fund
export PRIME_API_BASE_URL=https://crate-unpledged-character.ngrok-free.dev/api/v1
NODE_ENV=production npm run android:sync
bash android/gradlew -p android assembleDebug --console=plain --no-daemon --max-workers=2
apksigner verify --verbose android/app/build/outputs/apk/debug/app-debug.apk
```

Puedes ejecutar esos comandos con las herramientas locales o dentro de la imagen de SDK Android disponible en Docker en Debian. La versión debug sirve para instalación directa en el teléfono. Para un entorno HTTP de desarrollo usa la IP accesible desde el dispositivo, configura el origen de la WebView en ese gateway y compila con `-PprimaxCleartextTraffic=true`. El APK de exposición se construye con HTTPS y sin ese parámetro.

## Alcance académico

Pagos y recargas son DEMO, sin proveedores financieros. Revisa la [configuración de Vercel](../Docs/final/vercel.md) antes de definir dominios, CORS, variables o un alojamiento futuro.
