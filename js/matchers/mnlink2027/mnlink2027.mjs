// Generates mnlink2027 matchkey.
//
// MNLINK 2027.1, based on Goldrush December2024_0 (goldrush2024 v1.3.0).
// Never uses OCLC numbers (035, 019) or ISBNs (020).

// ---------------------------------------------------------------------------
// Data tables. These are meant to be edited as new cases turn up.
// ---------------------------------------------------------------------------

// Publisher names that mean the same thing. Compared after lowercasing, removing punctuation, and
// dropping PUBLISHER_NOISE_WORDS. An entry matches the whole name or its leading words.
const PUBLISHER_ALIASES = {
  'twentieth century fox': '20th century fox',
  viz: 'viz',
  boom: 'boom',
  't nelson': 'thomas nelson',
};

const PUBLISHER_NOISE_WORDS = new Set([
  'books',
  'publishing',
  'publishers',
  'press',
  'inc',
  'llc',
  'ltd',
  'company',
  'co',
  'group',
  'imprint',
  'entertainment',
]);

// Imprint or packaging series. These say nothing about which work it is, so they are not treated as
// series titles. An entry matches the whole series title or its leading words.
const IMPRINT_SERIES = [
  'shonen jump',
  'shonen sunday',
  'shojo beat',
  'viz',
  'yen on',
  'boom box',
  'book club',
];

// Imprints of multi-volume series, looked for in series fields and 250. A record that names one, but
// has no volume number or part title, could be any volume.
const MULTIVOLUME_IMPRINTS = ['shonen jump', 'shonen sunday', 'shojo beat', 'viz', 'yen on'];

// Game consoles, in the order to look for them. A disc for both Xbox One and Series X is "xb1".
const GAME_PLATFORMS = [
  ['ns2', /\bswitch 2\b/],
  ['nsw', /\bswitch\b/],
  ['ps5', /\bplaystation 5\b|\bps5\b/],
  ['ps4', /\bplaystation 4\b|\bps4\b/],
  ['ps3', /\bplaystation 3\b|\bps3\b/],
  ['ps2', /\bplaystation 2\b|\bps2\b/],
  ['xb1', /\bxbox one\b/],
  ['xbs', /\bxbox series\b/],
  ['360', /\bxbox 360\b/],
  ['wiu', /\bwii u\b/],
  ['wii', /\bwii\b/],
  ['3ds', /\b3ds\b/],
  ['nds', /\bnintendo ds\b/],
];

const SERIES_TAGS = ['490', '440', '830', '800', '810', '811'];

// Dropped from the end of a series title: "Animorphs graphix" is the "Animorphs" series.
const SERIES_QUALIFIERS = new Set([
  'graphix',
  'graphic',
  'novel',
  'novels',
  'manga',
  'comic',
  'comics',
  'series',
  'the',
  'a',
]);

// A number followed by one of these before "edition" counts printings or birthdays, not editions.
const PACKAGING_WORDS = new Set([
  'paperback',
  'pbk',
  'paper',
  'softcover',
  'trade',
  'mass',
  'market',
  'hardcover',
  'hardback',
  'hbk',
  'library',
  'bound',
  'reinforced',
  'book',
  'club',
  'large',
  'print',
  'type',
  'widescreen',
  'wide',
  'fullscreen',
  'full',
  'screen',
  'anamorphic',
  'standard',
  'rental',
  'deluxe',
  'collector',
  'collectors',
  'special',
  'color',
  'colour',
  'anniversary',
  'shonen',
  'jump',
  'sunday',
  'manga',
  'dvd',
  'bluray',
]);

// Used with the names in the record's own 264/260 $b, for "Second Vintage edition" and similar.
const PUBLISHER_EDITION_WORDS = new Set([
  'anchor',
  'ballantine',
  'bantam',
  'berkley',
  'books',
  'bramble',
  'dell',
  'harper',
  'ize',
  'morrow',
  'penguin',
  'picador',
  'press',
  'scholastic',
  'tor',
  'vintage',
  'yen',
]);

// Words in publisher names that also describe real editions ("Third American edition").
const NOT_PUBLISHER_EDITION_WORDS = new Set([
  'american',
  'british',
  'canadian',
  'international',
  'national',
  'new',
  'student',
  'the',
  'university',
]);

// Subtitles that say what kind of thing it is, not which one: "a novel", "the graphic novel",
// "a Crowns of Nyaxia novel", "a film by Ken Burns". Compared with one whole part of 245$b.
const GENERIC_SUBTITLES = [
  /^(?:an? (?:.+ )?|the )?(?:graphic )?(?:novels?|mystery|thriller)$/,
  /^(?:an? |the )?(?:novella|memoir|biography|manga|comic|play|romance|stories|poems|essays|film|movie)$/,
  /^an? (?:novel|film) (?:of|by|about|in) .+$/,
];

const NUMBER_WORDS = {};
[
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth',
].forEach((words) => {
  words.split(' ').forEach((word, n) => {
    NUMBER_WORDS[word] = n + 1;
  });
});
const TENS_WORDS = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const ROMAN_NUMERALS = {};
'i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx'
  .split(' ')
  .forEach((numeral, n) => {
    ROMAN_NUMERALS[numeral] = n + 1;
  });

const VOLUME_WIDTH = 8;

// ---------------------------------------------------------------------------
// Unchanged from goldrush2024.
// ---------------------------------------------------------------------------

function loadMarcJson(record) {
  const marcObj = JSON.parse(record).marc;
  if (marcObj.fields === undefined) {
    throw new Error('MARC fields array is missing.');
  }
  if (!Array.isArray(marcObj.fields)) {
    throw new Error('MARC fields is not an array.');
  }
  if (!marcObj.leader) {
    marcObj.leader = '00000nam a22000000a 4500';
  }
  return marcObj;
}

function hasField(record, tag) {
  let result = false;
  result = record.fields.some((f) => f[tag]);
  return result;
}

