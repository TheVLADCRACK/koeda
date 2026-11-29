'use client';
import { passwordStrength } from '@koeda/core';
import { Alert02Icon, Cancel01Icon, HourglassIcon, InformationCircleIcon, Tick02Icon, ViewIcon, ViewOffSlashIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; error?: string; help?: ReactNode };

export function TextField({ label, error, help, id, ...input }: TextFieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const hint = `${inputId}-hint`;
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <div className={`input${error ? ' err' : ''}`}>
        <input id={inputId} aria-invalid={Boolean(error)} aria-describedby={error || help ? hint : undefined} {...input} />
      </div>
      {(error || help) && <span id={hint} className={`help${error ? ' err' : ''}`}>{error ?? help}</span>}
    </div>
  );
}

type PasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: ReactNode;
  error?: string;
  showStrength?: boolean;
  matchOk?: boolean;
  labelExtra?: ReactNode;
};

export function PasswordField({ label, error, showStrength, matchOk, labelExtra, id, value, ...input }: PasswordFieldProps) {
  const t = useTranslations();
  const auto = useId();
  const inputId = id ?? auto;
  const [visible, setVisible] = useState(false);
  const score = passwordStrength(String(value ?? ''));
  const hint = `${inputId}-hint`;
  return (
    <div className="field">
      <label htmlFor={inputId} style={labelExtra ? { display: 'flex', justifyContent: 'space-between' } : undefined}>
        {label}
        {labelExtra}
      </label>
      <div className={`input${error ? ' err' : ''}`}>
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={hint}
          {...input}
        />
        {matchOk && (
          <span className="suf" style={{ color: 'var(--success-text)' }}>
            <HugeiconsIcon icon={Tick02Icon} className="ico" /> {t('fields.passwordsMatch')}
          </span>
        )}
        <button
          type="button"
          className="icon-btn"
          aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          <HugeiconsIcon icon={visible ? ViewOffSlashIcon : ViewIcon} className="ico" />
        </button>
      </div>
      {showStrength && (
        <div className={`strength s${score}`} aria-hidden="true">
          <i /><i /><i /><i />
        </div>
      )}
      {error ? (
        <span id={hint} className="help err">{error}</span>
      ) : (
        showStrength && <span id={hint} className="help">{t(`fields.strength.${score}`)}</span>
      )}
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label className="check">
      <input type="checkbox" aria-labelledby={id} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span id={id}>{children}</span>
    </label>
  );
}

const bannerIcon = { err: Alert02Icon, warn: HourglassIcon, info: InformationCircleIcon, ok: Tick02Icon };

/**
 * Notice ou erreur courte (décision du porteur du 23/11) : disparaît seule après 2 s, ou avant si la croix est
 * cliquée. `sticky` la garde affichée (demande d'action de l'utilisateur, ex. doublon ou stock insuffisant).
 */
export function Banner({ tone, children, onClose, sticky }: { tone: keyof typeof bannerIcon; children: ReactNode; onClose?: () => void; sticky?: boolean }) {
  const t = useTranslations('common');
  useEffect(() => {
    if (!onClose || sticky) return;
    const id = setTimeout(onClose, 2000);
    return () => clearTimeout(id);
  }, [onClose, sticky, children]);
  return (
    <div className={`banner ${tone}`} role={tone === 'err' || tone === 'warn' ? 'alert' : 'status'}>
      <HugeiconsIcon icon={bannerIcon[tone]} className="ico" />
      <span style={{ flex: 1 }}>{children}</span>
      {onClose && (
        <button type="button" className="banner-close" aria-label={t('close')} onClick={onClose}>
          <HugeiconsIcon icon={Cancel01Icon} className="ico" />
        </button>
      )}
    </div>
  );
}

export function SubmitButton({ loading, children, loadingLabel }: { loading: boolean; children: ReactNode; loadingLabel: ReactNode }) {
  // Désactivé pendant l'envoi : pas de double soumission.
  return (
    <button type="submit" className="btn btn-primary btn-block" disabled={loading} aria-busy={loading}>
      {loading ? (
        <>
          <span className="spin" aria-hidden="true" />
          {loadingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
