import { logo } from "@/config/logo";

/** Plain inline styles, so the same component also works inside the generated PNG images. */
export function LogoMark({ size, radius = 0.27, scale = 1 }: { size: number; radius?: number; scale?: number }) {
  return (
    <span
      style={{
        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        width: size, height: size, borderRadius: size * radius,
        background: `linear-gradient(135deg, ${logo.colors.join(", ")})`,
      }}
    >
      <svg width={size * scale} height={size * scale} viewBox="0 0 48 48" fill="none" stroke="#fff" strokeWidth={logo.stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={logo.path} />
      </svg>
    </span>
  );
}