function getField(record, tag, sf) {
  // Get the first relevant field or subfield.
  let data = null;
  const fields = record.fields.filter((f) => f[tag]);
  // Use the first relevant field
  const f = fields[0];
  if (f !== undefined) {
    if (f[tag].subfields) {
      for (let n = 0; n < f[tag].subfields.length; n += 1) {
        const s = f[tag].subfields[n];
        if (s[sf]) {
          data = s[sf];
          // Use the first relevant subfield
          break;
        }
      }
    } else {
      data = f[tag];
    }
  }
  return data;
}

function getRelevantSubField(record, tag, sf) {
  // Get the first repeating field that has the relevant subfield.
  let data = null;
  const fields = record.fields.filter((f) => f[tag]);
  loop1: for (let x = 0; x < fields.length; x += 1) {
    const f = fields[x];
    if (f[tag].subfields) {
      for (let n = 0; n < f[tag].subfields.length; n += 1) {
        const s = f[tag].subfields[n];
        if (s[sf]) {
          data = s[sf];
          // Use the first relevant subfield
          break loop1;
        }
      }
    }
  }
  return data;
}

function getMultiSubfields(record, tag, sf) {
  const data = [];
  const fields = record.fields.filter((f) => f[tag]);
  for (let x = 0; x < fields.length; x += 1) {
    const f = fields[x];
    if (f[tag].subfields) {
      for (let y = 0; y < f[tag].subfields.length; y += 1) {
        const s = f[tag].subfields[y];
        if (s[sf]) {
          data.push(s[sf]);
        }
      }
    }
  }
  return data;
}

