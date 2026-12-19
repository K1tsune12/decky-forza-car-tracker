// UI strings in English, Brazilian Portuguese and Spanish. The language follows
// Steam's by default and can be overridden in Settings (kept in localStorage).
// Car data (types, countries, collections) stays as the game lists it.

import { useEffect, useReducer } from 'react';

export type Lang = 'en' | 'pt' | 'es';
export type LangSetting = 'auto' | Lang;

const SETTING_KEY = 'forza-car-tracker:lang';

const en = {
  'qam.open': 'Open the list',
  'qam.newest': 'New cars of {season}',
  'qam.missing': 'What I still need',
  'qam.syncTitle': 'Sync',
  'qam.syncNow': 'Sync now',
  'qam.syncSetup': 'Set up sync',
  'qam.syncOff': 'Sync is off',
  'qam.syncOk': 'Synced {when}',
  'qam.syncError': 'Sync failed',
  'tab.settings': 'Settings',
  'progress': '{owned} / {total} owned',
  'latest': '★ {season}: {owned} / {total}',
  'search': 'Search: ferrari, make:porsche, class:A-S1, added:new',
  'show.all': 'All',
  'show.missing': 'Missing',
  'show.owned': 'Owned',
  'new': '★ New',
  'col.owned': 'Have',
  'col.Make': 'Make',
  'col.Car Name': 'Car Name',
  'col.Car Type': 'Type',
  'col.Car Class': 'Class',
  'col.Country': 'Country',
  'col.Collection': 'Collection',
  'col.Add-Ons': 'Extras',
  'col.added': 'Series',
  'col.tags': 'Tags',
  'sort.hint': 'Tap a column title to sort',
  'cols.button': 'Columns',
  'cols.hint': 'Show these columns (the car window always shows everything):',
  'showing': 'Showing {shown} of {count}',
  'more': 'Show more',
  'none': 'No cars match.',
  'loading': 'Loading…',
  'filters': 'Filters',
  'f.any': 'Any',
  'f.make': 'Make',
  'f.type': 'Type',
  'f.classFrom': 'Class from',
  'f.classTo': 'Class to',
  'f.country': 'Country',
  'f.collection': 'Collection',
  'f.addon': 'Extras',
  'f.yearFrom': 'Year from',
  'f.yearTo': 'Year to',
  'f.added': 'Series',
  'f.postLaunch': 'Any series after launch',
  'f.tag': 'Tag',
  'f.tagAny': 'Any tag',
  'f.tagNone': 'No tag',
  'f.clear': 'Clear filters',
  'car.markOwned': 'I have this car',
  'car.owned': 'Owned (press to unmark)',
  'car.toggle': 'Mark / unmark',
  'car.details': 'Details and tags',
  'tags.title': 'Tags',
  'tags.new': 'New tag',
  'tags.add': 'Add',
  'close': 'Close',
  'load.error': 'Could not load the list.',
  'meta.error': 'The plugin did not answer. Try again, or reload it in Decky.',
  'retry': 'Try again',
  'badge.new': 'NEW',
  'season.launch': 'Launch',
  'season.n': 'Series {n}',
  'set.language': 'Language',
  'set.langAuto': 'Same as Steam',
  'sync.title': 'Cloud sync (GitHub Gist)',
  'sync.desc':
    'Keeps owned cars and tags the same here, in the Forza Car Tracker desktop app and on other devices, through a secret gist on your GitHub account.',
  'sync.connected': 'Connected as @{login}',
  'sync.last': 'Last sync: {when}',
  'sync.never': 'never',
  'sync.auto': 'Syncs by itself a few seconds after each change and every 5 minutes.',
  'sync.now': 'Sync now',
  'sync.syncing': 'Syncing…',
  'sync.disconnect': 'Disconnect',
  'sync.fromPc': 'Copy from the desktop app',
  'sync.fromPcDesc':
    'Easiest: on the PC, set up the sync and turn on Web access. Here, find the PC; there, click Settings, Cloud sync, Pair a device, and type the code it shows.',
  'sync.find': 'Find the PC on the network',
  'sync.finding': 'Looking…',
  'sync.notFound': 'No PC found. Check that the desktop app is open with Web access on, on the same network.',
  'sync.code': 'Pairing code from the PC (6 digits)',
  'sync.pair': 'Pair with {host}',
  'sync.token': 'Or type a GitHub token',
  'sync.tokenDesc': 'A token with only the gist permission (github.com/settings/tokens).',
  'sync.tokenField': 'GitHub token',
  'sync.connect': 'Connect',
  'sync.connecting': 'Connecting…',
  'sync.done': 'Sync is on',
  'err.auth': 'GitHub refused the token. Check that it has the gist permission.',
  'err.network': 'Could not reach GitHub. Check the internet connection.',
  'err.github': 'GitHub returned an error. Try again in a moment.',
  'err.format': 'The sync file is damaged or was made by a newer version.',
  'err.code': 'Wrong code. Check the pairing code in the desktop app (Settings, Cloud sync).',
  'err.nopair': 'No pairing code is active on the PC. In the desktop app: Settings, Cloud sync, Pair a device.',
  'err.internal': 'Sync hit an unexpected error. It will try again by itself.',
  'err.locked': 'Too many wrong codes. Wait a minute and try again.',
  'err.nosync': 'Cloud sync is not set up in the desktop app yet (Settings, Cloud sync).',
  'err.desktop': 'Could not talk to the desktop app.',
};

