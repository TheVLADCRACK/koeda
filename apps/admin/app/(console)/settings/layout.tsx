import type { ReactNode } from 'react';
import { SettingsNav } from '@/components/settings-nav';

/** Réglages de la console (C-24 à C-28) : menu à gauche, section à droite. */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Réglages</h1>
        </div>
      </div>
      <div className="setgrid">
        <SettingsNav />
        <div style={{ minWidth: 0 }}>{children}</div>
      </div>
    </>
  );
}
