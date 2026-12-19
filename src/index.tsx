import { definePlugin, routerHook, toaster } from '@decky/api';
import { ButtonItem, DropdownItem, Navigation, PanelSection, PanelSectionRow } from '@decky/ui';
import { useEffect, useState } from 'react';
import { FaCarSide } from 'react-icons/fa';

import { getMetaError, refreshMeta, syncNow, useMeta } from './backend';
import { errorText, formatWhen, initLanguage, seasonName, t, useLanguage } from './i18n';
import { ROUTE, TrackerPage, lastTab, openPage } from './TrackerPage';

const PLUGIN_NAME = 'Forza Car Tracker';

// No show / newOnly: open the list as it was left. With them: a shortcut.
function go(tab: string, show?: 'all' | 'missing' | 'owned', newOnly?: boolean): void {
  openPage(tab, show, newOnly);
  Navigation.Navigate(ROUTE);
  Navigation.CloseSideMenus();
}

function QuickPanel() {
  useLanguage();
  const meta = useMeta();
  const [gameKey, setGameKey] = useState(lastTab);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    refreshMeta().catch(() => {});
  }, []);

  if (!meta) {
    if (!getMetaError()) return null;
    return (
      <PanelSection>
        <PanelSectionRow>
          <div style={{ fontSize: '13px', color: '#ff8a8a' }}>{t('meta.error')}</div>
        </PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem layout="below" onClick={() => refreshMeta().catch(() => {})}>
            {t('retry')}
          </ButtonItem>
        </PanelSectionRow>
      </PanelSection>
    );
  }
  const game = meta.games.find((g) => g.key === gameKey) ?? meta.games[0];
  const pct = game.total ? (game.owned / game.total) * 100 : 0;
  const sync = meta.sync;

  return (
    <>
      <PanelSection>
        <PanelSectionRow>
          <DropdownItem
            childrenContainerWidth="max"
            rgOptions={meta.games.map((g) => ({ data: g.key, label: g.label }))}
            selectedOption={game.key}
            onChange={(o) => setGameKey(o.data as string)}
          />
        </PanelSectionRow>
        <PanelSectionRow>
          <div style={{ fontSize: '13px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{t('progress', { owned: game.owned, total: game.total })}</span>
              <span style={{ opacity: 0.7 }}>{pct.toFixed(1)}%</span>
            </div>
            <div style={{ height: '8px', borderRadius: '6px', background: '#2b3a57', overflow: 'hidden', margin: '6px 0' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: '#4f8cff' }} />
            </div>
            {game.latest && (
              <div style={{ color: '#ffc857' }}>
                {t('latest', { season: seasonName(game.latest), owned: game.latestOwned, total: game.latestTotal })}
              </div>
            )}
          </div>
        </PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem layout="below" onClick={() => go(game.key)}>
            {t('qam.open')}
          </ButtonItem>
        </PanelSectionRow>
        {game.latest && (
          <PanelSectionRow>
            <ButtonItem layout="below" onClick={() => go(game.key, 'all', true)}>
              {t('qam.newest', { season: seasonName(game.latest) })}
            </ButtonItem>
          </PanelSectionRow>
        )}
        <PanelSectionRow>
          <ButtonItem layout="below" onClick={() => go(game.key, 'missing', false)}>
            {t('qam.missing')}
          </ButtonItem>
        </PanelSectionRow>
      </PanelSection>
      <PanelSection title={t('qam.syncTitle')}>
        <PanelSectionRow>
          <div style={{ fontSize: '12px', opacity: 0.8, color: sync.error ? '#ff8a8a' : undefined }}>
            {!sync.connected
              ? t('qam.syncOff')
              : sync.error
                ? `${t('qam.syncError')}: ${errorText(sync.error)}`
                : t('qam.syncOk', { when: formatWhen(sync.last_sync) })}
          </div>
        </PanelSectionRow>
        <PanelSectionRow>
          {sync.connected ? (
            <ButtonItem
              layout="below"
              disabled={syncing}
              onClick={() => {
                setSyncing(true);
                syncNow()
                  .then((r) => {
                    if (!r.ok) toaster.toast({ title: PLUGIN_NAME, body: errorText(r.error || 'github') });
                  })
                  .catch(() => toaster.toast({ title: PLUGIN_NAME, body: errorText('internal') }))
                  .finally(() => setSyncing(false));
              }}
            >
              {syncing ? t('sync.syncing') : t('qam.syncNow')}
            </ButtonItem>
          ) : (
            <ButtonItem layout="below" onClick={() => go('settings')}>
              {t('qam.syncSetup')}
            </ButtonItem>
          )}
        </PanelSectionRow>
      </PanelSection>
    </>
  );
}

export default definePlugin(() => {
  routerHook.addRoute(ROUTE, TrackerPage);
  initLanguage().catch(() => {});
  refreshMeta().catch(() => {});

  return {
    name: PLUGIN_NAME,
    content: <QuickPanel />,
    icon: <FaCarSide />,
    onDismount() {
      routerHook.removeRoute(ROUTE);
    },
  };
});