type Key = keyof typeof en;

const pt: Partial<Record<Key, string>> = {
  'qam.open': 'Abrir a lista',
  'qam.newest': 'Carros novos da {season}',
  'qam.missing': 'O que ainda falta',
  'qam.syncTitle': 'Sincronização',
  'qam.syncNow': 'Sincronizar agora',
  'qam.syncSetup': 'Configurar sincronização',
  'qam.syncOff': 'Sincronização desligada',
  'qam.syncOk': 'Sincronizado {when}',
  'qam.syncError': 'A sincronização falhou',
  'tab.settings': 'Configurações',
  'progress': '{owned} / {total} na garagem',
  'latest': '★ {season}: {owned} / {total}',
  'search': 'Buscar: ferrari, marca:porsche, classe:A-S1, serie:novo',
  'show.all': 'Todos',
  'show.missing': 'Faltando',
  'show.owned': 'Tenho',
  'new': '★ Novos',
  'col.owned': 'Tenho',
  'col.Make': 'Marca',
  'col.Car Name': 'Carro',
  'col.Car Type': 'Tipo',
  'col.Car Class': 'Classe',
  'col.Country': 'País',
  'col.Collection': 'Coleção',
  'col.Add-Ons': 'Extras',
  'col.added': 'Série',
  'col.tags': 'Tags',
  'sort.hint': 'Toque no título de uma coluna para ordenar',
  'cols.button': 'Colunas',
  'cols.hint': 'Mostrar estas colunas (a janela do carro sempre mostra tudo):',
  'showing': 'Mostrando {shown} de {count}',
  'more': 'Mostrar mais',
  'none': 'Nenhum carro encontrado.',
  'loading': 'Carregando…',
  'filters': 'Filtros',
  'f.any': 'Qualquer',
  'f.make': 'Marca',
  'f.type': 'Tipo',
  'f.classFrom': 'Classe de',
  'f.classTo': 'Classe até',
  'f.country': 'País',
  'f.collection': 'Coleção',
  'f.addon': 'Extras',
  'f.yearFrom': 'Ano de',
  'f.yearTo': 'Ano até',
  'f.added': 'Série',
  'f.postLaunch': 'Qualquer série após o lançamento',
  'f.tag': 'Tag',
  'f.tagAny': 'Com alguma tag',
  'f.tagNone': 'Sem tag',
  'f.clear': 'Limpar filtros',
  'car.markOwned': 'Tenho este carro',
  'car.owned': 'Na garagem (toque para desmarcar)',
  'car.toggle': 'Marcar / desmarcar',
  'car.details': 'Detalhes e tags',
  'tags.title': 'Tags',
  'tags.new': 'Nova tag',
  'tags.add': 'Adicionar',
  'close': 'Fechar',
  'load.error': 'Não foi possível carregar a lista.',
  'meta.error': 'O plugin não respondeu. Tente de novo ou recarregue ele no Decky.',
  'retry': 'Tentar de novo',
  'badge.new': 'NOVO',
  'season.launch': 'Lançamento',
  'season.n': 'Série {n}',
  'set.language': 'Idioma',
  'set.langAuto': 'Igual ao Steam',
  'sync.title': 'Sincronização na nuvem (GitHub Gist)',
  'sync.desc':
    'Mantém os carros marcados e as tags iguais aqui, no app Forza Car Tracker do PC e em outros aparelhos, usando um gist secreto na sua conta do GitHub.',
  'sync.connected': 'Conectado como @{login}',
  'sync.last': 'Última sincronização: {when}',
  'sync.never': 'nunca',
  'sync.auto': 'Sincroniza sozinho alguns segundos depois de cada mudança e a cada 5 minutos.',
  'sync.now': 'Sincronizar agora',
  'sync.syncing': 'Sincronizando…',
  'sync.disconnect': 'Desconectar',
  'sync.fromPc': 'Copiar do app do PC',
  'sync.fromPcDesc':
    'O jeito mais fácil: no PC, configure a sincronização e ligue o Acesso web. Aqui, procure o PC; lá, clique em Configurações, Sincronização na nuvem, Parear aparelho, e digite o código que aparecer.',
  'sync.find': 'Procurar o PC na rede',
  'sync.finding': 'Procurando…',
  'sync.notFound': 'Nenhum PC encontrado. Confira se o app do PC está aberto com o Acesso web ligado, na mesma rede.',
  'sync.code': 'Código de pareamento do PC (6 dígitos)',
  'sync.pair': 'Parear com {host}',
  'sync.token': 'Ou digite um token do GitHub',
  'sync.tokenDesc': 'Um token só com a permissão gist (github.com/settings/tokens).',
  'sync.tokenField': 'Token do GitHub',
  'sync.connect': 'Conectar',
  'sync.connecting': 'Conectando…',
  'sync.done': 'Sincronização ligada',
  'err.auth': 'O GitHub recusou o token. Confira se ele tem a permissão gist.',
  'err.network': 'Não foi possível falar com o GitHub. Confira a internet.',
  'err.github': 'O GitHub respondeu com erro. Tente de novo daqui a pouco.',
  'err.format': 'O arquivo de sincronização está corrompido ou é de uma versão mais nova.',
  'err.code': 'Código errado. Confira o código de pareamento no app do PC (Configurações, Sincronização na nuvem).',
  'err.nopair': 'Não há código de pareamento ativo no PC. No app do PC: Configurações, Sincronização na nuvem, Parear aparelho.',
  'err.internal': 'A sincronização teve um erro inesperado. Ela tenta de novo sozinha.',
  'err.locked': 'Muitos códigos errados. Espere um minuto e tente de novo.',
  'err.nosync': 'A sincronização ainda não foi configurada no app do PC (Configurações, Sincronização).',
  'err.desktop': 'Não foi possível falar com o app do PC.',
};

