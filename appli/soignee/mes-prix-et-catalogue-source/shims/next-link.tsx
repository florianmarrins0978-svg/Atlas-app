/** `next/link` sur une planche : le lien ne part nulle part, il dit où il irait. */
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { direLAdresse } from "../dire";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname?: string }; children?: ReactNode; prefetch?: boolean; replace?: boolean; scroll?: boolean };

export default function Link({ href, children, onClick, prefetch: _p, replace: _r, scroll: _s, ...reste }: Props) {
  const adresse = typeof href === "string" ? href : (href.pathname ?? "/");
  return (
    <a
      href={adresse}
      {...reste}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        direLAdresse(adresse);
      }}
    >
      {children}
    </a>
  );
}
