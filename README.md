# Pipeline de Xpansión MH · versión web

Copia web de `Pipeline MH App` en Next.js + TypeScript, con base de datos Postgres y sesiones. La app original no se toca.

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

1. `npm i -g vercel@latest` y `vercel login`
2. `vercel link` y `vercel integration add neon` (crea la base y agrega `DATABASE_URL`)
3. Agregar `SESSION_SECRET` en el proyecto de Vercel (cómo generarla: `.env.example`). Para Preview, de preferencia otra base y otra clave.
4. Guardar `DATABASE_URL` de la nube en un archivo `.env.nube` (no se sube) y preparar la base:

       npx tsx --env-file=.env.nube scripts/esquema.ts
       npx tsx --env-file=.env.nube scripts/importar.ts "../Pipeline MH App/data/pipeline.json"

   Confirmar que llegó todo, antes de que alguien edite (compara registros, metas, asesores e imágenes contra la app original):

       npx tsx --env-file=.env.nube scripts/verificar.ts

5. `vercel` publica una versión de prueba; `vercel --prod`, la definitiva.
6. Alta de usuarios con `SITIO=https://la-direccion-final` en `.env.nube`:

       npx tsx --env-file=.env.nube scripts/usuario.ts alta correo@empresa.com "Nombre Apellido"

El día del cambio: cerrar la app local, importar otra vez con `--reemplazar` y usar solo la web.

## Seguridad

Contraseñas con scrypt, sesiones de 7 días guardadas en la base (se pueden revocar), cookie firmada HttpOnly, bloqueo tras 5 intentos, respaldo automático diario y antes de cada restauración (tabla `respaldos`), y bitácora de quién cambió qué (tabla `bitacora`).

## Pruebas

`npm run verificar` coteja la base local contra la app original. `npm run prueba:guardado` vuelve a guardar por la web toda la información y confirma que queda igual; solo corre en esta computadora. `npm run prueba:inyeccion` ataca cada campo con inyecciones; `npx tsx --env-file=.env.local pruebas/rutas.ts` (con `NODE_ENV=production`) pide cada ruta sin sesión.

`prueba:espejo` compara ambas apps pantalla por pantalla; `prueba:cambios` hace las mismas capturas en las dos y compara lo guardado. **Escriben datos: solo contra copias**, nunca contra la app original en uso.
