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

Como el archivo forma parte del repositorio, la aplicación usa las mismas contraseñas en local (sin Internet) y en el despliegue (online), sin depender de variables de entorno. `lib/credentials.ts` las expone a `lib/access.ts` (acceso a la interfaz) y `lib/admin-secret.ts` (clave de administrador que piden «Generar licencia VIP», «Validar existente» y la sección oculta de generación estándar).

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

## Centro de control (fondo, música, volumen y descargas)

Todas las opciones están organizadas en un único **Centro de control** flotante (esquina inferior derecha) que se abre y se cierra con el botón **Opciones**. El panel se puede ocultar por completo con el botón de ojo: queda un asa discreta «Mostrar opciones» para volver a mostrarlo (el estado se recuerda en el navegador). Cada grupo se puede plegar o desplegar por separado:

- **01 · Entorno**: cambia entre **Fondo oscuro** (terminal neón) y **Fondo blanco** (modo claro de alto contraste).
- **02 · Música de fondo**: reproduce o pausa la música con un ecualizador animado, elige la pista incluida (con descarga individual de cada audio) o un archivo local, ajusta el **Volumen** con su deslizador y **Carga audio local** (se reproduce sin Internet y el navegador lo recuerda en IndexedDB cuando está disponible). La pista predeterminada es **Uplink • The Blue Valley • Original Soundtrack** (`public/audio/the-blue-valley.mp3`, archivo aportado por el propietario), que se reproduce directamente desde su MP3 y se puede descargar. Las otras cinco pistas —**Protocolo Oscuro**, **Pulso Neón**, **Ciberespacio 1995**, **Lluvia Digital** y **Nodo Cero**— se sintetizan en vivo con Web Audio (`lib/hacker-audio.ts`: bajo con subgraves, arpegio con delay, percusión electrónica, pad con reverb y bombeo sidechain) y tienen su copia offline en `public/audio/`.
- **03 · Descargas**: botón **Descargar pista activa** para bajar en MP3 la pista seleccionada (o el archivo local cargado). Cada pista de la lista de música tiene además su propio botón de descarga de audio.

El panel se cierra con Escape o pulsando fuera de él, y el foco vuelve al botón **Opciones**.

## Secciones de licencias

La pantalla de licencias muestra cuatro secciones: **Generar licencia VIP** (seleccionada por defecto, con placa dorada animada), **Validar licencia**, **Validar existente** y **MASTER_PASSWORD_HASH**. La antigua sección «Generar licencia existente» ya no aparece en la interfaz; si una visita tenía esa sección guardada, se abre la sección VIP. Detrás del encabezado UPLINK_LICENSES se dibuja un fondo suave y ligero (`components/hacker/console-backdrop.tsx`: columnas tenues de hexadecimal, motas de datos y un barrido horizontal a 24 fps, sin sombras; se congela con «reducir movimiento» o ahorro de datos y se detiene con la pestaña oculta). Encima se añade la capa visual «most wanted»: sello **Most wanted** junto al título, cinta de expediente con el objetivo y la prioridad (`components/hacker/wanted-dossier.tsx`), marco de objetivo alrededor del logotipo, radar de vigilancia en la esquina inferior izquierda y raíl lateral «FBI CYBER DIVISION · MOST WANTED» en pantallas grandes (`components/hacker/hud-frame.tsx`). Todos los efectos nuevos respetan «reducir movimiento».

Las copias offline de las pistas están en `public/audio/` (`the-blue-valley.mp3`, `protocolo-oscuro.mp3`, `pulso-neon.mp3`, `ciberespacio-1995.mp3`, `lluvia-digital.mp3` y `nodo-cero.mp3`), de modo que la app y las descargas funcionan sin conexión en PC, laptop, tablet y móvil. El archivo descargado de la pista predeterminada es `uplink-the-blue-valley-original-soundtrack.mp3`; el resto usa `uplink-<id>.mp3` (por ejemplo `uplink-ciberespacio-1995.mp3`; el del archivo local si se cargó uno). Si se cambia la composición sintetizada en `lib/hacker-audio.ts`, las copias MP3 pueden regenerarse con `pnpm audio:generate` o `node scripts/generate-audio.mjs` (requiere `ffmpeg` con `libmp3lame`); para regenerar solo algunas pistas, pásale sus ids, por ejemplo `node scripts/generate-audio.mjs ciberespacio-1995 nodo-cero`. El script nunca toca `the-blue-valley.mp3`, que es la banda sonora aportada y se reproduce tal cual.

La interfaz bloquea la selección de texto (salvo dentro de los campos de formulario) y el zoom de página con pellizco, trackpad o atajos de teclado (`components/viewport-guard.tsx`, viewport sin escala en `app/layout.tsx` y `touch-action` en `app/globals.css`). La frase `UPLINK_LICENSES` se resalta con un efecto holográfico élite: barrido de luz sobre las letras, cortes cromáticos y una regla de escaneo en la base (`.elite-word` y `.elite-rule` en `app/globals.css`), siempre respetando «reducir movimiento».

## Certificado PDF de la licencia

Al generar o validar una licencia, el botón **Descargar PDF** de la tarjeta de resultado crea un certificado A4 (`licencia-uplink-<ID>.pdf`) listo para enviar por WhatsApp o correo. El documento (`lib/license-pdf.ts`, con `jspdf`, la fuente monoespaciada `public/fonts/JetBrainsMono-*.ttf` y el logotipo `public/brand/uplink-logo-pdf.png`) tiene estética hacker élite: fondo obsidiana con rejilla, marcos HUD con esquinas en neón, tipografía monoespaciada e insignia VIP o Estándar. Incluye la cabecera **UPLINK_LICENSES · UPLINK_BITSELL POS**, el propietario, el ID de licencia, la fecha de activación, el vencimiento, los días de validez, el tipo y el estado; el manifiesto **«MÁS IMPORTANTE QUE QUIÉN SOY ES CÓMO Y PORQUÉ LO HAGO»** va como pieza central en neón (con «CÓMO» y «PORQUÉ» resaltados) y cierra con el agradecimiento por usar **UPLINK_BITSELL POS**. La sección **CLAVE DE LICENCIA** se imprime redactada (bloques de censura y «[ CLAVE OCULTA ]»): la clave y la instrucción de activación manual no aparecen en el PDF. Todo se genera en el navegador, sin conexión; si la fuente no carga, el PDF usa Courier como respaldo.

## Manifiesto

El mensaje «MÁS IMPORTANTE QUE QUIÉN SOY ES CÓMO Y PORQUÉ LO HAGO» ya no aparece automáticamente: se muestra en el foco ampliado del logotipo al tocar la marca UPLINK.

## Alcance sin conexión

La aplicación ya no descarga fuentes de Google ni envía telemetría de Vercel; utiliza fuentes monoespaciadas disponibles en el sistema. Después de preparar dependencias y configurar los secretos locales, el frontend, las rutas de licencia y el audio incluido en `public/audio/` se ejecutan localmente sin servicios remotos de aplicación. La descarga inicial del repositorio, Node.js/pnpm, paquetes faltantes y cualquier servicio externo que se integre en el futuro sí requieren conexión. La funcionalidad offline no incluye publicar ni sincronizar con GitHub/Vercel.
