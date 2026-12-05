import {
  ButtonItem,
  DialogButton,
  Dropdown,
  DropdownItem,
  Field,
  Focusable,
  PanelSection,
  PanelSectionRow,
  Spinner,
  Tabs,
  TextField,
  showModal,
} from '@decky/ui';
import { FC, useEffect, useRef, useState } from 'react';
import { FaCheck, FaFilter, FaTag } from 'react-icons/fa';

import { CarModal } from './CarModal';
import { Adv, FiltersPanel, activeFilters } from './Filters';

import {
  CarRow,
  GameMeta,
  findDesktop,
  getCars,
  getMetaError,
  getVersion,
  pairDesktop,
  refreshMeta,
  setOwned,
  syncConnect,
  syncDisconnect,
  syncNow,
  useMeta,
} from './backend';
import { LangSetting, errorText, formatWhen, getLangSetting, seasonName, setLangSetting, t, useLanguage } from './i18n';

export const ROUTE = '/forza-car-tracker';
const PAGE = 60;
type Show = 'all' | 'missing' | 'owned';

// What the Quick Access buttons ask the page to show; kept for the next mount
// and pushed to a page that is already mounted.
let request = { tab: 'fh6', show: 'all' as Show, newOnly: false };
const requestListeners = new Set<() => void>();

export function openPage(tab: string, show: Show = 'all', newOnly = false): void {
  request = { tab, show, newOnly };
  requestListeners.forEach((l) => l());
}

const CLASS_COLORS: Record<string, string> = {
  D: '#4fc3f7', C: '#ffd54f', B: '#ffa04d', A: '#ff6b6b', S1: '#c77dff', S2: '#6e8bff', R: '#e8e8e8',
};

const CSS = `
.fct-root .fct-row { display: flex !important; align-items: center; gap: 12px; text-align: left;
  padding: 8px 12px !important; margin: 0 0 6px 0; min-height: 52px; border-radius: 8px; }
.fct-root .fct-row.owned .fct-name { color: #5ad17a; }
.fct-root .fct-check { flex: none; width: 28px; height: 28px; border-radius: 50%;
  border: 2px solid #ffffff40; display: grid; place-items: center; color: transparent; }
.fct-root .fct-row.owned .fct-check { background: #5ad17a; border-color: #5ad17a; color: #10331c; }
.fct-root .fct-info { flex: 1; min-width: 0; }
.fct-root .fct-name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fct-root .fct-sub { font-size: 12px; opacity: .7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fct-root .fct-badge { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 5px;
  margin-left: 6px; background: #ffffff20; }
.fct-root .fct-badge.new { background: #ffc857; color: #1b1b1b; }
.fct-root .fct-cls { flex: none; min-width: 52px; text-align: center; border-radius: 7px;
  padding: 3px 4px; font-weight: 700; font-size: 13px; color: #111; line-height: 1.1; }
.fct-root .fct-cls small { display: block; font-size: 10px; opacity: .75; }
.fct-root .fct-bar { height: 8px; border-radius: 6px; background: #2b3a57; overflow: hidden; flex: 1; }
.fct-root .fct-bar i { display: block; height: 100%; background: #4f8cff; }
.fct-root .fct-seg { width: auto !important; min-width: 0 !important; flex: 1 1 0; padding: 0 10px !important;
  height: 40px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fct-root .fct-seg.wide { flex: 1.5 1 0; }
.fct-root .fct-seg.on { background: #4f8cff !important; color: #fff !important; }
.fct-root .fct-seg.newon { background: #ffc857 !important; color: #1b1b1b !important; }
.fct-root .fct-seg.filt { flex: none; padding: 0 16px !important; }
.fct-root .fct-filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 10px;
  padding: 10px; margin: 0 0 10px; border-radius: 8px; background: #ffffff0d; }
.fct-root .fct-filter-label { font-size: 11px; opacity: .7; margin: 0 0 3px 2px; }
.fct-root .fct-filter button { width: 100%; }
.fct-root .fct-error { color: #ff8a8a; padding: 20px 0; text-align: center; }
`;

