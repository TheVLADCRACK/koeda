import {
  Analytics01Icon,
  Archive02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BadgeInfoIcon,
  BadgeXIcon,
  CallingIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Coins01Icon,
  CustomerSupportIcon,
  DeliveryReturn01Icon,
  FilterHorizontalIcon,
  Globe02Icon,
  Home01Icon,
  Invoice01Icon,
  Location01Icon,
  Logout02Icon,
  Moon02Icon,
  Notification01Icon,
  Package01Icon,
  Refresh01Icon,
  Scooter02Icon,
  Search01Icon,
  SecurityCheckIcon,
  Settings02Icon,
  SmartPhone01Icon,
  Store01Icon,
  Tick02Icon,
  Volume02Icon,
  Wallet01Icon,
  WhatsappIcon,
  WifiOff01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { callingCode, formatAsYouType, hourTone, localMinutes, splitInternational } from '@koeda/core';

// Pays pris en charge (ref.countries) : le Cameroun est proposé par défaut.
const COUNTRIES = 'AO,BF,BI,BJ,BW,CD,CF,CG,CI,CM,CV,DJ,DZ,EG,ER,ET,GA,GH,GM,GN,GQ,GW,KE,KM,LR,LS,LY,MA,MG,ML,MR,MU,MW,MZ,NA,NE,NG,RW,SC,SD,SL,SN,SO,SS,ST,SZ,TD,TG,TN,TZ,UG,ZA,ZM,ZW'.split(',');
import { lockup, rider } from '@koeda/ui/illustrations';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { activate, amount, clock, deviceName, enqueue, flush, get, history, listen, logout, money, SessionClosed, sync, token, VERSION, type Order, type Snapshot } from './data';
import { REASONS, translator, type Lang, type T } from './i18n';
import { chime } from './sound';

/** Logo Koeda (lockup de @koeda/ui, couleur du texte) : jamais celui de l'agence. */
const Logo = ({ xl }: { xl?: boolean }) => <svg className={`klogo${xl ? ' xl' : ''}`} viewBox={lockup.viewBox} role="img" aria-label="Koeda" fill="currentColor" dangerouslySetInnerHTML={{ __html: lockup.body }} />;
const Ico = ({ i, ...p }: { i: IconSvgElement; className?: string; style?: React.CSSProperties }) => <HugeiconsIcon icon={i} className={p.className ?? 'ico'} style={p.style} />;
const pref = (k: string, d: string) => {
  try {
    return localStorage.getItem(`koeda.${k}`) ?? d;
  } catch {
    return d;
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

/** Racine : activation, autorisations au premier lancement, puis l'app. Thème et langue propres au téléphone. */
export function App() {
  const [lang, setLang] = useState<Lang>(() => (pref('lang', navigator.language.startsWith('en') ? 'en' : 'fr') as Lang));
  const [theme, setTheme] = useState(() => pref('theme', 'auto'));
  const [size, setSize] = useState(() => pref('size', 'normal'));
  const [stage, setStage] = useState<'loading' | 'activate' | 'perms' | 'app'>('loading');
  const t = useMemo(() => translator(lang), [lang]);
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    void token.get().then((tok) => setStage(!tok ? 'activate' : pref('perms', '') ? 'app' : 'perms'));
  }, []);
  const prefs = { lang, setLang: (l: Lang) => (savePref('lang', l), setLang(l)), theme, setTheme: (v: string) => (savePref('theme', v), setTheme(v)), size, setSize: (v: string) => (savePref('size', v), setSize(v)) };
  return (
    <div className={`dapp${dark ? ' dark' : ''}${size === 'large' ? ' big' : ''}`} lang={lang}>
      {stage === 'activate' && <Activate t={t} onDone={() => setStage('perms')} />}
      {stage === 'perms' && <Permissions t={t} onDone={() => (savePref('perms', '1'), setStage('app'))} />}
      {stage === 'app' && <Main t={t} lang={lang} prefs={prefs} onSignedOut={() => setStage('activate')} />}
    </div>
  );
}

/** D-01 : numéro + code à 6 chiffres. */
function Activate({ t, onDone }: { t: T; onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState(() => {
    try {
      return localStorage.getItem('koeda.country') ?? 'CM';
    } catch {
      return 'CM'; // stockage indisponible : Cameroun par défaut
    }
  });
  const regionName = (c: string) => new Intl.DisplayNames([document.documentElement.lang || 'fr'], { type: 'region' }).of(c) ?? c;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: string; text: string } | null>(null);
  async function go() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await activate(`+${callingCode(country)}${phone.replace(/\D/g, '').replace(/^0+/, '')}`, code);
      try {
        localStorage.setItem('koeda.country', country);
      } catch {
        /* préférence non mémorisée : sans conséquence */
      }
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
    <>
      <div className="dbody pad center">
        <Logo xl />
        <h1 className="dh1">{t('welcome')}</h1>
        <p className="dsub" style={{ maxWidth: 280, margin: '0 auto' }}>{t('enterCode')}</p>
        {msg && <div className={`dmsg ${msg.tone}`} role="status">{msg.text}</div>}
        <label className="dfield">
          <span>{t('phone')}</span>
          <span className="dtel">
            <select aria-label={t('country')} value={country} onChange={(e) => (setCountry(e.target.value), setPhone(formatAsYouType(phone, e.target.value)))}>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{`+${callingCode(c)} · ${regionName(c)}`}</option>
              ))}
            </select>
            <span className="dtel-cc num" aria-hidden="true">+{callingCode(country)}</span>
            <input
              inputMode="tel"
              autoComplete="tel-national"
              className="num"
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
        <div className="dcode num" onClick={() => document.getElementById('code')?.focus()}>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={i === code.length ? 'cur' : ''}>{code[i] ?? ''}</span>
          ))}
          <input id="code" aria-label="Code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="dhidden" />
        </div>
        <p className="dsub small">{t('codeHelp')}</p>
      </div>
      <div className="dfoot">
        <button className="dbtn primary" disabled={busy || code.length !== 6 || phone.replace(/\D/g, '').length < 8} onClick={go}>{t('continue')}</button>
        <button className="dbtn text" onClick={() => setMsg({ tone: 'info', text: t('noCodeHelp') })}>{t('noCode')}</button>
      </div>
    </>
  );
}

