'use client';
import { Logout01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { Dialog } from '../form/dialog';

/** Déconnexion avec confirmation (décision du porteur du 23/11) : jamais immédiate. */
export function SignOutButton({ compact, danger }: { compact?: boolean; danger?: boolean }) {
  const t = useTranslations('common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={compact ? 'icon-btn' : 'btn btn-secondary'}
        aria-label={compact ? t('signOut') : undefined}
        style={compact ? { width: 36, height: 36, margin: 0, border: '1px solid var(--border-strong)', borderRadius: 10 } : danger ? { color: 'var(--danger-text)' } : undefined}
        onClick={() => setOpen(true)}
      >
        <HugeiconsIcon icon={Logout01Icon} className="ico" />
        {!compact && t('signOut')}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('signOutTitle')}
        icon={Logout01Icon}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>{t('cancel')}</button>
            <button type="button" className="btn btn-danger" onClick={() => authClient.signOut().then(() => router.replace('/login'))}>{t('signOut')}</button>
          </>
        }
      >
        <p style={{ textAlign: 'center' }}>{t('signOutText')}</p>
      </Dialog>
    </>
  );
}
