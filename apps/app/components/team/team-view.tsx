'use client';
import { grantable, type Actor } from '@koeda/core';
import { Delete02Icon, Edit02Icon, UserAdd01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { relativeTime } from '@/lib/format';
import type { CustomTemplate, PendingInvite, TeamMember } from '@/lib/team-data';
import { Dialog } from '../form/dialog';
import { Banner, TextField } from '../form/fields';
import { api } from './api';
import { InviteDialog } from './invite-dialog';
import { PermissionChecklist, TemplateSelect, useRoleName } from './permissions';

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

type Props = {
  members: TeamMember[];
  invites: PendingInvite[];
  templates: CustomTemplate[];
  actor: Actor & { memberId: string };
  country: string;
  agencyName: string;
};

export function TeamView({ members, invites, templates, actor, country, agencyName }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const roleName = useRoleName();
  const allowed = grantable(actor);
  const [inviting, setInviting] = useState(false);
  const [selectedId, setSelectedId] = useState(members.find((m) => !m.isOwner)?.id ?? members[0]?.id);
  const selected = members.find((m) => m.id === selectedId);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirm, setConfirm] = useState<{ text: string; run: () => Promise<void> } | null>(null);

  async function act(url: string, method: string, body?: unknown, okText?: string) {
    const r = await api(url, method, body);
    if (r.ok) {
      if (okText) setNotice({ tone: 'ok', text: okText });
      router.refresh();
    } else {
      setNotice({ tone: 'err', text: r.code === 'forbidden' ? t('team.errors.forbidden') : r.code === 'network' ? t('errors.network') : t('errors.generic') });
    }
    return r.ok;
  }

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{t('network.steering')} / {t('hr.section')}</div>
          <h1>{t('team.title')}</h1>
          <p className="sub">{t('team.subtitle')}</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviting(true)}>
          <HugeiconsIcon icon={UserAdd01Icon} className="ico" />
          {t('team.add')}
        </button>
      </div>
      {notice && <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>}

      <div className="stack-16">
        <div className="card">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('team.user')}</th>
                <th>{t('team.role')}</th>
                <th className="hm">{t('team.lastSeen')}</th>
                <th className="r" aria-label={t('team.actions', { name: '' })} />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className={m.id === selectedId ? 'sel' : undefined}>
                  <td>
                    <button
                      type="button"
                      className="who"
                      style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit' }}
                      onClick={() => setSelectedId(m.id)}
                      aria-pressed={m.id === selectedId}
                    >
                      <span className="avatar">{initials(m.name)}</span>
                      <span style={{ minWidth: 0 }}>
                        <b>{m.name}</b>
                        <span className="muted" style={{ display: 'block' }}>{m.email}</span>
                      </span>
                    </button>
                  </td>
                  <td>
                    <span className={`pill2${m.isOwner ? ' accent' : ''}`}>{m.isOwner ? t('team.owner') : roleName(m.roleLabel)}</span>
                  </td>
                  <td className="hm muted">{m.lastSeen ? relativeTime(m.lastSeen, locale) : t('team.never')}</td>
                  <td className="r">
                    {!m.isOwner && m.id !== actor.memberId && (
                      <button
                        type="button"
                        className="menu-btn"
                        aria-label={t('team.remove')}
                        title={t('team.remove')}
                        onClick={() =>
                          setConfirm({
                            text: t('team.removeConfirm', { name: m.name }),
                            run: async () => {
                              await act(`/api/team/members/${m.id}`, 'DELETE');
                            },
                          })
                        }
                      >
                        <HugeiconsIcon icon={Delete02Icon} className="ico" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {invites.map((i) => {
                return (
                  <tr key={i.id}>
                    <td>
                      <div className="who">
                        <span className="avatar" style={{ background: 'var(--surface-muted)', color: 'var(--text-muted)' }}>{initials(i.name)}</span>
                        <span style={{ minWidth: 0 }}>
                          <b>{i.name}</b>
                          <span className="muted" style={{ display: 'block' }}>{i.email}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="pill2 warn">{i.expired ? t('team.expired') : t('team.invited')}</span>
                    </td>
                    <td className="hm muted">
                      {t('team.expiresOn', { date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(i.expiresAt)) })}
                    </td>
                    <td className="r">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => act(`/api/team/invitations/${i.id}/resend`, 'POST', undefined, t('team.inviteSent', { email: i.email }))}>
                        {t('team.resend')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setConfirm({ text: t('team.revoke'), run: async () => { await act(`/api/team/invitations/${i.id}/revoke`, 'POST'); } })}
                      >
                        {t('team.revoke')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selected && (
          <MemberPermissions
            key={selected.id}
            member={selected}
            templates={templates}
            allowed={allowed}
            editable={!selected.isOwner && selected.id !== actor.memberId}
            onSaved={() => setNotice({ tone: 'ok', text: t('team.saved') })}
          />
        )}

        <TemplatesCard templates={templates} onConfirm={setConfirm} act={act} />
      </div>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} country={country} agencyName={agencyName} templates={templates} allowed={allowed} />
      <Dialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={t('team.confirm')}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirm(null)}>
              {t('team.cancel')}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await confirm?.run();
                setConfirm(null);
              }}
            >
              {t('team.confirm')}
            </button>
          </>
        }
      >
        <p>{confirm?.text}</p>
      </Dialog>
    </>
  );
}