// A press opens the car (mark owned, tags), so a stray touch while scrolling
// never marks it; X on a controller toggles it directly.
const CarButton: FC<{ car: CarRow; onOpen: (car: CarRow) => void; onToggle: (car: CarRow) => void }> = ({
  car,
  onOpen,
  onToggle,
}) => (
  <DialogButton
    className={`fct-row${car.owned ? ' owned' : ''}`}
    onClick={() => onOpen(car)}
    onSecondaryButton={() => onToggle(car)}
    onSecondaryActionDescription={t('car.toggle')}
    onOKActionDescription={t('car.details')}
  >
    <div className="fct-check">
      <FaCheck size={13} />
    </div>
    <div className="fct-info">
      <div className="fct-name">
        {car.name}
        {car.new && <span className="fct-badge new">{t('badge.new')}</span>}
        {car.added && car.added !== 'Launch' && !car.new && <span className="fct-badge">{seasonName(car.added)}</span>}
      </div>
      <div className="fct-sub">
        {[car.type, car.country, car.coll, car.addon].filter(Boolean).join(' · ')}
        {car.tags.length > 0 && (
          <>
            {' · '}
            <FaTag size={10} style={{ verticalAlign: 'baseline' }} /> {car.tags.join(', ')}
          </>
        )}
      </div>
    </div>
    <div className="fct-cls" style={{ background: CLASS_COLORS[car.cls] ?? '#888' }}>
      {car.cls}
      <small>{car.pi ?? ''}</small>
    </div>
  </DialogButton>
);

const Progress: FC<{ game: GameMeta }> = ({ game }) => {
  const pct = game.total ? (game.owned / game.total) * 100 : 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', margin: '4px 0 10px' }}>
      <span>{t('progress', { owned: game.owned, total: game.total })}</span>
      <div className="fct-bar">
        <i style={{ width: `${pct}%` }} />
      </div>
      <span style={{ opacity: 0.7 }}>{pct.toFixed(1)}%</span>
      {game.latest && (
        <span style={{ color: '#ffc857' }}>
          {t('latest', { season: seasonName(game.latest), owned: game.latestOwned, total: game.latestTotal })}
        </span>
      )}
    </div>
  );
};

const GameTab: FC<{ game: GameMeta; show: Show; newOnly: boolean; setShow: (s: Show) => void; setNewOnly: (v: boolean) => void }> = ({
  game,
  show,
  newOnly,
  setShow,
  setNewOnly,
}) => {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [rows, setRows] = useState<CarRow[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adv, setAdv] = useState<Adv>({});
  const [showFilters, setShowFilters] = useState(false);
  const version = useRef(-1);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  // the "New" toggle (also used by the Quick Access panel) is the series filter
  const effAdv: Adv = newOnly ? { ...adv, added: '__latest__' } : adv;
  const advKey = JSON.stringify(effAdv);
  const setAdvAll = (next: Adv) => {
    if (next.added === '__latest__') {
      setNewOnly(true);
      next = { ...next, added: 'All' };
    } else if (newOnly) {
      setNewOnly(false);
    }
    setAdv(next);
  };

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query), 350);
    return () => clearTimeout(id);
  }, [query]);
  useEffect(() => setLimit(PAGE), [debounced, show, advKey, sort, game.key]);

  const load = () =>
    getCars(game.key, debounced, show, effAdv, sort, limit)
      .then((r) => {
        if (!alive.current) return;
        if (!r.ok) {
          setFailed(true);
          return;
        }
        setFailed(false);
        setRows(r.rows);
        setCount(r.count);
        version.current = r.version;
      })
      .catch(() => alive.current && setFailed(true))
      .finally(() => alive.current && setLoading(false));

  useEffect(() => {
    load();
  }, [debounced, show, advKey, sort, limit, game.key]);

  // pick up changes made by a background sync
  useEffect(() => {
    const id = setInterval(() => {
      getVersion()
        .then((v) => {
          if (v !== version.current) {
            load();
            refreshMeta().catch(() => {});
          }
        })
        .catch(() => {});
    }, 3000);
    return () => clearInterval(id);
  }, [debounced, show, advKey, sort, limit, game.key]);

  const toggle = (car: CarRow) => {
    setRows((rs) => rs.map((r) => (r.id === car.id ? { ...r, owned: !car.owned } : r)));
    setOwned(game.key, [car.id], !car.owned)
      .then(load)
      .catch(() => load());
  };

  const open = (car: CarRow) => {
    showModal(<CarModal game={game.key} car={car} allTags={game.tags} onChanged={load} />);
  };
  const nFilters = activeFilters(effAdv);

  const seg = (value: Show, label: string) => (
    <DialogButton className={`fct-seg${show === value ? ' on' : ''}`} onClick={() => setShow(value)}>
      {label}
    </DialogButton>
  );

  return (
    <div>
      <Progress game={game} />
      <div style={{ marginBottom: '8px' }}>
        <TextField value={query} placeholder={t('search')} bShowClearAction onChange={(e) => setQuery(e.target.value)} />
      </div>
      <Focusable style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '10px' }}>
        {seg('all', t('show.all'))}
        {seg('missing', t('show.missing'))}
        {seg('owned', t('show.owned'))}
        {game.latest && (
          <DialogButton className={`fct-seg wide${newOnly ? ' newon' : ''}`} onClick={() => setNewOnly(!newOnly)}>
            {t('new')} ({seasonName(game.latest)})
          </DialogButton>
        )}
        <DialogButton
          className={`fct-seg filt${nFilters ? ' on' : ''}`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <FaFilter size={12} style={{ marginRight: '6px' }} />
          {t('filters')}
          {nFilters ? ` (${nFilters})` : ''}
        </DialogButton>
        <div style={{ flex: 'none', width: '200px' }}>
          <Dropdown
            rgOptions={['', 'name', 'pi', 'pi_asc', ...(game.seasons.length ? ['added'] : []), 'missing'].map((s) => ({
              data: s,
              label: t(`sort.${s || 'make'}` as any),
            }))}
            selectedOption={sort}
            onChange={(o) => setSort(o.data as string)}
          />
        </div>
      </Focusable>
      {showFilters && <FiltersPanel game={game} adv={effAdv} setAdv={setAdvAll} />}
      <div style={{ fontSize: '12px', opacity: 0.7, marginBottom: '6px' }}>
        {t('showing', { shown: Math.min(rows.length, count), count })}
      </div>
      {failed && rows.length === 0 ? (
        <div className="fct-error">
          {t('load.error')}
          <div style={{ marginTop: '10px' }}>
            <DialogButton style={{ width: 'auto', display: 'inline-block', padding: '0 24px' }} onClick={() => load()}>
              {t('retry')}
            </DialogButton>
          </div>
        </div>
      ) : loading && rows.length === 0 ? (
        <Spinner style={{ width: '32px' }} />
      ) : rows.length === 0 ? (
        <div style={{ opacity: 0.7, padding: '30px 0', textAlign: 'center' }}>{t('none')}</div>
      ) : (
        <Focusable style={{ display: 'flex', flexDirection: 'column' }}>
          {rows.map((car) => (
            <CarButton key={car.id} car={car} onOpen={open} onToggle={toggle} />
          ))}
          {rows.length < count && <DialogButton onClick={() => setLimit(limit + PAGE)}>{t('more')}</DialogButton>}
        </Focusable>
      )}
    </div>
  );
};

