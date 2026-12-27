export interface ModelInfo {
  file: string;
  name: string;
  langs: string[];
  mb: number;
}

export const MODELS: ModelInfo[] = [
  { file: 'en-ru-uk.tzf', name: 'English, Russian, Ukrainian', langs: ['en', 'ru', 'uk'], mb: 33.4 },
  { file: 'en-es-it-pt.tzf', name: 'Spanish, Italian, Portuguese', langs: ['es', 'it', 'pt'], mb: 32.2 },
  { file: 'uz.tzf', name: 'Uzbek', langs: ['uz-Latn', 'uz-Latin-Russian', 'uz-Cyrl'], mb: 34.2 },
  { file: 'fa.tzf', name: 'Persian', langs: ['fa'], mb: 35.8 },
  { file: 'en-km.tzf', name: 'Khmer', langs: ['km'], mb: 30.1 },
  {
    file: 'ar.tzf',
    name: 'Arabic (standard + 11 dialects)',
    langs: ['ar', 'ar-EG', 'ar-Levantine', 'ar-Gulf', 'ar-IQ', 'ar-MA', 'ar-DZ', 'ar-TN', 'ar-LY', 'ar-SD', 'ar-YE', 'ar-MR'],
    mb: 31.3,
  },
  { file: 'id-ms.tzf', name: 'Indonesian, Malay', langs: ['id', 'ms'], mb: 31.3 },
  { file: 'fr-de.tzf', name: 'French, German', langs: ['fr', 'de'], mb: 32.3 },
  { file: 'zh.tzf', name: 'Chinese (Simplified, Traditional)', langs: ['zh-Hans', 'zh-Hant'], mb: 37.2 },
  { file: 'tr-az.tzf', name: 'Turkish, Azerbaijani', langs: ['tr', 'az'], mb: 31.3 },
  { file: 'hi-mr-ur.tzf', name: 'Hindi, Marathi, Urdu', langs: ['hi', 'hi-Deva', 'mr', 'mr-Deva', 'ur'], mb: 31.8 },
  { file: 'pl-cs-sk.tzf', name: 'Polish, Czech, Slovak', langs: ['pl', 'cs', 'sk'], mb: 31.8 },
  {
    file: 'bg-sr-hr-bs-sl-mk.tzf',
    name: 'Bulgarian, Serbian, Croatian, Bosnian, Slovenian, Macedonian',
    langs: ['bg', 'sr', 'sr_latn', 'hr', 'bs', 'sl', 'mk'],
    mb: 35.8,
  },
  { file: 'ko.tzf', name: 'Korean', langs: ['ko'], mb: 36.0 },
  { file: 'vi.tzf', name: 'Vietnamese', langs: ['vi'], mb: 35.1 },
  {
    file: 'nl-sv-no-da-is-af.tzf',
    name: 'Dutch, Swedish, Norwegian, Danish, Icelandic, Afrikaans',
    langs: ['nl', 'sv', 'no-Bokmål', 'no-Nynorsk', 'da', 'is', 'af'],
    mb: 36.5,
  },
  { file: 'ja.tzf', name: 'Japanese (Standard, Hiragana, Katakana)', langs: ['ja', 'ja-Hira', 'ja-Kana'], mb: 37.0 },
  { file: 'he.tzf', name: 'Hebrew', langs: ['he'], mb: 36.1 },
  { file: 'kk-ky.tzf', name: 'Kazakh, Kyrgyz', langs: ['kk', 'ky'], mb: 36.0 },
  { file: 'th-lo.tzf', name: 'Thai, Lao', langs: ['th', 'lo'], mb: 35.1 },
  { file: 'my.tzf', name: 'Burmese', langs: ['my'], mb: 34.2 },
  {
    file: 'gu-bn-pa-si-or-as.tzf',
    name: 'Gujarati, Bengali, Punjabi, Sinhala, Odia, Assamese',
    langs: ['gu', 'bn', 'pa', 'si', 'or', 'as'],
    mb: 36.5,
  },
  { file: 'ta-te-kn-ml.tzf', name: 'Tamil, Telugu, Kannada, Malayalam', langs: ['ta', 'te', 'kn', 'ml'], mb: 37.0 },
  { file: 'hu-fi-et.tzf', name: 'Hungarian, Finnish, Estonian', langs: ['hu', 'fi', 'et'], mb: 36.2 },
  { file: 'ro-sq.tzf', name: 'Romanian, Albanian', langs: ['ro', 'sq'], mb: 35.1 },
  { file: 'el.tzf', name: 'Greek', langs: ['el'], mb: 34.2 },
  { file: 'ka-hy.tzf', name: 'Georgian, Armenian', langs: ['ka', 'hy'], mb: 35.1 },
  { file: 'yue.tzf', name: 'Cantonese', langs: ['yue'], mb: 37.9 },
  { file: 'lt-lv.tzf', name: 'Lithuanian, Latvian', langs: ['lt', 'lv'], mb: 35.1 },
  { file: 'ku.tzf', name: 'Kurdish (Kurmanji, Sorani)', langs: ['ku-Kurmanji', 'ku-Sorani'], mb: 35.1 },
  { file: 'tt-ba.tzf', name: 'Tatar, Bashkir', langs: ['tt', 'ba'], mb: 36.0 },
  { file: 'mn.tzf', name: 'Mongolian', langs: ['mn'], mb: 35.0 },
  { file: 'tg.tzf', name: 'Tajik', langs: ['tg'], mb: 35.0 },
  { file: 'tk.tzf', name: 'Turkmen', langs: ['tk'], mb: 35.0 },
  { file: 'am.tzf', name: 'Amharic', langs: ['am'], mb: 35.0 },
  { file: 'be.tzf', name: 'Belarusian', langs: ['be'], mb: 35.1 },
  { file: 'bn.tzf', name: 'Bengali', langs: ['bn'], mb: 34.2 },
];

