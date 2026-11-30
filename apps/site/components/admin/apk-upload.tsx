'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ApkUpload() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const router = useRouter();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg({});
    const res = await fetch('/api/admin/apk', { method: 'POST', body: new FormData(e.currentTarget) }).catch(() => null);
    const j = (await res?.json().catch(() => ({}))) as { error?: string; version?: string };
    setBusy(false);
    if (!res?.ok) return setMsg({ error: j.error ?? 'Envoi impossible.' });
    setMsg({ ok: `Version ${j.version} envoyée en brouillon. Publiez-la pour la rendre téléchargeable.` });
    e.currentTarget.reset();
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="form-grid">
      {msg.error && <p className="banner err">{msg.error}</p>}
      {msg.ok && <p className="banner ok">{msg.ok}</p>}
      <div className="field"><label htmlFor="apk-f">Fichier APK</label><input id="apk-f" name="file" type="file" accept=".apk,application/vnd.android.package-archive" className="input" required style={{ paddingTop: 10 }} /></div>
      <div className="form-grid two">
        <div className="field"><label htmlFor="apk-v">Version</label><input id="apk-v" name="version" className="input" placeholder="1.4.0" pattern="\d+\.\d+\.\d+" required /></div>
        <div className="field"><label htmlFor="apk-c">Code de version</label><input id="apk-c" name="versionCode" className="input" inputMode="numeric" placeholder="10400" required /></div>
        <div className="field"><label htmlFor="apk-m">Android minimum</label><input id="apk-m" name="minAndroid" className="input" defaultValue="8.0" /></div>
      </div>
      <div className="field"><label htmlFor="apk-n">Notes de version</label><textarea id="apk-n" name="notes" className="textarea" maxLength={4000} /></div>
      <div><button className="btn btn-primary btn-sm" disabled={busy}>{busy ? <span className="spin" /> : null}Envoyer</button></div>
    </form>
  );
}
