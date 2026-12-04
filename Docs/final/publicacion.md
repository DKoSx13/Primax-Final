# Publicación académica de Primax-Final

El candidato vive en `main` de `DKoSx13/Primax-Final`. Compruebe el commit aprobado en [STATUS.md](STATUS.md), revise los cambios y confirme que el árbol está limpio.

```sh
git status --short --branch
git remote get-url origin
git fetch origin
git log --oneline origin/main..main
git merge-base --is-ancestor origin/main main
git diff --check origin/main..main
node tools/audit-secrets.cjs
```

Continúe si `origin` es `https://github.com/DKoSx13/Primax-Final.git` y el ancestro del remoto permite un avance directo. Si GitHub muestra cambios nuevos, revíselos antes de publicar. Use una sesión de GitHub con permiso de escritura.

```sh
git push origin main
git ls-remote origin refs/heads/main
```

Compare el hash remoto con `git rev-parse main`. Si el repositorio es privado, dé acceso de lectura a los evaluadores. Pídales ejecutar los tres comandos del [README](../../README.md) desde un clon del remoto. Las tareas individuales siguen disponibles en [contribuciones.md](contribuciones.md).

El escaneo del cierre y la clasificación de coincidencias están en [STATUS.md](STATUS.md). Los correos, las compras y el cupón de ensayo de la VM están en datos locales. Las credenciales SMTP se mantienen en `.env.smtp` fuera de Git.