const idx = (file: string) => MODELS.findIndex((m) => m.file === file);

export const MODEL_OF: Record<string, number> = {
  en: 0, ru: 0, uk: 0,
  es: 1, it: 1, pt: 1,
  uz: 2, fa: 3, km: 4,
  id: idx('id-ms.tzf'), ms: idx('id-ms.tzf'),
  fr: idx('fr-de.tzf'), de: idx('fr-de.tzf'),
  zh: idx('zh.tzf'),
  tr: idx('tr-az.tzf'), az: idx('tr-az.tzf'),
  hi: idx('hi-mr-ur.tzf'), mr: idx('hi-mr-ur.tzf'), ur: idx('hi-mr-ur.tzf'),
  pl: idx('pl-cs-sk.tzf'), cs: idx('pl-cs-sk.tzf'), sk: idx('pl-cs-sk.tzf'),
  bg: idx('bg-sr-hr-bs-sl-mk.tzf'), sr: idx('bg-sr-hr-bs-sl-mk.tzf'), hr: idx('bg-sr-hr-bs-sl-mk.tzf'),
  bs: idx('bg-sr-hr-bs-sl-mk.tzf'), sl: idx('bg-sr-hr-bs-sl-mk.tzf'), mk: idx('bg-sr-hr-bs-sl-mk.tzf'),
  ko: idx('ko.tzf'), vi: idx('vi.tzf'),
  nl: idx('nl-sv-no-da-is-af.tzf'), sv: idx('nl-sv-no-da-is-af.tzf'),
  no: idx('nl-sv-no-da-is-af.tzf'), nn: idx('nl-sv-no-da-is-af.tzf'),
  da: idx('nl-sv-no-da-is-af.tzf'), is: idx('nl-sv-no-da-is-af.tzf'), af: idx('nl-sv-no-da-is-af.tzf'),
  ja: idx('ja.tzf'), he: idx('he.tzf'),
  kk: idx('kk-ky.tzf'), ky: idx('kk-ky.tzf'),
  gu: idx('gu-bn-pa-si-or-as.tzf'), bn: idx('gu-bn-pa-si-or-as.tzf'),
  pa: idx('gu-bn-pa-si-or-as.tzf'), si: idx('gu-bn-pa-si-or-as.tzf'),
  or: idx('gu-bn-pa-si-or-as.tzf'), as: idx('gu-bn-pa-si-or-as.tzf'),
  ta: idx('ta-te-kn-ml.tzf'), te: idx('ta-te-kn-ml.tzf'),
  kn: idx('ta-te-kn-ml.tzf'), ml: idx('ta-te-kn-ml.tzf'),
  hu: idx('hu-fi-et.tzf'), fi: idx('hu-fi-et.tzf'), et: idx('hu-fi-et.tzf'),
  ro: idx('ro-sq.tzf'), sq: idx('ro-sq.tzf'),
  el: idx('el.tzf'),
  ka: idx('ka-hy.tzf'), hy: idx('ka-hy.tzf'),
  lt: idx('lt-lv.tzf'), lv: idx('lt-lv.tzf'),
  kmr: idx('ku.tzf'), ckb: idx('ku.tzf'), ku: idx('ku.tzf'),
  tt: idx('tt-ba.tzf'), ba: idx('tt-ba.tzf'),
  mn: idx('mn.tzf'), tg: idx('tg.tzf'), tk: idx('tk.tzf'),
};

