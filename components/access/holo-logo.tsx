import { BrandMark } from "@/components/brand-mark"

/** Logotipo con anillos holográficos, pulso de escaneo y flotación leve. */
export function HoloLogo() {
  return (
    <div className="holo-logo">
      <span className="holo-orbit holo-orbit-outer" aria-hidden="true" />
      <span className="holo-orbit holo-orbit-inner" aria-hidden="true" />
      <span className="holo-ping" aria-hidden="true" />
      <span className="holo-mark">
        <BrandMark className="h-20 w-20 rounded-2xl md:h-24 md:w-24" />
      </span>
    </div>
  )
}