function MemberPermissions({ member, templates, allowed, editable, onSaved }: { member: TeamMember; templates: CustomTemplate[]; allowed: string[]; editable: boolean; onSaved: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const roleName = useRoleName();
  const id = useId();
  const [perms, setPerms] = useState(member.permissions);
  const [role, setRole] = useState(member.roleLabel ?? 'custom');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState('');

  async function save() {
    setSaving(true);
    setError(null);
    const r = await api(`/api/team/members/${member.id}/permissions`, 'PUT', { permissions: perms, roleLabel: role });
    setSaving(false);
    if (!r.ok) return setError(r.code === 'forbidden' ? t('team.errors.forbidden') : t('errors.generic'));
    onSaved();
    router.refresh();
  }

  async function saveTemplate() {
    if (!templateName.trim()) return;
    const r = await api('/api/team/templates', 'POST', { name: templateName.trim(), permissions: perms });
    if (!r.ok) return setError(r.code === 'name_taken' ? t('team.errors.name_taken') : t('errors.generic'));
    setRole(templateName.trim());
    setTemplateName('');
    router.refresh();
  }

  return (
    <div className="card">
      <div className="card-h">
        <div>
          <h2>{t('team.permissionsOf', { name: member.name })}</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            {member.isOwner ? t('team.ownerAll') : t('team.permissionsHelp', { role: roleName(member.roleLabel), name: member.name.split(' ')[0] ?? member.name })}
          </p>
        </div>
      </div>
      {!member.isOwner && (
        <div className="card-b">
          {error && <Banner tone="err">{error}</Banner>}
          <div className="field" style={{ maxWidth: 320 }}>
            <label htmlFor={`${id}-role`}>{t('team.template')}</label>
            <TemplateSelect id={`${id}-role`} value={role} custom={templates} onChange={(k, p) => { setRole(k); if (p) setPerms(p.filter((x) => allowed.includes(x))); }} />
          </div>
          <PermissionChecklist value={perms} allowed={allowed} disabled={!editable} onChange={(v) => { setPerms(v); setRole('custom'); }} />
          {editable && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 16 }}>
              <button type="button" className="btn btn-primary" disabled={saving} aria-busy={saving} onClick={save}>
                {t('team.save')}
              </button>
              <span style={{ flex: 1 }} />
              <div style={{ width: 220 }}>
                <TextField label={t('team.templateName')} value={templateName} maxLength={40} onChange={(e) => setTemplateName(e.target.value)} />
              </div>
              <button type="button" className="btn btn-secondary" style={{ marginBottom: 16 }} disabled={!templateName.trim()} onClick={saveTemplate}>
                {t('team.saveAsTemplate')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TemplatesCard({ templates, onConfirm, act }: { templates: CustomTemplate[]; onConfirm: (c: { text: string; run: () => Promise<void> }) => void; act: (url: string, method: string, body?: unknown) => Promise<boolean> }) {
  const t = useTranslations('team');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  return (
    <div className="card">
      <div className="card-h">
        <h2>{t('customTemplates')}</h2>
      </div>
      {templates.length === 0 && <p className="muted card-b">{t('noCustomTemplates')}</p>}
      {templates.map((tpl) => (
        <div className="row" key={tpl.id}>
          {editing?.id === tpl.id ? (
            <form
              className="grow"
              style={{ display: 'flex', gap: 8 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act(`/api/team/templates/${tpl.id}`, 'PATCH', { name: editing.name })) setEditing(null);
              }}
            >
              <div className="input" style={{ flex: 1 }}>
                <input aria-label={t('templateName')} autoFocus maxLength={40} value={editing.name} onChange={(e) => setEditing({ id: tpl.id, name: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">{t('save')}</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>{t('cancel')}</button>
            </form>
          ) : (
            <>
              <span className="grow">
                <b>{tpl.name}</b> <span className="muted">· {tpl.permissions.length}</span>
              </span>
              <button type="button" className="menu-btn" aria-label={`${t('rename')} ${tpl.name}`} title={t('rename')} onClick={() => setEditing({ id: tpl.id, name: tpl.name })}>
                <HugeiconsIcon icon={Edit02Icon} className="ico" />
              </button>
              <button
                type="button"
                className="menu-btn"
                aria-label={`${t('delete')} ${tpl.name}`}
                title={t('delete')}
                onClick={() => onConfirm({ text: t('deleteTemplateConfirm', { name: tpl.name }), run: async () => { await act(`/api/team/templates/${tpl.id}`, 'DELETE'); } })}
              >
                <HugeiconsIcon icon={Delete02Icon} className="ico" />
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
