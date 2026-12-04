# Kubernetes académico

Esta alternativa usa un namespace propio, servicios ClusterIP, cuatro PVC y las imágenes de la versión Compose. Se requiere un contexto Kubernetes dedicado, una StorageClass predeterminada y un nodo que tenga acceso a todas las imágenes. En un clúster multinodo, ubique los volúmenes en almacenamiento accesible desde el nodo que ejecuta el guard. Importe al runtime del clúster las imágenes de la compilación del candidato o cambie sus referencias por tags inmutables de su registro. Los nombres de imagen figuran en los manifiestos. Conserve los PVC y las claves entre actualizaciones.

Para kind, reutiliza el clúster `primax-cierre`. Si tienes `kind` instalado, importa con `kind load docker-image --name primax-cierre` seguido de los tags de los manifiestos. También puedes transferir las imágenes de Docker directamente al containerd del nodo:

```sh
mapfile -t images < <(awk '/^[[:space:]]+image:/ {print $2}' Infrastructure/kubernetes/{guard,data,bootstrap,apps}.yaml | sort -u)
set -o pipefail
docker image save "${images[@]}" |
  docker exec -i primax-cierre-control-plane ctr -n k8s.io images import --platform linux/amd64 -
docker exec primax-cierre-control-plane ctr -n k8s.io images ls -q
```

El puerto del nodo y el kubeconfig deben pertenecer al clúster existente. Las aplicaciones usan los puertos 28481 a 28484 y el API usa 28400 cuando se reenvían al host.

Desde la raíz del repositorio, compruebe el contexto con `kubectl config current-context`. Revise el conjunto con `kubectl kustomize Infrastructure/kubernetes`. Para el primer arranque, aplique los archivos en este orden en un clúster vacío. El guard comprueba los cuatro volúmenes antes de que PostgreSQL acepte escrituras.

```sh
k=Infrastructure/kubernetes
ns=primax-v2-final
kubectl apply -f "$k/namespace.yaml"
kubectl apply -f "$k/storage.yaml" -f "$k/config.yaml"
# Guarde este archivo fuera del repositorio con permisos privados.
(umask 077; set -C; docker run --rm -i primax-v2-final-init:lot4 node - < "$k/generate-secret.cjs" > "$HOME/.primax-k8s.env")
kubectl -n "$ns" create secret generic primax-runtime --from-env-file="$HOME/.primax-k8s.env"
kubectl apply -f "$k/guard.yaml"
kubectl -n "$ns" wait --for=condition=complete job/volume-guard --timeout=5m
kubectl apply -f "$k/data.yaml"
kubectl -n "$ns" rollout status deployment/postgres
kubectl -n "$ns" rollout status deployment/redis
kubectl apply -f "$k/bootstrap.yaml"
kubectl -n "$ns" wait --for=condition=complete job/bootstrap --timeout=10m
kubectl apply -f "$k/apps.yaml"
kubectl -n "$ns" get pods,svc,pvc,jobs
```

Ejecute cada paso después del éxito del anterior. Para actualizar, haga una copia recuperable de los PVC, suspenda las escrituras, use el tag de la versión nueva y ejecute un Job de bootstrap con nombre nuevo antes de desplegar los servicios actualizados. Conserve el mismo Secret. Limite el acceso a Secrets mediante RBAC y habilite cifrado en reposo en el clúster.

Para probar desde su equipo, abra una terminal por aplicación y ejecute `kubectl -n primax-v2-final port-forward svc/frontend2 28482:80` para Prime. Use frontend1 28481:80, frontend3 28483:80, fuelflow-t02 28484:80 y backend 28400:3000 para las demás interfaces. Use un equipo con estos puertos libres. Para publicación HTTPS configure los orígenes públicos, cookies y políticas de acceso antes de crear un Ingress.
