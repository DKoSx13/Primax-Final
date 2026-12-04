# Pruebas de cierre de Primax Final

Use los [puertos y cuentas del README](../../README.md). La demostración local usa combustible, pagos y comprobantes sintéticos.

## Acceso desde Windows a la VM

El servidor SSH de la VM escucha en el puerto 22. Use la dirección y el puerto SSH que Windows pueda alcanzar. En PowerShell, sustituya el destino y mantenga abierta esta sesión mientras prueba las aplicaciones.

```powershell
$Destino = 'usuario@DIRECCION_SSH_DE_LA_VM'
ssh -NT -L 127.0.0.1:28281:127.0.0.1:28281 -L 127.0.0.1:28282:127.0.0.1:28282 -L 127.0.0.1:28283:127.0.0.1:28283 -L 127.0.0.1:28284:127.0.0.1:28284 $Destino
```

Si la VM usa NAT con un puerto SSH reenviado, use ese puerto con `ssh -p PUERTO`. Abra los cuatro enlaces de loopback del README en Windows. El túnel conserva los orígenes locales que esperan las terminales.

## Datos de prueba

| Recorrido | Datos |
| --- | --- |
| Registro adulto | DNI sintético `00000002`, disponible al preparar el candidato. `00000001` también es adulto y ya pertenece a una membresía local. |
| Rechazo por edad | DNI sintético `00000003`, con fecha de nacimiento ficticia del 10 de marzo de 2020. |
| DNI desconocido | `99999999`, ausente del catálogo académico. |
| Verificación local de cuenta | Inicie sesión con un cliente demo y vaya a **Membresía → Verificar mi cuenta**. El código local de este ejercicio es independiente de la recuperación de contraseña por correo. |
| Recuperación de contraseña | Con SMTP activo, use una cuenta temporal registrada con un correo que el propietario controle y un pasaporte sintético único. |
| Permisos | Entre en Control primero con el administrador y luego con el encargado. Compare el selector de estaciones y las acciones visibles de administración. |

### Canje preparado

En la VM del cierre, entre en Prime como `canje.cierre@primax.local` con `CanjePrimax26!`. En **Consumos** puede consultar la compra de S/ 21.30 del vehículo `QAC-027`. La compra ganó dos puntos que se usaron en **Canje de práctica del cierre**. En **Beneficios → Mis canjes** puede consultar el cupón emitido. El saldo quedó en cero. La cuenta y ese beneficio de prueba pertenecen a la base de la VM. Un clon nuevo carga las cuentas y beneficios de demostración del README.

### Impacto ambiental e impresión

Complete una compra demo y elija **No imprimir y finalizar**. En el panel de Control, el indicador de la estación debe aumentar en uno. En otra compra, pulse **Imprimir y finalizar**. Debe aparecer **Impresión simulada registrada**, con el aviso **No se imprimió papel** y el botón **Volver al inicio**. Verifique que el comprobante se puede consultar y que esa impresión no aumenta el indicador. El indicador acumula decisiones explícitas registradas en el cierre y respeta los permisos y el alcance de estación.

## SMTP real

El Compose base arranca con la entrega de correos deshabilitada. El archivo opcional `compose.smtp.yaml` habilita entrega y salida de red en Identity y Administration. Configure un proveedor SMTP ya disponible y un remitente autorizado por ese proveedor.

Cree el archivo local ignorado `.env.smtp` en la raíz. Use valores reales únicamente en ese archivo.

```dotenv
SMTP_HOST=smtp.example.test
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=usuario_del_proveedor
SMTP_PASSWORD='credencial_smtp_o_contraseña_de_aplicación'
SMTP_FROM='Primax <remitente_autorizado@example.test>'
```

En el puerto 587 use `SMTP_SECURE=false` para STARTTLS obligatorio. Para TLS implícito en el 465 use `SMTP_PORT=465` y `SMTP_SECURE=true`. El servidor debe presentar un certificado válido. `SMTP_USER` y `SMTP_PASSWORD` son las credenciales SMTP del proveedor. Algunos proveedores requieren una contraseña de aplicación. `SMTP_FROM` debe ser una dirección o dominio autorizado para ese usuario.

Desde el directorio del proyecto, tras iniciar el stack base:

```sh
docker compose --env-file .env.smtp -f compose.yaml -f compose.smtp.yaml up -d --no-deps --no-build identity-service administration-service
docker compose --env-file .env.smtp -f compose.yaml -f compose.smtp.yaml exec -T identity-service node -e 'const {ConfigService}=require("@nestjs/config"); const {RecoveryDelivery}=require("./services/identity/dist/src/auth/recovery-delivery"); new RecoveryDelivery(new ConfigService(process.env)).verify().then(()=>console.log("SMTP TLS y autenticación verificados")).catch(()=>{console.error("No se pudo verificar SMTP");process.exitCode=1})'
```

`verify()` comprueba conexión TLS y autenticación. Para comprobar el remitente y la recepción, desde Prime solicita la recuperación de la cuenta temporal y usa el código recibido por correo. El código vence en diez minutos, admite cinco intentos y se consume una sola vez. Conserva la credencial SMTP fuera de Git y evita imprimir la configuración interpolada.

Para volver al perfil sin entrega por correo, ejecute `docker compose up -d --no-deps --no-build --force-recreate identity-service administration-service` usando solo el Compose base.
