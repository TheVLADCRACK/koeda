import {
  Alert02Icon,
  Analytics01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CallingIcon,
  CustomerSupportIcon,
  Cancel01Icon,
  CancelCircleIcon,
  Clock01Icon,
  Coins01Icon,
  Copy01Icon,
  DashboardSquare01Icon,
  DeliveryReturn01Icon,
  FilterHorizontalIcon,
  Globe02Icon,
  InformationCircleIcon,
  Location01Icon,
  Logout02Icon,
  Moon02Icon,
  Motorbike02Icon,
  Notification01Icon,
  Package01Icon,
  PackageDeliveredIcon,
  Search01Icon,
  SentIcon,
  Settings02Icon,
  SquareLock02Icon,
  Tick02Icon,
  ViewIcon,
  ViewOffIcon,
  Wallet01Icon,
  WhatsappIcon,
  WifiOff01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { callingCode, formatAsYouType, hourTone, localMinutes, splitInternational } from '@koeda/core';
import { lockup } from '@koeda/ui/illustrations';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { activate, clock, enqueue, supportGet, supportSend, type Support as SupportData, flush, get, history, listen, logout, money, SessionClosed, sync, token, VERSION, type Order, type Snapshot } from './data';
import { REASONS, translator, type Lang, type T } from './i18n';
import { chime } from './sound';

// Pays pris en charge (ref.countries) : le Cameroun est proposé par défaut.
const COUNTRIES = 'AO,BF,BI,BJ,BW,CD,CF,CG,CI,CM,CV,DJ,DZ,EG,ER,ET,GA,GH,GM,GN,GQ,GW,KE,KM,LR,LS,LY,MA,MG,ML,MR,MU,MW,MZ,NA,NE,NG,RW,SC,SD,SL,SN,SO,SS,ST,SZ,TD,TG,TN,TZ,UG,ZA,ZM,ZW'.split(',');
const FLAGS = import.meta.glob<string>('../../../packages/ui/assets/flags/*.svg', { eager: true, query: '?url', import: 'default' });
const flag = (c: string) => FLAGS[`../../../packages/ui/assets/flags/${c}.svg`];

/** Logo Koeda (lockup de @koeda/ui, couleur du texte) : jamais celui de l'agence. */
const Logo = ({ style }: { style?: React.CSSProperties }) => <svg className="vlogo" style={style} viewBox={lockup.viewBox} role="img" aria-label="Koeda" fill="currentColor" dangerouslySetInnerHTML={{ __html: lockup.body }} />;
const Ico = ({ i }: { i: IconSvgElement }) => <HugeiconsIcon icon={i} className="ico" />;
const pref = (k: string, d: string) => {
  try {
    return localStorage.getItem(`koeda.${k}`) ?? d;
  } catch {
    return d; // stockage indisponible : valeur par défaut
  }
};
const savePref = (k: string, v: string) => {
  try {
    localStorage.setItem(`koeda.${k}`, v);
  } catch (error) {
    console.warn('Préférence non gardée', error);
  }
};
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
const items = (o: Order) => o.items.map((i) => `${i.label} × ${i.quantity}`).join(', ');
const notifState = () => (typeof Notification === 'undefined' ? 'default' : Notification.permission);

/** Racine : activation, autorisations au premier lancement, puis l'app. Thème (clair par défaut) et langue propres au téléphone. */
export function App() {
  const [lang, setLang] = useState<Lang>(() => pref('lang', navigator.language.startsWith('en') ? 'en' : 'fr') as Lang);
  const [theme, setTheme] = useState(() => pref('theme', 'light'));
  const [stage, setStage] = useState<'loading' | 'activate' | 'perms' | 'app'>('loading');
  const t = useMemo(() => translator(lang), [lang]);
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    void token.get().then((tok) => setStage(!tok ? 'activate' : pref('perms', '') ? 'app' : 'perms'));
  }, []);
  const prefs = { lang, setLang: (l: Lang) => (savePref('lang', l), setLang(l)), theme, setTheme: (v: string) => (savePref('theme', v), setTheme(v)) };
  return (
    <div className={`dapp v2${dark ? ' dark' : ''}`} lang={lang}>
      {stage === 'activate' && <Activate t={t} onDone={() => setStage('perms')} />}
      {stage === 'perms' && <Permissions t={t} onDone={() => (savePref('perms', '1'), setStage('app'))} />}
      {stage === 'app' && <Main t={t} lang={lang} prefs={prefs} onSignedOut={() => setStage('activate')} />}
    </div>
  );
}

/** D-01 : numéro (indicatif au choix) + code à 6 chiffres. */
function Activate({ t, onDone }: { t: T; onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState(() => pref('country', 'CM'));
  const regionName = (c: string) => new Intl.DisplayNames([document.documentElement.lang || 'fr'], { type: 'region' }).of(c) ?? c;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: string; text: string } | null>(null);
  async function go() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await activate(`+${callingCode(country)}${phone.replace(/\D/g, '').replace(/^0+/, '')}`, code);
      savePref('country', country);
      setMsg({ tone: 'ok', text: t('welcomeAgency', { name: r.driver.split(' ')[0]!, agency: r.agency }) });
      setTimeout(onDone, 600);
    } catch (e) {
      const remaining = (e as { data?: { remaining?: number } }).data?.remaining;
      const locked = e instanceof Error && e.message === 'locked';
      setMsg({ tone: 'err', text: e instanceof TypeError ? t('offlineLogin') : locked ? t('locked') : remaining ? t('invalid', { n: remaining }) : t('invalid0') });
      setCode('');
      setBusy(false);
    }
  }
  return (
    <div className="vx nonav" style={{ paddingTop: 28 }}>
      <Logo style={{ height: 26, alignSelf: 'center' }} />
      <div style={{ textAlign: 'center' }}>
        <h1 className="dh1">{t('welcome')}</h1>
        <p style={{ margin: '6px 0 0', color: 'var(--tx3)' }}>{t('enterCode')}</p>
      </div>
      {msg && <div className={`vban ${msg.tone}`} role="status"><Ico i={msg.tone === 'err' ? Alert02Icon : msg.tone === 'ok' ? Tick02Icon : InformationCircleIcon} /><span>{msg.text}</span></div>}
      <label className="vfield">
        {t('phone')}
        <span className="vtel num">
          <span className="cc">
            {flag(country) && <img className="flag" src={flag(country)} alt="" />}+{callingCode(country)} ▾
            <select aria-label={t('country')} value={country} onChange={(e) => (setCountry(e.target.value), setPhone(formatAsYouType(phone, e.target.value)))}>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{`+${callingCode(c)} · ${regionName(c)}`}</option>
              ))}
            </select>
          </span>
          <input
            inputMode="tel"
            autoComplete="tel-national"
            value={phone}
            onChange={(e) => {
              // Numéro collé avec son indicatif (« +237 6… ») : le pays suit, seul le numéro national reste dans le champ.
              const split = splitInternational(e.target.value);
              if (split && COUNTRIES.includes(split.country)) {
                setCountry(split.country);
                return setPhone(formatAsYouType(split.national, split.country));
              }
              setPhone(formatAsYouType(e.target.value, country));
            }}
          />
        </span>
      </label>
      <div className="vfield">
        {t('codeLabel')}
        <div className="vcode num" onClick={() => document.getElementById('code')?.focus()}>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={i === code.length ? 'cur' : ''}>{code[i] ?? ''}</span>
          ))}
          <input id="code" aria-label={t('codeLabel')} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="dhidden" />
        </div>
      </div>
      <button className="vbig" disabled={busy || code.length !== 6 || phone.replace(/\D/g, '').length < 8} onClick={go}>{t('signIn')}<Ico i={ArrowRight01Icon} /></button>
      <p style={{ margin: 0, textAlign: 'center', fontSize: 13, color: 'var(--tx3)' }}>{t('codeHelp')}</p>
    </div>
  );
}