/** D-02 : notifications, sonnerie (test), pas de mise en veille (CDC § 11.6). */
function Permissions({ t, onDone }: { t: T; onDone: () => void }) {
  const [notif, setNotif] = useState(typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const [denied, setDenied] = useState(typeof Notification !== 'undefined' && Notification.permission === 'denied');
  const [battery, setBattery] = useState(false);
  return (
    <>
      <div className="kscroll" style={{ paddingBottom: 16 }}>
        <div className="kbar"><Logo /></div>
        <h1 className="ktitle">{t('permTitle')}</h1>
        <p className="dsub" style={{ marginTop: -10 }}>{t('permSub')}</p>
        {denied && <div className="dmsg err" role="alert">{t('notifDenied')}</div>}
        <div className="dperm">
          <span className={`dpi${notif ? ' ok' : ''}`}><Ico i={notif ? Tick02Icon : Notification01Icon} /></span>
          <div className="grow"><b>{t('permNotif')}</b><span className="dsub">{t('permNotifSub')}</span></div>
          {notif ? <span className="dres ok">{t('enabled')}</span> : <button className="dbtn sm primary" onClick={() => void Notification?.requestPermission().then((p) => (setNotif(p === 'granted'), setDenied(p === 'denied')))}>{t('allow')}</button>}
        </div>
        <div className="dperm">
          <span className="dpi"><Ico i={Volume02Icon} /></span>
          <div className="grow"><b>{t('permSound')}</b><span className="dsub">{t('permSoundSub')}</span></div>
          <button className="dbtn sm" onClick={() => chime(true)}>{t('test')}</button>
        </div>
        <div className="dperm">
          <span className="dpi"><Ico i={SecurityCheckIcon} /></span>
          <div className="grow"><b>{t('permBattery')}</b><span className="dsub">{battery ? t('batteryHelp') : t('permBatterySub')}</span></div>
          {/* shortcut: étapes écrites ; l'ouverture directe du réglage Android demande un plugin natif (à valider) */}
          <button className="dbtn sm primary" onClick={() => setBattery(true)}>{t('allow')}</button>
        </div>
      </div>
      <div className="dfoot"><button className="dbtn primary" onClick={onDone}>{t('done')}</button></div>
    </>
  );
}

type Tab = 'home' | 'orders' | 'activity' | 'cash' | 'history';
type Prefs = { lang: Lang; setLang: (l: Lang) => void; theme: string; setTheme: (v: string) => void; size: string; setSize: (v: string) => void };

function Main({ t, lang, prefs, onSignedOut }: { t: T; lang: Lang; prefs: Prefs; onSignedOut: () => void }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [ordersTab, setOrdersTab] = useState<'todo' | 'done'>('todo');
  const [openId, setOpenId] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);
  const [toast, setToast] = useState<{ tone: string; text: string; id?: string } | null>(null);
  const [notices, setNotices] = useState<{ tone: string; text: string; at: string; id?: string }[]>([]);
  const [bell, setBell] = useState<'closed' | 'unread' | 'open'>('closed');
  const [vibrate, setVibrate] = useState(() => pref('vibrate', '1') === '1');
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
      if (rejected.length) say('warn', t('rejected', { n: rejected.length }));
      const s = await sync();
      const todo = s.orders.filter((o) => o.status === 'in_progress');
      if (primed.current) {
        const fresh = todo.find((o) => !known.current.has(o.id));
        if (fresh) {
          chime(vibrate);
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
  }, [lang, onSignedOut, say, snap, t, vibrate]);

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

  if (!snap) return <div className="dbody pad center"><span className="dspin" /></div>;
  const m = (n: number) => money(n, snap, lang);
  const n = (v: number) => amount(v, snap, lang);
  const time = (iso: string | null) => (iso ? clock(iso, snap.agency.timezone, lang) : '');
  const now = localMinutes(new Date(), snap.agency.timezone);
  // File d'attente : la première commande lancée en haut, chaque nouvelle s'ajoute en bas (décision du 28/11).
  const todo = snap.orders.filter((o) => o.status === 'in_progress').sort((a, b) => (a.launchedAt ?? '').localeCompare(b.launchedAt ?? ''));
  const dayStart = Date.parse(`${snap.day}T00:00:00Z`) - 6 * 3600_000; // marge fuseau : filtré ensuite par jour local
  const localDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: snap.agency.timezone }).format(new Date(iso));
  const doneToday = snap.orders.filter((o) => o.status !== 'in_progress' && o.closedAt && Date.parse(o.closedAt) > dayStart && localDay(o.closedAt) === snap.day).sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  const count = (s: string) => doneToday.filter((o) => o.status === s).length;
  const commission = snap.agency.commission ? snap.agency.commission * count('delivered') : null;
  const cash = snap.cash?.row;
  const open = snap.orders.find((o) => o.id === openId) ?? null;
  const callAgency = () => {
    if (!snap.agency.phone) return;
    say('info', t('calling', { agency: snap.agency.name, phone: snap.agency.phone }), undefined, false);
    location.href = `tel:${snap.agency.phone}`;
  };
  const go = (to: Tab, sub?: 'todo' | 'done') => {
    setTab(to);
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
    <div className="doff" style={{ margin: 0 }} role="status">
      <Ico i={WifiOff01Icon} />
      <span>{pending === 1 ? t('offline1') : pending ? t('offline', { n: pending }) : t('offline0')}</span>
    </div>
  );
  const nav = tab === 'cash' || tab === 'history' ? 'home' : tab;

  return (
    <>
      {toast && (
        <div className={`dtoast ${toast.tone}`} role="status" aria-live="polite" onClick={() => toast.id && (setOpenId(toast.id), setToast(null))}>
          {toast.tone === 'ok' && <Ico i={CheckmarkCircle02Icon} />}
          {toast.tone === 'info' && !toast.id && <Ico i={CallingIcon} />}
          <span className="grow">{toast.text}</span>
          {toast.id && <b>{t('see')}</b>}
        </div>
      )}
      {tab === 'home' && (
        <div className="kscroll">
          <div className="kbar">
            <Logo />
            <span className="grow" />
            <button className="dib" aria-label={t('notifications')} onClick={() => setBell('open')}>
              <Ico i={Notification01Icon} />
              {bell === 'unread' && <i className="kdot" />}
            </button>
          </div>
          <div className="khello">
            <span className="kav">{initials(snap.driver.name)}</span>
            <div className="grow">
              <b>{t('hello', { name: snap.driver.name.split(' ')[0]! })}</b>
              <span className="loc"><Ico i={Location01Icon} />{snap.agency.name} · {snap.agency.city}</span>
            </div>
          </div>
          {offline}
          {todo[0] ? (
            <div className="khero">
              <Route />
              <div className="kh-in">
                <span className="tag"><Ico i={Clock01Icon} />{t('next')}{todo[0].hour !== null ? ` · ${t('before', { h: todo[0].hour })}` : ''}</span>
                <b className="kid">{todo[0].partner}</b>
                <span className="lb">{t('delivery')}</span>
                <span className="v"><Ico i={Location01Icon} />{todo[0].place}</span>
                <span className="lb">{t('toCollect')}</span>
                <span className="amt num">{m(todo[0].amount)}</span>
              </div>
              <a className="go" onClick={() => go('orders', 'todo')}>{t('open')}<Ico i={ArrowRight01Icon} /></a>
            </div>
          ) : (
            <div className="dempty"><svg viewBox={rider.viewBox} style={{ width: 80, height: 80 }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: rider.body }} /><b>{t('none')}</b><span className="dsub">{t('noneSub')}</span></div>
          )}
          <div className="kquick">
            <a onClick={callAgency}><span><Ico i={CallingIcon} /></span>{t('agency')}</a>
            <a onClick={() => go('cash')}><span><Ico i={Wallet01Icon} /></span>{t('myCash')}</a>
            <a onClick={() => go('orders', 'todo')}><span><Ico i={Package01Icon} /></span>{t('toDeliver')}{todo.length > 0 && <i>{todo.length}</i>}</a>
            <a onClick={() => go('history')}><span><Ico i={Clock01Icon} /></span>{t('history')}</a>
          </div>
          <div className="kstat4 num">
            <div className="w">
              <div><span className="lb">{t('toHand')}</span><b>{m(cash?.remaining ?? 0)}</b></div>
              {commission !== null && <span className="kchip ac"><Ico i={Coins01Icon} />{t('commission', { v: m(commission) })}</span>}
            </div>
            <div><span className="lb">{t('delivered')}</span><b className="ok">{count('delivered')}</b></div>
            <div><span className="lb">{t('failed')}</span><b className="ko">{count('failed')}</b></div>
            <div><span className="lb">{t('cancelled')}</span><b>{count('cancelled')}</b></div>
          </div>
          {todo.length > 1 && (
            <>
              <div className="ksec"><b>{t('upNext')}</b><a onClick={() => go('orders', 'todo')}>{t('seeAll')}</a></div>
              {todo.slice(1, 3).map((o) => <Card key={o.id} o={o} t={t} m={m} now={now} onOpen={setOpenId} />)}
            </>
          )}
        </div>
      )}
      {tab === 'orders' && <OrdersList t={t} m={m} now={now} offline={offline} tabs={{ todo, done: doneToday }} which={ordersTab} setWhich={setOrdersTab} onOpen={setOpenId} />}
      {tab === 'history' && <History t={t} m={m} lang={lang} snap={snap} now={now} offline={offline} onOpen={setOpenId} onBack={() => setTab('home')} />}
      {tab === 'activity' && <Activity t={t} m={m} n={n} time={time} lang={lang} snap={snap} done={doneToday} commission={commission} offline={offline} onHistory={() => setTab('history')} />}
      {tab === 'cash' && <Cash t={t} m={m} n={n} time={time} lang={lang} snap={snap} done={doneToday} commission={commission} offline={offline} onBack={() => setTab('home')} />}
      <nav className="knav">
        {([
          ['home', Home01Icon, t('home')],
          ['orders', Package01Icon, t('orders')],
          ['activity', Analytics01Icon, t('activity')],
        ] as const).map(([k, icon, label]) => (
          <a key={k} className={nav === k ? 'on' : ''} aria-label={label} onClick={() => go(k)}>
            <Ico i={icon} />
            {nav === k && label}
          </a>
        ))}
        <a aria-label={t('settings')} onClick={() => setSettings(true)}><Ico i={Settings02Icon} /></a>
      </nav>
      {open && <OrderSheet o={open} t={t} m={m} time={time} now={now} snap={snap} lang={lang} onClose={() => setOpenId(null)} onAct={act} />}
      {bell === 'open' && (
        <>
          <div className="dshade" onClick={() => setBell('closed')} />
          <div className="dsheet">
            <i className="handle" />
            <h3 className="dh2 left">{t('notifications')}</h3>
            {notices.length ? (
              <div className="kfeed">
                {notices.map((x, i) => (
                  <div key={i} className="row" onClick={() => x.id && (setBell('closed'), setOpenId(x.id))}>
                    <span className={`ic ${x.tone === 'info' ? 'ac' : x.tone === 'warn' ? 'ko' : x.tone}`}><Ico i={x.tone === 'info' ? Package01Icon : x.tone === 'warn' ? DeliveryReturn01Icon : Notification01Icon} /></span>
                    <div><b>{x.text}</b></div>
                    <time className="num">{time(x.at)}</time>
                  </div>
                ))}
              </div>
            ) : (
              <p className="dsub">{t('noNotif')}</p>
            )}
          </div>
        </>
      )}
      {settings && (
        <Settings
          t={t}
          prefs={prefs}
          vibrate={vibrate}
          setVibrate={(v) => (savePref('vibrate', v ? '1' : '0'), setVibrate(v))}
          syncedAt={snap.syncedAt ?? null}
          onSync={() => void refresh()}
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

/** Tracé décoratif de la carte « prochaine livraison » (repris tel quel de la maquette D-03). */
function Route() {
  return (
    <svg className="kh-route" viewBox="0 0 160 180" aria-hidden="true" fill="none">
      <path d="M18 176 C 30 132, 92 140, 86 98 S 120 52, 140 16" stroke="rgba(255,255,255,.22)" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
      <path d="M18 176 C 30 132, 92 140, 86 98" stroke="#8392E9" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="18" cy="176" r="6" fill="#0E1747" stroke="#fff" strokeWidth="3" />
      <circle cx="86" cy="98" r="17" fill="#fff" />
      <HugeiconsIcon icon={Scooter02Icon} x={75} y={87} size={22} color="#0E1747" />
      <circle cx="140" cy="16" r="12" fill="#2B44D9" stroke="#fff" strokeWidth="3" />
      <HugeiconsIcon icon={Location01Icon} x={132} y={8} size={16} color="#fff" />
    </svg>
  );
}

type Fmt = (n: number) => string;
const TONE = { neutral: '', orange: 'warn', red: 'ko' } as const;

/** Carte de commande (DESIGN.md 5.6) : heure neutre, orange à 60 min, rouge une fois atteinte. */
function Card({ o, t, m, now, onOpen, status }: { o: Order; t: T; m: Fmt; now: number; onOpen: (id: string) => void; status?: boolean }) {
  return (
    <div className="kcard" role="button" tabIndex={0} onClick={() => onOpen(o.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(o.id)}>
      <div className="kc-main">
        <span className="id num">{o.number}</span>
        <b className="t">{o.partner}</b>
        <span className="p">{items(o)}</span>
        <span className="pl"><Ico i={Location01Icon} />{o.place}</span>
      </div>
      <div className="kc-side">
        <span className="lb">{t('toCollect')}</span>
        <span className="amt num">{m(o.status === 'in_progress' || o.status === 'delivered' ? o.amount : 0)}</span>
        {status ? (
          <span className={`kchip ${o.status === 'delivered' ? 'ok' : o.status === 'failed' ? 'ko' : ''}`}>{t(`st_${o.status}`)}</span>
        ) : o.type !== 'delivery' ? (
          <span className="kchip ac">{t(o.type === 'shipment' ? 'shipment' : 'return')}</span>
        ) : o.hour !== null ? (
          <span className={`kchip ${TONE[hourTone(o.hour, now)]}`}><Ico i={Clock01Icon} />{o.hour} h</span>
        ) : null}
      </div>
    </div>
  );
}

const match = (o: Order, q: string) => !q || [o.partner, o.place, o.number, items(o)].some((v) => v.toLowerCase().includes(q.toLowerCase()));
type Outcome = 'all' | 'delivered' | 'failed' | 'cancelled';
function Outcomes({ t, f, setF }: { t: T; f: Outcome; setF: (f: Outcome) => void }) {
  return (
    <div className="dchips">
      {(['all', 'delivered', 'failed', 'cancelled'] as const).map((k) => (
        <span key={k} className={f === k ? 'on' : ''} role="button" onClick={() => setF(k)}>{k === 'all' ? t('all') : t(k)}</span>
      ))}
    </div>
  );
}

/** D-14 / D-09 : à livrer (heure la plus proche d'abord) et terminées du jour, recherche et filtre par issue. */
function OrdersList({ t, m, now, offline, tabs, which, setWhich, onOpen }: { t: T; m: Fmt; now: number; offline: React.ReactNode; tabs: { todo: Order[]; done: Order[] }; which: 'todo' | 'done'; setWhich: (w: 'todo' | 'done') => void; onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState(false);
  const [f, setF] = useState<Outcome>('all');
  const list = tabs[which].filter((o) => match(o, q) && (which === 'todo' || f === 'all' || o.status === f));
  return (
    <div className="kscroll">
      <div className="kbar">
        <h1 className="ktitle grow" style={{ margin: 0 }}>{t('myOrders')}</h1>
        <button className="dib" aria-label={t('filter')} aria-pressed={filter} onClick={() => (setFilter(!filter), setWhich('done'))}><Ico i={FilterHorizontalIcon} /></button>
      </div>
      {offline}
      <label className="ksearch"><Ico i={Search01Icon} /><input aria-label={t('search')} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="kseg wide">
        <a className={which === 'todo' ? 'on' : ''} onClick={() => setWhich('todo')}>{t('toDeliver')} · {tabs.todo.length}</a>
        <a className={which === 'done' ? 'on' : ''} onClick={() => setWhich('done')}>{t('finished')} · {tabs.done.length}</a>
      </div>
      {filter && which === 'done' && <Outcomes t={t} f={f} setF={setF} />}
      {list.length ? list.map((o) => <Card key={o.id} o={o} t={t} m={m} now={now} onOpen={onOpen} status={which === 'done'} />) : <div className="dempty"><b>{t('none')}</b></div>}
    </div>
  );
}

/** D-11 : 30 derniers jours gardés sur le téléphone, groupés par jour ; les mois précédents sont lus à la demande. */
function History({ t, m, lang, snap, now, offline, onOpen, onBack }: { t: T; m: Fmt; lang: Lang; snap: Snapshot; now: number; offline: React.ReactNode; onOpen: (id: string) => void; onBack: () => void }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Outcome>('all');
  const [older, setOlder] = useState<Order[] | null>(null);
  const [busy, setBusy] = useState(false);
  const all = [...snap.orders, ...(older ?? [])];
  const done = all.filter((o) => o.status !== 'in_progress' && (f === 'all' || o.status === f) && match(o, q)).sort((a, b) => (b.closedAt ?? '').localeCompare(a.closedAt ?? ''));
  const tz = snap.agency.timezone;
  const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(iso));
  const yesterday = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(Date.parse(`${snap.day}T12:00:00Z`) - 86_400_000));
  const label = (d: string) => (d === snap.day ? t('today') : d === yesterday ? t('yesterday') : new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`)));
  const month = snap.day.slice(0, 7);
  const monthName = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));
  const monthCount = snap.orders.filter((o) => o.status === 'delivered' && o.closedAt && dayOf(o.closedAt).startsWith(month)).length;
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
    <div className="kscroll">
      <div className="kbar"><button className="dib" aria-label={t('goBack')} onClick={onBack}><Ico i={ArrowLeft01Icon} /></button><h1 className="ktitle grow" style={{ margin: 0 }}>{t('history')}</h1></div>
      {offline}
      <label className="ksearch"><Ico i={Search01Icon} /><input aria-label={t('search')} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <Outcomes t={t} f={f} setF={setF} />
      {done.map((o) => {
        const d = dayOf(o.closedAt!);
        const head = d !== last ? <div className="dday">{label(d)}</div> : null;
        last = d;
        return (
          <Fragment key={o.id}>
            {head}
            <Card o={o} t={t} m={m} now={now} onOpen={onOpen} status />
          </Fragment>
        );
      })}
      {!older && (
        <>
          <div className="dday" style={{ textTransform: 'none' }}>{t('monthSum', { m: monthName.charAt(0).toUpperCase() + monthName.slice(1), n: monthCount })}</div>
          <a className="dlink" aria-disabled={busy} onClick={() => !busy && void loadOlder()}><Ico i={Archive02Icon} />{t('older')}<Ico i={ArrowRight01Icon} /></a>
        </>
      )}
    </div>
  );
}

/** Carte sombre des montants (D-10, D-15) : reste à remettre en gros, chiffres sans devise dessous. */
function CashHero({ t, m, n, label, row, commission, children }: { t: T; m: Fmt; n: Fmt; label: string; row: NonNullable<Snapshot['cash']>['row'] | undefined; commission: number | null; children?: React.ReactNode }) {
  return (
    <div className="khero" style={{ minHeight: 0 }}>
      <div style={{ position: 'relative', zIndex: 1, display: 'grid', gap: 12 }}>
        {children}
        <div><span className="lb" style={{ fontSize: 12, opacity: 0.6 }}>{label}</span><div className="amt num" style={{ fontSize: 30, lineHeight: '36px', fontWeight: 700 }}>{m(row?.remaining ?? 0)}</div></div>
        <div className="kstats num">
          <div><span>{t('collectedL')}</span><b>{n(row?.collectedDay ?? 0)}</b></div>
          <div><span>{t('handed')}</span><b>{n(row?.handedDay ?? 0)}</b></div>
          {commission !== null && <div><span>{t('commission', { v: '' }).trim()}</span><b>{n(commission)}</b></div>}
        </div>
      </div>
    </div>
  );
}

/** D-10 : reste à remettre, issues (jour, semaine, mois), fil de la journée, mes zones. */
function Activity({ t, m, n, time, lang, snap, done, commission, offline, onHistory }: { t: T; m: Fmt; n: Fmt; time: (s: string | null) => string; lang: Lang; snap: Snapshot; done: Order[]; commission: number | null; offline: React.ReactNode; onHistory: () => void }) {
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  // Semaine et mois : calculés sur les 30 jours gardés sur le téléphone (aucun appel réseau).
  const [since] = useState(() => ({ week: Date.now() - 7 * 86_400_000, month: Date.now() - 30 * 86_400_000 }));
  const scope = period === 'day' ? done : snap.orders.filter((o) => o.status !== 'in_progress' && o.closedAt && Date.parse(o.closedAt) >= since[period]);
  const of = (s: string) => scope.filter((o) => o.status === s).length;
  const closed = of('delivered') + of('failed');
  const rate = closed ? Math.round((of('delivered') / closed) * 100) : null;
  const why = (o: Order) => (o.why?.text ?? (o.why?.reasonId ? (snap.reasons.find((r) => r.id === o.why!.reasonId)?.label ?? REASONS[lang][snap.reasons.find((r) => r.id === o.why!.reasonId)?.key ?? ''] ?? '') : '')).toLowerCase();
  const first = snap.orders.filter((o) => o.launchedAt && new Intl.DateTimeFormat('en-CA', { timeZone: snap.agency.timezone }).format(new Date(o.launchedAt)) === snap.day).sort((a, b) => a.launchedAt!.localeCompare(b.launchedAt!))[0];
  const feed = [
    ...(snap.cash?.handovers ?? []).map((h) => ({ at: h.at, icon: Wallet01Icon, tone: 'ac', title: t('handover', { by: h.by ?? '—' }), sub: t('handoverSub', { v: m(h.amount) }) })),
    ...done.map((o) => ({ at: o.closedAt!, icon: o.status === 'delivered' ? CheckmarkCircle02Icon : o.status === 'failed' ? BadgeXIcon : Cancel01Icon, tone: o.status === 'delivered' ? 'ok' : 'ko', title: `${t(`st_${o.status}`)} · ${o.partner}`, sub: [o.place, o.status === 'delivered' ? m(o.amount) : why(o)].filter(Boolean).join(' · ') })),
    ...(first ? [{ at: first.launchedAt!, icon: Notification01Icon, tone: '', title: t('firstOrder'), sub: `${first.partner} · ${first.place}` }] : []),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const zones = Object.entries(snap.orders.reduce<Record<string, number>>((z, o) => {
    const k = o.place.split(/[,·]/)[0]!.trim();
    z[k] = (z[k] ?? 0) + 1;
    return z;
  }, {}))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  return (
    <div className="kscroll">
      <div className="kbar"><Logo /></div>
      <h1 className="ktitle">{t('myActivity')}</h1>
      {offline}
      <CashHero t={t} m={m} n={n} label={t('left')} row={snap.cash?.row} commission={commission}>
        <span className="kseg" style={{ background: 'rgba(255,255,255,.1)', width: 'max-content' }}>
          {(['day', 'week', 'month'] as const).map((p) => (
            <a key={p} className={period === p ? 'on' : ''} style={period === p ? { background: '#fff', color: '#0E1747' } : { color: 'rgba(255,255,255,.75)' }} onClick={() => setPeriod(p)}>{t(p === 'day' ? 'today' : p)}</a>
          ))}
        </span>
      </CashHero>
      <div className="ktoday">
        <div><span className="lb">{t('outcomes')}</span><b className="num">{of('delivered')} · {of('failed')} · {of('cancelled')}</b>{rate !== null && <span className="kchip ok">{t('success', { p: rate })}</span>}</div>
        <div><span className="lb">{t('parcels')}</span><b className="num" style={{ color: 'var(--warn)' }}>{snap.cash?.row.parcels ?? 0}</b><span className="dsub small">{t('parcelsSub')}</span></div>
      </div>
      <div className="ksec"><b>{t('feed')}</b><a onClick={onHistory}>{t('history')}</a></div>
      <div className="kfeed num">
        {feed.map((f, i) => (
          <div key={i} className="row"><span className={`ic ${f.tone}`}><Ico i={f.icon} /></span><div><b>{f.title}</b><small>{f.sub}</small></div><time>{time(f.at)}</time></div>
        ))}
      </div>
      {zones.length > 0 && (
        <>
          <div className="ksec"><b>{t('myZones')}</b></div>
          <div className="dzones">{zones.map(([z, c]) => <span key={z}>{z} <b className="num">{c}</b></span>)}</div>
        </>
      )}
    </div>
  );
}

/** D-15 : encaissé aujourd'hui (3 puis « … autres »), versements à la caisse, colis à rendre. */
function Cash({ t, m, n, time, lang, snap, done, commission, offline, onBack }: { t: T; m: Fmt; n: Fmt; time: (s: string | null) => string; lang: Lang; snap: Snapshot; done: Order[]; commission: number | null; offline: React.ReactNode; onBack: () => void }) {
  const c = snap.cash;
  const paid = done.filter((o) => o.status === 'delivered');
  const [all, setAll] = useState(false);
  return (
    <div className="kscroll">
      <div className="kbar"><button className="dib" aria-label={t('goBack')} onClick={onBack}><Ico i={ArrowLeft01Icon} /></button><h1 className="ktitle grow" style={{ margin: 0 }}>{t('myCash')}</h1></div>
      {offline}
      <CashHero t={t} m={m} n={n} label={t('leftCash')} row={c?.row} commission={commission} />
      <div className="ksec"><b>{t('cashIn')}</b><span className="kchip num">{t('deliveries', { n: paid.length })}</span></div>
      <div className="kfeed" hidden={!paid.length}>
        {(all ? paid : paid.slice(0, 3)).map((o) => (
          <div key={o.id} className="row"><span className="ic ok"><Ico i={CheckmarkCircle02Icon} /></span><div><b>{o.partner} · {o.place}</b><small>{t('paidSub')}</small></div><time className="num">{m(o.amount)}<br />{time(o.closedAt)}</time></div>
        ))}
        {!all && paid.length > 3 && <a className="dlink" style={{ border: 0, padding: '6px 0 0', background: 'none' }} onClick={() => setAll(true)}>{t('moreCash', { n: paid.length - 3 })}<Ico i={ArrowRight01Icon} /></a>}
      </div>
      <div className="ksec"><b>{t('handovers')}</b></div>
      <div className="kfeed num" hidden={!c?.handovers.length}>
        {(c?.handovers ?? []).map((h, i) => (
          <div key={i} className="row"><span className="ic ac"><Ico i={Wallet01Icon} /></span><div><b>{t('receivedBy', { by: h.by ?? '—' })}</b><small>{h.number ? t('receiptNo', { n: new Intl.NumberFormat(lang).format(h.number) }) : t('inApp')}</small></div><time>{m(h.amount)}<br />{time(h.at)}</time></div>
        ))}
      </div>
      <div className="ksec"><b>{t('parcelsBack')}</b><span className="kchip warn num">{c?.parcels.length ?? 0}</span></div>
      <div className="kfeed" hidden={!c?.parcels.length}>
        {(c?.parcels ?? []).map((p) => (
          <div key={p.id} className="row"><span className="ic ko"><Ico i={DeliveryReturn01Icon} /></span><div><b>{p.items.map((i) => `${i.label} × ${i.quantity}`).join(', ')} · {p.partner}</b><small>{t(p.status === 'failed' ? 'failAt' : 'cancelAt', { t: time(p.closedAt) })}</small></div><time className="num">{snap.agency.prefix}-{String(p.number).padStart(5, '0')}</time></div>
        ))}
      </div>
    </div>
  );
}

/** D-05 à D-08 : fiche, contacts, trois issues ; enregistrées sur le téléphone puis envoyées. */
function OrderSheet({ o, t, m, time, now, snap, lang, onClose, onAct }: { o: Order; t: T; m: Fmt; time: (s: string | null) => string; now: number; snap: Snapshot; lang: Lang; onClose: () => void; onAct: (a: { orderId: string; action: 'deliver' | 'fail' | 'cancel'; amount?: number; reasonId?: string | null; text?: string; reschedule?: string }, label: string) => Promise<void> }) {
  const [sheet, setSheet] = useState<'deliver' | 'other' | 'fail' | 'cancel' | null>(null);
  const [text, setText] = useState('');
  const [reasonId, setReasonId] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [later, setLater] = useState(false);
  const [when, setWhen] = useState('');
  const [amountText, setAmountText] = useState('');
  const [err, setErr] = useState(false);
  const open = o.status === 'in_progress';
  const reasons = snap.reasons.filter((r) => r.kind === (sheet === 'fail' ? 'failure' : 'cancel'));
  const rlabel = (r: (typeof reasons)[number]) => r.label ?? (r.key ? (REASONS[lang][r.key] ?? r.key) : '');
  const phone = o.phone.replace(/\D/g, '');
  const wa = `https://wa.me/${phone}?text=${encodeURIComponent(t('waText', { agency: snap.agency.name, partner: o.partner }))}`;
  const minor = (v: string) => Math.round(Number(v.replace(/[^\d.,]/g, '').replace(',', '.')) * 10 ** snap.agency.decimals);
  const start = (k: 'fail' | 'cancel') => (setSheet(k), setReasonId(null), setOther(false), setText(''), setErr(false));
  const finish = (action: 'fail' | 'cancel') => {
    if (action === 'fail' && text.trim().length < 10) return setErr(true);
    if (action === 'cancel' && !reasonId && text.trim().length < 3) return setErr(true);
    void onAct({ orderId: o.id, action, reasonId, text: text.trim() || undefined, reschedule: later && when.trim() ? when.trim() : undefined }, t('saved', { s: t(action === 'fail' ? 'st_failed' : 'st_cancelled'), v: o.partner }));
  };
  return (
    <div className="kf dlayer">
      <div className="kf-head">
        <div className="kf-bar">
          <button className="dib" aria-label={t('goBack')} onClick={onClose}><Ico i={ArrowLeft01Icon} /></button>
          <b>{t('order', { n: o.number })}</b>
          <span style={{ width: 44 }} />
        </div>
        <span className="kf-lb">{t('route')}</span>
        <div className="kf-route">
          <div><span className="ic"><Ico i={Store01Icon} /></span><div><span>{t('partner')}</span><b>{o.partner}</b><small>{o.launchedAt && t('launchedAt', { t: time(o.launchedAt) })}</small></div></div>
          <div><span className="ic to"><Ico i={Location01Icon} /></span><div><span>{t('delivery')}</span><b>{o.place}</b><small>{t('customer', { p: o.phoneDisplay ?? o.phone })}{o.hour !== null ? ` · ${t('before', { h: o.hour })}` : ''}</small></div></div>
        </div>
      </div>
      <div className="kf-sheet">
        <i className="handle" />
        <div className="kf-body">
          <div className="kf-amt"><span className="lb">{t('toCollect')}</span><div className="damt num">{m(o.amount)}</div></div>
          {o.items.map((i, k) => (
            <div key={k} className="kf-prod">
              <div className="grow"><b>{i.label}</b><span className="dsub">{t('quantity', { n: i.quantity })}</span></div>
              {k === 0 && o.type !== 'delivery' && <span className="kchip ac">{t(o.type === 'shipment' ? 'shipment' : 'return')}</span>}
              {k === 0 && o.type === 'delivery' && o.hour !== null && <span className={`kchip ${TONE[hourTone(o.hour, now)]}`}><Ico i={Clock01Icon} />{o.hour} h</span>}
            </div>
          ))}
          {o.note && <div className="dnote"><Ico i={Invoice01Icon} /><span>{o.note}</span></div>}
          {o.type === 'shipment' && <p className="dsub small">{t('shipNote')}</p>}
          <div className="kquick c3">
            <a className="ac" href={`tel:${o.phone}`}><span><Ico i={CallingIcon} /></span>{t('call')}</a>
            <a className="wa" href={wa} target="_blank" rel="noopener noreferrer"><span><Ico i={WhatsappIcon} /></span>{t('whatsapp')}</a>
            <a href={snap.agency.phone ? `tel:${snap.agency.phone}` : undefined}><span><Ico i={CustomerSupportIcon} /></span>{t('agency')}</a>
          </div>
        </div>
        {open ? (
          <div className="kf-foot">
            <button className="dbtn ok" onClick={() => setSheet('deliver')}><Ico i={CheckmarkCircle02Icon} />{t('st_delivered')}</button>
            <div className="drow">
              <button className="dbtn ko" onClick={() => start('fail')}><Ico i={BadgeXIcon} />{t('st_failed')}</button>
              <button className="dbtn ghost" onClick={() => start('cancel')}><Ico i={Cancel01Icon} />{t('st_cancelled')}</button>
            </div>
          </div>
        ) : (
          <div className="kf-foot"><span className={`kchip ${o.status === 'delivered' ? 'ok' : 'ko'}`}>{t(`st_${o.status}`)}</span><p className="dsub small">{t('finishedLocked')}</p></div>
        )}
      </div>
      {sheet && <div className="dshade" onClick={() => setSheet(null)} />}
      {sheet === 'deliver' && (
        <div className="dsheet">
          <i className="handle" />
          <div className="dsh-ic ok"><Ico i={CheckmarkCircle02Icon} /></div>
          <h3 className="dh2">{t('collected', { v: m(o.amount) })}</h3>
          <p className="dsub center">{o.partner} · {items(o)}</p>
          <button className="dbtn ok" onClick={() => void onAct({ orderId: o.id, action: 'deliver' }, t('saved', { s: t('st_delivered'), v: m(o.amount) }))}>{t('yesCollected', { v: m(o.amount) })}</button>
          <button className="dbtn text" onClick={() => setSheet('other')}>{t('otherAmount')}</button>
        </div>
      )}
      {sheet === 'other' && (
        <div className="dsheet">
          <i className="handle" />
          <h3 className="dh2 left">{t('otherAmount')}</h3>
          <label className="dfield dsuf"><span>{t('amountCollected')}</span><input className="num" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} /><b>{m(0).replace(/[\d\s.,\u202f\u00a0]/g, '')}</b></label>
          <label className="dfield"><span>{t('why')}</span><textarea className="dta" placeholder={t('whyPh')} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /></label>
          <button className="dbtn ok" disabled={!amountText || text.trim().length < 3} onClick={() => void onAct({ orderId: o.id, action: 'deliver', amount: minor(amountText), text: text.trim() }, t('saved', { s: t('st_delivered'), v: m(minor(amountText)) }))}>{t('save')}</button>
        </div>
      )}
      {(sheet === 'fail' || sheet === 'cancel') && (
        <div className="dsheet">
          <i className="handle" />
          <h3 className="dh2 left">{t(sheet === 'fail' ? 'failTitle' : 'cancelTitle')}</h3>
          <div className="dchips">
            {reasons.map((r) => (
              <span key={r.id} role="button" className={reasonId === r.id ? 'on' : ''} onClick={() => (setReasonId(r.id), setOther(false), sheet === 'fail' && !text && setText(rlabel(r)))}>{rlabel(r)}</span>
            ))}
            {sheet === 'cancel' && <span role="button" className={other ? 'on' : ''} onClick={() => (setReasonId(null), setOther(true))}>{t('other')}</span>}
          </div>
          {(sheet === 'fail' || other) && <textarea className="dta" aria-label={sheet === 'fail' ? t('failPh') : t('otherPh')} placeholder={sheet === 'fail' ? t('failPh') : t('otherPh')} value={text} onChange={(e) => (setText(e.target.value), setErr(false))} maxLength={500} />}
          {sheet === 'fail' && <span className="dsub small">{t('failPh')}</span>}
          {err && <div className="dmsg err">{t('failShort')}</div>}
          <label className="dcheck" onClick={() => setLater(!later)}><span className={`dbox${later ? ' on' : ''}`}>{later && <Ico i={Tick02Icon} />}</span>{t('reschedule')}</label>
          {later && <input className="dta sm" placeholder={t('reschedulePh')} value={when} onChange={(e) => setWhen(e.target.value)} maxLength={120} />}
          <button className={`dbtn solid ${sheet === 'fail' ? 'ko' : 'neutral'}`} disabled={sheet === 'cancel' && !reasonId && !other} onClick={() => finish(sheet)}>{t(sheet === 'fail' ? 'confirmFail' : 'confirmCancel')}</button>
        </div>
      )}
    </div>
  );
}

/** D-13 : langue, thème, taille du texte, vibration, synchronisation, version et téléphone, déconnexion. */
function Settings({ t, prefs, vibrate, setVibrate, syncedAt, onSync, onLogout, onClose }: { t: T; prefs: Prefs; vibrate: boolean; setVibrate: (v: boolean) => void; syncedAt: string | null; onSync: () => void; onLogout: () => void; onClose: () => void }) {
  const [now] = useState(() => Date.now());
  const min = syncedAt ? Math.round((now - Date.parse(syncedAt)) / 60_000) : null;
  const cycle = <V extends string>(list: readonly V[], v: V) => list[(list.indexOf(v) + 1) % list.length]!;
  const device = deviceName();
  const [confirm, setConfirm] = useState(false);
  // Confirmation destructive (DESIGN.md, maquette 19) : icône dans un halo, titre centré, Annuler + action rouge.
  if (confirm)
    return (
      <>
        <div className="dshade" onClick={() => setConfirm(false)} />
        <div className="dsheet" role="alertdialog" aria-labelledby="logout-t">
          <i className="handle" />
          <div className="dsh-ic ko"><Ico i={Logout02Icon} /></div>
          <h3 className="dh2" id="logout-t">{t('logoutTitle')}</h3>
          <p className="dsub center">{t('logoutSub')}</p>
          <button className="dbtn ko solid" onClick={onLogout}>{t('logout')}</button>
          <button className="dbtn ghost" onClick={() => setConfirm(false)}>{t('cancel')}</button>
        </div>
      </>
    );
  return (
    <>
      <div className="dshade" onClick={onClose} />
      <div className="dsheet">
        <i className="handle" />
        <h3 className="dh2 left">{t('settings')}</h3>
        <button className="dset" onClick={() => prefs.setLang(prefs.lang === 'fr' ? 'en' : 'fr')}><span><Ico i={Globe02Icon} />{t('language')}</span><b>{prefs.lang === 'fr' ? 'Français' : 'English'}</b><Ico i={ArrowRight01Icon} /></button>
        <button className="dset" onClick={() => prefs.setTheme(cycle(['auto', 'light', 'dark'], prefs.theme))}><span><Ico i={Moon02Icon} />{t('theme')}</span><b>{t(prefs.theme === 'dark' ? 'themeDark' : prefs.theme === 'light' ? 'themeLight' : 'themeAuto')}</b><Ico i={ArrowRight01Icon} /></button>
        <button className="dset" onClick={() => prefs.setSize(prefs.size === 'large' ? 'normal' : 'large')}><span><Ico i={Invoice01Icon} />{t('textSize')}</span><b>{t(prefs.size === 'large' ? 'large' : 'normal')}</b><Ico i={ArrowRight01Icon} /></button>
        <button className="dset" role="switch" aria-checked={vibrate} onClick={() => setVibrate(!vibrate)}><span><Ico i={SmartPhone01Icon} />{t('vibrate')}</span><span className={`ktgl${vibrate ? ' on' : ''}`} /></button>
        <button className="dset" onClick={onSync}><span><Ico i={Refresh01Icon} />{t('syncNow')}</span><b className="num">{min === null ? '—' : min < 1 ? t('justNow') : t('ago', { n: min })}</b></button>
        <div className="dset muted"><span><Ico i={BadgeInfoIcon} />{t('version')}</span><b className="num">{VERSION}{device && ` · ${device}`}</b></div>
        <button className="dbtn text danger" onClick={() => setConfirm(true)}><Ico i={Logout02Icon} />{t('logout')}</button>
      </div>
    </>
  );
}
