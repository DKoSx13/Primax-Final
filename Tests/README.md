# Pruebas de Primax Final

Desde la raíz del repositorio, con los servicios de Compose activos:

```sh
docker compose --profile test run --build --rm backend-tests npm test -- --silent
docker compose --profile test run --no-deps --rm backend-tests npm run lint
docker compose --profile test run --no-deps --rm backend-tests node --test gateway/routes.test.cjs
docker compose --profile test run --no-deps --rm -e ACADEMIC_IDENTITY_CHECK=false backend-tests npm run test:e2e -- --runTestsByPath test/registration.e2e-spec.ts test/auth-recovery.e2e-spec.ts test/admin-mail.e2e-spec.ts
docker compose exec -T plate-recognition python -m unittest test_ocr test_v11
```

La suite de registro activa la comprobación académica para los casos de identidad. El valor del runner permite ejecutar también los fixtures anteriores de registro.

Con Node 22, ejecute `npm test` en cada frontend y en `PrintAgent`. El recorrido `node tools/astra/lot4-compose-journey.cjs` crea una compra sintética en un stack de demostración por defecto y deja su evidencia en `.cache/`. Las pruebas de navegador y concurrencia de Astra usan un proyecto separado gestionado por `tools/astra/lab.cjs`.

Los [workflows de CI](../.github/workflows) indican las comprobaciones automáticas por componente. La configuración de análisis está en [sonar-project.properties](../sonar-project.properties).