/** D-02 : notifications et son, même écran verrouillé (CDC § 8.5.3). */
function Permissions({ t, onDone }: { t: T; onDone: () => void }) {
  const [state, setState] = useState(notifState);
  const on = state === 'granted';
  const ask = () => {
    if (typeof Notification === 'undefined') return onDone();
    void Notification.requestPermission().then((p) => (setState(p), p === 'granted' && onDone()));
  };
  return (
    <div className="vx nonav" style={{ paddingTop: 20 }}>
      <span className="vic ok" style={{ width: 72, height: 72, background: 'var(--acs)', color: 'var(--ac)' }}><Ico i={Notification01Icon} /></span>
      <div style={{ textAlign: 'center' }}>
        <h1 className="dh1">{t('permTitle')}</h1>
        <p style={{ margin: '6px 0 0', color: 'var(--tx3)' }}>{t('permSub')}</p>
      </div>
      {state === 'denied' && <div className="vban err" role="alert"><Ico i={Alert02Icon} /><span>{t('notifDenied')}</span></div>}
      <div className="vlist">
        <div className="vli" role="switch" aria-checked={on} onClick={ask}><Ico i={Notification01Icon} /><span className="grow">{t('permNotif')}</span><span className={`vtgl${on ? ' on' : ''}`} /></div>
        <div className="vli" role="switch" aria-checked={on} onClick={ask}><Ico i={SquareLock02Icon} /><span className="grow">{t('permLock')}</span><span className={`vtgl${on ? ' on' : ''}`} /></div>
      </div>
      <div className="grow" style={{ flex: 1 }} />
      <button className="vbig" onClick={() => (on ? onDone() : ask())}>{t('allow')}<Ico i={ArrowRight01Icon} /></button>
      <button className="vbig ghost" onClick={onDone}>{t('later')}</button>
    </div>
  );
}

type Tab = 'home' | 'orders' | 'activity' | 'cash' | 'history';
type Prefs = { lang: Lang; setLang: (l: Lang) => void; theme: string; setTheme: (v: string) => void };
type Fmt = (n: number) => string;
type Time = (iso: string | null) => string;

