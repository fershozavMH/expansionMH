# Guía para hacer cambios

Esta es la versión web del Pipeline de Xpansión MH. Está en línea con datos reales de clientes, así que cada cambio pasa por una revisión antes de publicarse. Puedes cambiar lo que quieras; el flujo solo cuida que nada rompa el sitio.

## Cómo llega un cambio al sitio

1. Trabajas en **tu propia rama**, nunca en `main` (GitHub no te deja subir a `main`).
2. Subes tu rama y abres un **pull request**.
3. GitHub corre la **revisión automática**: compila, revisa el código y confirma que ninguna pantalla ni dato quede abierto sin sesión. Tarda unos 3 minutos.
4. Si sale en verde, Fernando lo aprueba y lo une. Vercel lo publica solo en 1 o 2 minutos.

Si sale en rojo, abre el detalle ("Details"), copia el error y corrígelo en tu misma rama. Al subir la corrección la revisión vuelve a correr sola.

## Lo que necesitas (una sola vez)

- Aceptar la invitación al repositorio que te llegó por correo de GitHub.
- [Git](https://git-scm.com/download/win) y [Node.js 24](https://nodejs.org/) instalados.

## Preparar el proyecto en tu computadora (una sola vez)

En una terminal (PowerShell), en la carpeta donde lo quieras guardar:

    git clone https://github.com/fershozavMH/expansionMH.git
    cd expansionMH
    npm install

Crea el archivo `.env.local` copiando `.env.example` y llénalo así (es solo para tu computadora, nunca se sube):

    DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable
    SESSION_SECRET=   (pega lo que imprime el comando de abajo)
    SITIO=http://localhost:3000

    node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

Prepara la base local, que es una copia en tu computadora y no toca la del sitio:

    npm run db                  (déjala abierta en su propia ventana)
    npm run db:esquema
    npm run db:importar -- "C:\ruta\a\tu\Pipeline MH App\data\pipeline.json"
    npm run usuario -- alta tu-correo@machineryhunters.com "Tu Nombre"

El último comando imprime una liga: ábrela para elegir tu contraseña local.

## Cada vez que trabajes

    git checkout main
    git pull                                  trae lo último que ya está publicado
    git checkout -b cambio/lo-que-vas-a-hacer
    npm run db                                (en otra ventana)
    npm run dev                               abre http://localhost:3000

Cuando esté como lo quieres, antes de subir, deja en verde lo mismo que revisa GitHub:

    npm run lint
    npm run tipos
    npm run build

Luego haz commit, sube tu rama (`git push -u origin cambio/...`), abre el pull request en GitHub y avísale a Fernando.

## Reglas

- **El repositorio es público.** Nunca subas archivos `.env`, contraseñas, llaves, `pipeline.json`, respaldos ni datos de clientes. Los datos viven solo en la base. Revisa qué vas a subir con `git diff --cached` antes de cada commit.
- **Cambios a la base** van en `base/esquema.sql` y solo agregan (`create table if not exists`, `alter table ... add column if not exists`); nunca borran columnas ni datos. Menciónalo en el pull request: Fernando tiene que aplicarlos en la base real antes de unir tu cambio, o el sitio falla.
- **Toda ruta nueva en `src/app/api/`** exige sesión como las que ya existen (`src/server/api.ts`), valida lo que recibe con zod (`src/server/validacion.ts`) y consulta la base con parámetros, nunca armando el texto a mano.
- **No cambies la seguridad sin avisar en el pull request:** `src/proxy.ts`, `src/server/cifrado.ts`, `src/server/sesion.ts`, `src/server/db.ts` y los encabezados de `next.config.ts`.
- **Consumo:** es el plan gratuito de Vercel y Supabase. Nada de consultas dentro de ciclos ni de pedirle datos al servidor cada pocos segundos.
- Esta versión de Next.js es nueva: antes de usar algo de Next, revisa su guía en `node_modules/next/dist/docs/`.
- Metas, asesores, diagnósticos y fondo se editan en `src/datos/` (ver el README).
- Un pull request por tema. Los cambios chicos se revisan y se publican más rápido.
