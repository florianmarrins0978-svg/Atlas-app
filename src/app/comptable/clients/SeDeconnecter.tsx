import { colors } from "@/lib/design-tokens";
import { seDeconnecterComptableAction } from "../connexion/actions";

/** « Se déconnecter » : un formulaire, donc un geste qui marche même avant que la page soit vivante. */
export default function SeDeconnecter() {
  return (
    <form action={seDeconnecterComptableAction}>
      <button type="submit" className="inline-flex min-h-[44px] items-center px-1 text-[15px] font-semibold" style={{ color: colors.or }} data-atlas="se-deconnecter">
        Se déconnecter
      </button>
    </form>
  );
}
