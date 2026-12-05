import { DialogButton, Focusable, ModalRoot, TextField } from '@decky/ui';
import { FC, ReactNode, useState } from 'react';
import { FaCheck, FaPlus, FaTag } from 'react-icons/fa';

import { CarRow, setOwned, setTags } from './backend';
import { colTitle, seasonName, t } from './i18n';

// The modal renders outside the page, so it carries its own styles.
const MODAL_CSS = `
.fct-modal .fct-badge { font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 5px;
  margin-left: 8px; background: #ffc857; color: #1b1b1b; vertical-align: middle; }
.fct-modal .fct-own { height: 48px; font-size: 16px; }
.fct-modal .fct-own.on { background: #5ad17a !important; color: #10331c !important; }
.fct-modal .fct-chip { width: auto !important; min-width: 0 !important; padding: 0 14px !important;
  height: 36px; font-size: 14px; }
.fct-modal .fct-chip.on { background: #4f8cff !important; color: #fff !important; }
.fct-modal .fct-details { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 16px;
  padding: 10px 12px; margin: 0 0 14px; border-radius: 8px; background: #ffffff0d; }
.fct-modal .fct-dl { font-size: 11px; opacity: .65; }
.fct-modal .fct-dv { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.fct-modal .fct-cls { display: inline-block; min-width: 26px; text-align: center; border-radius: 5px;
  padding: 0 6px; font-weight: 700; color: #111; margin-right: 6px; }
.fct-modal .fct-addtag { width: auto !important; min-width: 0 !important; flex: none;
  padding: 0 16px !important; height: 40px; }
`;

const CLASS_COLORS: Record<string, string> = {
  D: '#4fc3f7', C: '#ffd54f', B: '#ffa04d', A: '#ff6b6b', S1: '#c77dff', S2: '#6e8bff', R: '#e8e8e8',
};

// Pressing a car opens this instead of toggling it, so a stray touch while
// scrolling never marks a car. X on a controller still toggles directly.
export const CarModal: FC<{
  game: string;
  car: CarRow;
  headers: string[];
  allTags: string[];
  onChanged: () => void;
  closeModal?: () => void;
}> = ({ game, car, headers, allTags, onChanged, closeModal }) => {
  const [owned, setOwnedState] = useState(car.owned);
  const [tags, setTagList] = useState<string[]>(car.tags);
  const [known, setKnown] = useState<string[]>(allTags);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const toggleOwned = () => {
    const next = !owned;
    setOwnedState(next);
    setBusy(true);
    setOwned(game, [car.id], next)
      .then(onChanged)
      .catch(() => setOwnedState(!next))
      .finally(() => setBusy(false));
  };

  const changeTag = (tag: string, add: boolean) => {
    const before = tags;
    const next = add ? [...new Set([...tags, tag])] : tags.filter((x) => x !== tag);
    setTagList(next);
    if (add && !known.includes(tag)) setKnown([...known, tag].sort((a, b) => a.localeCompare(b)));
    setTags(game, [car.id], add ? [tag] : [], add ? [] : [tag])
      .then(onChanged)
      .catch(() => setTagList(before));
  };

  const addDraft = () => {
    const tag = draft.trim();
    if (!tag) return;
    setDraft('');
    changeTag(tag, true);
  };

  // every column of the desktop table, except the name (the title) and the tags (below)
  const details: { label: string; value: ReactNode }[] = headers
    .filter((h) => h !== 'Car Name')
    .map((h) => ({
      label: colTitle(h),
      value:
        h === 'Car Class' ? (
          <>
            <span className="fct-cls" style={{ background: CLASS_COLORS[car.cls] ?? '#888' }}>
              {car.cls || '?'}
            </span>
            {car.pi ?? ''}
          </>
        ) : (
          car.cols?.[h] || '-'
        ),
    }));
  if (car.added) {
    details.push({
      label: colTitle('added'),
      value: car.addedTitle ? `${seasonName(car.added)} · ${car.addedTitle}` : seasonName(car.added),
    });
  }
  return (
    <ModalRoot closeModal={closeModal} onCancel={closeModal}>
      <div className="fct-modal">
        <style>{MODAL_CSS}</style>
        <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '4px' }}>
          {car.name}
          {car.new && <span className="fct-badge new">{t('badge.new')}</span>}
        </div>
        <div className="fct-details">
          {details.map((d) => (
            <div key={d.label}>
              <div className="fct-dl">{d.label}</div>
              <div className="fct-dv">{d.value}</div>
            </div>
          ))}
        </div>
        <Focusable style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <DialogButton
            className={`fct-own${owned ? ' on' : ''}`}
            disabled={busy}
            onClick={toggleOwned}
          >
            <FaCheck style={{ marginRight: '8px' }} />
            {owned ? t('car.owned') : t('car.markOwned')}
          </DialogButton>
          <div style={{ fontSize: '13px', opacity: 0.8, margin: '6px 0 0' }}>
            <FaTag style={{ marginRight: '6px' }} />
            {t('tags.title')}
          </div>
          {known.length > 0 && (
            <Focusable style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }} flow-children="horizontal">
              {known.map((tag) => {
                const on = tags.includes(tag);
                return (
                  <DialogButton key={tag} className={`fct-chip${on ? ' on' : ''}`} onClick={() => changeTag(tag, !on)}>
                    {on ? '✓ ' : ''}
                    {tag}
                  </DialogButton>
                );
              })}
            </Focusable>
          )}
          <Focusable style={{ display: 'flex', gap: '8px', alignItems: 'center' }} flow-children="horizontal">
            <div style={{ flex: 1 }}>
              <TextField
                value={draft}
                placeholder={t('tags.new')}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e: any) => {
                  if (e.key === 'Enter') addDraft();
                }}
              />
            </div>
            <DialogButton className="fct-addtag" disabled={!draft.trim()} onClick={addDraft}>
              <FaPlus style={{ marginRight: '6px' }} />
              {t('tags.add')}
            </DialogButton>
          </Focusable>
          <DialogButton onClick={closeModal} style={{ marginTop: '6px' }}>
            {t('close')}
          </DialogButton>
        </Focusable>
      </div>
    </ModalRoot>
  );
};
