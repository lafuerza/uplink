/**
 * Marco HUD fijo sobre toda la aplicación: esquinas de consola, viñeta CRT,
 * barrido vertical tenue, radar de vigilancia y etiquetas de sesión. Puramente decorativo.
 */
export function HudFrame() {
  return (
    <div className="hud-frame" aria-hidden="true">
      <span className="hud-roll" />
      <span className="hud-corner hud-corner-tl" />
      <span className="hud-corner hud-corner-tr" />
      <span className="hud-corner hud-corner-bl" />
      <span className="hud-corner hud-corner-br" />
      <span className="hud-radar">
        <span className="hud-radar-ring hud-radar-ring-a" />
        <span className="hud-radar-ring hud-radar-ring-b" />
        <span className="hud-radar-sweep" />
        <span className="hud-radar-ping" />
      </span>
      <span className="hud-tag">SHELL v3.0 · SESIÓN CIFRADA · OBJETIVO 7F</span>
      <span className="hud-tag hud-tag-right">FBI CYBER DIVISION · MOST WANTED</span>
    </div>
  )
}
