# Exposición de Primax-Final en Debian

Ejecuta los comandos desde la raíz del repositorio en Debian. Los puertos de exposición son de loopback. Si necesitas abrirlos desde Windows, reenvíalos por SSH al mismo puerto local. FuelFlow usa el puerto del navegador para elegir su cookie técnica, así que conserva los números de puerto.

| Entorno | T01 | Prime | Control | T02 | Salud del gateway |
| --- | ---: | ---: | ---: | ---: | ---: |
| Docker local | 28281 | 28282 | 28283 | 28284 | 28200 |
| Kubernetes | 28481 | 28482 | 28483 | 28484 | 28400 |

## Docker local

```sh
demo=(docker compose -p primax-v2-final -f compose.yaml -f compose.database-local.yaml)
"${demo[@]}" up -d --wait
"${demo[@]}" ps -a
curl -fsS http://127.0.0.1:28200/api/v1/health
# Al pasar a Kubernetes, detén las aplicaciones locales y conserva las bases.
"${demo[@]}" stop frontend1 fuelflow-t02 frontend2 frontend3 fuelflow-gateway fuelflow-gateway-t02 \
  backend identity-service catalog-service commerce-service administration-service print-service plate-recognition
```

## Kubernetes

```sh
docker start primax-cierre-control-plane
export KUBECONFIG="$HOME/.kube/primax-cierre.conf"
kubectl get nodes
kubectl -n primax-v2-final get deployments,pods,pvc,jobs
```

La inicialización y la importación de imágenes están en el [manual de Kubernetes](../../Infrastructure/kubernetes/README.md). Mantén abierto cada reenvío en su propia sesión de Debian.

```sh
kubectl -n primax-v2-final port-forward svc/backend 28400:3000
kubectl -n primax-v2-final port-forward svc/frontend1 28481:80
kubectl -n primax-v2-final port-forward svc/frontend2 28482:80
kubectl -n primax-v2-final port-forward svc/frontend3 28483:80
kubectl -n primax-v2-final port-forward svc/fuelflow-t02 28484:80
kubectl -n primax-v2-final port-forward svc/postgres 26544:5432
```

Consulta `http://127.0.0.1:28400/api/v1/health`. Para pausar el clúster, termina los reenvíos y ejecuta `docker stop primax-cierre-control-plane`. Para reanudarlo, usa `docker start` y vuelve a abrirlos. Los PVC pertenecen al clúster existente.

## Académico público

- [FuelFlow T01](https://primax-final-academic-t01.vercel.app)
- [FuelFlow T02](https://primax-final-academic-t02.vercel.app)
- [Primax Prime](https://primax-final-academic-prime.vercel.app)
- [Primax Control](https://primax-final-academic-control.vercel.app)

```sh
academic=(docker compose -p primax-final-academic --env-file .env.academic-vm -f Infrastructure/v2-staging/compose.academic.yaml)
"${academic[@]}" ps
curl -fsS http://127.0.0.1:28300/api/v1/health
curl -fsS -H 'ngrok-skip-browser-warning: 1' https://crate-unpledged-character.ngrok-free.dev/api/v1/health
```

La VM mantiene el agente ngrok y el proyecto académico durante la exposición. Evita repetir el bootstrap de Neon. Consulta la [preparación y el arranque](despliegue-academico.md). Para un ensayo usa solo la cuenta académica, importes de demostración y **No imprimir y finalizar**.

## DBeaver y Android

DBeaver Community se instaló para el usuario de Debian en `~/.local/opt/dbeaver`, con entrada `~/.local/bin/dbeaver`. Cuando reactives el escritorio, abre DBeaver y usa los perfiles del workspace local. Las contraseñas se introducen al conectar. Cada perfil se preparó para inspección de solo lectura.

| Perfil | Acceso | Contraseña |
| --- | --- | --- |
| Primax Final Docker | `127.0.0.1:26543` | Configuración local de PostgreSQL del proyecto |
| Primax Académico Neon | Host directo, TLS con verificación de nombre | `DATABASE_URL_UNPOOLED` del archivo privado `.env.academic-vm` |
| Primax Kubernetes | `127.0.0.1:26544` mediante `port-forward` | `POSTGRES_PASSWORD` del archivo privado `~/.kube/primax-cierre.env` |

Descarga [el APK académico ya publicado](https://github.com/DKoSx13/Primax-Final/releases/download/prime-android-academico-v1.0/Primax-Prime-academico.apk). En esta VM el APK y su QR de 1600 × 1600 están en `~/Downloads/Primax-Prime-academico.apk` y `~/Downloads/Primax-Prime-QR.png`. Si necesitas generar otra versión, usa el [procedimiento Android](../../Frontend_2_PrimaxPrime/README.md#android).

Con el teléfono conectado a la VM por USB y con la depuración USB autorizada, ejecuta:

```sh
~/.local/bin/adb devices
~/.local/bin/adb install -r "$HOME/Downloads/Primax-Prime-academico.apk"
```

También puedes escanear el QR y abrir el archivo descargado desde el teléfono. Entra con la cuenta académica y comprueba la membresía, el saldo y el historial. La recarga disponible en Prime corresponde a saldo de demostración.

## Capacidad de la VM

Mantén el perfil público junto a un solo entorno de demostración, Docker o Kubernetes. Haz la compilación de Android y el análisis de SonarQube en momentos separados. Para mostrar resultados ya existentes, inicia el contenedor `primax-cierre-sonar` cuando no estés usando Kubernetes y páusalo con `docker stop primax-cierre-sonar` al terminar. Comprueba la capacidad con `free -h`, `df -h .` y `vmstat 1 5`. Los entornos Docker de la feria y de Primax-Final tienen servicios de aplicación pausados para liberar CPU. Se conservaron sus bases, volúmenes e imágenes.

Debian es el entorno operativo de esta entrega. Si la rúbrica exige específicamente Ubuntu Server, faltará ejecutar el mismo recorrido en una VM separada. Antes de dedicarle memoria, confirma ese requisito.