const es: Partial<Record<Key, string>> = {
  'qam.open': 'Abrir la lista',
  'qam.newest': 'Coches nuevos de la {season}',
  'qam.missing': 'Lo que me falta',
  'qam.syncTitle': 'Sincronización',
  'qam.syncNow': 'Sincronizar ahora',
  'qam.syncSetup': 'Configurar sincronización',
  'qam.syncOff': 'Sincronización desactivada',
  'qam.syncOk': 'Sincronizado {when}',
  'qam.syncError': 'La sincronización falló',
  'tab.settings': 'Configuración',
  'progress': '{owned} / {total} en el garaje',
  'search': 'Buscar: ferrari, marca:porsche, clase:A-S1, serie:nuevo',
  'show.all': 'Todos',
  'show.missing': 'Faltan',
  'show.owned': 'Tengo',
  'new': '★ Nuevos',
  'col.owned': 'Tengo',
  'col.Make': 'Marca',
  'col.Car Name': 'Coche',
  'col.Car Type': 'Tipo',
  'col.Car Class': 'Clase',
  'col.Country': 'País',
  'col.Collection': 'Colección',
  'col.Add-Ons': 'Extras',
  'col.added': 'Serie',
  'col.tags': 'Etiquetas',
  'sort.hint': 'Toca el título de una columna para ordenar',
  'cols.button': 'Columnas',
  'cols.hint': 'Mostrar estas columnas (la ventana del coche siempre muestra todo):',
  'showing': 'Mostrando {shown} de {count}',
  'more': 'Mostrar más',
  'none': 'Ningún coche coincide.',
  'loading': 'Cargando…',
  'filters': 'Filtros',
  'f.any': 'Cualquiera',
  'f.make': 'Marca',
  'f.type': 'Tipo',
  'f.classFrom': 'Clase desde',
  'f.classTo': 'Clase hasta',
  'f.country': 'País',
  'f.collection': 'Colección',
  'f.addon': 'Extras',
  'f.yearFrom': 'Año desde',
  'f.yearTo': 'Año hasta',
  'f.added': 'Serie',
  'f.postLaunch': 'Cualquier serie tras el lanzamiento',
  'f.tag': 'Etiqueta',
  'f.tagAny': 'Con alguna etiqueta',
  'f.tagNone': 'Sin etiqueta',
  'f.clear': 'Borrar filtros',
  'car.markOwned': 'Tengo este coche',
  'car.owned': 'En el garaje (toca para desmarcar)',
  'car.toggle': 'Marcar / desmarcar',
  'car.details': 'Detalles y etiquetas',
  'tags.title': 'Etiquetas',
  'tags.new': 'Nueva etiqueta',
  'tags.add': 'Añadir',
  'close': 'Cerrar',
  'load.error': 'No se pudo cargar la lista.',
  'meta.error': 'El plugin no respondió. Inténtalo de nuevo o recárgalo en Decky.',
  'retry': 'Reintentar',
  'badge.new': 'NUEVO',
  'season.launch': 'Lanzamiento',
  'season.n': 'Serie {n}',
  'set.language': 'Idioma',
  'set.langAuto': 'Igual que Steam',
  'sync.title': 'Sincronización en la nube (GitHub Gist)',
  'sync.desc':
    'Mantiene los coches marcados y las etiquetas iguales aquí, en la app Forza Car Tracker del PC y en otros dispositivos, con un gist secreto en tu cuenta de GitHub.',
  'sync.connected': 'Conectado como @{login}',
  'sync.last': 'Última sincronización: {when}',
  'sync.never': 'nunca',
  'sync.auto': 'Se sincroniza solo unos segundos después de cada cambio y cada 5 minutos.',
  'sync.now': 'Sincronizar ahora',
  'sync.syncing': 'Sincronizando…',
  'sync.disconnect': 'Desconectar',
  'sync.fromPc': 'Copiar desde la app del PC',
  'sync.fromPcDesc':
    'Lo más fácil: en el PC, configura la sincronización y activa el Acceso web. Aquí, busca el PC; allí, pulsa Configuración, Sincronización en la nube, Emparejar dispositivo, y escribe el código que aparezca.',
  'sync.find': 'Buscar el PC en la red',
  'sync.finding': 'Buscando…',
  'sync.notFound': 'No se encontró ningún PC. Comprueba que la app del PC esté abierta con el Acceso web activo, en la misma red.',
  'sync.code': 'Código de emparejamiento del PC (6 dígitos)',
  'sync.pair': 'Emparejar con {host}',
  'sync.token': 'O escribe un token de GitHub',
  'sync.tokenDesc': 'Un token solo con el permiso gist (github.com/settings/tokens).',
  'sync.tokenField': 'Token de GitHub',
  'sync.connect': 'Conectar',
  'sync.connecting': 'Conectando…',
  'sync.done': 'Sincronización activada',
  'err.auth': 'GitHub rechazó el token. Comprueba que tenga el permiso gist.',
  'err.network': 'No se pudo contactar con GitHub. Revisa la conexión a internet.',
  'err.github': 'GitHub devolvió un error. Inténtalo de nuevo en un momento.',
  'err.format': 'El archivo de sincronización está dañado o es de una versión más nueva.',
  'err.code': 'Código incorrecto. Revisa el código de emparejamiento en la app del PC (Configuración, Sincronización en la nube).',
  'err.nopair': 'No hay un código de emparejamiento activo en el PC. En la app del PC: Configuración, Sincronización en la nube, Emparejar dispositivo.',
  'err.internal': 'La sincronización tuvo un error inesperado. Lo volverá a intentar sola.',
  'err.locked': 'Demasiados códigos incorrectos. Espera un minuto e inténtalo de nuevo.',
  'err.nosync': 'La sincronización aún no está configurada en la app del PC (Configuración, Sincronización).',
  'err.desktop': 'No se pudo hablar con la app del PC.',
};

