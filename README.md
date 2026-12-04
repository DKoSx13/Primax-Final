# Primax Final

Monorepo académico de autoservicio de combustible. FuelFlow opera los terminales, Primax Prime atiende a clientes y Primax Control reúne las funciones del personal autorizado.

## Instalar

Requiere Git, conexión a Internet para la primera compilación y Docker con Compose v2 o posterior. En Windows use Docker Desktop con contenedores Linux. Reserve como referencia 4 GB de RAM y 15 GB de almacenamiento para Docker.

```sh
git clone https://github.com/DKoSx13/Primax-Final.git
cd Primax-Final
docker compose up -d
```

Los valores de demostración vienen incluidos en Compose. El primer arranque prepara los volúmenes, aplica las migraciones y carga los datos iniciales. Compruebe el resultado con `docker compose ps -a`. Deben aparecer 15 servicios saludables y dos jobs finalizados con código 0, `volume-guard` y `bootstrap`.

En Windows, use Docker Desktop con contenedores Linux y ejecute los mismos comandos desde PowerShell. Git conserva LF en las migraciones y los archivos de arranque que lo requieren. La instalación se validó en Docker Engine sobre Linux. Docker Desktop para Windows queda pendiente de una prueba nativa.

| Aplicación | Directorio real | URL |
| --- | --- | --- |
| FuelFlow T01 | `Frontend_1_FuelFlow/` | http://127.0.0.1:28281 |
| FuelFlow T02 | `Frontend_1_FuelFlow/` | http://127.0.0.1:28284 |
| Prime: membresía, vehículos, saldo e historial | `Frontend_2_PrimaxPrime/` | http://127.0.0.1:28282 |
| Control: operación, inventario y permisos | `Frontend_3_PrimaxControl/` | http://127.0.0.1:28283 |
| API Gateway y salud agregada | `Backend/gateway/` | http://127.0.0.1:28200/api/v1/health |

Prime conserva su proyecto Android/Capacitor; no se necesita una APK. Todos los
frontends usan `/api/v1` en su propio origen. FuelFlow conserva además su gateway
de sesiones, firma HMAC y protección CSRF.

## Cuentas de demostración

| Cuenta | Usuario | Contraseña demo |
| --- | --- | --- |
| Cliente Prime | `demo@primaxprime.pe` | `OriginalPrimeDemo2026!` |
| Administrador del sistema | `control-original@primax.local` | `OriginalControlDemo2026!` |
| Encargado | `encargado-original@primax.local` | `OriginalEncargadoDemo2026!` |
| Operador compatible con login anterior | `operador-original` | `OriginalOperadorDemo2026!` |

Las contraseñas de la tabla pertenecen al perfil local. FuelFlow T01 y T02 se habilitan automáticamente y el cliente puede iniciar una atención desde la pantalla inicial. La cuenta de operador corresponde al acceso compatible anterior.

## Recorridos de aceptación

1. **FuelFlow T01.** Inicie una atención e introduzca `ABC-123` por teclado. Para la boleta puede usar el DNI demo `12345678`. Seleccione combustible, prepago y Yape o Plin demo. Confirme el pago, espere el despacho y finalice con boleta. Use **No imprimir y finalizar**. El indicador **Comprobantes sin impresión** de Control debe aumentar en uno.
2. **FuelFlow T02.** Abra el segundo puerto en otra pestaña y compruebe en Control que corresponde a `PRIMAX-SUR-T02`. Para probar OCR, suba la [imagen de placa de prueba](PlateRecognition/fixtures/ABC-123.png). Complete una operación demo y pulse **Imprimir y finalizar**. Compruebe el aviso **No se imprimió papel** y pulse **Volver al inicio**. Puede pedir asistencia desde una atención y resolverla desde Control.
3. **Primax Prime.** Entre como cliente demo y revise membresía, vehículos, consumos y puntos. Puede recargar saldo demo y volver a FuelFlow para probar postpago. Para probar el registro con una cuenta distinta use un DNI sintético libre, `00000001` o `00000002`. `00000003` representa a una persona menor de edad. En **Membresía → Verificar mi cuenta**, solicite y confirme un código local.
4. **Primax Control.** Entre como administrador, seleccione Primax Sur y revise los estados de T01 y T02, operaciones, inventario y comprobantes. Localice la boleta de FuelFlow y verifique que una reimpresión conserva su número. Repita con la cuenta de encargado para comprobar el alcance asignado.

