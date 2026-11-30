const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  bull: '•',
  middot: '·',
  euro: '€',
  auml: 'ä',
  ouml: 'ö',
  uuml: 'ü',
  Auml: 'Ä',
  Ouml: 'Ö',
  Uuml: 'Ü',
  szlig: 'ß',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  bdquo: '„',
};

// Vocales acentuadas y similares: &aacute; &Eacute; &ntilde; &ccedil; …
const ACCENTS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' };

function namedEntity(name: string): string | undefined {
  if (NAMED_ENTITIES[name]) return NAMED_ENTITIES[name];
  const m = name.match(/^([a-zA-Z])(acute|grave|circ|tilde|uml|cedil)$/);
  return m ? (m[1] + ACCENTS[m[2]]).normalize('NFC') : undefined;
}

export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return namedEntity(code) ?? match;
  });
}

function tidyWhitespace(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n+• /g, '\n• ')
    .trim();
}

/** Convierte HTML en texto plano legible conservando párrafos y viñetas. */
export function htmlToText(html: string): string {
  // Greenhouse devuelve el HTML escapado (&lt;p&gt;): se decodifica primero.
  const source = /&lt;\/?[a-z]/i.test(html) ? decodeEntities(html) : html;
  const text = source
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|h[1-6]|ul|ol|li|section|tr)>/gi, '\n')
    .replace(/<(p|div|h[1-6]|ul|ol|section|tr)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return tidyWhitespace(decodeEntities(text));
}

/** La BA devuelve la descripción en Markdown sencillo. */
export function markdownToText(md: string): string {
  const text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/\\([*_#\-[\]()])/g, '$1');
  return tidyWhitespace(text);
}

/** Minúsculas y sin diacríticos (ü→u, é→e). */
export function fold(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss');
}

/** Solo letras y números: "Front-End Entwickler" → "frontendentwickler". */
export function compact(input: string): string {
  return fold(input).replace(/[^a-z0-9]+/g, '');
}

const GENDER_MARKERS =
  /\((?:\s*[mwfdxai*]\s*[/|,]\s*){1,3}[mwfdxai*]\s*\)|\b[mwfd]\s*\/\s*[mwfd]\s*\/\s*[mwfdx]\b|\((?:all genders|gn\*?|gn|w\/m\/d)\)/gi;

export function normalizeTitle(title: string): string {
  return compact(title.replace(GENDER_MARKERS, ' '));
}

const LEGAL_SUFFIXES =
  /\b(gmbh|mbh|ag|se|kg|kgaa|ug|ohg|gbr|co|inc|ltd|llc|limited|corp|corporation|haftungsbeschrankt|bv|sa|sarl|plc)\b/g;

export function normalizeCompany(company: string): string {
  return fold(company)
    .replace(/&/g, ' ')
    .replace(/[.,()]/g, ' ')
    .replace(LEGAL_SUFFIXES, ' ')
    .replace(/[^a-z0-9]+/g, '');
}