const TABLES: Record<Lang, Partial<Record<Key, string>>> = { en, pt, es };

let current: Lang = 'en';
const listeners = new Set<() => void>();

export function t(key: Key, vars?: Record<string, string | number>): string {
  let text = TABLES[current][key] ?? en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  return text;
}

/** A table column title ('Make', 'added', ...); unknown columns keep their name. */
export function colTitle(col: string): string {
  const key = `col.${col}` as Key;
  return key in en ? t(key) : col;
}

export function errorText(kind: string): string {
  const key = `err.${kind}` as Key;
  return key in en ? t(key) : kind;
}

/** 'Launch' / 'Series 9' in the current language. */
export function seasonName(name: string): string {
  if (name === 'Launch') return t('season.launch');
  const m = /^Series (\d+)$/.exec(name || '');
  return m ? t('season.n', { n: m[1] }) : name || '';
}

export function getLangSetting(): LangSetting {
  try {
    const v = localStorage.getItem(SETTING_KEY);
    return v === 'en' || v === 'pt' || v === 'es' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

async function steamLanguage(): Promise<Lang> {
  try {
    const lang: string = await (window as any).SteamClient.Settings.GetCurrentLanguage();
    if (lang === 'brazilian' || lang === 'portuguese') return 'pt';
    if (lang === 'spanish' || lang === 'latam') return 'es';
  } catch {
    // fall through to English
  }
  return 'en';
}

async function apply(setting: LangSetting): Promise<void> {
  current = setting === 'auto' ? await steamLanguage() : setting;
  listeners.forEach((l) => l());
}

export function initLanguage(): Promise<void> {
  return apply(getLangSetting());
}

export function setLangSetting(setting: LangSetting): Promise<void> {
  try {
    if (setting === 'auto') localStorage.removeItem(SETTING_KEY);
    else localStorage.setItem(SETTING_KEY, setting);
  } catch {
    // the choice still applies for this session
  }
  return apply(setting);
}

export const getLang = (): Lang => current;

/** Re-render the calling component when the language changes. */
export function useLanguage(): Lang {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(rerender);
    return () => {
      listeners.delete(rerender);
    };
  }, []);
  return current;
}

export function formatWhen(ts: number): string {
  if (!ts) return t('sync.never');
  const locale = current === 'pt' ? 'pt-BR' : current === 'es' ? 'es' : 'en';
  return new Date(ts * 1000).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });
}
