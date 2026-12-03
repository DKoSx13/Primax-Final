# Revisión de seguridad de Primax Final

Se revisaron las nueve vulnerabilidades y los 32 bugs que devuelve SonarQube para `primax-v2-local` en el análisis de referencia (Quality Gate OK). La tabla usa las ubicaciones de ese análisis.

| Hallazgos | Evaluación |
| --- | --- |
| 1 × `javascript:S5332`, `Backend/gateway/server.cjs:10` | La URL señalada corresponde a la salud de OCR en la red interna. El proxy ahora usa el cliente HTTPS cuando se configura un upstream HTTPS y verifica su certificado. El HTTP entre servicios conserva el límite de red privada. |
| 4 × `typescript:S5332`, `config/environment.ts:216` y `vehicles/recognition.service.ts:29` de Backend y de Identity | El HTTP de desarrollo se limita al servicio Docker o a loopback. El perfil público usa TLS y un secreto OCR propio. El perfil académico conserva la excepción explícita del servicio privado de staging. La solicitud OCR rechaza redirecciones. |
| 1 × `javascript:S5332`, `PrintAgent/transport.mjs:4` | Excepción local. El agente escucha en `127.0.0.1` y comprueba el origen local y el encabezado de la aplicación. La impresión demo de Compose usa la ruta del propio origen. |
| 2 × `typescript:S2245`, `Backend/src/prisma/prisma.service.ts:57` y `services/identity/src/persistence/atomic.ts:32` | Falsos positivos para seguridad. El valor solo introduce variación de tiempo en el reintento de una transacción. |
| 1 × `python:S4502`, `PlateRecognition/app.py:16` | Falso positivo contextual. El endpoint OCR requiere un token Bearer en `Authorization` y JSON. El servicio carece de sesión basada en cookies y Compose mantiene el endpoint en la red de datos. |

La exención del límite HTTP para el kiosco ahora exige verificar la firma HMAC. Se conservan los límites Redis para el tráfico técnico autenticado. El login por DNI o correo y la limpieza de texto de perfil conservan sus formatos previos con procesamiento lineal. En FuelFlow se libera la cámara si falla el inicio de vídeo, manteniendo disponibles la carga de imágenes y el ingreso manual.

La mayoría de los bugs del informe corresponden a comparaciones en estados que cambian durante el recorrido de FuelFlow. Se conservan las comparaciones y la ordenación que interviene en la huella persistida de permisos. Las reglas del escáner y el Quality Gate permanecen vigentes. Las cifras corresponden al análisis de referencia.