const SettingsTab: FC = () => {
  const meta = useMeta();
  const sync = meta?.sync;
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [hosts, setHosts] = useState<string[] | null>(null);
  const [host, setHost] = useState('');
  const [code, setCode] = useState('');
  const [token, setToken] = useState('');
  const [lang, setLang] = useState<LangSetting>(getLangSetting());

  const run = (label: string, job: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(label);
    setMsg('');
    job()
      .then((r) => setMsg(r.ok ? '' : errorText(r.error || 'github')))
      .catch((e) => setMsg(String(e?.message ?? e)))
      .finally(() => setBusy(''));
  };

  const find = () => {
    setBusy('find');
    setHosts(null);
    findDesktop()
      .then((r) => {
        setHosts(r.hosts);
        if (r.hosts.length) setHost(r.hosts[0]);
      })
      .catch(() => setHosts([]))
      .finally(() => setBusy(''));
  };

  return (
    <div>
      <PanelSection>
        <PanelSectionRow>
          <DropdownItem
            label={t('set.language')}
            rgOptions={[
              { data: 'auto', label: t('set.langAuto') },
              { data: 'en', label: 'English' },
              { data: 'pt', label: 'Português (Brasil)' },
              { data: 'es', label: 'Español' },
            ]}
            selectedOption={lang}
            onChange={(o) => {
              setLang(o.data as LangSetting);
              void setLangSetting(o.data as LangSetting);
            }}
          />
        </PanelSectionRow>
      </PanelSection>

      <PanelSection title={t('sync.title')}>
        <PanelSectionRow>
          <div style={{ fontSize: '13px', opacity: 0.8, lineHeight: 1.4 }}>{t('sync.desc')}</div>
        </PanelSectionRow>
        {sync?.connected ? (
          <>
            <PanelSectionRow>
              <Field
                label={t('sync.connected', { login: sync.login || '?' })}
                description={`${t('sync.last', { when: formatWhen(sync.last_sync) })} · ${t('sync.auto')}`}
              />
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem layout="below" disabled={!!busy || sync.busy} onClick={() => run('sync', syncNow)}>
                {busy === 'sync' || sync.busy ? t('sync.syncing') : t('sync.now')}
              </ButtonItem>
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem layout="below" disabled={!!busy} onClick={() => run('off', syncDisconnect)}>
                {t('sync.disconnect')}
              </ButtonItem>
            </PanelSectionRow>
          </>
        ) : (
          <>
            <PanelSectionRow>
              <Field label={t('sync.fromPc')} description={t('sync.fromPcDesc')} />
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem layout="below" disabled={!!busy} onClick={find}>
                {busy === 'find' ? t('sync.finding') : t('sync.find')}
              </ButtonItem>
            </PanelSectionRow>
            {hosts && hosts.length === 0 && (
              <PanelSectionRow>
                <div style={{ fontSize: '13px', color: '#ffb35c' }}>{t('sync.notFound')}</div>
              </PanelSectionRow>
            )}
            {hosts && hosts.length > 0 && (
              <>
                {hosts.length > 1 && (
                  <PanelSectionRow>
                    <DropdownItem label="PC" rgOptions={hosts.map((h) => ({ data: h, label: h }))} selectedOption={host} onChange={(o) => setHost(o.data as string)} />
                  </PanelSectionRow>
                )}
                <PanelSectionRow>
                  <TextField label={t('sync.code')} value={code} mustBeNumeric onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                </PanelSectionRow>
                <PanelSectionRow>
                  <ButtonItem layout="below" disabled={!!busy || code.length !== 6} onClick={() => run('pair', () => pairDesktop(host, code))}>
                    {busy === 'pair' ? t('sync.connecting') : t('sync.pair', { host })}
                  </ButtonItem>
                </PanelSectionRow>
              </>
            )}
            <PanelSectionRow>
              <Field label={t('sync.token')} description={t('sync.tokenDesc')} />
            </PanelSectionRow>
            <PanelSectionRow>
              <TextField label={t('sync.tokenField')} value={token} bIsPassword onChange={(e) => setToken(e.target.value.trim())} />
            </PanelSectionRow>
            <PanelSectionRow>
              <ButtonItem layout="below" disabled={!!busy || !token} onClick={() => run('token', () => syncConnect(token))}>
                {busy === 'token' ? t('sync.connecting') : t('sync.connect')}
              </ButtonItem>
            </PanelSectionRow>
          </>
        )}
        {(msg || sync?.error) && (
          <PanelSectionRow>
            <div style={{ fontSize: '13px', color: '#ff8a8a' }}>{msg || errorText(sync!.error)}</div>
          </PanelSectionRow>
        )}
      </PanelSection>
    </div>
  );
};

