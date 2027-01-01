# validateok3.0

Aplicación Next.js para generar y validar licencias UPLINK POS.

## Requisitos

- Visual Studio Code (VS Code) y una terminal integrada. Visual Studio completo también puede abrir la carpeta, pero este proyecto se ejecuta mediante los comandos de Node.js.
- Node.js 20.9 o posterior.
- pnpm 10.34.3, fijado en `package.json` para mantener instalaciones reproducibles.

## Instalar pnpm en Windows

El error `CommandNotFoundException` significa que PowerShell no encuentra `pnpm`: todavía no está instalado globalmente o su carpeta no está en `PATH`. Con conexión a Internet, abre la terminal PowerShell de VS Code y ejecuta:

```powershell
npm install --global pnpm@10.34.3
```

Cierra y vuelve a abrir la terminal, y comprueba que quedó disponible:

```powershell
pnpm --version
```

Debe mostrar `10.34.3`. Si `pnpm` sigue sin reconocerse, comprueba `npm config get prefix`, añade la carpeta global de npm que devuelve a la variable de usuario `PATH` de Windows y vuelve a abrir VS Code. Instala Node.js 20.9 o posterior (incluyendo npm) si tampoco se reconoce `npm`.

## Preparación inicial (con Internet)

Desde PowerShell en la carpeta del repositorio:

```powershell
pnpm install --frozen-lockfile
```

La instalación inicial descarga paquetes y necesita conexión. Para preparar un equipo que después trabajará sin Internet, precarga el almacén de pnpm mientras tengas conexión:

```bash
pnpm fetch --frozen-lockfile
pnpm store path
```

El archivo `pnpm-workspace.yaml` incluye binarios opcionales para Linux x64 y Windows x64, incluidos los que Tailwind necesita. En cada equipo Windows que usarás sin conexión, ejecuta `pnpm fetch --frozen-lockfile` mientras todavía tenga Internet. Conserva el almacén indicado por `pnpm store path` y el repositorio con `pnpm-lock.yaml`.

En el equipo Windows, no reutilices `node_modules` creado en Linux ni copies esa carpeta desde otro sistema: los paquetes nativos dependen del sistema operativo. Si ya hiciste una instalación cruzada incorrecta, desde la carpeta del proyecto en PowerShell limpia la instalación y reinstala desde el almacén preparado para Windows:

```powershell
Remove-Item -Recurse -Force node_modules, .next -ErrorAction SilentlyContinue
pnpm install --offline --frozen-lockfile
```

Si pnpm informa que falta un paquete en el almacén, reconecta ese equipo y ejecuta `pnpm fetch --frozen-lockfile` antes de volver al modo offline. No borres `pnpm-lock.yaml`: fija las versiones requeridas.

## Contraseñas locales (con y sin Internet)

Las contraseñas de acceso a UPLINK Licenses y de administrador viven en un archivo del propio proyecto, `config/uplink-credentials.json`, con el valor `root` para ambas:

```json
{
  "accessPassword": "root",
  "adminPassword": "root"
}
```

Como el archivo forma parte del repositorio, la aplicación usa las mismas contraseñas en local (sin Internet) y en el despliegue (online), sin depender de variables de entorno. `lib/credentials.ts` las expone a `lib/access.ts` (acceso a la interfaz) y `lib/admin-secret.ts` (clave de administrador que piden «Generar licencia existente», «Generar licencia VIP» y «Validar existente»).

Si un proyecto define además `UPLINK_ACCESS_PASSWORD` o `LICENSE_ADMIN_SECRET`, esas variables de entorno tienen prioridad sobre el archivo. Si hay varias variables de acceso numeradas (`UPLINK_ACCESS_PASSWORD_2`, `UPLINK_ACCESS_PASSWORD_3`…), se usa la de número más alto.

Para cambiar la contraseña basta con editar `config/uplink-credentials.json` y reiniciar la aplicación. `root` es una contraseña débil: si el despliegue va a ser público, use un valor largo y aleatorio en ese archivo (o en las variables de entorno del proyecto en Vercel).

## Ejecutar y comprobar

```bash
pnpm dev
```

Abre `http://localhost:3000`. Para detener el servidor, usa `Ctrl+C` en la terminal.

Comprobación opcional de TypeScript:

```bash
pnpm typecheck
```

## Música de fondo y audio offline

El botón de música (esquina inferior derecha) reproduce dos temas originales de estilo cyber/synthwave oscuro sintetizados en vivo con Web Audio (`lib/hacker-audio.ts`: bajo con subgraves, arpegio con delay, percusión electrónica, pad con reverb y bombeo sidechain). El botón de descarga de la esquina inferior derecha (icono de flecha hacia abajo, junto al de música) descarga directamente la pista activa en formato MP3. El botón de controles que está encima del de música abre el reproductor, donde se puede:

- elegir una pista incluida, ejecutarla o pausarla y ajustar el volumen;
- cargar un archivo de audio local del dispositivo (se reproduce sin Internet y el navegador lo recuerda en IndexedDB cuando está disponible);
- pulsar «Guardar audio en mi dispositivo» para descargar la pista activa (o el archivo local cargado).

Las copias offline de las pistas incluidas están en `public/audio/` (`protocolo-oscuro.mp3` y `pulso-neon.mp3`), de modo que la app y las descargas funcionan sin conexión en PC, laptop, tablet y móvil. Son composiciones propias, sin música con derechos de autor. El nombre del archivo descargado es `uplink-protocolo-oscuro.mp3` o `uplink-pulso-neon.mp3` (el del archivo local si se cargó uno); el navegador lo guarda en su carpeta de descargas habitual. Si se cambia la composición en `lib/hacker-audio.ts`, las copias MP3 pueden regenerarse con `pnpm audio:generate` o `node scripts/generate-audio.mjs` (requiere `ffmpeg` con `libmp3lame`).

## Manifiesto

El mensaje «MÁS IMPORTANTE QUE QUIÉN SOY ES CÓMO Y PORQUÉ LO HAGO» ya no aparece automáticamente: se muestra en el foco ampliado del logotipo al tocar la marca UPLINK.

## Alcance sin conexión

La aplicación ya no descarga fuentes de Google ni envía telemetría de Vercel; utiliza fuentes monoespaciadas disponibles en el sistema. Después de preparar dependencias y configurar los secretos locales, el frontend, las rutas de licencia y el audio incluido en `public/audio/` se ejecutan localmente sin servicios remotos de aplicación. La descarga inicial del repositorio, Node.js/pnpm, paquetes faltantes y cualquier servicio externo que se integre en el futuro sí requieren conexión. La funcionalidad offline no incluye publicar ni sincronizar con GitHub/Vercel.
