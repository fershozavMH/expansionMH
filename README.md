# Pipeline de Xpansión MH · versión web

Copia web de `Pipeline MH App` en Next.js + TypeScript, con base de datos Postgres y sesiones. La app original no se toca.

Para cambiar el código: [GUIA-CAMBIOS.md](GUIA-CAMBIOS.md). Cada pull request contra `main` pasa por la revisión automática de `.github/workflows/revision.yml`.

## Usarla en esta computadora

Cada comando en su propia ventana, dentro de `pipeline-web`:

    npm run db                                              base de datos local (dejarla abierta)
    npm run db:esquema                                      crea las tablas (solo la primera vez)
    npm run db:importar -- "../Pipeline MH App/data/pipeline.json"
    npm run build
    npm run local                                           abre en http://localhost:3100

## Usuarios

Nadie más conoce la contraseña de nadie: cada persona recibe una liga de un solo uso (vence en 72 horas) y elige la suya.

    npm run usuario -- alta correo@empresa.com "Nombre Apellido"
    npm run usuario -- liga correo@empresa.com              olvidó su contraseña
    npm run usuario -- baja correo@empresa.com              ya no entra y se cierran sus sesiones
    npm run usuario -- lista

## Qué se edita a mano

| Qué | Dónde |
|---|---|
| Metas y precierre de cada mes | `src/datos/precierre.ts` |
| Asesores y fotos | `src/datos/asesores.ts`, `public/img/asesores/` |
| Diagnósticos detallados de gira | `src/datos/diagnosticos.ts` |
| Fondo animado | `src/datos/fondo.ts` |

Estos cambios se ven al volver a publicar.

## Publicar en Vercel

La base está en Supabase (proyecto `pipeline-xpansion-mh`). Cada cambio que se sube a GitHub se publica solo si el proyecto de Vercel está conectado al repositorio.

1. En Supabase, **Connect → Direct → Transaction pooler**: copiar la cadena y poner la contraseña. La Data API debe quedar desactivada y RLS activado: la app no usa la API pública.
2. En Vercel, **Settings → Environment Variables → Production**: `DATABASE_URL` (esa cadena) y `SESSION_SECRET` (cómo generarla: `.env.example`). Para el CRM, también `HIGHLEVEL_LOCATION_ID` y `HIGHLEVEL_TOKEN` (integración privada de HighLevel de solo lectura).
3. Guardar la misma `DATABASE_URL` en un archivo `.env.nube`, que no se sube a git.
4. Preparar la base:

       npx tsx --env-file=.env.nube scripts/esquema.ts
       npx tsx --env-file=.env.nube scripts/importar.ts "../Pipeline MH App/data/pipeline.json"

   Confirmar que llegó todo, antes de que alguien edite (compara registros, metas, asesores e imágenes contra la app original):

       npx tsx --env-file=.env.nube scripts/verificar.ts

5. Volver a publicar en Vercel para que tome las variables.
6. Alta de usuarios con `SITIO=https://la-direccion-final` en `.env.nube`:

       npx tsx --env-file=.env.nube scripts/usuario.ts alta correo@empresa.com "Nombre Apellido"

El día del cambio: cerrar la app local, importar otra vez con `--reemplazar` y usar solo la web.

## Seguridad

Contraseñas con scrypt, sesiones de 7 días guardadas en la base (se pueden revocar), cookie firmada HttpOnly, bloqueo tras 5 intentos, respaldo automático diario y antes de cada restauración (tabla `respaldos`), y bitácora de quién cambió qué (tabla `bitacora`).

## Pruebas

`npm run verificar` coteja la base local contra la app original. `npm run prueba:guardado` vuelve a guardar por la web toda la información y confirma que queda igual; solo corre en esta computadora. `npm run prueba:inyeccion` ataca cada campo con inyecciones; `npx tsx --env-file=.env.local pruebas/rutas.ts` (con `NODE_ENV=production`) pide cada ruta sin sesión.

`prueba:espejo` compara ambas apps pantalla por pantalla; `prueba:cambios` hace las mismas capturas en las dos y compara lo guardado. **Escriben datos: solo contra copias**, nunca contra la app original en uso.
