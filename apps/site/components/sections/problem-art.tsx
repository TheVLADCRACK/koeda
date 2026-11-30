// Petites illustrations animées des problèmes (CSS seul, en pause hors écran via data-anim, figées si l'utilisateur réduit les animations).
const art = {
  // Fil WhatsApp qui défile : une commande disparaît sous les nouveaux messages.
  lost: (
    <svg viewBox="0 0 160 96">
      <rect x="44" y="6" width="72" height="86" rx="12" className="pa-line" />
      <g className="pa-feed">
        <rect x="54" y="18" width="40" height="10" rx="5" className="pa-fill" />
        <rect x="66" y="34" width="40" height="10" rx="5" className="pa-fill" />
        <rect x="54" y="50" width="34" height="10" rx="5" className="pa-hot" />
        <rect x="64" y="66" width="42" height="10" rx="5" className="pa-fill" />
        <rect x="54" y="82" width="36" height="10" rx="5" className="pa-fill" />
      </g>
      <circle cx="116" cy="10" r="7" className="pa-alert" />
    </svg>
  ),
  // Billets comptés : il en manque un, l'écart clignote.
  cash: (
    <svg viewBox="0 0 160 96">
      <rect x="34" y="52" width="64" height="30" rx="6" className="pa-line" />
      <rect x="40" y="44" width="64" height="30" rx="6" className="pa-line pa-bg" />
      <rect x="46" y="36" width="64" height="30" rx="6" className="pa-line pa-bg pa-slip" />
      <circle cx="78" cy="51" r="7" className="pa-line" />
      <rect x="112" y="14" width="40" height="18" rx="9" className="pa-tag" />
      <text x="132" y="27" className="pa-txt">-4 500</text>
    </svg>
  ),
  // Relevé dont le total est barré, bulle de contestation.
  dispute: (
    <svg viewBox="0 0 160 96">
      <rect x="40" y="8" width="62" height="80" rx="8" className="pa-line pa-bg" />
      <path d="M52 26h38M52 38h30M52 50h34" className="pa-line" />
      <path d="M52 70h38" className="pa-strike" />
      <g className="pa-pop">
        <rect x="96" y="18" width="40" height="28" rx="10" className="pa-tag" />
        <text x="116" y="37" className="pa-txt pa-q">?</text>
      </g>
    </svg>
  ),
  // Téléphone qui vibre, compteur d'appels manqués.
  calls: (
    <svg viewBox="0 0 160 96">
      <g className="pa-ring">
        <rect x="58" y="10" width="44" height="78" rx="10" className="pa-line pa-bg" />
        <path d="M74 20h12" className="pa-line" />
      </g>
      <path d="M46 34q-6 14 0 28M38 28q-10 20 0 40M114 34q6 14 0 28M122 28q10 20 0 40" className="pa-wave" />
      <circle cx="102" cy="12" r="9" className="pa-alert" />
      <text x="102" y="16" className="pa-txt pa-w">9</text>
    </svg>
  ),
};

export type ArtKey = keyof typeof art;
export const ProblemArt = ({ name }: { name: ArtKey }) => (
  <div className="pa" data-anim aria-hidden="true">{art[name]}</div>
);