function stripPunctuation(keyPart, replaceChar) {
  let trimmed = keyPart;
  trimmed = trimmed.replace(/%22/g, '_');
  trimmed = trimmed.replace(/%/g, '_');
  trimmed = trimmed.replace(/^ *[aA] +/, '');
  trimmed = trimmed.replace(/^ *[aA]n +/, '');
  trimmed = trimmed.replace(/^ *[tT]he +/, '');
  trimmed = trimmed.replace(/['{}]/g, '');
  trimmed = trimmed.replace(/&/g, 'and');
  trimmed = trimmed.replace(/\u0020/g, replaceChar);
  trimmed = trimmed.replace(/\u0021/g, replaceChar);
  trimmed = trimmed.replace(/\u0022/g, replaceChar);
  trimmed = trimmed.replace(/\u0023/g, replaceChar);
  trimmed = trimmed.replace(/\u0024/g, replaceChar);
  trimmed = trimmed.replace(/\u0028/g, replaceChar);
  trimmed = trimmed.replace(/\u0029/g, replaceChar);
  trimmed = trimmed.replace(/\u002A/g, replaceChar);
  trimmed = trimmed.replace(/\u002B/g, replaceChar);
  trimmed = trimmed.replace(/\u002C/g, replaceChar);
  trimmed = trimmed.replace(/\u002D/g, replaceChar);
  trimmed = trimmed.replace(/\u002E/g, replaceChar);
  trimmed = trimmed.replace(/\u002F/g, replaceChar);
  trimmed = trimmed.replace(/\u003A/g, replaceChar);
  trimmed = trimmed.replace(/\u003B/g, replaceChar);
  trimmed = trimmed.replace(/\u003C/g, replaceChar);
  trimmed = trimmed.replace(/\u003D/g, replaceChar);
  trimmed = trimmed.replace(/\u003E/g, replaceChar);
  trimmed = trimmed.replace(/\u003F/g, replaceChar);
  trimmed = trimmed.replace(/\u0040/g, replaceChar);
  trimmed = trimmed.replace(/\u005B/g, replaceChar);
  trimmed = trimmed.replace(/\\/g, replaceChar);
  trimmed = trimmed.replace(/\u005D/g, replaceChar);
  trimmed = trimmed.replace(/\u005E/g, replaceChar);
  trimmed = trimmed.replace(/\u005F/g, replaceChar);
  trimmed = trimmed.replace(/\u0060/g, replaceChar);
  trimmed = trimmed.replace(/\u007C/g, replaceChar);
  trimmed = trimmed.replace(/\u007E/g, replaceChar);
  trimmed = trimmed.replace(/\u00A9/g, replaceChar);
  return trimmed;
}

function normalizeAndUnaccent(fieldData) {
  let fieldStr = fieldData;
  if (fieldData !== null) {
    fieldStr = fieldData.normalize('NFD').replace(/\p{Diacritic}/gu, '');
  }
  return fieldStr;
}

function padContent(keyPart, length) {
  let padded = keyPart;
  padded = padded.replace(/ +/g, ' ');
  padded = padded.replace(/ /g, '_');
  padded = padded.substring(0, length).padEnd(length, '_');
  return padded;
}

function doTitle(fieldData) {
  // FIXME: Handle the note of the spec 245$6
  let fieldStr = '';
  for (let n = 0; n < fieldData.length; n += 1) {
    if (fieldData[n] !== null) {
      fieldStr += stripPunctuation(fieldData[n], ' ').trim();
    }
  }
  fieldStr = normalizeAndUnaccent(fieldStr.replace(/ /g, ''));
  return padContent(fieldStr, 70);
}

function doPublicationYear(fieldData, typeOfRecord) {
  let fieldStr = '';
  for (let n = 0; n < fieldData.length; n += 1) {
    if (fieldData[n] !== null) {
      let dataStr = '';
      if (n === 0) {
        const dateType = `${fieldData[n]}`.substring(6, 7);
        if (dateType === 'r' || (dateType === 't' && typeOfRecord !== 'g')) {
          // Try for date1 from field 008 -- reissue, or publication date before copyright date.
          // Not for film, where date2 is what most records agree on.
          dataStr = `${fieldData[n]}`.substring(7, 11).replace(/[^0-9]/g, '');
          if (dataStr.match(/[1-9][0-9]{3}/) && dataStr !== '9999') {
            fieldStr = dataStr;
            break;
          }
        } else {
          // Try for date2 from field 008
          dataStr = `${fieldData[n]}`.substring(11, 15).replace(/[^0-9]/g, '');
          if (dataStr.match(/[1-9][0-9]{3}/) && dataStr !== '9999') {
            fieldStr = dataStr;
            break;
          }
        }
      } else if (n === 1) {
        // Try for date from field 264$c
        dataStr = `${fieldData[n]}`.replace(/[^0-9]/g, '');
        if (dataStr.match(/[1-9][0-9]{3}/) && dataStr !== '9999') {
          fieldStr = dataStr;
          break;
        }
      } else {
        // Try for date from field 260$c
        dataStr = `${fieldData[n]}`.replace(/[^0-9]/g, '');
        if (dataStr.match(/[1-9][0-9]{3}/) && dataStr !== '9999') {
          fieldStr = dataStr;
          break;
        }
      }
    }
  }
  if (!fieldStr) {
    fieldStr = '0000';
  }
  return padContent(fieldStr, 4);
}

function doTitlePart(fieldData) {
  // Use all p subfields, apart from the first
  let fieldStr = '';
  for (let n = 1; n < fieldData.length; n += 1) {
    const dataStr = normalizeAndUnaccent(fieldData[n]);
    fieldStr += stripPunctuation(dataStr.trim(), '_').substring(0, 10);
  }
  return padContent(fieldStr, 30);
}

function doAuthor(fieldData) {
  let fieldStr = '';
  for (let n = 0; n < fieldData.length; n += 1) {
    if (fieldData[n] !== null) {
      let dataStr = stripPunctuation(fieldData[n], '');
      dataStr = normalizeAndUnaccent(dataStr);
      fieldStr += dataStr;
    }
  }
  return padContent(fieldStr.replace(/[^a-zA-Z0-9]/g, ''), 5);
}

function doInclusiveDates(fieldData) {
  let fieldStr = '';
  if (fieldData !== null) {
    fieldStr = stripPunctuation(fieldData.replace(/ /g, ''), '_');
  }
  return padContent(fieldStr, 15);
}

function doGDCN(fieldData) {
  // Government Document Classification Number
  let fieldStr = '';
  if (fieldData !== null) {
    fieldStr = stripPunctuation(fieldData, '_');
    fieldStr = normalizeAndUnaccent(fieldStr);
    // Limit maximum field length
    fieldStr = fieldStr.substring(0, 32000);
  }
  return fieldStr;
}

// ---------------------------------------------------------------------------
// New for MNLINK.
// ---------------------------------------------------------------------------

function getSubfieldValues(record, tags, codes) {
  // All values of the given subfields, in record order. All subfields if codes is not given.
  const data = [];
  for (const field of record.fields) {
    for (const tag of tags) {
      for (const subfield of field[tag]?.subfields ?? []) {
        for (const [code, value] of Object.entries(subfield)) {
          if (typeof value === 'string' && value && (!codes || codes.includes(code))) {
            data.push(value);
          }
        }
      }
    }
  }
  return data;
}

function getControlFields(record, tag) {
  return record.fields.map((f) => f[tag]).filter((value) => typeof value === 'string');
}

function getText(record, tags, codes) {
  return normalizeAndUnaccent(getSubfieldValues(record, tags, codes).join(' | '))
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase();
}

function toWords(text) {
  return normalizeAndUnaccent(text)
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, '')
    .replace(/&/g, ' and ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function startsWithWords(words, prefix) {
  return prefix.length <= words.length && prefix.every((word, n) => word === words[n]);
}

function shortHash(text, length) {
  // cyrb53: small, deterministic, not cryptographic.
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let n = 0; n < text.length; n += 1) {
    const code = text.charCodeAt(n);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hash = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return hash.toString(36).padStart(length, '0').slice(-length);
}

// --- Volume ---

const longestFirst = (words) => [...words].sort((a, b) => b.length - a.length).join('|');
const NOT_IN_WORD = '(?<![\\p{L}\\p{N}])';
const END_OF_WORD = '(?![\\p{L}\\p{N}])';
const NUMBER_WORD =
  `(?:(?:${longestFirst(Object.keys(TENS_WORDS))})[\\s-]+)?` +
  `(?:${longestFirst([...Object.keys(NUMBER_WORDS), ...Object.keys(TENS_WORDS)])})`;
const NUMBER =
  `(?:\\d{1,4}(?:\\.\\d+)?(?:st|nd|rd|th|[a-z])?|${NUMBER_WORD}` +
  `|${longestFirst(Object.keys(ROMAN_NUMERALS))})${END_OF_WORD}`;
const VOLUME_WORD =
  '(?:(?:volumes?|vols?|books?|bks?|numbers?|seasons?|series|parts?|pts?|dis[ck]s?)' +
  `${END_OF_WORD}\\.?|v\\.|nos?\\.|#)`;
// "vol. 16", "season two", "books 1-8", "disc three and four"
const VOLUME_THEN_NUMBER =
  `${NOT_IN_WORD}${VOLUME_WORD}[\\s.:\\[]*${NUMBER}` +
  `(?:\\s*(?:-|\\u2013|to|through|and|&)\\s*${NUMBER})*`;
// "the complete tenth season", "3rd series"
const NUMBER_THEN_SEASON =
  `${NOT_IN_WORD}(?:\\d{1,3}(?:st|nd|rd|th)|${NUMBER_WORD})\\s+(?:complete\\s+)?` +
  `(?:season|series)${END_OF_WORD}`;
const VOLUME_UNIT = `(?:${VOLUME_THEN_NUMBER}|${NUMBER_THEN_SEASON})`;
const CLOSERS = '[\\s\\]).,:;/=]*$';

const VOLUME_UNITS_REGEX = new RegExp(VOLUME_UNIT, 'giu');
const TRAILING_UNITS_REGEX = new RegExp(
  `${NOT_IN_WORD}(?:the\\s+)?(?:complete\\s+)?(${VOLUME_UNIT}(?:[\\s,.;:&]+${VOLUME_UNIT})*)${CLOSERS}`,
  'iu',
);
// At most three digits: "I survived the battle of D-Day, 1944" is not volume 1944.
const ONLY_UNITS_REGEX = new RegExp(
  `^[\\s\\[]*(?:the\\s+)?(?:complete\\s+)?${VOLUME_UNIT}(?:[\\s,.;:&]+${VOLUME_UNIT})*${CLOSERS}`,
  'iu',
);
const TRAILING_NUMBER_REGEX = new RegExp(
  '[.,:;]*(?:\\s+[(\\[]*|[(\\[]+)' +
    `(\\d{1,3}(?:\\.\\d+)?(?:\\s*[-\\u2013]\\s*\\d{1,3})?)${CLOSERS}`,
  'u',
);
// "Solo leveling. I", but not "Planet Earth III". Capitals only.
const TRAILING_ROMAN_REGEX = new RegExp(
  `[.,:;]\\s+\\[?(${longestFirst(Object.keys(ROMAN_NUMERALS)).toUpperCase()})${CLOSERS}`,
  'u',
);

const VOLUME_WORDS = new Set(
  (
    'volume volumes vol vols book books bk bks number numbers no nos season seasons series ' +
    'part parts pt pts disc discs disk disks v'
  ).split(' '),
);

function parseVolume(text) {
  // Reduce the text to its numbers: "Volume 01" is 1, "Books 01-08" is 1-8,
  // "Season two, disc three" is 2+3. Null if there are none.
  const cleaned = normalizeAndUnaccent(text)
    .toLowerCase()
    .replace(/\bof\s+\d+/g, ' ');
  const tokens =
    cleaned.match(/\d+(?:\.\d+)?(?:(?:st|nd|rd|th)(?!\p{L})|[a-z](?!\p{L}))?|\p{L}+|[-\u2013]/gu) ??
    [];
  const isRoman = (token) => token !== undefined && Object.hasOwn(ROMAN_NUMERALS, token);
  const isValue = (token) =>
    token !== undefined &&
    (/^\d/.test(token) ||
      Object.hasOwn(NUMBER_WORDS, token) ||
      Object.hasOwn(TENS_WORDS, token) ||
      isRoman(token));
  const onlyRoman = tokens.length === 1 && isRoman(tokens[0]);

  let result = '';
  let joiner = '';
  let romanAllowed = onlyRoman;
  for (let n = 0; n < tokens.length; n += 1) {
    const token = tokens[n];
    let value = null;
    if (/^\d/.test(token)) {
      value = token.replace(/(?:st|nd|rd|th)$/, '').replace(/^0+(?=\d)/, '');
    } else if (Object.hasOwn(TENS_WORDS, token)) {
      value = TENS_WORDS[token];
      const next = tokens[n + 1] === '-' ? n + 2 : n + 1;
      if (NUMBER_WORDS[tokens[next]] < 10) {
        value += NUMBER_WORDS[tokens[next]];
        n = next;
      }
    } else if (Object.hasOwn(NUMBER_WORDS, token)) {
      value = NUMBER_WORDS[token];
    } else if (VOLUME_WORDS.has(token) && (token !== 'v' || isValue(tokens[n + 1]))) {
      romanAllowed = true;
      continue;
    } else if (isRoman(token) && romanAllowed) {
      value = ROMAN_NUMERALS[token];
    }
    if (value !== null) {
      result += `${result ? joiner || '+' : ''}${value}`;
      joiner = '';
    } else if (result && ['-', '\u2013', 'to', 'through'].includes(token)) {
      joiner = '-';
    } else if (token !== 'and') {
      joiner = '';
      romanAllowed = false;
    }
  }
  return result || null;
}

function findTrailingVolume(text) {
  // Volume at the end of a title, and the title without it.
  let match = text.match(TRAILING_UNITS_REGEX);
  if (!match) {
    match = text.match(TRAILING_NUMBER_REGEX);
    // "9 to 5" and similar
    if (match && /(?:^|\s)(?:to|of|and|at|for|in|by|or|&)$/i.test(text.slice(0, match.index))) {
      match = null;
    }
  }
  match ??= text.match(TRAILING_ROMAN_REGEX);
  if (!match) {
    return null;
  }
  const rest = text.slice(0, match.index);
  const volume = parseVolume(match[1]);
  // A title that is nothing but a number ("300") keeps it.
  return volume && /[\p{L}\p{N}]/u.test(rest) ? { volume, rest } : null;
}

function findVolumeAfterSeries(text, seriesWords) {
  // "Demon slayer 16 kimetsu no yaiba", when the series is known to be "Demon slayer".
  const prefix = seriesWords.join("[^\\p{L}\\p{N}']+");
  const match = text
    .replace(/[\u2018\u2019]/g, "'")
    .match(
      new RegExp(
        `^((?:the\\s+)?${prefix})[\\s.,:;]+(${VOLUME_UNIT}|\\d{1,3}${END_OF_WORD})(?=.*\\p{L})`,
        'iu',
      ),
    );
  if (!match) {
    return null;
  }
  return { volume: parseVolume(match[2]), rest: `${match[1]} ${text.slice(match[0].length)}` };
}

function getSeriesTitles(record) {
  // In 800, 810 and 811 the $a is a name, and the series title is in $t.
  return [
    ...getSubfieldValues(record, ['490'], ['a']),
    ...getSubfieldValues(record, ['440', '830'], ['a']),
    ...getSubfieldValues(record, ['800', '810', '811'], ['t']),
  ];
}

function toSeriesWords(title) {
  // Without volume number, leading article, or qualifiers such as "graphic novel".
  const text = normalizeAndUnaccent(title);
  const words = toWords(findTrailingVolume(text)?.rest ?? text);
  if (['the', 'a', 'an'].includes(words[0])) {
    words.shift();
  }
  while (SERIES_QUALIFIERS.has(words[words.length - 1])) {
    words.pop();
  }
  return words;
}

function getSeries(record) {
  // Series titles as word lists, leaving out imprint and large print series.
  return getSeriesTitles(record)
    .map(toSeriesWords)
    .filter(
      (words) =>
        words.length > 0 &&
        !/\blarge (?:print|type)\b/.test(words.join(' ')) &&
        !IMPRINT_SERIES.some((name) => startsWithWords(words, name.split(' '))),
    );
}

function findTitleVolume(title, typeOfRecord) {
  // For film, a plain number at the end belongs to the title: "The equalizer 3" is not season 3 of
  // "The equalizer", and "The 100" is not volume 100.
  if (
    typeOfRecord === 'g' &&
    !TRAILING_UNITS_REGEX.test(title) &&
    /\s\d{1,3}[\s.,:;/=]*$/.test(title)
  ) {
    return null;
  }
  return findTrailingVolume(title);
}

function getPartTitle(record) {
  // The first 245$p, unless it is only a volume number: "Walker." + $p "Season one".
  const part = getRelevantSubField(record, '245', 'p');
  return part && !ONLY_UNITS_REGEX.test(normalizeAndUnaccent(part)) ? part : null;
}

function getTitleVolume(record, title, series, typeOfRecord) {
  // The volume number in 245. The first subfield with one wins.
  const numbers = getSubfieldValues(record, ['245'], ['n']);
  let volume = parseVolume(numbers.join(' ; '));
  if (volume) {
    return volume;
  }

  const part = getRelevantSubField(record, '245', 'p');
  if (part && numbers.length === 0 && !getPartTitle(record)) {
    return parseVolume(part);
  }

  const remainder = normalizeAndUnaccent(getSubfieldValues(record, ['245'], ['b']).join(' ; '));
  const units = remainder.match(VOLUME_UNITS_REGEX);
  if (units) {
    volume = parseVolume(units.join(' ; '));
  } else if (/^[\s[(]*\d{1,3}[\s\]).,:;/]*$/.test(remainder)) {
    volume = parseVolume(remainder);
  }
  if (volume) {
    return volume;
  }

  volume = findTitleVolume(title, typeOfRecord)?.volume;
  for (const words of series) {
    volume ??= findVolumeAfterSeries(title, words)?.volume;
  }
  return volume ?? null;
}

function getSeriesNumber(record, title, series) {
  // The number in a series field, for a title that is only the series title. Titles that say which
  // work this is don't use it: many records of the same novel leave the number out, or name the
  // series differently.
  if (!isSeriesTitle(record, title, series)) {
    return null;
  }
  const titleForms = getSeriesForms(title);
  for (const tag of SERIES_TAGS) {
    for (const field of record.fields.filter((f) => f[tag]?.subfields)) {
      const single = { fields: [{ [tag]: field[tag] }] };
      const titles = getSeriesTitles(single);
      // Only from the series the title names, not "Scholastic reader. Level 2".
      const isSame =
        series.length === 0 ||
        titleForms.length === 0 ||
        titles.flatMap(getSeriesForms).some((form) => titleForms.includes(form));
      if (isSame) {
        const values = getSubfieldValues(single, [tag], ['v']).map(parseVolume);
        if (tag === '490') {
          // The number typed into 490$a: "Animorphs graphix ; #4"
          values.push(...titles.map((t) => findTrailingVolume(normalizeAndUnaccent(t))?.volume));
        }
        const volume = values.find(Boolean);
        if (volume) {
          return volume;
        }
      }
    }
  }
  return null;
}

function removeVolume(title, series, volume, typeOfRecord) {
  if (!volume) {
    return title;
  }
  const candidates = [
    findTitleVolume(title, typeOfRecord),
    ...series.map((words) => findVolumeAfterSeries(title, words)),
  ];
  const found = candidates.find((candidate) => candidate?.volume === volume);
  if (found) {
    return found.rest;
  }
  // "Demon slayer 22 Kimetsu no yaiba" + $n "Volume 22"
  if (/^\d{1,3}$/.test(volume)) {
    return title.replace(new RegExp(`(\\p{L}\\s+)0*${volume}(?=[\\s.,:;])`, 'u'), '$1');
  }
  return title;
}

function getSeriesForms(text) {
  // The part before ":" or "=" also counts: "Demon slayer = Kimetsu no yaiba".
  return [text, text.split(/[:=]/)[0]].map((t) => toSeriesWords(t).join(' ')).filter(Boolean);
}

function namesMultivolumeImprint(record, tags) {
  const text = [
    ...getSeriesTitles(record),
    ...getSubfieldValues(record, ['250'], ['a']),
    ...getSubfieldValues(record, tags, ['b']),
  ].join(' | ');
  const words = ` ${toWords(text).join(' ')} `;
  return MULTIVOLUME_IMPRINTS.some((name) => words.includes(` ${name} `));
}

function isSeriesTitle(record, title, series) {
  // True if 245$a is only the name of a series, so it doesn't say which volume this is.
  if (toWords(title).length === 0) {
    return true;
  }
  if (series.length === 0) {
    // "Demon slayer" + "Shonen Jump manga": these imprints publish multi-volume series, so 245$a
    // is the series title. Unless it has a number inside: "Demon slayer Volume 16, Undying".
    if (
      title.match(VOLUME_UNITS_REGEX) ||
      /\p{L}[.,:;]*\s+#?\d{1,3}(?![\p{L}\p{N}])/u.test(title)
    ) {
      return false;
    }
    return namesMultivolumeImprint(record, []);
  }
  const seriesForms = getSeriesTitles(record).flatMap(getSeriesForms);
  const remainder = getSubfieldValues(record, ['245'], ['b']).join(' ');
  return [...getSeriesForms(title), toSeriesWords(`${title} ${remainder}`).join(' ')].some((form) =>
    seriesForms.includes(form),
  );
}

function getRecordIdentity(record) {
  // Something that differs between records, but survives edits to unrelated fields.
  const number = getControlFields(record, '001')[0]?.trim();
  const agency = getControlFields(record, '003')[0]?.trim();
  // OCLC numbers must never decide a match. A 001 with no 003 may be one, so it isn't used either.
  if (number && agency && !/ocolc/i.test(agency) && !/^\(?oc(?:olc|m|n)|^on\d/i.test(number)) {
    return `id|${agency}|${number}`;
  }
  // Else the description: 1XX to 58X. No control numbers, ISBNs, subjects or local fields.
  const description = record.fields.flatMap((field) =>
    Object.keys(field)
      .filter((tag) => /^(?:[1-4]\d\d|5[0-8]\d)$/.test(tag))
      .map(
        (tag) =>
          `${tag} ${toWords(getSubfieldValues({ fields: [field] }, [tag]).join(' ')).join(' ')}`,
      ),
  );
  return `description|${description.join('|')}`;
}

function isStandalone(record, title, seriesNumber, subtitle, typeOfRecord) {
  // For a title that is only the series title, with no volume number in 245: true if it is still
  // clear which work this is. A film ("Pet sematary"), a subtitle ("Fly Guy presents : dogs"), or
  // the first book of a series named after it ("Wingbearer ; 1"). Never for manga imprints.
  return (
    toWords(title).length > 0 &&
    (typeOfRecord === 'g' ||
      (!namesMultivolumeImprint(record, ['260', '264']) &&
        (subtitle !== '' || seriesNumber === '1')))
  );
}

function doVolume(record, title, series, volume, isKnownWork) {
  let fieldStr = volume ?? '';
  if (!volume) {
    const numbers = toWords(getSubfieldValues(record, ['245'], ['n']).join(' ')).join(' ');
    const hasPart = getSubfieldValues(record, ['245'], ['p']).length > 0;
    if (numbers && toWords(title).length > 0) {
      // A $n that isn't a number ("Series A"). The same text matches, different texts don't.
      fieldStr = `n${shortHash(numbers, VOLUME_WIDTH - 1)}`;
    } else if (!hasPart && !isKnownWork && isSeriesTitle(record, title, series)) {
      // Keep it in a cluster of its own.
      fieldStr = `u${shortHash(getRecordIdentity(record), VOLUME_WIDTH - 1)}`;
    }
  } else if (volume.length > VOLUME_WIDTH) {
    fieldStr = `h${shortHash(volume, VOLUME_WIDTH - 1)}`;
  }
  return padContent(fieldStr, VOLUME_WIDTH);
}

function getSubtitle(record, title, typeOfRecord) {
  // The parts of 245$b that tell one work from another. Leaves out parallel titles (after "="),
  // generic subtitles, and packaging ("50th anniversary edition").
  const text = getSubfieldValues(record, ['245'], ['b']).join(' : ');
  const isParallel = /=\s*$/.test(title);
  const isPackaging = (word) =>
    PACKAGING_WORDS.has(word) ||
    ['the', 'edition', 'ed', 'version'].includes(word) ||
    /^\d+(?:st|nd|rd|th)$/.test(word) ||
    // Covered by the edition flag, for film only.
    (typeOfRecord === 'g' && ['extended', 'uncut', 'unrated', 'directors', 'cut'].includes(word));
  return `${isParallel ? '= ' : ''}${text}`
    .split(/[:;](?=\s|$)/)
    .map((part) => toWords(part.split('=')[0]))
    .filter(
      (words) =>
        words.length > 0 &&
        !words.every(isPackaging) &&
        !GENERIC_SUBTITLES.some((regex) => regex.test(words.join(' '))),
    )
    .map((words) => words.join(' '))
    .join(' ');
}

function getTitlePieces(record, title, series, volume, subtitle) {
  // 245$a, then the first 245$p or subtitle. The series title is used only when 245$a is empty.
  // Anywhere else it would split a book by whether, and how, the cataloger entered the series.
  const pieces = [title, getPartTitle(record) ?? subtitle];
  if (volume && series.length > 0 && toWords(title).length === 0) {
    pieces.unshift(series[0].join(' '));
  }
  return pieces;
}

// --- Edition ---

const EDITION_NUMBER_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}.:-])(\\d{1,3}(?:st|nd|rd|th|d|\\.)?|${NUMBER_WORD})` +
    "((?:[\\s,()\\[\\]]+[\\p{L}][\\p{L}'.-]*){0,2}?)[\\s,()\\[\\]]+(?:edition|edn|ed)(?!\\p{L})",
  'gu',
);

function getEditionNumber(text, publisherWords, typeOfRecord) {
  for (const match of text.matchAll(EDITION_NUMBER_REGEX)) {
    const between = toWords(match[2].replace(/-/g, ''));
    const isPackaging = between.some(
      (word) =>
        PACKAGING_WORDS.has(word) || PUBLISHER_EDITION_WORDS.has(word) || publisherWords.has(word),
    );
    const is3D = typeOfRecord === 'g' && match[1] === '3d';
    if (!isPackaging && !is3D) {
      return parseVolume(match[1].replace(/(\d)d$/, '$1'));
    }
  }
  return '1';
}

function doEdition(record, typeOfRecord) {
  // Edition number (3), then one position each for the flags r, a, x and m.
  const edition = getText(record, ['250'], ['a', 'b']);
  const isFilm = typeOfRecord === 'g';
  const isMusic = typeOfRecord === 'j';
  const publisherWords = new Set(
    getSubfieldValues(record, ['264', '260'], ['b'])
      .flatMap(toWords)
      .filter((word) => word.length > 2 && !NOT_PUBLISHER_EDITION_WORDS.has(word)),
  );
  const number = getEditionNumber(edition, publisherWords, typeOfRecord);

  let isRevised = /\brevised\b|\brev\.|\bupdated\b|\bnew ed(?:ition)?\b|\bnew afterword\b/.test(
    edition,
  );
  if (!isMusic) {
    isRevised ||= /\bexpanded\b/.test(edition);
  }

  let abridgedText = edition;
  if (typeOfRecord === 'i' && !/abridged/.test(edition)) {
    abridgedText = getText(record, ['245', '300', '500']);
  }
  const isAbridged = /(?<!un[\s-]?)\babridged\b/.test(abridgedText);

  const isExtended =
    isFilm &&
    (/\bextended\b|\bdirector'?s'? cut\b|\buncut\b|\bunrated\b/.test(edition) ||
      // Titles need the word "edition" or similar: "Uncut gems" is not an uncut edition.
      /\b(?:extended|uncut|unrated)\s+(?:[^\s|]+\s+){0,2}(?:edition|ed|version|cut)\b|\bdirector'?s'? cut\b/.test(
        getText(record, ['245']),
      ));

  const isRemaster =
    isMusic &&
    /\banniversary\b|\bre-?mastered\b|\bdeluxe\b|\bexpanded\b|\bbonus tracks?\b|\blegacy edition\b/.test(
      getText(record, ['250', '245', '500']),
    );

  return (
    padContent(number, 3) +
    (isRevised ? 'r' : '_') +
    (isAbridged ? 'a' : '_') +
    (isExtended ? 'x' : '_') +
    (isRemaster ? 'm' : '_')
  );
}

// --- Publisher ---

function getPublisherField(record) {
  // A 264 for the publisher (second indicator 1), else any 264, else 260.
  const hasName = (field) => field?.subfields?.some((subfield) => subfield.b);
  const fields264 = record.fields.map((f) => f['264']).filter(hasName);
  return (
    fields264.find((field) => field.ind2 === '1') ??
    fields264[0] ??
    record.fields.map((f) => f['260']).find(hasName)
  );
}

function doPublisher(record, typeOfRecord) {
  // Distributors vary for the same disc, so film and sound leave this blank.
  if (['g', 'i', 'j'].includes(typeOfRecord)) {
    return padContent('', 5);
  }
  const names = (getPublisherField(record)?.subfields ?? [])
    .filter((subfield) => subfield.b)
    .flatMap((subfield) => normalizeAndUnaccent(subfield.b).toLowerCase().split(/;|\s:/))
    .filter((name) => /[\p{L}\p{N}]/u.test(name));
  let name = names.find((n) => !/\bdist(?:ributed|ributors?|\.)/.test(n)) ?? names[0] ?? '';
  name = name.replace(/^.*\bdist(?:ributed|\.)\s.*?\bby\s+/, '');
  if (/\bnot identified\b|\bs\.\s*n\./.test(name)) {
    name = '';
  }
  name = name.replace(/[\s,]+(?:an?|and)\s+(?:imprint|division)\s+of\b.*$/, '');

  let words = toWords(name);
  // "A Tordotcom book"
  if (words.length > 1 && ['the', 'a', 'an'].includes(words[0])) {
    words.shift();
  }
  const significant = words.filter((word) => !PUBLISHER_NOISE_WORDS.has(word));
  if (significant.length > 0) {
    words = significant;
  }
  for (const [alias, preferred] of Object.entries(PUBLISHER_ALIASES)) {
    if (startsWithWords(words, alias.split(' '))) {
      return padContent(preferred.replace(/ /g, ''), 5);
    }
  }
  return padContent(words.join(''), 5);
}

// --- Type, format, electronic ---

function doTypeOfRecord(leader) {
  // Always one character, so that later positions never shift.
  const type = leader.length > 10 ? leader.substring(6, 7) : '';
  return padContent(type, 1);
}

function doFormat(record, typeOfRecord) {
  if (typeOfRecord === 'g') {
    const text = getText(record, ['245', '250', '300', '338', '347', '538']);
    // "DVD copy from bluray set" is a DVD.
    const isBluray =
      /(?<!\bfrom (?:an? |the )?)\bblu-?\s?ray\b/.test(text) ||
      getControlFields(record, '007').some((f) => /^v...s/i.test(f));
    return isBluray ? 'b' : '_';
  }
  const isLargePrint =
    (['a', 't'].includes(typeOfRecord) &&
      getControlFields(record, '008')[0]?.substring(23, 24) === 'd') ||
    /\blarge[\s-]*(?:print|type)\b/.test(
      getText(record, ['245', '250', '260', '264', '300', '340', '490', '650', '655', '830']),
    );
  return isLargePrint ? 'l' : '_';
}

function getMusicArtist(record) {
  // For music with no 1XX, where the artist is often only an added entry: the 7XX name that comes
  // first in 245$c ("'Tis the season / Jimmy Buffett"), else the only one. Null if unclear.
  const names = record.fields
    .flatMap((field) => [field['700'], field['710'], field['711']])
    // With a $t it is a work on the album, not the artist.
    .filter((field) => field?.subfields && !field.subfields.some((subfield) => subfield.t))
    .map((field) => field.subfields.find((subfield) => subfield.a)?.a)
    .filter((name) => typeof name === 'string');
  const credits = ` ${toWords(getSubfieldValues(record, ['245'], ['c']).join(' ')).join(' ')} `;
  let artist = null;
  let first = Number.POSITIVE_INFINITY;
  for (const name of names) {
    // "Buffett, Jimmy," is looked for as "buffett", "Lumineers (Musical group)" as "lumineers".
    const words = toWords(name.replace(/\(.*?\)/g, '').split(',')[0]);
    if (words[0] === 'the') {
      words.shift();
    }
    const position = words.length > 0 ? credits.indexOf(` ${words.join(' ')} `) : -1;
    if (position >= 0 && position < first) {
      artist = name;
      first = position;
    }
  }
  return artist ?? (names.length === 1 ? names[0] : null);
}

function getRunningTime(record) {
  // Minutes, from 300$a ("1 videodisc (1 hr., 50 min.)"), else 008/18-20. Null if not given.
  const extent = getText(record, ['300'], ['a']);
  const hours = extent.match(/(\d{1,2})\s*(?:hrs?|hours?)\b[.,\s]*(?:and\s+)?(?:(\d{1,2})\s*min)?/);
  if (hours) {
    return Number(hours[1]) * 60 + Number(hours[2] ?? 0);
  }
  const minutes = extent.match(/(\d{1,4})\s*min/)?.[1];
  const coded = getControlFields(record, '008')[0]?.substring(18, 21);
  return Number(minutes ?? (/^\d{3}$/.test(coded) ? coded : 0)) || null;
}

function getPlatform(record) {
  // The console a game is for, from the first field that names one.
  for (const tag of ['753', '250', '538']) {
    const text = getText(record, [tag]);
    const platform = GAME_PLATFORMS.find(([, regex]) => regex.test(text));
    if (platform) {
      return platform[0];
    }
  }
  return '';
}

function doVersion(record, typeOfRecord, volume) {
  // Tells apart different works, or versions, with the same title and year.
  let fieldStr = '';
  if (typeOfRecord === 'm') {
    fieldStr = getPlatform(record);
  } else if (typeOfRecord === 'g' && !volume) {
    // Films: running time in steps of 25 minutes, because copies often differ by a few minutes. The
    // steps change at 64, 89, 114 and 139, which few films are close to. Over four hours: a series. Not used with a season number: those times vary more.
    const minutes = getRunningTime(record);
    if (minutes) {
      fieldStr = minutes > 240 ? 'tv' : `${Math.floor((minutes + 11) / 25)}`;
    }
  }
  return padContent(fieldStr, 3);
}

function doElectronicIndicator(record, typeOfRecord) {
  // Coded fields first, then free text.
  if (getSubfieldValues(record, ['338'], ['b']).some((value) => value.trim() === 'cr')) {
    return 'e';
  }
  // Form of item is in a different position for maps and visual materials.
  const position = ['e', 'f', 'g', 'k', 'o', 'r'].includes(typeOfRecord) ? 29 : 23;
  const formOfItem = getControlFields(record, '008')[0]?.substring(position, position + 1);
  if (['o', 'q', 's'].includes(formOfItem)) {
    return 'e';
  }
  if (getControlFields(record, '007')[0]?.startsWith('c')) {
    return 'e';
  }
  if (getField(record, '337', 'a')?.startsWith('c')) {
    return 'e';
  }
  if (
    /\belectronic resource\b/.test(getText(record, ['245'], ['h'])) ||
    /\belectronic reproduction\b/.test(getText(record, ['590', '533'], ['a'])) ||
    /\bonline resource\b/.test(getText(record, ['300'], ['a']))
  ) {
    return 'e';
  }
  // other electronic document
  if (hasField(record, '086') && hasField(record, '856')) {
    return 'e';
  }
  return 'p';
}

/**
 * Generates MNLINK match key.
 *
 * @version MNLINK 2027.1 (based on Goldrush specification December2024_0)
 * @param {string} record - The MARC-in-JSON input string wrapped in {marc: ...} object.
 * @return {string} The matchkey. Components are gathered from relevant fields
 *     and concatenated to a long string.
 */
export function matchkey(record) {
  const marcObj = loadMarcJson(record);
  const typeOfRecord = doTypeOfRecord(marcObj.leader);
  const series = getSeries(marcObj);
  const title = normalizeAndUnaccent(getRelevantSubField(marcObj, '245', 'a')) ?? '';
  const titleVolume = getTitleVolume(marcObj, title, series, typeOfRecord);
  const seriesNumber = titleVolume ? null : getSeriesNumber(marcObj, title, series);
  // Without a volume number or part title, 245$b may be all that tells two works apart:
  // "The Sandman : worlds' end" and "The Sandman : a game of you".
  const subtitle =
    titleVolume || (seriesNumber && namesMultivolumeImprint(marcObj, ['260', '264']))
      ? ''
      : getSubtitle(marcObj, title, typeOfRecord);
  const isKnownWork = isStandalone(marcObj, title, seriesNumber, subtitle, typeOfRecord);
  // Copies of a first book often leave out that it is number 1.
  const isFirstBook = seriesNumber === '1' && isKnownWork && !getPartTitle(marcObj);
  const volume = titleVolume ?? (isFirstBook ? null : seriesNumber);

  const components = [
    doTitle(
      getTitlePieces(
        marcObj,
        removeVolume(title, series, volume, typeOfRecord),
        series,
        volume,
        subtitle,
      ),
    ), // 70
    doPublicationYear(
      [
        getField(marcObj, '008'),
        getRelevantSubField(marcObj, '264', 'c'),
        getRelevantSubField(marcObj, '260', 'c'),
      ],
      typeOfRecord,
    ), // 4
    doEdition(marcObj, typeOfRecord), // 7
    doPublisher(marcObj, typeOfRecord), // 5
    typeOfRecord, // 1
    doTitlePart(getMultiSubfields(marcObj, '245', 'p')), // 30
    doVolume(marcObj, title, series, volume, isKnownWork), // 8
    doAuthor([
      getField(marcObj, '100', 'a'),
      getField(marcObj, '110', 'a'),
      getField(marcObj, '111', 'a'),
      // Films often have a uniform title in one record and not in the next.
      typeOfRecord === 'g' ? null : getField(marcObj, '130', 'a'),
      typeOfRecord === 'j' && !['100', '110', '111', '130'].some((tag) => hasField(marcObj, tag))
        ? getMusicArtist(marcObj)
        : null,
    ]), // 5
    doInclusiveDates(getRelevantSubField(marcObj, '245', 'f')), // 15
    doFormat(marcObj, typeOfRecord), // 1
    doVersion(marcObj, typeOfRecord, volume), // 3
    doGDCN(getRelevantSubField(marcObj, '086', 'a')), // variable
    doElectronicIndicator(marcObj, typeOfRecord), // 1
  ];
  return components.join('').toLowerCase();
}