El perfil local usa pagos, comprobantes e impresión simulados. La numeración de boletas y facturas es persistente. Una atención vacía se libera tras dos minutos sin actividad. Un estado con evidencia de pago o despacho requiere recuperar la sesión o intervención autorizada. Consulte los [recorridos de cierre y la configuración opcional de SMTP](Docs/final/cierre-academico.md).

## Arquitectura

El gateway HTTP dirige las solicitudes a cuatro servicios NestJS independientes de identidad, catálogo, comercio y administración. Cada servicio tiene su propia imagen, entrada y comprobación de salud. Comparten el esquema PostgreSQL con Prisma. Comercio conserva el límite transaccional de pagos, reservas, inventario y comprobantes. FuelFlow usa un gateway de kiosco por terminal que valida sesión, firma y CSRF. Cada frontend se sirve por Nginx y usa `/api/v1` en el mismo origen. OCR e impresión demo son servicios independientes.

| Componente | Código |
| --- | --- |
| Gateway y contrato de rutas | [Backend/gateway](Backend/gateway/routes.cjs) |
| Servicios de dominio | [Backend/src/apps](Backend/src/apps) |
| Esquema y migraciones | [Backend/prisma](Backend/prisma) |
| OCR e impresión | [PlateRecognition](PlateRecognition), [PrintAgent](PrintAgent) |
| Prime para Android | [Frontend_2_PrimaxPrime](Frontend_2_PrimaxPrime/README.md) |

Swagger local está disponible en `http://127.0.0.1:28200/docs/<dominio>/api/docs/` para `identity`, `catalog`, `commerce` y `administration`. Consulte el [diagrama de arquitectura](Docs/architecture/arquitectura.md).

## Datos, diagnóstico y pruebas

PostgreSQL, Redis, los trabajos de impresión y el bootstrap usan cuatro volúmenes del proyecto `primax-v2-final`. Detener el stack con `docker compose stop` y volver a iniciarlo conserva los datos. El guard verifica la propiedad de los volúmenes y el bootstrap valida los checksums de migraciones y conserva los datos iniciales. Mantenga los SQL ya aplicados y agregue una migración para futuros cambios de esquema.

Si al actualizar una instalación anterior Docker reasigna la red y `bootstrap` deja de resolver `postgres`, ejecute `docker compose up -d --force-recreate`. Compose vuelve a crear los alias de los contenedores y reutiliza los volúmenes existentes.

```sh
docker compose ps -a
docker compose logs --tail 100
docker compose --profile test run --build --rm backend-tests npm test -- --silent
docker compose exec -T plate-recognition python -m unittest test_ocr test_v11
```

Los puertos del perfil demo se publican solo en loopback. Los valores opcionales de `.env.example` permiten personalizar los puertos y las credenciales de una instalación nueva. Para un entorno público consulte los requisitos de [Vercel](Docs/final/vercel.md) y use credenciales privadas del entorno. El repositorio también incluye manifiestos de [Kubernetes](Infrastructure/kubernetes/README.md).

### Inspección local con DBeaver

Desde la raíz del candidato, habilite el puerto de administración opcional con
`docker compose -f compose.yaml -f compose.database-local.yaml up -d postgres`.
El puerto predeterminado es 26543 y escucha en 127.0.0.1. Puede elegir otro con
`POSTGRES_LOCAL_PORT`. Espere a que termine el servicio bootstrap antes de
crear el usuario de lectura. Con los valores locales predeterminados, ejecute una vez:

```sh
docker compose exec -T postgres psql -X -U astra_original -d primax_astra_original_local < Database/create-inspector.sql
docker compose exec postgres psql -X -U astra_original -d primax_astra_original_local -c '\password primax_inspector'
```

La segunda orden solicita la contraseña de forma interactiva y permite cambiarla.
En DBeaver seleccione PostgreSQL, host `127.0.0.1`, puerto `26543`, base
`primax_astra_original_local` y usuario `primax_inspector`. Si personalizó
`POSTGRES_DB` o `POSTGRES_USER`, sustituya los valores en las órdenes anteriores.
Abra el esquema public y el diagrama de las tablas Station y Pump para ver la
relación por stationId. Este usuario puede consultar las estaciones y surtidores
de demostración. Las cuentas, pagos y credenciales quedan fuera de sus permisos.

## Documentación del proyecto

- [Documentación técnica](Docs/README.md)
- [Pruebas automatizadas](Tests/README.md)
- [Tres aportes independientes para el equipo](Docs/final/contribuciones.md)
