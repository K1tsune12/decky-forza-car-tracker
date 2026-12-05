import { DialogButton, Dropdown, Focusable } from '@decky/ui';
import { FC } from 'react';

import { GameMeta } from './backend';
import { seasonName, t } from './i18n';

// Structured filters, the same ones as the desktop app's advanced panel.
// Every value is a string; 'All' (or missing) means no filter.
export type Adv = Record<string, string>;

export const ADV_KEYS = [
  'Make', 'Car Type', 'class_from', 'class_to', 'Country', 'Collection', 'Add-Ons',
  'year_from', 'year_to', 'added', 'tag',
] as const;

export function activeFilters(adv: Adv): number {
  return ADV_KEYS.filter((k) => adv[k] && adv[k] !== 'All').length;
}

const ALL = 'All';

const Pick: FC<{
  label: string;
  value: string;
  options: { data: string; label: string }[];
  onChange: (v: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div className="fct-filter">
    <div className="fct-filter-label">{label}</div>
    <Dropdown
      rgOptions={options}
      selectedOption={options.some((o) => o.data === value) ? value : ALL}
      onChange={(o) => onChange(o.data as string)}
      strDefaultLabel={t('f.any')}
    />
  </div>
);

export const FiltersPanel: FC<{ game: GameMeta; adv: Adv; setAdv: (a: Adv) => void }> = ({ game, adv, setAdv }) => {
  const f = game.filters;
  const any = { data: ALL, label: t('f.any') };
  const list = (values: string[], label?: (v: string) => string) => [
    any,
    ...values.map((v) => ({ data: v, label: label ? label(v) : v })),
  ];
  const set = (key: string) => (v: string) => setAdv({ ...adv, [key]: v });
  const years = f.years.map(String);
  const cell = (key: string, label: string, values: string[], fmt?: (v: string) => string) =>
    values.length > 0 && <Pick key={key} label={label} value={adv[key] || ALL} options={list(values, fmt)} onChange={set(key)} />;

  return (
    <Focusable className="fct-filters" flow-children="grid">
      {cell('Make', t('f.make'), f.makes)}
      {cell('Car Type', t('f.type'), f.types)}
      {cell('class_from', t('f.classFrom'), f.classes)}
      {cell('class_to', t('f.classTo'), f.classes)}
      {cell('Country', t('f.country'), f.countries)}
      {cell('Collection', t('f.collection'), f.collections)}
      {cell('Add-Ons', t('f.addon'), f.addons)}
      {cell('year_from', t('f.yearFrom'), years)}
      {cell('year_to', t('f.yearTo'), years)}
      {game.seasons.length > 0 && (
        <Pick
          label={t('f.added')}
          value={adv.added || ALL}
          options={[
            any,
            { data: '__latest__', label: `${t('new')} (${seasonName(game.latest)})` },
            { data: '__post__', label: t('f.postLaunch') },
            ...game.seasons.map((s) => ({ data: s, label: seasonName(s) })),
          ]}
          onChange={set('added')}
        />
      )}
      <Pick
        label={t('f.tag')}
        value={adv.tag || ALL}
        options={[
          any,
          { data: '__any__', label: t('f.tagAny') },
          { data: '__none__', label: t('f.tagNone') },
          ...game.tags.map((x) => ({ data: x, label: x })),
        ]}
        onChange={set('tag')}
      />
      <div className="fct-filter">
        <div className="fct-filter-label">&nbsp;</div>
        <DialogButton disabled={activeFilters(adv) === 0} onClick={() => setAdv({})}>
          {t('f.clear')}
        </DialogButton>
      </div>
    </Focusable>
  );
};