export const NAMES: Record<string, string> = {
  en: 'English', ru: 'Русский', uk: 'Українська', es: 'Español', it: 'Italiano', pt: 'Português',
  uz: 'Oʻzbekcha', fa: 'فارسی', km: 'ខ្មែរ', ar: 'العربية', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu',
  fr: 'Français', de: 'Deutsch', zh: '中文', tr: 'Türkçe', az: 'Azərbaycan dili',
  hi: 'हिन्दी', mr: 'मराठी', ur: 'اردو', pl: 'Polski', cs: 'Čeština', sk: 'Slovenčina',
  bg: 'Български', sr: 'Српски', sr_latn: 'Srpski (Latinica)', hr: 'Hrvatski', bs: 'Bosanski',
  sl: 'Slovenščina', mk: 'Македонски', gu: 'ગુજરાતી', bn: 'বাংলা', pa: 'ਪੰਜਾਬੀ', si: 'සිංහල',
  or: 'ଓଡ଼ିଆ', as: 'অসমীয়া', ta: 'தமிழ்', te: 'తెలుగు', kn: 'ಕನ್ನಡ', ml: 'മലയാളം',
  hu: 'Magyar', fi: 'Suomi', et: 'Eesti', ro: 'Română', sq: 'Shqip', el: 'Ελληνικά',
  ka: 'ქართული', hy: 'Հայերեն', yue: '廣東話', lt: 'Lietuvių', lv: 'Latviešu',
  ku: 'Kurdî', kmr: 'Kurmancî', ckb: 'کوردیی ناوەندی', tt: 'Татарча', ba: 'Башҡортса',
  mn: 'Монгол', tg: 'Тоҷикӣ', tk: 'Türkmençe', am: 'አማርኛ', be: 'Беларуская',
};

export const LID_AT: [number, number][] = [
  [1, 0.85],
  [2, 0.75],
  [5, 0.6],
  [10, 0.6],
  [20, 0.6],
];
export const LID_MOVE = 0.4;

export const baseLang = (t: string) => t.split('-')[0].toLowerCase();

function variantName(tag: string): string | null {
  const p = tag.split('-').slice(1);
  if (!p.length) return null;
  const ui = navigator.language || 'en';
  const dn = (type: 'script' | 'region') => {
    try {
      return new Intl.DisplayNames([ui], { type, fallback: 'none' });
    } catch {
      return null;
    }
  };
  const known = p.map((s) => {
    try {
      return /^[A-Za-z]{4}$/.test(s)
        ? dn('script')?.of(s)
        : /^([A-Za-z]{2}|\d{3})$/.test(s)
          ? dn('region')?.of(s)
          : undefined;
    } catch {
      return undefined;
    }
  });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  return (known.every(Boolean) ? known.map((s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')) : p.map(cap)).join(', ');
}

export function langName(l: string): string {
  const b = baseLang(l);
  const v = variantName(l);
  const name =
    NAMES[b] ||
    (() => {
      try {
        return new Intl.DisplayNames(['en'], { type: 'language' }).of(b) || b;
      } catch {
        return b;
      }
    })();
  return v ? `${name} (${v})` : name;
}

const CODES: Record<string, string> = { nn: 'no-Nynorsk', kmr: 'ku-Kurmanji', ckb: 'ku-Sorani' };

export function variantOf(M: ModelInfo, l: string): string {
  const v = M.langs.filter((t) => baseLang(t) === l);
  let picked: string | null = null;
  try {
    picked = localStorage.getItem('tinyasr.variant.' + l);
  } catch {
    // ignore storage errors
  }
  return picked && v.includes(picked) ? picked : v[0] || l;
}

export function codeForLang(file: string, l: string): string {
  const M = MODELS.find((m) => m.file === file);
  if (!M) return l;
  const mapped = CODES[l] || l;
  return M.langs.includes(mapped) ? mapped : variantOf(M, mapped);
}

export function savedLang(): string | null {
  let l: string | null = null;
  try {
    l = localStorage.getItem('tinyasr.lang');
  } catch {
    // ignore
  }
  return l && l in MODEL_OF ? l : null;
}

export function lastLang(): string {
  const l = savedLang();
  const ui = (navigator.language || 'en').slice(0, 2);
  return l || (ui in MODEL_OF ? ui : 'en');
}

export function saveLang(l: string): void {
  try {
    localStorage.setItem('tinyasr.lang', l);
  } catch {
    // ignore
  }
}
