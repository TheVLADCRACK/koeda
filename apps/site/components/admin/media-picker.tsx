'use client';

import { useEffect, useRef } from 'react';
import { MediaLibrary, type PickedMedia } from './media-library';

export type { PickedMedia };

export function MediaPicker({ onPick, onClose }: { onPick: (m: PickedMedia) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="dlg" style={{ maxWidth: 1100, width: 'calc(100% - 24px)' }} onClose={onClose}>
      <div className="ah"><h1 style={{ fontSize: 20 }}>Médiathèque</h1><button className="btn btn-secondary btn-sm" onClick={() => ref.current?.close()}>Fermer</button></div>
      <MediaLibrary onPick={onPick} />
    </dialog>
  );
}
