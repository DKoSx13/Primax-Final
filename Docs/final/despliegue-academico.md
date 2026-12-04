# Despliegue académico manual de Primax-Final

El perfil usa las imágenes de Identity, Catalog, Commerce, Administration, gateway, OCR e impresión que ya están en la VM. El proyecto Docker `primax-final-academic` tiene redes propias. El único puerto publicado es `127.0.0.1:28300`. ngrok termina el HTTPS público y Vercel sirve los cuatro frontends. PostgreSQL y Redis son recursos académicos dedicados en Neon y Upstash. OCR usa HTTPS en su red privada.

Use el archivo Compose de este perfil con `-f` en cada comando. Use datos sintéticos y pagos demo. La recuperación por correo, la verificación SMS y la impresión pública quedan fuera de este recorrido. En FuelFlow, cierre el comprobante con **No imprimir**.

## 1. Prepare Neon, Upstash y los dominios

1. En **Neon**, cree un proyecto dedicado, una base vacía llamada `primax_v2_staging` y un rol propio con propiedad de esa base y permiso de creación en `public`. En **Connect**, seleccione la misma rama, base y rol para ambas URLs. Copie la URL con **Connection pooling** activo a `DATABASE_URL`. Desactívelo y copie la directa a `DATABASE_URL_UNPOOLED`. Conserve `sslmode=require` y añada `&sslaccept=strict` a ambas URLs para verificar el certificado con Prisma 6. Use el esquema `public`. Registre el identificador del proyecto y el hostname directo exacto en `STAGING_V2_NEON_PROJECT_ID` y `STAGING_V2_NEON_HOST`. Confirme en el panel que el destino es el proyecto académico y la base está vacía. [Conexiones y Prisma con Neon](https://neon.com/docs/guides/prisma) · [TLS en Prisma 6](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql)
2. En **Upstash**, cree una base Redis dedicada. En **Connect → REST**, copie el origen HTTPS sin barra final y el token **Standard** de lectura y escritura a `KIOSK_REDIS_REST_URL` y `KIOSK_REDIS_REST_TOKEN`. El kiosco usa el namespace `primax-v2-staging`. [REST API de Upstash](https://upstash.com/docs/redis/features/restapi)
3. En **ngrok**, use el dominio de desarrollo disponible en su cuenta. Anote su origen HTTPS exacto como `BACKEND_ORIGIN`. En **Vercel**, prepare cuatro proyectos independientes. Puede ejecutar la exportación y los cuatro `vercel link` del paso 4 ahora para crear los proyectos sin desplegarlos. Anote el dominio estable de cada uno en **Settings → Domains**. Los ejemplos del archivo de variables son marcadores. Use los nombres confirmados en los paneles, sin barra final, ruta ni alias efímero de preview. [Endpoints HTTP/S de ngrok](https://ngrok.com/docs/gateway/endpoints/http) · [Configuración de proyectos Vercel](https://vercel.com/docs/project-configuration/project-settings)

## 2. Prepare los secretos locales y el certificado de OCR

Desde la raíz de Primax-Final en Bash:

```sh
umask 077
test -e .env.academic-vm || install -m 600 Infrastructure/v2-staging/vm-ngrok.env.example .env.academic-vm
install -d -m 700 "$PWD/.cache/academic-tls"
academic_tls="$PWD/.cache/academic-tls"

openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -subj '/CN=Primax Academic OCR CA' \
  -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign' \
  -keyout "$academic_tls/ocr-ca.key" -out "$academic_tls/ocr-ca.pem"
openssl req -newkey rsa:2048 -nodes -subj '/CN=plate-recognition' \
  -keyout "$academic_tls/ocr.key" -out "$academic_tls/ocr.csr"
printf '%s\n' 'subjectAltName=DNS:plate-recognition' 'extendedKeyUsage=serverAuth' \
  > "$academic_tls/ocr.ext"
openssl x509 -req -in "$academic_tls/ocr.csr" -CA "$academic_tls/ocr-ca.pem" \
  -CAkey "$academic_tls/ocr-ca.key" -CAcreateserial -days 90 \
  -extfile "$academic_tls/ocr.ext" -out "$academic_tls/ocr-cert.pem"
chmod 0444 "$academic_tls/ocr-ca.pem" "$academic_tls/ocr-cert.pem" "$academic_tls/ocr.key"
openssl verify -CAfile "$academic_tls/ocr-ca.pem" -verify_hostname plate-recognition \
  "$academic_tls/ocr-cert.pem"
printf '%s\n' "$academic_tls"
```

Copie la ruta impresa a `ACADEMIC_TLS_DIR`. El directorio privado protege los archivos del host. Gunicorn necesita leer el certificado y la clave del servidor con su usuario de contenedor. La clave de la CA queda en el host; Identity y el gateway montan solo el certificado público de la CA.

Rellene `.env.academic-vm` con las URLs e IDs anotados. Genere valores distintos con `openssl rand -hex 32` para `JWT_SECRET`, `KIOSK_API_KEY`, `KIOSK_GATEWAY_SECRET` y `OCR_SERVICE_SECRET`. Genere `KIOSK_STATION_ID` con `node -p 'require("node:crypto").randomUUID()'`. Asigne un usuario de operador propio y cuatro contraseñas diferentes a las cuentas sintéticas `.test`. La contraseña de Prime incluye mayúscula, minúscula, número y símbolo.

Genere el hash bcrypt del operador con la imagen existente. El comando lee la contraseña desde el terminal y entrega el hash para `KIOSK_OPERATOR_PASSWORD_HASH`. Mantenga las comillas simples del archivo de variables.

```sh
read -rs -p 'Contraseña del operador académico: ' academic_operator_password
printf '\n'
printf '%s' "$academic_operator_password" |
  docker run --rm -i --network none --entrypoint node primax-v2-final-identity:lot4 \
    -e 'const fs=require("node:fs"),v=fs.readFileSync(0,"utf8");if(Buffer.byteLength(v)<12||Buffer.byteLength(v)>72)process.exit(1);console.log(require("bcryptjs").hashSync(v,12))'
unset academic_operator_password
```

En `CORS_ORIGINS`, ponga los cuatro orígenes Vercel exactos separados por comas. En `PRIME_API_BASE_URL`, use el origen ngrok seguido de `/api/v1`. Ejecute el preflight con el archivo terminado.

```sh
node --env-file=.env.academic-vm tools/validate-staging-v2.cjs
academic_compose=(docker compose --project-name primax-final-academic \
  --env-file .env.academic-vm -f Infrastructure/v2-staging/compose.academic.yaml)
"${academic_compose[@]}" --profile bootstrap config --quiet
"${academic_compose[@]}" --profile bootstrap config --images | sort -u |
  xargs -r docker image inspect --format '{{join .RepoTags ", "}}'
```

Las ocho imágenes provienen del candidato local y Compose las utiliza con `pull_policy: never`. Si falta una, recupere esa imagen de la compilación aprobada antes de continuar. Use `config --quiet` para validar sin mostrar los secretos renderizados.

## 3. Aplique el bootstrap y arranque Docker

Confirme en Neon el proyecto, la rama, el hostname y la base vacía. El job aplica las 38 migraciones vía la URL directa y verifica los checksums de Prisma antes de sembrar la estación, los surtidores 03 y 04, dos terminales, cuatro cuentas, inventario, beneficios y una membresía ficticia. Una vez aplicado el seed, el control de tablas pobladas rechaza repetirlo. Si falla una migración, inspeccione el historial de esa base antes de reintentar.

```sh
"${academic_compose[@]}" --profile bootstrap run --rm bootstrap
"${academic_compose[@]}" up -d --wait --wait-timeout 180
"${academic_compose[@]}" ps
curl -fsS http://127.0.0.1:28300/api/v1/health
```

El health verifica los upstreams. Compruebe además el acceso de escritura de Redis con las sesiones reales de FuelFlow del paso 5. La pasarela pública deja Swagger y la ruta de impresión fuera del enrutamiento académico. Conserva el cuerpo y la ruta que verifica la firma HMAC. Mantenga sincronizado el reloj de la VM para verificar las firmas con marca de tiempo.

## 4. Abra ngrok y despliegue manualmente los cuatro frontends

Cuando vaya a publicar, configure el agente ngrok con el authtoken de su cuenta usando `ngrok config add-authtoken` en la VM. Abra un único endpoint HTTPS hacia el puerto de loopback. Use el mismo origen validado en `.env.academic-vm`. `--inspect=false` desactiva la inspección HTTP local del agente. [CLI de ngrok](https://ngrok.com/docs/gateway/agent/cli)

```sh
academic_origin=$(node --env-file=.env.academic-vm -p 'process.env.BACKEND_ORIGIN')
ngrok http 127.0.0.1:28300 --url "$academic_origin" --inspect=false
```

Desde otra terminal verifique que el dominio devuelve JSON y que el preflight de Prime admite el encabezado de ngrok para clientes de API.

```sh
academic_origin=$(node --env-file=.env.academic-vm -p 'process.env.BACKEND_ORIGIN')
academic_prime=$(node --env-file=.env.academic-vm -p 'process.env.PRIME_PUBLIC_ORIGIN')
curl -fsS -H 'ngrok-skip-browser-warning: 1' "$academic_origin/api/v1/health"
curl -si -X OPTIONS "$academic_origin/api/v1/auth/login" \
  -H "Origin: $academic_prime" -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type,ngrok-skip-browser-warning'
```

Configure Node **22.x**, preset **Other**, `npm run build` y la salida indicada. Cargue las variables en el entorno **Production** de cada proyecto académico. Los dos proxies de FuelFlow comparten el secreto HMAC del backend como variable sensible de servidor.

| Proyecto | Fuentes | Salida | Variables |
| --- | --- | --- | --- |
| FuelFlow T01 | `Frontend_1_FuelFlow` | `dist` | `BACKEND_ORIGIN`, `FUELFLOW_PUBLIC_ORIGIN` = URL de T01, `KIOSK_GATEWAY_SECRET`, `FUELFLOW_TERMINAL_CODE=PRIMAX-V2-STAGING-T01`, `FUELFLOW_COOKIE_SCOPE=01`, `FUELFLOW_KIOSK_AUTH=true`, `FUELFLOW_PRINT_DEMO=false` |
| FuelFlow T02 | `Frontend_1_FuelFlow` | `dist` | `BACKEND_ORIGIN`, `FUELFLOW_PUBLIC_ORIGIN` = valor de `FUELFLOW_T02_PUBLIC_ORIGIN`, `KIOSK_GATEWAY_SECRET`, `FUELFLOW_TERMINAL_CODE=PRIMAX-V2-STAGING-T02`, `FUELFLOW_COOKIE_SCOPE=02`, `FUELFLOW_KIOSK_AUTH=true`, `FUELFLOW_PRINT_DEMO=false` |
| Prime | `Frontend_2_PrimaxPrime` | `www` | `PRIME_API_BASE_URL` |
| Control | `Frontend_3_PrimaxControl` | `dist` | `BACKEND_ORIGIN`, `PRIMAX_CONTROL_PUBLIC_URL`, `PRIMAX_CONTROL_API_URL=/api/v1`, `FUELFLOW_PUBLIC_ORIGIN` = T01, `FUELFLOW_T02_PUBLIC_ORIGIN` = T02 |

Los proxies conservan las cookies de la aplicación. Deje `FUELFLOW_LOCAL_HTTP` y `FUELFLOW_TERMINAL_ID` sin definir. Las credenciales de Neon, Upstash, OCR y las cuentas de prueba permanecen en la VM. [Variables de entorno de Vercel](https://vercel.com/docs/environment-variables)

Para desplegar por CLI sin publicar Git, exporte cada frontend a su propio directorio temporal. Así T01 y T02 tienen enlaces Vercel separados aunque compartan código. En cada proyecto creado por CLI, **Root Directory** es `.` porque la exportación ya contiene la raíz del frontend. En cada `vercel link`, seleccione el equipo y el proyecto académico correspondiente. Para un proyecto nuevo, elija crearlo y asígnele un nombre distinto para T01, T02, Prime o Control. Revise esa selección antes de ejecutar `deploy --prod`. [Despliegue manual con Vercel CLI](https://vercel.com/docs/projects/deploy-from-cli)

```sh
academic_frontends=$(mktemp -d)
for app in t01 t02 prime control; do
  mkdir "$academic_frontends/$app"
done
git archive HEAD:Frontend_1_FuelFlow | tar -x -C "$academic_frontends/t01"
git archive HEAD:Frontend_1_FuelFlow | tar -x -C "$academic_frontends/t02"
git archive HEAD:Frontend_2_PrimaxPrime | tar -x -C "$academic_frontends/prime"
git archive HEAD:Frontend_3_PrimaxControl | tar -x -C "$academic_frontends/control"

vercel link --cwd "$academic_frontends/t01"
vercel link --cwd "$academic_frontends/t02"
vercel link --cwd "$academic_frontends/prime"
vercel link --cwd "$academic_frontends/control"
```

Después de completar las variables y confirmar los cuatro dominios:

```sh
vercel deploy --prod --cwd "$academic_frontends/t01"
vercel deploy --prod --cwd "$academic_frontends/t02"
vercel deploy --prod --cwd "$academic_frontends/prime"
vercel deploy --prod --cwd "$academic_frontends/control"
```

Aquí `--prod` asigna el dominio estable de cada proyecto **académico**. Si el panel confirma un origen distinto, actualice las variables relacionadas, reinicie el perfil Docker con `"${academic_compose[@]}" up -d --wait --wait-timeout 180` y vuelva a desplegar los frontends afectados.

## 5. Valide el recorrido y cierre la exposición

- Abra T01 y T02 en sus orígenes respectivos. Confirme los surtidores 03 y 04, la sesión de terminal y el rechazo de una petición de kiosco sin firma. Haga una atención demo, incluido el OCR, y cierre el comprobante con **No imprimir**.
- Inicie sesión en Prime con la cuenta sintética. Compruebe el perfil y el consumo de prueba. Inicie sesión en Control como administrador y encargado, y verifique el alcance de la estación y la restricción de gestión de cuentas.
- Verifique que un origen ajeno queda sin `Access-Control-Allow-Origin`. Revise que los registros no incluyan secretos. Al cerrar la exposición, detenga primero el agente ngrok con Ctrl+C. Puede pausar este perfil con `"${academic_compose[@]}" stop`. Los datos académicos permanecen en Neon y Upstash.

## Verificación de esta preparación

Se aplicaron las 38 migraciones en un PostgreSQL efímero local. El seed creó T01 y T02 con sus surtidores y rechazó una segunda ejecución sobre las tablas pobladas. Las 38 sumas de la imagen de bootstrap coinciden con las del repositorio. También se validaron el Compose aislado, la aceptación del entorno por la imagen existente de Identity, HTTPS de OCR, CORS del gateway, los cuatro builds de Vercel y 43 pruebas focalizadas. La comprobación con las cuentas y dominios reales corresponde al recorrido manual.

## Rotación de las contraseñas académicas

Con Node 22 y las dependencias de Backend instaladas, ejecuta desde la raíz:

```sh
node Backend/scripts/rotate-academic-passwords.cjs .env.academic-vm
```

La utilidad comprueba el destino Neon académico y la contraseña actual de cada cuenta. Actualiza juntas las de Control, encargado y Prime, e invalida sus sesiones previas. Escribe los nuevos valores únicamente en el archivo local con permisos `0600`. Vuelve a iniciar sesión en los navegadores y en el APK. Si se interrumpe durante la escritura, conserva el archivo privado `.rotation-pending` y comprueba qué contraseña acepta la API antes de moverlo a `.env.academic-vm`. El operador del kiosco usa su propio hash y se rota con el procedimiento del paso 2. El administrador global usa una cuenta independiente para las vistas de transacciones y auditoría.
