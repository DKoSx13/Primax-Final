# PostgreSQL

El [esquema Prisma](../Backend/prisma/schema.prisma) y las [migraciones versionadas](../Backend/prisma/migrations) definen el modelo. Consulte el [diagrama de relaciones](ERD.md).

`docker compose up -d` desde la raíz crea PostgreSQL 17 con el volumen `postgres_data`. El job `bootstrap` ejecuta las migraciones y prepara los datos sintéticos la primera vez. Los reinicios conservan datos, stock y contraseñas. El perfil demo mantiene PostgreSQL en la red de datos. El [acceso local con DBeaver](../README.md#inspección-local-con-dbeaver) habilita un puerto opcional de loopback y un usuario de lectura limitado a estaciones y surtidores.

Para cambios de esquema, agregue una nueva migración y conserve el contenido de las anteriores. Para una base gestionada use los parámetros TLS del proveedor y una conexión autorizada para migraciones. Las suites E2E se ejecutan con una base local y fixtures aislados.
