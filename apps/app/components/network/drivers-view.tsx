'use client';
import { checkPhone, displayPhone, formatMoney, nationalPhone } from '@koeda/core';
import { Alert02Icon, Cancel01Icon, Copy01Icon, MoreHorizontalIcon, Share08Icon, Timer02Icon, UserAdd01Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Driver } from '@/lib/network-data';
import { useCountdown } from '../auth/use-countdown';
import { PhoneField } from '../form/country';
import { Dialog } from '../form/dialog';
import { Banner, TextField } from '../form/fields';
import { api } from '../team/api';
import { useMenuPosition } from '../form/menu-pos';
import { Crumb } from '../shell/crumb';
import { CopyValue } from '../form/copy-value';

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

type Rights = { edit: boolean; suspend: boolean; code: boolean };
export type Issued = { name: string; phone: string; code: string };

/** Livreurs (A-21) : statut, activité, nouveau code ; suspendre en deux clics. Le partage de l'application viendra avec l'APK. */
export function DriversView({
  drivers,
  country,
  agency,
  rights,
  cash,
  appUrl,
}: {
  drivers: Driver[];
  country: string;
  agency: string;
  appUrl: string | null; // lien de téléchargement de l'app livreur (site public)
  rights: Rights;
  cash: { currency: string; decimals: number; remaining: Record<string, number> } | null;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<Driver | 'new' | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; action: string; typeName?: string; run: () => Promise<void> } | null>(null);
  const [typed, setTyped] = useState('');
  const [issued, setIssued] = useState<Issued | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now()); // heure d'affichage de la liste (rafraîchie avec la page)
  const ago = (iso: string) => {
    const min = Math.round((Date.parse(iso) - now) / 60_000);
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return Math.abs(min) < 60 ? rtf.format(min, 'minute') : Math.abs(min) < 1440 ? rtf.format(Math.round(min / 60), 'hour') : rtf.format(Math.round(min / 1440), 'day');
  };
  const pct = (r: number | null) => (r === null ? '—' : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(r));

  async function patch(id: string, body: object) {
    const r = await api(`/api/drivers/${id}`, 'PATCH', body);
    if (!r.ok) setNotice(r.code === 'forbidden' ? t('team.errors.forbidden') : t('errors.generic'));
    router.refresh();
  }

  async function newCode(d: Driver) {
    if (busy) return;
    setBusy(true);
    const r = await api<{ code: string }>(`/api/drivers/${d.id}/code`, 'POST');
    setBusy(false);
    if (r.ok) return setIssued({ name: d.name, phone: d.phone, code: r.data.code });
    setNotice(r.code === 'suspended' ? t('drivers.suspendedCode') : r.code === 'forbidden' ? t('team.errors.forbidden') : t('errors.generic'));
  }

  const active = drivers.filter((d) => d.status === 'active').length;
  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['section',  'drivers']} />
          <h1>{t('drivers.title')}</h1>
          <p className="sub">{t('drivers.subtitle', { count: active })}</p>
        </div>
        <div className="acts">
          {appUrl && (
            <a className="btn btn-secondary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(t('drivers.shareAppText', { agency, url: appUrl }))}`} target="_blank" rel="noopener noreferrer">
              <HugeiconsIcon icon={Share08Icon} className="ico" />
              {t('drivers.shareApp')}
            </a>
          )}
          {rights.edit && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
              <HugeiconsIcon icon={UserAdd01Icon} className="ico" />
              {t('drivers.add')}
            </button>
          )}
        </div>
      </div>
      {notice && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone="err" onClose={() => setNotice(null)}>{notice}</Banner>
        </div>
      )}
      {drivers.length === 0 ? (
        <div className="card card-b" style={{ textAlign: 'center', padding: 40 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>{t('drivers.emptyTitle')}</h2>
          <p className="muted" style={{ marginTop: 4 }}>{t('drivers.emptyText')}</p>
        </div>
      ) : (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('drivers.driver')}</th>
                <th>{t('drivers.status')}</th>
                <th className="r hm">{t('drivers.inProgress')}</th>
                <th className="r hm">{t('drivers.delivered30')}</th>
                <th className="r hm">{t('drivers.deliveryRate')}</th>
                {cash && <th className="r hm">{t('drivers.toHandOver')}</th>}
                <th title={t('drivers.appLater')}>{t('drivers.app')}</th>
                <th className="r"><span className="sr-only">{t('drivers.actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="who">
                      <span className="avatar">{initials(d.name)}</span>
                      <span>
                        <b>{d.name}</b>
                        <span className="muted num" style={{ display: 'block' }}>{displayPhone(d.phone)}</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className={`st${d.status === 'active' ? ' ok' : d.status === 'pending' ? ' warn' : ''}`}>{t(`drivers.statuses.${d.status}` as never)}</span>
                  </td>
                  <td className="r num hm">{d.status === 'pending' ? '—' : d.inProgress}</td>
                  <td className="r num hm">{d.status === 'pending' ? '—' : d.delivered30}</td>
                  <td className="r num hm">{d.status === 'pending' ? '—' : pct(d.deliveryRate)}</td>
                  {cash && (
                    <td className="r num hm" style={(cash.remaining[d.id] ?? 0) > 0 ? { color: 'var(--orange-text)', fontWeight: 600 } : undefined}>
                      {formatMoney(cash.remaining[d.id] ?? 0, cash.currency, cash.decimals, locale)}
                    </td>
                  )}
                  <td>
                    {d.status === 'pending' && rights.code ? (
                      <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', fontWeight: 500, cursor: 'pointer' }} disabled={busy} onClick={() => newCode(d)}>{t('drivers.newCode')}</button>
                    ) : d.status === 'active' && d.lastSeen ? (
                      <span>{t('drivers.openedAgo', { ago: ago(d.lastSeen) })}</span>
                    ) : (
                      <span className="muted">{t('drivers.disconnected')}</span>
                    )}
                  </td>
                  <td className="r">
                    <RowMenu
                      items={[
                        rights.edit && { label: t('drivers.edit'), run: () => setEditing(d) },
                        rights.code && d.status === 'active' && { label: t('drivers.newCode'), run: () => newCode(d) },
                        rights.suspend && d.status === 'suspended' && { label: t('drivers.reactivate'), run: () => patch(d.id, { status: 'pending' }) },
                        rights.suspend && d.status !== 'suspended' && {
                          label: t('drivers.suspend'),
                          danger: true,
                          run: () => setConfirm({ title: t('drivers.suspendTitle', { name: d.name }), text: t('drivers.suspendConfirm'), action: t('drivers.suspend'), run: () => patch(d.id, { status: 'suspended' }) }),
                        },
                        rights.suspend && {
                          label: t('drivers.delete'),
                          danger: true,
                          run: () => setConfirm({ title: t('drivers.deleteTitle', { name: d.name }), text: t('drivers.deleteConfirm'), action: t('drivers.delete'), typeName: d.name, run: () => patch(d.id, { status: 'deleted' }) }),
                        },
                      ]}
                      label={`${t('drivers.more')} ${d.name}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing === 'new' && <NewDriverDrawer country={country} agency={agency} onClose={() => setEditing(null)} />}
      {editing && editing !== 'new' && (
        <DriverDialog
          driver={editing}
          country={country}
          onClose={() => setEditing(null)}
          onIssued={(x) => {
            setEditing(null);
            setIssued(x);
          }}
        />
      )}
      {issued && (
        <Dialog
          open
          onClose={() => setIssued(null)}
          title={t('drivers.newCodeTitle', { name: issued.name })}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setIssued(null)}>{t('drivers.close')}</button>
              {rights.edit && (
                <button type="button" className="btn btn-primary" onClick={() => { setIssued(null); setEditing('new'); }}>{t('drivers.addAnother')}</button>
              )}
            </>
          }
        >
          <CodeBlock issued={issued} agency={agency} />
          <p className="help">{t('drivers.newCodeLead')}</p>
        </Dialog>
      )}
      <Dialog
        open={Boolean(confirm)}
        onClose={() => { setConfirm(null); setTyped(''); }}
        title={confirm?.title ?? ''}
        icon={confirm ? Alert02Icon : undefined}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => { setConfirm(null); setTyped(''); }}>{t('team.cancel')}</button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={Boolean(confirm?.typeName) && typed.trim().toLowerCase() !== confirm?.typeName?.trim().toLowerCase()}
              onClick={async () => { await confirm?.run(); setConfirm(null); setTyped(''); }}
            >
              {confirm?.action}
            </button>
          </>
        }
      >
        <p style={{ textAlign: 'center' }}>{confirm?.text}</p>
        {confirm?.typeName && (
          <div style={{ marginTop: 14 }}>
            <TextField label={t('drivers.typeName', { name: confirm.typeName })} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        )}
      </Dialog>
    </>
  );
}

/** Code d'activation (A-22) : copiable au clic (sur le code ou l'icône), temps restant, partage WhatsApp vers le livreur. */
export function CodeBlock({ issued, agency, head }: { issued: Issued; agency: string; head?: React.ReactNode }) {
  const t = useTranslations('drivers');
  const { left } = useCountdown(600);
  const spaced = `${issued.code.slice(0, 3)} ${issued.code.slice(3)}`;
  const text = t('shareText', { name: issued.name.split(' ')[0] ?? issued.name, agency, code: spaced });
  return (
    <div className="codecard">
      {head}
      <div className="cc-code">
        <div>
          <div className="cap">{t('code')}</div>
          <CopyValue value={issued.code}><span className="code6 num">{spaced}</span></CopyValue>
          <div className={`cc-timer num${left > 0 ? '' : ' err'}`}>
            <HugeiconsIcon icon={Timer02Icon} className="ico" style={{ width: 14, height: 14 }} />
            {left > 0 ? t('validFor', { min: Math.ceil(left / 60) }) : t('expired')}
          </div>
        </div>
        <CopyValue value={issued.code} className="ibtn cc-copy">
          <span title={t('copyCode')}><HugeiconsIcon icon={Copy01Icon} className="ico" /></span>
        </CopyValue>
      </div>
      <a className="btn btn-secondary btn-block" href={`https://wa.me/${issued.phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
        <HugeiconsIcon icon={WhatsappIcon} className="ico" style={{ color: '#1FA855' }} />
        {t('shareCode')}
      </a>
    </div>
  );
}

/** Nouveau livreur (A-22) : panneau latéral ; une fois ajouté, le code s'affiche dans le panneau. */
function NewDriverDrawer({ country, agency, onClose }: { country: string; agency: string; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  async function save() {
    const e: typeof errors = {};
    if (!name.trim()) e.name = t('fields.required');
    const p = checkPhone(phone, country);
    if (!p.ok) e.phone = t(`fields.phoneErrors.${p.reason}`);
    setErrors(e);
    if (e.name || e.phone || saving || !p.ok) return;
    setSaving(true);
    const r = await api<{ code?: string }>('/api/drivers', 'POST', { name, phone });
    setSaving(false);
    if (!r.ok) return setErrors(r.code === 'phone_taken' ? { phone: t('drivers.phoneTaken') } : { form: t('errors.generic') });
    router.refresh();
    if (r.data.code) setIssued({ name: name.trim(), phone: p.e164, code: r.data.code });
    else onClose();
  }
  function another() {
    setIssued(null);
    setName('');
    setPhone('');
    setErrors({});
  }

  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="new-driver-title">
        <div className="drawer-h">
          <div style={{ flex: 1 }}>
            <h2 id="new-driver-title" style={{ fontSize: 18 }}>{t('drivers.newTitle')}</h2>
            <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{t('drivers.newSubtitle')}</div>
          </div>
          <button type="button" className="menu-btn" aria-label={t('drivers.close')} onClick={onClose}>
            <HugeiconsIcon icon={Cancel01Icon} className="ico" />
          </button>
        </div>
        <div className="drawer-b">
          {errors.form && <Banner tone="err">{errors.form}</Banner>}
          <TextField label={t('drivers.name')} autoFocus maxLength={80} autoComplete="off" value={name} error={errors.name} disabled={!!issued} onChange={(e) => setName(e.target.value)} />
          <PhoneField label={t('fields.phone')} country={country} value={phone} error={errors.phone} autoComplete="off" onChange={(v) => !issued && setPhone(v)} />
          <p className="help" style={{ marginTop: -8 }}>{t('drivers.phoneHelp')}</p>
          {issued && (
            <div style={{ marginTop: 6 }}>
              <CodeBlock issued={issued} agency={agency} />
            </div>
          )}
        </div>
        <div className="drawer-f">
          {issued ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose}>{t('drivers.close')}</button>
              <button type="button" className="btn btn-primary" onClick={another}>{t('drivers.addAnother')}</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose}>{t('team.cancel')}</button>
              <button type="button" className="btn btn-primary" disabled={saving} aria-busy={saving} onClick={save}>{t('drivers.save')}</button>
            </>
          )}
        </div>
      </div>
    </>
  );
}

type Item = { label: string; danger?: boolean; run: () => void } | false;

/** Menu ⋯ d'une ligne ; Échap ou un clic ailleurs le ferme. */
function RowMenu({ items, label }: { items: Item[]; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  const [menuStyle, placeMenu] = useMenuPosition(open, anchor, closeMenu);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const shown = items.filter(Boolean) as Exclude<Item, false>[];
  if (!shown.length) return null;
  return (
    <div className="omenu" ref={ref} style={{ display: 'inline-block' }}>
      <button ref={anchor} type="button" className="menu-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => { placeMenu(); setOpen(!open); }}>
        <HugeiconsIcon icon={MoreHorizontalIcon} className="ico" />
      </button>
      {open && (
        <div className="omenu-list" role="menu" style={{ textAlign: 'left', ...menuStyle }}>
          {shown.map((it) => (
            <button key={it.label} type="button" role="menuitem" className={it.danger ? 'danger' : undefined} onClick={() => { setOpen(false); it.run(); }}>
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DriverDialog({ driver, country, onClose, onIssued }: { driver: Driver | null; country: string; onClose: () => void; onIssued: (x: Issued) => void }) {
  const t = useTranslations();
  const router = useRouter();
  const [name, setName] = useState(driver?.name ?? '');
  const [phone, setPhone] = useState(driver ? nationalPhone(driver.phone) : '');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  async function save() {
    const e: typeof errors = {};
    if (!name.trim()) e.name = t('fields.required');
    const p = checkPhone(phone, country);
    if (!p.ok) e.phone = t(`fields.phoneErrors.${p.reason}`);
    setErrors(e);
    if (e.name || e.phone || saving || !p.ok) return;
    setSaving(true);
    const r = await api<{ code?: string }>(driver ? `/api/drivers/${driver.id}` : '/api/drivers', driver ? 'PATCH' : 'POST', { name, phone });
    setSaving(false);
    if (r.ok) {
      router.refresh();
      // Nouveau livreur : le code s'affiche aussitôt (A-22), si l'utilisateur a le droit de le générer.
      return !driver && r.data.code ? onIssued({ name: name.trim(), phone: p.e164, code: r.data.code }) : onClose();
    }
    setErrors(r.code === 'phone_taken' ? { phone: t('drivers.phoneTaken') } : { form: t('errors.generic') });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={driver ? t('drivers.edit') : t('drivers.newTitle')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('team.cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={saving} aria-busy={saving} onClick={save}>
            {driver ? t('drivers.saveEdit') : t('drivers.save')}
          </button>
        </>
      }
    >
      {!driver && <p className="muted" style={{ marginBottom: 12 }}>{t('drivers.newSubtitle')}</p>}
      {errors.form && <Banner tone="err">{errors.form}</Banner>}
      <TextField label={t('drivers.name')} autoFocus maxLength={80} autoComplete="off" value={name} error={errors.name} onChange={(e) => setName(e.target.value)} />
      <PhoneField label={t('fields.phone')} country={country} value={phone} error={errors.phone} autoComplete="off" onChange={setPhone} />
      <p className="help">{t('drivers.phoneHelp')}</p>
    </Dialog>
  );
}
