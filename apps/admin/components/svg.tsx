import type { SVGProps } from 'react';

type Art = { viewBox: string; preserveAspectRatio: string; body: string };

/** Affiche une illustration de @koeda/ui/illustrations (balisage statique de confiance, jamais de saisie). */
export function Svg({ art, ...props }: { art: Art } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox={art.viewBox}
      preserveAspectRatio={art.preserveAspectRatio}
      fill="currentColor"
      dangerouslySetInnerHTML={{ __html: art.body }}
      {...props}
    />
  );
}