export const TrackerPage: FC = () => {
  useLanguage();
  const meta = useMeta();
  const [tab, setTab] = useState(request.tab);
  const [show, setShow] = useState<Show>(request.show);
  const [newOnly, setNewOnly] = useState(request.newOnly);

  useEffect(() => {
    refreshMeta().catch(() => {});
    const follow = () => {
      setTab(request.tab);
      setShow(request.show);
      setNewOnly(request.newOnly);
    };
    requestListeners.add(follow);
    return () => {
      requestListeners.delete(follow);
    };
  }, []);

  // Steam keeps the gamepad-focused element in view and yanks touch scrolling
  // back to it; drop that focus when a finger or the wheel is used.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const doc = root?.ownerDocument;
    if (!root || !doc) return;
    const release = (e: Event) => {
      if (root.contains(e.target as Node)) (doc.activeElement as HTMLElement | null)?.blur?.();
    };
    doc.addEventListener('touchstart', release, { capture: true, passive: true });
    doc.addEventListener('wheel', release, { capture: true, passive: true });
    return () => {
      doc.removeEventListener('touchstart', release, { capture: true });
      doc.removeEventListener('wheel', release, { capture: true });
    };
  }, []);

  if (!meta) {
    const err = getMetaError();
    return (
      <div style={{ marginTop: '60px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
        {err ? (
          <>
            <div style={{ color: '#ff8a8a', maxWidth: '520px', textAlign: 'center' }}>{t('meta.error')}</div>
            <DialogButton style={{ width: 'auto', padding: '0 24px' }} onClick={() => refreshMeta().catch(() => {})}>
              {t('retry')}
            </DialogButton>
          </>
        ) : (
          <Spinner style={{ width: '40px' }} />
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="fct-root" style={{ marginTop: '40px', height: 'calc(100% - 40px)', background: '#0005' }}>
      <style>{CSS}</style>
      <Tabs
        activeTab={tab}
        onShowTab={(id: string) => {
          setTab(id);
          request = { ...request, tab: id };
        }}
        tabs={[
          ...meta.games.map((g) => ({
            id: g.key,
            title: g.label,
            content: (
              <div style={{ paddingBottom: '90px' }}>
                <GameTab game={g} show={show} newOnly={newOnly && !!g.latest} setShow={setShow} setNewOnly={setNewOnly} />
              </div>
            ),
          })),
          {
            id: 'settings',
            title: t('tab.settings'),
            content: (
              <div style={{ paddingBottom: '90px' }}>
                <SettingsTab />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
