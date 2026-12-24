import { colors, font, smallCaps } from "@/lib/design-tokens";

export default function Chargement() {
  return (
    <div
      data-atlas="ecran-d-attente"
      aria-busy="true" style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="px-6 pt-8">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.rustTint }}
        />
      </div>
      <div className="px-6 pt-5">
        <span className={smallCaps} style={{ color: colors.muted }}>
          Chargement…
        </span>
      </div>
    </div>
  );
}
