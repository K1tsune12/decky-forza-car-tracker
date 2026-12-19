import {
  ButtonItem,
  DialogButton,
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
import { FaCheck, FaColumns, FaFilter } from 'react-icons/fa';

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
import {
  LangSetting,
  colTitle,
  errorText,
  formatWhen,
  getLangSetting,
  seasonName,
  setLangSetting,
  t,
  useLanguage,
} from './i18n';

export const ROUTE = '/forza-car-tracker';
const PAGE = 60;
type Show = 'all' | 'missing' | 'owned';

// Search, filters, sort and the all / missing / owned choice of each game,
// saved on this device like the desktop app does: the page always opens the
// way it was left, even after a reboot.
interface View {
  query: string;
  adv: Adv;
  sort: string;
  reverse: boolean;
  showFilters: boolean;
  show: Show;
  newOnly: boolean;
}
const SHOWS: Show[] = ['all', 'missing', 'owned'];
const viewKey = (game: string) => `forza-car-tracker.view.${game}`;
const views: Record<string, View> = {};

function viewOf(game: string): View {
  if (views[game]) return views[game];
  let v: Partial<View> = {};
  try {
    const raw = JSON.parse(localStorage.getItem(viewKey(game)) ?? '{}');
    if (raw && typeof raw === 'object') v = raw;
  } catch {
    // unreadable: start from the defaults
  }
  const adv: Adv = {};
  if (v.adv && typeof v.adv === 'object') {
    for (const [k, x] of Object.entries(v.adv)) if (typeof x === 'string') adv[k] = x;
  }
  views[game] = {
    query: typeof v.query === 'string' ? v.query : '',
    adv,
    sort: typeof v.sort === 'string' ? v.sort : '',
    reverse: v.reverse === true,
    showFilters: v.showFilters === true,
    show: SHOWS.includes(v.show as Show) ? (v.show as Show) : 'all',
    newOnly: v.newOnly === true,
  };
  return views[game];
}

function saveView(game: string, v: View): void {
  views[game] = v;
  try {
    localStorage.setItem(viewKey(game), JSON.stringify(v));
  } catch {
    // storage full or blocked: the view just lasts for this session
  }
}

// The last game tab, so a plain "open" lands where the list was left.
const TAB_KEY = 'forza-car-tracker.tab';
export function lastTab(): string {
  try {
    return localStorage.getItem(TAB_KEY) || 'fh6';
  } catch {
    return 'fh6';
  }
}
function saveTab(tab: string): void {
  if (tab === 'settings') return;
  try {
    localStorage.setItem(TAB_KEY, tab);
  } catch {
    // ignore
  }
}

// What the Quick Access buttons ask for. "Open the list" passes no filter, so
// the page opens exactly as it was left; the shortcuts change only the
// all / missing / owned and "new" choices, which then stay like any other.
let request = { tab: lastTab(), seq: 0 };
const requestListeners = new Set<() => void>();

export function openPage(tab: string, show?: Show, newOnly?: boolean): void {
  if (show !== undefined || newOnly !== undefined) {
    const v = viewOf(tab);
    saveView(tab, { ...v, show: show ?? v.show, newOnly: newOnly ?? v.newOnly });
  }
  saveTab(tab);
  request = { tab, seq: request.seq + 1 };
  requestListeners.forEach((l) => l());
}

// Column widths, in the same proportions as the desktop table.
const COL_WIDTH: Record<string, string> = {
  owned: '22px',
  Make: '1fr',
  'Car Name': '2.6fr',
  'Car Type': '1.25fr',
  'Car Class': '1fr',
  Country: '0.8fr',
  Collection: '1.3fr',
  'Add-Ons': '0.9fr',
  added: '1fr',
  tags: '0.9fr',
};
// Hidden columns of each game, kept on this device (the Deck screen is
// narrower than a PC, so it has its own choice). The name is always shown.
const DEFAULT_HIDDEN = ['Collection', 'Add-Ons'];
const hiddenKey = (game: string) => `forza-car-tracker.hidden.${game}`;
function loadHidden(game: string): string[] {
  try {
    const raw = localStorage.getItem(hiddenKey(game));
    if (raw === null) return DEFAULT_HIDDEN;
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : DEFAULT_HIDDEN;
  } catch {
    return DEFAULT_HIDDEN;
  }
}
function saveHidden(game: string, hidden: string[]): void {
  try {
    localStorage.setItem(hiddenKey(game), JSON.stringify(hidden));
  } catch {
    // storage full or blocked: the choice just lasts for this session
  }
}

const gridOf = (cols: string[]): string =>
  cols.map((c) => (c === 'owned' ? COL_WIDTH.owned : `minmax(0, ${COL_WIDTH[c] ?? '1fr'})`)).join(' ');

const CLASS_COLORS: Record<string, string> = {
  D: '#4fc3f7', C: '#ffd54f', B: '#ffa04d', A: '#ff6b6b', S1: '#c77dff', S2: '#6e8bff', R: '#e8e8e8',
};

const CSS = `
.fct-root .fct-thead { position: sticky; top: 0; z-index: 2; display: grid; gap: 0 6px;
  padding: 0 8px; margin: 0 0 4px; background: #1a1f2b; border-radius: 8px; }
.fct-root .fct-th { width: auto !important; min-width: 0 !important; height: 30px; padding: 0 2px !important;
  background: transparent !important; text-align: left; font-size: 11px; font-weight: 700; opacity: .8;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-radius: 6px; }
.fct-root .fct-th.on { color: #8fb4ff; opacity: 1; }
.fct-root .fct-th:focus, .fct-root .fct-th.gpfocus { background: #ffffff1f !important; }
.fct-root .fct-trow { display: grid !important; gap: 0 6px; align-items: center; text-align: left;
  padding: 4px 8px !important; margin: 0 0 2px 0; min-height: 32px; border-radius: 6px; font-size: 12px; }
.fct-root .fct-td { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .85; }
.fct-root .fct-td.name { font-weight: 600; opacity: 1; }
.fct-root .fct-trow.owned .fct-td.name { color: #5ad17a; }
.fct-root .fct-check { width: 18px; height: 18px; border-radius: 50%;
  border: 2px solid #ffffff40; display: grid; place-items: center; color: transparent; }
.fct-root .fct-trow.owned .fct-check { background: #5ad17a; border-color: #5ad17a; color: #10331c; }
.fct-root .fct-badge { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 5px;
  margin-left: 6px; background: #ffffff20; }
.fct-root .fct-badge.new { background: #ffc857; color: #1b1b1b; }
.fct-root .fct-cls { display: inline-block; min-width: 16px; text-align: center; border-radius: 4px;
  padding: 0 4px; font-weight: 700; font-size: 11px; color: #111; margin-right: 4px; }
.fct-root .fct-pi { font-size: 11px; opacity: .75; }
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
.fct-root .fct-colpick { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px; margin: 0 0 10px;
  border-radius: 8px; background: #ffffff0d; }
.fct-root .fct-colpick-hint { width: 100%; font-size: 12px; opacity: .7; }
.fct-root .fct-chip { width: auto !important; min-width: 0 !important; padding: 0 14px !important;
  height: 34px; font-size: 13px; }
.fct-root .fct-chip.on { background: #4f8cff !important; color: #fff !important; }
.fct-root .fct-error { color: #ff8a8a; padding: 20px 0; text-align: center; }
`;

const Cell: FC<{ col: string; car: CarRow }> = ({ col, car }) => {
  switch (col) {
    case 'owned':
      return (
        <div className="fct-check">
          <FaCheck size={9} />
        </div>
      );
    case 'Car Name':
      return (
        <div className="fct-td name">
          {car.name}
          {car.new && <span className="fct-badge new">{t('badge.new')}</span>}
        </div>
      );
    case 'Car Class':
      return (
        <div className="fct-td">
          <span className="fct-cls" style={{ background: CLASS_COLORS[car.cls] ?? '#888' }}>
            {car.cls || '?'}
          </span>
          <span className="fct-pi">{car.pi ?? ''}</span>
        </div>
      );
    case 'added':
      return <div className="fct-td">{seasonName(car.added)}</div>;
    case 'tags':
      return <div className="fct-td">{car.tags.join(', ')}</div>;
    default:
      return <div className="fct-td">{car.cols?.[col] ?? ''}</div>;
  }
};

// A press opens the car (details, mark owned, tags), so a stray touch while
// scrolling never marks it; X on a controller toggles it directly.
const CarRowButton: FC<{
  car: CarRow;
  cols: string[];
  grid: string;
  onOpen: (car: CarRow) => void;
  onToggle: (car: CarRow) => void;
}> = ({ car, cols, grid, onOpen, onToggle }) => (
  <DialogButton
    className={`fct-trow${car.owned ? ' owned' : ''}`}
    style={{ gridTemplateColumns: grid }}
    onClick={() => onOpen(car)}
    onSecondaryButton={() => onToggle(car)}
    onSecondaryActionDescription={t('car.toggle')}
    onOKActionDescription={t('car.details')}
  >
    {cols.map((c) => (
      <Cell key={c} col={c} car={car} />
    ))}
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

const GameTab: FC<{ game: GameMeta }> = ({ game }) => {
  const saved = viewOf(game.key);
  const [show, setShow] = useState<Show>(saved.show);
  const [newOnlyRaw, setNewOnly] = useState(saved.newOnly);
  const newOnly = newOnlyRaw && !!game.latest;
  const [query, setQuery] = useState(saved.query);
  const [debounced, setDebounced] = useState(saved.query);
  const [sort, setSort] = useState(saved.sort);
  const [reverse, setReverse] = useState(saved.reverse);
  const [limit, setLimit] = useState(PAGE);
  const [rows, setRows] = useState<CarRow[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adv, setAdv] = useState<Adv>(saved.adv);
  const [showFilters, setShowFilters] = useState(saved.showFilters);
  const [hidden, setHidden] = useState<string[]>(() => loadHidden(game.key));
  const [showCols, setShowCols] = useState(false);
  const toggleCol = (col: string) => {
    const next = hidden.includes(col) ? hidden.filter((c) => c !== col) : [...hidden, col];
    // a hidden column can't show its arrow, so it stops sorting too
    if (next.includes(sort)) {
      setSort('');
      setReverse(false);
    }
    setHidden(next);
    saveHidden(game.key, next);
  };
  useEffect(() => {
    saveView(game.key, { query, adv, sort, reverse, showFilters, show, newOnly: newOnlyRaw });
  }, [game.key, query, adv, sort, reverse, showFilters, show, newOnlyRaw]);

  // the desktop table's columns: Have, the data columns, Added, Tags
  const allCols = ['owned', ...(game.headers ?? []), ...(game.seasons.length ? ['added'] : []), 'tags'];
  const cols = allCols.filter((c) => c === 'Car Name' || !hidden.includes(c));
  const grid = gridOf(cols);
  // a column title cycles ascending, descending, then back to the default order
  const sortBy = (col: string) => {
    if (sort !== col) {
      setSort(col);
      setReverse(false);
    } else if (!reverse) {
      setReverse(true);
    } else {
      setSort('');
      setReverse(false);
    }
  };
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
  useEffect(() => setLimit(PAGE), [debounced, show, advKey, sort, reverse, game.key]);

  const load = () =>
    getCars(game.key, debounced, show, effAdv, sort, limit, reverse)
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
  }, [debounced, show, advKey, sort, reverse, limit, game.key]);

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
  }, [debounced, show, advKey, sort, reverse, limit, game.key]);

  const toggle = (car: CarRow) => {
    setRows((rs) => rs.map((r) => (r.id === car.id ? { ...r, owned: !car.owned } : r)));
    setOwned(game.key, [car.id], !car.owned)
      .then(load)
      .catch(() => load());
  };

  const open = (car: CarRow) => {
    showModal(<CarModal game={game.key} car={car} headers={game.headers ?? []} allTags={game.tags} onChanged={load} />);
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
        <DialogButton className={`fct-seg filt${showCols ? ' on' : ''}`} onClick={() => setShowCols(!showCols)}>
          <FaColumns size={12} style={{ marginRight: '6px' }} />
          {t('cols.button')}
        </DialogButton>
      </Focusable>
      {showCols && (
        <Focusable className="fct-colpick" flow-children="horizontal">
          <div className="fct-colpick-hint">{t('cols.hint')}</div>
          {allCols
            .filter((c) => c !== 'Car Name')
            .map((c) => (
              <DialogButton
                key={c}
                className={`fct-chip${hidden.includes(c) ? '' : ' on'}`}
                onClick={() => toggleCol(c)}
              >
                {hidden.includes(c) ? '' : '✓ '}
                {colTitle(c)}
              </DialogButton>
            ))}
        </Focusable>
      )}
      {showFilters && <FiltersPanel game={game} adv={effAdv} setAdv={setAdvAll} />}
      <div style={{ fontSize: '12px', opacity: 0.7, marginBottom: '6px' }}>
        {loading && rows.length === 0 ? t('loading') : t('showing', { shown: Math.min(rows.length, count), count })} ·{' '}
        {t('sort.hint')}
      </div>
      <Focusable className="fct-thead" style={{ gridTemplateColumns: grid }} flow-children="horizontal">
        {cols.map((c) => (
          <DialogButton key={c} className={`fct-th${sort === c ? ' on' : ''}`} onClick={() => sortBy(c)}>
            {c === 'owned' ? '✓' : colTitle(c)}
            {sort === c ? (reverse ? ' ▼' : ' ▲') : ''}
          </DialogButton>
        ))}
      </Focusable>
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
            <CarRowButton key={car.id} car={car} cols={cols} grid={grid} onOpen={open} onToggle={toggle} />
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
  // bumped by the Quick Access buttons: the game tab reopens with its saved view
  const [seq, setSeq] = useState(request.seq);

  useEffect(() => {
    refreshMeta().catch(() => {});
    const follow = () => {
      setTab(request.tab);
      setSeq(request.seq);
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
          saveTab(id);
        }}
        tabs={[
          ...meta.games.map((g) => ({
            id: g.key,
            title: g.label,
            content: (
              <div style={{ paddingBottom: '90px' }}>
                <GameTab key={`${g.key}-${seq}`} game={g} />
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