function Main({ t, lang, prefs, onSignedOut }: { t: T; lang: Lang; prefs: Prefs; onSignedOut: () => void }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [ordersTab, setOrdersTab] = useState<'todo' | 'done'>('todo');
  const [focusSearch, setFocusSearch] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [support, setSupport] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);
  const [toast, setToast] = useState<{ tone: string; text: string; id?: string } | null>(null);
  const [notices, setNotices] = useState<{ tone: string; text: string; at: string; id?: string }[]>([]);
  const [bell, setBell] = useState<'closed' | 'unread' | 'open'>('closed');
  const [hide, setHide] = useState(() => pref('hideAmount', '') === '1');
  const known = useRef<Set<string>>(new Set());
  const primed = useRef(false); // vrai après la première lecture : toute commande en plus est alors nouvelle
  const wasOffline = useRef(false);

  const say = useCallback((tone: string, text: string, id?: string, keep = true) => {
    setToast({ tone, text, id });
    if (keep) {
      setNotices((n) => [{ tone, text, id, at: new Date().toISOString() }, ...n].slice(0, 30));
      setBell((b) => (b === 'open' ? b : 'unread'));
    }
    setTimeout(() => setToast((x) => (x?.text === text ? null : x)), 5000);
  }, []);

  // Envoie la file puis relit tout ; prévient d'une nouvelle commande ou d'une commande retirée.
  const refresh = useCallback(async () => {
    try {
      const { sent, rejected } = await flush();
      if (sent && wasOffline.current) say('ok', t(sent === 1 ? 'back1' : 'back', { n: sent }), undefined, false); // seulement après une vraie coupure
      if (rejected.length) say('err', t('rejected', { n: rejected.length }));
      const s = await sync();
      const todo = s.orders.filter((o) => o.status === 'in_progress');
      if (primed.current) {
        const fresh = todo.find((o) => !known.current.has(o.id));
        if (fresh) {
          chime(true);
          say('info', `${t('newOrder', { p: fresh.partner })} · ${money(fresh.amount, s, lang)}`, fresh.id);
        }
        const gone = snap?.orders.find((o) => o.status === 'in_progress' && known.current.has(o.id) && !s.orders.some((x) => x.id === o.id));
        if (gone) say('warn', t('removed', { p: gone.partner, place: gone.place }));
      }
      known.current = new Set(todo.map((o) => o.id));
      primed.current = true;
      const h = s.cash?.handovers ?? [];
      if (snap && h.length > (snap.cash?.handovers.length ?? 0)) {
        const last = [...h].sort((a, b) => b.at.localeCompare(a.at))[0]!;
        say('ok', t('handoverIn', { v: money(last.amount, s, lang), by: last.by ?? '—', t: clock(last.at, s.agency.timezone, lang), r: money(s.cash!.row.remaining, s, lang) }));
      }
      setSnap(s);
      wasOffline.current = false;
      setOnline(true);
      setPending(((await get<unknown[]>('queue')) ?? []).length);
    } catch (e) {
      if (e instanceof SessionClosed) {
        await logout();
        say('err', t('closed'));
        return onSignedOut();
      }
      wasOffline.current = true;
      setOnline(false);
      setPending(((await get<unknown[]>('queue')) ?? []).length);
    }
  }, [lang, onSignedOut, say, snap, t]);

  // Démarrage : affichage immédiat de la copie locale, puis synchronisation.
  useEffect(() => {
    void get<Snapshot>('snapshot').then((s) => {
      if (s) {
        setSnap(s);
        known.current = new Set(s.orders.filter((o) => o.status === 'in_progress').map((o) => o.id));
        primed.current = true;
      }
      void refresh();
    });
    // une seule fois au démarrage
  }, []);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    let stop: (() => void) | undefined;
    void listen(() => void refreshRef.current(), (on) => (on ? void refreshRef.current() : setOnline(false))).then((s) => (stop = s));
    const back = () => void refreshRef.current();
    window.addEventListener('online', back);
    // Filet de sécurité (CDC § 11.6) : toutes les 30 s tant que l'app est au premier plan.
    const timer = setInterval(() => document.visibilityState === 'visible' && back(), 30_000);
    document.addEventListener('visibilitychange', back);
    return () => {
      stop?.();
      window.removeEventListener('online', back);
      document.removeEventListener('visibilitychange', back);
      clearInterval(timer);
    };
  }, []);

  if (!snap) return <div className="vx nonav" style={{ justifyContent: 'center' }}><span className="dspin" /></div>;
  const m = (n: number) => money(n, snap, lang);
  const time: Time = (iso) => (iso ? clock(iso, snap.agency.timezone, lang) : '');
  const now = localMinutes(new Date(), snap.agency.timezone);
  // File d'attente : la première commande lancée en haut, chaque nouvelle s'ajoute en bas (décision du 28/11).
  const todo = snap.orders.filter((o) => o.status === 'in_progress').sort((a, b) => (a.launchedAt ?? '').localeCompare(b.launchedAt ?? ''));
  const localDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: snap.agency.timezone }).format(new Date(iso));
  const doneToday = snap.orders.filter((o) => o.status !== 'in_progress' && o.closedAt && localDay(o.closedAt) === snap.day).sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  const count = (s: string) => doneToday.filter((o) => o.status === s).length;
  const commission = snap.agency.commission ? snap.agency.commission * count('delivered') : null;
  const cash = snap.cash?.row;
  const open = snap.orders.find((o) => o.id === openId) ?? null;
  const callAgency = () => {
    if (!snap.agency.phone) return;
    say('info', t('calling', { agency: snap.agency.name, phone: snap.agency.phone }), undefined, false);
    location.href = `tel:${snap.agency.phone}`;
  };
  const go = (to: Tab, sub?: 'todo' | 'done', focus = false) => {
    setTab(to);
    setFocusSearch(focus);
    if (sub) setOrdersTab(sub);
  };

  async function act(a: Parameters<typeof enqueue>[1], label: string) {
    const next = await enqueue(snap!, a);
    setSnap(next);
    setOpenId(null);
    say('ok', label, undefined, false);
    setPending(((await get<unknown[]>('queue')) ?? []).length);
    void refresh();
  }

  const offline = !online && (
    <div className="vban off" role="status"><Ico i={WifiOff01Icon} /><span>{pending === 1 ? t('offline1') : pending ? t('offline', { n: pending }) : t('offline0')}</span></div>
  );
  const head = (
    <>
      <div className="vtopl"><Logo /></div>
      <div className="vhead">
        <span className="vav">{initials(snap.driver.name)}</span>
        <div className="grow">
          <b>{t('hello', { name: snap.driver.name.split(' ')[0]! })}</b>
          <span className="loc"><Ico i={Location01Icon} />{snap.agency.name} · {snap.agency.city}</span>
        </div>
        <button className="vrb" aria-label={t('notifications')} onClick={() => setBell('open')}>
          <Ico i={Notification01Icon} />
          {bell === 'unread' && <i className="dot" />}
        </button>
      </div>
    </>
  );
  const next = todo[0];
  const nav = settings ? 'settings' : tab === 'cash' || tab === 'history' ? 'home' : tab;

  return (
    <>
      {toast && (
        <div className={`vban vtoast ${toast.tone === 'info' ? 'info' : toast.tone}`} role="status" aria-live="polite" onClick={() => toast.id && (setOpenId(toast.id), setToast(null))}>
          <Ico i={toast.tone === 'ok' ? Tick02Icon : toast.tone === 'warn' ? DeliveryReturn01Icon : toast.tone === 'err' ? Alert02Icon : toast.id ? Package01Icon : CallingIcon} />
          <span className="grow">{toast.text}</span>
          {toast.id && <b>{t('see')}</b>}
        </div>
      )}
      {tab === 'home' && (
        <div className="vx">
          {head}
          {offline}
          <div className="vhero num">
            <div className="top">
              <div>
                <span className="lb">{t('toHand')}</span>
                <div className="amt">
                  {hide ? '••••••' : m(cash?.remaining ?? 0)}
                  <button className="veye" aria-label={t(hide ? 'showAmount' : 'hideAmount')} onClick={() => (savePref('hideAmount', hide ? '' : '1'), setHide(!hide))}><Ico i={hide ? ViewOffIcon : ViewIcon} /></button>
                </div>
              </div>
              {commission !== null && <span className="vchip"><Ico i={Coins01Icon} />{hide ? '•••' : m(commission)}</span>}
            </div>
            <div className="acts">
              <button className="vpb" onClick={() => go('cash')}><Ico i={Wallet01Icon} />{t('myCash')}</button>
              <button className="vpb" onClick={callAgency}><Ico i={CallingIcon} />{t('agency')}</button>
            </div>
          </div>
          <div className="vsearch" role="button" tabIndex={0} onClick={() => go('orders', undefined, true)}>
            <Ico i={Search01Icon} />
            <span className="grow">{t('searchPh')}</span>
            <span className="vrb solid" aria-label={t('filter')}><Ico i={FilterHorizontalIcon} /></span>
          </div>
          <div className="vstats num">
            <div className="ok"><b>{count('delivered')}</b><span>{t('delivered')}</span></div>
            <div className="ko"><b>{count('failed')}</b><span>{t('failed')}</span></div>
            <div><b>{count('cancelled')}</b><span>{t('cancelled')}</span></div>
          </div>
          {next ? (
            <>
              <div className="vsec"><b>{t('next')}</b><a onClick={() => setOpenId(next.id)}>{t('open')}</a></div>
              <div className="vcard num" role="button" tabIndex={0} onClick={() => setOpenId(next.id)}>
                <div className="vrow2"><div><span className="vk">{t('orderL')}</span><span className="vv">{next.number}</span></div><span className="vst run">{t('inTransit')}</span></div>
                <div className="vrow2">
                  <div><span className="vk">{t('partner')}</span><span className="vv">{next.partner}</span><span className="vsm">{items(next)}</span></div>
                  <div style={{ textAlign: 'right' }}><span className="vk">{t('delivery')}</span><span className="vv">{next.place}</span>{next.hour !== null && <span className="vsm">{t('before', { h: next.hour })}</span>}</div>
                </div>
                <Track o={next} t={t} time={time} />
              </div>
            </>
          ) : (
            <div className="vban off"><Ico i={Package01Icon} /><span>{t('none')}. {t('noneSub')}</span></div>
          )}
          {todo.length > 1 && (
            <>
              <div className="vsec"><b>{t('upNext')}</b><a onClick={() => go('orders', 'todo')}>{t('seeAll')}</a></div>
              {todo.slice(1, 3).map((o) => <OrderMini key={o.id} o={o} t={t} m={m} now={now} onOpen={setOpenId} />)}
            </>
          )}
        </div>
      )}
      {tab === 'orders' && <OrdersList t={t} m={m} now={now} offline={offline} focus={focusSearch} tabs={{ todo, done: doneToday }} which={ordersTab} setWhich={setOrdersTab} onOpen={setOpenId} />}
      {tab === 'history' && <History t={t} m={m} lang={lang} snap={snap} now={now} offline={offline} onOpen={setOpenId} onBack={() => setTab('home')} />}
      {tab === 'activity' && <Activity t={t} m={m} time={time} snap={snap} done={doneToday} commission={commission} offline={offline} lang={lang} />}
      {tab === 'cash' && <Cash t={t} m={m} time={time} snap={snap} offline={offline} onBack={() => setTab('home')} />}
      {tab !== 'cash' && tab !== 'history' && (
        <nav className="vnav" aria-label="Navigation">
          {([
            ['home', DashboardSquare01Icon, t('home')],
            ['orders', Package01Icon, t('orders')],
            ['activity', Analytics01Icon, t('activity')],
            ['settings', Settings02Icon, t('settings')],
          ] as const).map(([k, icon, label]) => (
            <a key={k} className={nav === k ? 'on' : ''} aria-label={label} onClick={() => (k === 'settings' ? setSettings(true) : (setSettings(false), go(k)))}>
              <Ico i={icon} />
              {nav === k && label}
            </a>
          ))}
        </nav>
      )}
      {open && <OrderSheet o={open} t={t} m={m} time={time} snap={snap} lang={lang} onClose={() => setOpenId(null)} onAct={act} />}
      {support && <Support t={t} lang={lang} time={time} onClose={() => setSupport(false)} />}
      {bell === 'open' && (
        <>
          <div className="vshade" onClick={() => setBell('closed')} />
          <div className="vsheet">
            <span className="grab" />
            <h3>{t('notifications')}</h3>
            {notices.length ? (
              <div className="vlist">
                {notices.map((x, i) => (
                  <div key={i} className="vli" onClick={() => x.id && (setBell('closed'), setOpenId(x.id))}>
                    <Ico i={x.tone === 'info' ? Package01Icon : x.tone === 'warn' ? DeliveryReturn01Icon : Notification01Icon} />
                    <span className="grow">{x.text}</span>
                    <span className="val num">{time(x.at)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="c">{t('noNotif')}</p>
            )}
          </div>
        </>
      )}
      {settings && (
        <Settings
          t={t}
          prefs={prefs}
          agency={snap.agency.name}
          onCall={snap.agency.phone ? callAgency : undefined}
          onSupport={() => (setSettings(false), setSupport(true))}
          onLogout={async () => {
            await logout();
            onSignedOut();
          }}
          onClose={() => setSettings(false)}
        />
      )}
    </>
  );
}

/** Frise En route → Livrée : une commande reçue est déjà en route (décision du 29/11). */
function Track({ o, t, time }: { o: Order; t: T; time: Time }) {
  const done = o.status !== 'in_progress';
  const on = <i className="on"><Ico i={Tick02Icon} /></i>;
  return (
    <>
      <div className="vtrack" style={{ gridTemplateColumns: 'auto 1fr auto' }}>{on}<s className={done ? 'on' : 'half'} />{done ? on : <i className="off" />}</div>
      <div className="vtrackl num" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <span><b>{t('inTransit')}</b>{o.launchedAt && t('since', { t: time(o.launchedAt) })}</span>
        <span style={{ textAlign: 'right' }}><b>{t(done ? `st_${o.status}` : 'st_delivered')}</b>{done ? time(o.closedAt) : t('waiting')}</span>
      </div>
    </>
  );
}

/** Petite carte en deux colonnes (D-03, D-09, D-14, D-15). */
function Mini({ id, title, sub, amt, st, tone, label, onOpen }: { id: string; title: string; sub: string; amt: string; st: string; tone: string; label: string; onOpen?: () => void }) {
  return (
    <div className="vmini num" role={onOpen ? 'button' : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen} onKeyDown={(e) => e.key === 'Enter' && onOpen?.()}>
      <div><span className="vk">{id}</span><span className="vv">{title}</span><span className="vsm">{sub}</span></div>
      <div className="r"><span className="vk">{label}</span><span className="vv">{amt}</span></div>
      <div><span className={`vst ${tone} dotted`}>{st}</span></div>
      <div className="r"><span className="vk">&nbsp;</span></div>
    </div>
  );
}

/** Pastille d'une commande : issue si terminée, sinon type ou heure (neutre, orange à 60 min, rouge une fois atteinte). */
function chip(o: Order, t: T, now: number): [string, string] {
  if (o.status === 'delivered') return [t('st_delivered'), 'ok'];
  if (o.status === 'failed') return o.rescheduled ? [t('st_rescheduled'), 'vio'] : [t('st_failed'), 'ko'];
  if (o.status === 'cancelled') return [t('st_cancelled'), 'nx'];
  if (o.type !== 'delivery') return [t(o.type === 'shipment' ? 'shipment' : 'return'), 'vio'];
  if (o.hour === null) return [t('noHour'), 'nx'];
  const tone = hourTone(o.hour, now);
  return tone === 'red' ? [t('late'), 'ko'] : [t('beforeH', { h: o.hour }), tone === 'orange' ? 'warn' : 'nx'];
}

function OrderMini({ o, t, m, now, onOpen }: { o: Order; t: T; m: Fmt; now: number; onOpen: (id: string) => void }) {
  const [st, tone] = chip(o, t, now);
  return <Mini id={o.number} title={o.partner} sub={`${items(o)} · ${o.place}`} label={t('toCollect')} amt={m(o.status === 'in_progress' || o.status === 'delivered' ? o.amount : 0)} st={st} tone={tone} onOpen={() => onOpen(o.id)} />;
}

const match = (o: Order, q: string) => !q || [o.partner, o.place, o.number, items(o), o.phone, o.phoneDisplay ?? ''].some((v) => v.toLowerCase().includes(q.toLowerCase()));

/** D-14 / D-09 : à livrer (file d'attente) et terminées du jour ; recherche, puces et filtre appliqués sur la copie du téléphone. */
function OrdersList({ t, m, now, offline, focus, tabs, which, setWhich, onOpen }: { t: T; m: Fmt; now: number; offline: React.ReactNode; focus: boolean; tabs: { todo: Order[]; done: Order[] }; which: 'todo' | 'done'; setWhich: (w: 'todo' | 'done') => void; onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('all');
  const [filter, setFilter] = useState(false);
  const [partner, setPartner] = useState<string | null>(null);
  const [newest, setNewest] = useState(false);
  const partners = [...new Set(tabs[which].map((o) => o.partner))];
  const chips: [string, string][] =
    which === 'todo'
      ? [['all', t('all')], ['late', t('late')], ['hour', t('withHour')], ...partners.slice(0, 4).map((p): [string, string] => [`p:${p}`, p])]
      : [['all', t('all')], ['delivered', t('delivered')], ['failed', t('failed')], ['cancelled', t('cancelled')]];
  const keep = (o: Order) =>
    sel === 'all' ||
    (sel === 'late' && o.hour !== null && hourTone(o.hour, now) === 'red') ||
    (sel === 'hour' && o.hour !== null) ||
    sel === `p:${o.partner}` ||
    sel === o.status;
  const list = tabs[which].filter((o) => match(o, q) && keep(o) && (!partner || o.partner === partner));
  if (newest) list.reverse();
  const switchTo = (w: 'todo' | 'done') => (setWhich(w), setSel('all'), setPartner(null));
  const nextPartner = () => setPartner(partner === null ? (partners[0] ?? null) : (partners[partners.indexOf(partner) + 1] ?? null));
  return (
    <div className="vx">
      <div className="vbar"><span /><b>{t('orders')}</b><span /></div>
      {offline}
      <label className="vsearch">
        <Ico i={Search01Icon} />
        <input className="grow" aria-label={t('searchFull')} placeholder={t('searchFull')} autoFocus={focus} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="vrb solid" aria-label={t('filter')} aria-pressed={filter} onClick={(e) => (e.preventDefault(), setFilter(!filter))}><Ico i={FilterHorizontalIcon} /></button>
      </label>
      {filter && (
        <div className="vchips">
          <span role="button" className={partner ? 'on' : ''} onClick={nextPartner}>{t('partnerF', { v: partner ?? t('allM') })}</span>
          <span role="button" className={newest ? 'on' : ''} onClick={() => setNewest(!newest)}>{t(newest ? 'newest' : 'oldest')}</span>
        </div>
      )}
      <div className="vchips scroll">
        {chips.map(([k, l]) => (
          <span key={k} role="button" className={sel === k ? 'on' : ''} onClick={() => setSel(k)}>{l}</span>
        ))}
      </div>
      <div className="vseg num">
        <a className={which === 'todo' ? 'on' : ''} onClick={() => switchTo('todo')}>{t('toDeliver')}<span>{tabs.todo.length}</span></a>
        <a className={which === 'done' ? 'on' : ''} onClick={() => switchTo('done')}>{t('finished')}<span>{tabs.done.length}</span></a>
      </div>
      {which === 'done' && list.length > 0 && <div className="vgroup">{t('today')}</div>}
      {list.length ? list.map((o) => <OrderMini key={o.id} o={o} t={t} m={m} now={now} onOpen={onOpen} />) : <div className="vban off"><Ico i={Package01Icon} /><span>{t('none')}</span></div>}
    </div>
  );
}

/** D-11 : 30 derniers jours gardés sur le téléphone, groupés par mois ; les mois précédents sont lus à la demande. */
function History({ t, m, lang, snap, now, offline, onOpen, onBack }: { t: T; m: Fmt; lang: Lang; snap: Snapshot; now: number; offline: React.ReactNode; onOpen: (id: string) => void; onBack: () => void }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState('all');
  const [chips, setChips] = useState(false);
  const [older, setOlder] = useState<Order[] | null>(null);
  const [busy, setBusy] = useState(false);
  const done = [...snap.orders, ...(older ?? [])].filter((o) => o.status !== 'in_progress' && o.closedAt && (f === 'all' || o.status === f) && match(o, q)).sort((a, b) => b.closedAt!.localeCompare(a.closedAt!));
  const monthOf = (iso: string) => {
    const s = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: snap.agency.timezone }).format(new Date(iso));
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  async function loadOlder() {
    setBusy(true);
    try {
      setOlder((await history()).orders);
    } catch (error) {
      console.warn('Historique non chargé', error);
    }
    setBusy(false);
  }
  let last = '';
  return (
    <div className="vx nonav">
      <div className="vbar"><button className="back" aria-label={t('goBack')} onClick={onBack}><Ico i={ArrowLeft01Icon} /></button><b>{t('history')}</b><span /></div>
      {offline}
      <label className="vsearch">
        <Ico i={Search01Icon} />
        <input className="grow" aria-label={t('searchHist')} placeholder={t('searchHist')} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="vrb solid" aria-label={t('datesF')} aria-pressed={chips} onClick={(e) => (e.preventDefault(), setChips(!chips))}><Ico i={Calendar03Icon} /></button>
      </label>
      {chips && (
        <div className="vchips">
          {(['all', 'delivered', 'failed', 'cancelled'] as const).map((k) => (
            <span key={k} role="button" className={f === k ? 'on' : ''} onClick={() => setF(k)}>{t(k)}</span>
          ))}
        </div>
      )}
      {done.map((o) => {
        const g = monthOf(o.closedAt!);
        const head = g !== last ? <div className="vgroup">{g}</div> : null;
        last = g;
        return (
          <Fragment key={o.id}>
            {head}
            <OrderMini o={o} t={t} m={m} now={now} onOpen={onOpen} />
          </Fragment>
        );
      })}
      {!older && <button className="vbig ghost" disabled={busy} onClick={() => void loadOlder()}>{t('loadPrev')}</button>}
    </div>
  );
}

/** Fil d'événements (D-05, D-10, D-15). */
function Timeline({ rows, sheet }: { rows: { t: string; small?: string; text: string; off?: boolean }[]; sheet?: boolean }) {
  return (
    <div className="vtl num" style={sheet ? undefined : { borderRadius: 22, paddingBottom: 4 }}>
      {sheet && <span className="grab" />}
      {rows.map((r, i) => (
        <div key={i} className="vev">
          <span className="t">{r.t}{r.small && <small>{r.small}</small>}</span>
          {r.off ? <i className="off" /> : <i><Ico i={Tick02Icon} /></i>}
          <p>{r.text}</p>
        </div>
      ))}
    </div>
  );
}

/** D-10 : commission (ou reste à remettre), réussite, échecs, reçues et fil de la journée ; jamais les frais. */
function Activity({ t, m, time, snap, done, commission, offline, lang }: { t: T; m: Fmt; time: Time; snap: Snapshot; done: Order[]; commission: number | null; offline: React.ReactNode; lang: Lang }) {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  // Semaine et mois : calculés sur les 30 jours gardés sur le téléphone (aucun appel réseau).
  const [since] = useState(() => ({ week: Date.now() - 7 * 86_400_000, month: Date.now() - 30 * 86_400_000 }));
  const scope = period === 'day' ? done : snap.orders.filter((o) => o.status !== 'in_progress' && o.closedAt && Date.parse(o.closedAt) >= since[period]);
  const of = (s: string) => scope.filter((o) => o.status === s).length;
  const closed = of('delivered') + of('failed');
  const rate = closed ? Math.round((of('delivered') / closed) * 100) : null;
  const received = period === 'day' ? (snap.cash?.row.received ?? scope.length) : scope.length;
  const why = (o: Order) => {
    const r = o.why?.reasonId ? snap.reasons.find((x) => x.id === o.why!.reasonId) : undefined;
    const text = o.why?.text ?? r?.label ?? REASONS[lang][r?.key ?? ''] ?? '';
    return text ? ` · ${text.toLowerCase()}` : '';
  };
  const feed = [
    ...(snap.cash?.handovers ?? []).map((h) => ({ at: h.at, text: t('tlHandover', { v: m(h.amount), by: h.by ?? '—' }) })),
    ...done.map((o) => ({ at: o.closedAt!, text: o.status === 'delivered' ? t('tlDelivered', { n: o.number, v: m(o.amount) }) : o.status === 'failed' ? t('tlFailed', { n: o.number, r: why(o) }) : t('tlCancelled', { n: o.number }) })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="vx">
      <div className="vbar"><span /><b>{t('activity')}</b><span /></div>
      {offline}
      <div className="vperiod">
        {(['day', 'week', 'month'] as const).map((p) => (
          <a key={p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>{t(p === 'day' ? 'today' : p)}</a>
        ))}
      </div>
      <div className="vhero num">
        <div className="top">
          <div><span className="lb">{t(commission !== null ? 'commissionDay' : 'left')}</span><div className="amt">{m(commission ?? snap.cash?.row.remaining ?? 0)}</div></div>
          <span className="vchip"><Ico i={PackageDeliveredIcon} />{t('nDelivered', { n: of('delivered') })}</span>
        </div>
      </div>
      <div className="vstats num">
        <div className="ok"><b>{rate === null ? '—' : `${rate} %`}</b><span>{t('successL')}</span></div>
        <div className="ko"><b>{of('failed')}</b><span>{t('failL')}</span></div>
        <div><b>{received}</b><span>{t('receivedL')}</span></div>
      </div>
      {feed.length > 0 && <Timeline rows={feed.map((f) => ({ t: time(f.at), text: f.text }))} />}
    </div>
  );
}

/** D-15 : reste à remettre, argent du jour, versements à la caisse, colis à rendre. */
function Cash({ t, m, time, snap, offline, onBack }: { t: T; m: Fmt; time: Time; snap: Snapshot; offline: React.ReactNode; onBack: () => void }) {
  const c = snap.cash;
  return (
    <div className="vx nonav">
      <div className="vbar"><button className="back" aria-label={t('goBack')} onClick={onBack}><Ico i={ArrowLeft01Icon} /></button><b>{t('myCash')}</b><span /></div>
      {offline}
      <div className="vhero num">
        <div className="top">
          <div><span className="lb">{t('toHand')}</span><div className="amt">{m(c?.row.remaining ?? 0)}</div></div>
          <span className="vchip"><Ico i={Clock01Icon} />{t('today')}</span>
        </div>
      </div>
      <div className="vdet num">
        <div className="h"><Ico i={Wallet01Icon} />{t('moneyDay')}</div>
        <div className="in">
          <div className="vkv"><span>{t('collectedK')}</span><b>{m(c?.row.collectedDay ?? 0)}</b></div>
          <div className="vkv"><span>{t('handed')}</span><b>{m(c?.row.handedDay ?? 0)}</b></div>
          <div className="vkv"><span>{t('left')}</span><b className="amt" style={{ color: 'var(--warn)' }}>{m(c?.row.remaining ?? 0)}</b></div>
        </div>
      </div>
      {!!c?.handovers.length && (
        <>
          <div className="vsec"><b>{t('payments')}</b></div>
          <Timeline rows={[...c.handovers].sort((a, b) => b.at.localeCompare(a.at)).map((h) => ({ t: time(h.at), text: t('tlHand', { v: m(h.amount), by: h.by ?? '—' }) }))} />
        </>
      )}
      {!!c?.parcels.length && (
        <>
          <div className="vsec"><b>{t('parcels')}</b></div>
          {c.parcels.map((p) => (
            <Mini key={p.id} id={`${snap.agency.prefix}-${String(p.number).padStart(5, '0')}`} title={p.partner} sub={`${p.items.map((i) => `${i.label} × ${i.quantity}`).join(', ')} · ${t(p.status === 'failed' ? 'failAt' : 'cancelAt', { t: time(p.closedAt) })}`} label="" amt="—" st={t('toReturn')} tone="warn" />
          ))}
        </>
      )}
    </div>
  );
}

/** Numéro copiable au toucher, avec « Copié » (règle UX transverse). */
function CopyNumber({ value, t }: { value: string; t: T }) {
  const [on, setOn] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      console.warn('Copie refusée', error);
      return;
    }
    setOn(true);
    setTimeout(() => setOn(false), 1200);
  }
  return (
    <button className={`vcopy${on ? ' on' : ''}`} onClick={() => void copy()} aria-label={`${value} · ${t('copied')}`}>
      <b>{on ? t('copied') : value}<Ico i={on ? Tick02Icon : Copy01Icon} /></b>
    </button>
  );
}

/** D-05 à D-08 : fiche, partenaire joignable, trois issues ; enregistrées sur le téléphone puis envoyées. */
function OrderSheet({ o, t, m, time, snap, lang, onClose, onAct }: { o: Order; t: T; m: Fmt; time: Time; snap: Snapshot; lang: Lang; onClose: () => void; onAct: (a: { orderId: string; action: 'deliver' | 'fail' | 'cancel'; amount?: number; reasonId?: string | null; text?: string; reschedule?: string }, label: string) => Promise<void> }) {
  const [sheet, setSheet] = useState<'deliver' | 'fail' | 'cancel' | null>(null);
  const [text, setText] = useState('');
  const [reasonId, setReasonId] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [later, setLater] = useState(false);
  const [when, setWhen] = useState('');
  const dec = snap.agency.decimals;
  const [amountText, setAmountText] = useState(() => String(o.amount / 10 ** dec));
  const [err, setErr] = useState(false);
  const open = o.status === 'in_progress';
  const reasons = snap.reasons.filter((r) => r.kind === (sheet === 'fail' ? 'failure' : 'cancel'));
  const rlabel = (r: (typeof reasons)[number]) => r.label ?? (r.key ? (REASONS[lang][r.key] ?? r.key) : '');
  const minor = (v: string) => Math.round(Number(v.replace(/[^\d.,]/g, '').replace(',', '.')) * 10 ** dec);
  const changed = minor(amountText) !== o.amount;
  const unit = m(0).replace(/[\d\s.,  ]/g, '');
  const start = (k: 'fail' | 'cancel') => (setSheet(k), setReasonId(null), setOther(false), setText(''), setErr(false), setLater(false));
  const finish = (action: 'fail' | 'cancel') => {
    if (action === 'fail' && (!reasonId || text.trim().length < 10)) return setErr(true);
    if (action === 'cancel' && !reasonId && text.trim().length < 3) return setErr(true);
    void onAct({ orderId: o.id, action, reasonId, text: text.trim() || undefined, reschedule: later && when.trim() ? when.trim() : undefined }, t('saved', { s: t(action === 'fail' ? 'st_failed' : 'st_cancelled'), v: o.partner }));
  };
  const partnerPhone = o.partnerPhone.replace(/\D/g, '');
  const [st, tone] = open ? [t('inTransit'), 'run'] : chip(o, t, 0);
  return (
    <div className="dlayer">
      <div className="vx nonav" style={{ paddingBottom: open ? 180 : 20 }}>
        <div className="vbar"><button className="back" aria-label={t('goBack')} onClick={onClose}><Ico i={ArrowLeft01Icon} /></button><b>{t('orderL')}</b><span /></div>
        <div className="vid num">
          <span className="pk"><Ico i={Package01Icon} /></span>
          <div className="grow"><span className="vk">{t('orderL')}</span><CopyNumber value={o.number} t={t} /></div>
          <span className={`vst ${tone}`}>{st}</span>
        </div>
        <Track o={o} t={t} time={time} />
        <div className="vdet num">
          <div className="h"><Ico i={Motorbike02Icon} />{t('details')}</div>
          <div className="in">
            <div className="vkv"><span>{t('client')}</span><b><a href={`tel:${o.phone}`}>{o.phoneDisplay ?? o.phone}</a></b></div>
            <div className="vkv"><span>{t('placeL')}</span><b>{o.place}</b></div>
            <div className="vkv"><span>{t('product')}</span><b>{items(o)}</b></div>
            {o.hour !== null && <div className="vkv"><span>{t('hourL')}</span><b>{t('before', { h: o.hour })}</b></div>}
            <div className="vkv"><span>{t('toCollect')}</span><b className="amt">{m(o.amount)}</b></div>
            {o.note && <div className="vkv"><span>{t('noteL')}</span><b className="warn"><Ico i={Alert02Icon} />{o.note}</b></div>}
          </div>
        </div>
        {o.type === 'shipment' && <div className="vban info"><Ico i={InformationCircleIcon} /><span>{t('shipNote')}</span></div>}
        <div className="vperson">
          <span className="vav">{initials(o.partner)}</span>
          <div className="grow"><b>{o.partner}</b><span>{t('partner')}</span></div>
          {partnerPhone && (
            <>
              <a className="vrb wa" aria-label={t('whatsapp')} href={`https://wa.me/${partnerPhone}`} target="_blank" rel="noopener noreferrer"><Ico i={WhatsappIcon} /></a>
              <a className="vrb solid" aria-label={t('call')} href={`tel:${o.partnerPhone}`}><Ico i={CallingIcon} /></a>
            </>
          )}
        </div>
        <Timeline
          sheet
          rows={[
            ...(o.launchedAt ? [{ t: time(o.launchedAt), small: t('today'), text: t('tlLaunched') }] : []),
            o.closedAt ? { t: time(o.closedAt), small: t('today'), text: `${t(`st_${o.status}`)}.` } : { t: '—', text: t('tlClose'), off: true },
          ]}
        />
      </div>
      {open ? (
        <div className="vfoot">
          <button className="vbig" onClick={() => setSheet('deliver')}><Ico i={Tick02Icon} />{t('st_delivered')}</button>
          <div className="two">
            <button className="vbig ko" onClick={() => start('fail')}><Ico i={Cancel01Icon} />{t('st_failed')}</button>
            <button className="vbig line" onClick={() => start('cancel')}><Ico i={CancelCircleIcon} />{t('st_cancelled')}</button>
          </div>
        </div>
      ) : (
        <div className="vfoot"><p className="c" style={{ margin: 0, textAlign: 'center', color: 'var(--tx3)' }}>{t('finishedLocked')}</p></div>
      )}
      {sheet && <div className="vshade" onClick={() => setSheet(null)} />}
      {sheet === 'deliver' && (
        <div className="vsheet">
          <span className="grab" />
          <span className="vic ok"><Ico i={Tick02Icon} /></span>
          <h3>{t('confirmDeliver')}</h3>
          <p className="c">{o.partner} · {items(o)} · {o.place}</p>
          <label className="vfield">
            {t('amountCollected')}
            <span className="vin focus num"><input inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,\s]/g, ''))} /><span className="suf">{unit}</span></span>
          </label>
          {changed && <textarea className="vta" aria-label={t('why')} placeholder={t('whyPh')} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />}
          <button
            className="vbig"
            disabled={!amountText.trim() || (changed && text.trim().length < 3)}
            onClick={() => void onAct({ orderId: o.id, action: 'deliver', ...(changed && { amount: minor(amountText), text: text.trim() }) }, t('saved', { s: t('st_delivered'), v: m(minor(amountText)) }))}
          >
            <Ico i={Tick02Icon} />{t('deliveredFor', { v: m(minor(amountText)) })}
          </button>
          <button className="vbig line" onClick={() => setSheet(null)}>{t('goBack')}</button>
        </div>
      )}
      {(sheet === 'fail' || sheet === 'cancel') && (
        <div className="vsheet">
          <span className="grab" />
          <span className={`vic ${sheet === 'fail' ? 'ko' : 'nx'}`}><Ico i={sheet === 'fail' ? Cancel01Icon : CancelCircleIcon} /></span>
          <h3>{t(sheet === 'fail' ? 'failQ' : 'cancelQ')}</h3>
          <p className="c">{t(sheet === 'fail' ? 'failInfo' : 'cancelInfo')}</p>
          <div className="vchips">
            {reasons.map((r) => (
              <span key={r.id} role="button" className={reasonId === r.id ? 'on' : ''} onClick={() => (setReasonId(r.id), setOther(false), setErr(false))}>{rlabel(r)}</span>
            ))}
            {sheet === 'cancel' && <span role="button" className={other ? 'on' : ''} onClick={() => (setReasonId(null), setOther(true))}>{t('other')}</span>}
          </div>
          <textarea className="vta" aria-label={t(sheet === 'fail' ? 'failText' : 'cancelPh')} placeholder={t(sheet === 'fail' ? 'failText' : 'cancelPh')} value={text} onChange={(e) => (setText(e.target.value), setErr(false))} maxLength={500} />
          {err && <div className="vban err" role="alert"><Ico i={Alert02Icon} /><span>{t('failShort')}</span></div>}
          {sheet === 'fail' && (
            <>
              <label className="vcheck" onClick={(e) => (e.preventDefault(), setLater(!later))}><span className={`bx${later ? ' on' : ''}`}>{later && <Ico i={Tick02Icon} />}</span>{t('rescheduleQ')}</label>
              {later && <span className="vin sm"><input aria-label={t('reschedulePh')} placeholder={t('reschedulePh')} value={when} onChange={(e) => setWhen(e.target.value)} maxLength={120} /></span>}
              <button className="vbig ko solid" onClick={() => finish('fail')}><Ico i={Cancel01Icon} />{t('failBtn')}</button>
            </>
          )}
          {sheet === 'cancel' && (
            <>
              <button className="vbig ko" disabled={!reasonId && !other} onClick={() => finish('cancel')}><Ico i={CancelCircleIcon} />{t('cancelTitle')}</button>
              <button className="vbig line" onClick={() => setSheet(null)}>{t('goBack')}</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** D-13 : feuille Réglages (thème, langue, notifications, agence, déconnexion confirmée). */
function Settings({ t, prefs, agency, onCall, onSupport, onLogout, onClose }: { t: T; prefs: Prefs; agency: string; onCall?: () => void; onSupport: () => void; onLogout: () => void; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [notif, setNotif] = useState(notifState);
  const themes = ['light', 'dark', 'auto'] as const;
  const theme = (themes as readonly string[]).includes(prefs.theme) ? prefs.theme : 'light';
  const chev = <Ico i={ArrowRight01Icon} />;
  return (
    <>
      <div className="vshade" onClick={onClose} />
      {confirm ? (
        // Confirmation destructive (DESIGN.md, maquette 19) : icône dans un halo, titre centré, action rouge + Annuler.
        <div className="vsheet" role="alertdialog" aria-labelledby="logout-t">
          <span className="grab" />
          <span className="vic ko"><Ico i={Logout02Icon} /></span>
          <h3 id="logout-t">{t('logoutTitle')}</h3>
          <p className="c">{t('logoutSub')}</p>
          <button className="vbig ko solid" onClick={onLogout}><Ico i={Logout02Icon} />{t('logout')}</button>
          <button className="vbig line" onClick={() => setConfirm(false)}>{t('cancel')}</button>
        </div>
      ) : (
        <div className="vsheet">
          <span className="grab" />
          <h3>{t('settings')}</h3>
          <div className="vlist">
            <button className="vli" onClick={() => prefs.setTheme(themes[(themes.indexOf(theme as (typeof themes)[number]) + 1) % themes.length]!)}>
              <Ico i={Moon02Icon} /><span className="grow">{t('theme')}</span><span className="val">{t(theme === 'dark' ? 'themeDark' : theme === 'auto' ? 'themeAuto' : 'themeLight')}{chev}</span>
            </button>
            <button className="vli" onClick={() => prefs.setLang(prefs.lang === 'fr' ? 'en' : 'fr')}>
              <Ico i={Globe02Icon} /><span className="grow">{t('language')}</span><span className="val">{prefs.lang === 'fr' ? 'Français' : 'English'}{chev}</span>
            </button>
            <button className="vli" onClick={() => notif === 'default' && typeof Notification !== 'undefined' && void Notification.requestPermission().then(setNotif)}>
              <Ico i={Notification01Icon} /><span className="grow">{t('notifications')}</span><span className="val">{t(notif === 'granted' ? 'allowed' : notif === 'denied' ? 'denied' : 'toAllow')}</span>
            </button>
          </div>
          <div className="vlist">
            <button className="vli" onClick={onSupport}><Ico i={CustomerSupportIcon} /><span className="grow">{t('support')}</span><span className="val">{chev}</span></button>
            {onCall && (
              <button className="vli" onClick={onCall}><Ico i={CallingIcon} /><span className="grow">{t('callAgency')}</span><span className="val">{agency}</span></button>
            )}
            <button className="vli danger" onClick={() => setConfirm(true)}><Ico i={Logout02Icon} /><span className="grow">{t('logout')}</span></button>
          </div>
          <p className="c" style={{ margin: 0, textAlign: 'center', fontSize: 12, color: 'var(--tx3)' }}>{t('versionL', { v: VERSION })}</p>
        </div>
      )}
    </>
  );
}

/** Support Koeda (décision du 29/11) : conversation avec l'équipe, FAQ tant qu'aucun message n'est écrit. */
function Support({ t, lang, time, onClose }: { t: T; lang: Lang; time: Time; onClose: () => void }) {
  const [data, setData] = useState<SupportData | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const load = useCallback(async () => {
    try {
      setData(await supportGet(lang));
    } catch (error) {
      console.warn('Support non chargé', error);
      setErr(true);
    }
  }, [lang]);
  useEffect(() => {
    void load();
  }, [load]);
  async function send() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setErr(false);
    try {
      await supportSend(text.trim(), requestId.current);
      requestId.current = crypto.randomUUID();
      setText('');
      await load();
    } catch (error) {
      console.warn('Message non envoyé', error);
      setErr(true); // même identifiant au prochain essai : un seul message côté serveur
    }
    setBusy(false);
  }
  return (
    <div className="dlayer">
      <div className="vx nonav" style={{ paddingBottom: 110 }}>
        <div className="vbar"><button className="back" aria-label={t('goBack')} onClick={onClose}><Ico i={ArrowLeft01Icon} /></button><b>{t('support')}</b><span /></div>
        <div className="vban info"><Ico i={CustomerSupportIcon} /><span>{t('supportSub')}</span></div>
        {!data && !err && <span className="dspin" />}
        {data && !data.messages.length && data.faq.length > 0 && (
          <>
            <div className="vgroup">{t('faq')}</div>
            <div className="vlist">
              {data.faq.map((f) => (
                <button key={f.id} className="vli vfaq" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? null : f.id)}>
                  <span className="grow"><b>{f.question}</b>{open === f.id && <span className="vsm">{f.answer}</span>}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {data?.messages.map((x) => (
          <div key={x.id} className={`vmsg ${x.author === 'koeda' ? 'them' : 'me'}`}>
            <span>{x.body}</span>
            <small className="num">{x.author === 'koeda' ? x.name : t('you')} · {time(x.at)}</small>
          </div>
        ))}
        {err && <div className="vban err" role="alert"><Ico i={Alert02Icon} /><span>{t('supportErr')}</span></div>}
      </div>
      <div className="vfoot vsend">
        <textarea className="vta" aria-label={t('supportPh')} placeholder={t('supportPh')} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} />
        <button className="vrb solid" aria-label={t('send')} disabled={busy || !text.trim()} onClick={() => void send()}><Ico i={SentIcon} /></button>
      </div>
    </div>
  );
}
