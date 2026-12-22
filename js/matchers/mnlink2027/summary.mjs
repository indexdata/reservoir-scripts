import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { matchkey } from './mnlink2027.mjs';

// Compares cluster counts under goldrush2024 and mnlink2027 for a folder of MARC-in-JSON records,
// and lists mnlink2027 clusters that look like false matches.
//
//   node matchers/mnlink2027/summary.mjs [folder] [path to goldrush2024 module]
//
// This is not in the test directory because the verify-matcher workflow takes every .mjs file there
// for the test of a matcher with that name.
//
// Each .json file holds one record, or an array of records. The checks below read the records
// themselves, not the match key, so that they can catch mistakes in the key.

const folder = process.argv[2] ?? 'test/records/mnlink';
const candidates = process.argv[3]
  ? [path.resolve(process.argv[3])]
  : [
      path.resolve(import.meta.dirname, '../goldrush2024/goldrush.mjs'),
      path.resolve(import.meta.dirname, '../../../goldrush2024.mjs'),
    ];
const goldrushFile = candidates.find((file) => fs.existsSync(file));
if (!goldrushFile) {
  throw new Error(`Cannot find the goldrush2024 module. Looked for:\n${candidates.join('\n')}`);
}
const goldrush2024 = await import(pathToFileURL(goldrushFile));

function getText(record, tags, codes) {
  return record.fields
    .flatMap((field) => tags.flatMap((tag) => field[tag]?.subfields ?? []))
    .flatMap((subfield) => Object.entries(subfield))
    .filter(([code]) => !codes || codes.includes(code))
    .map(([, value]) => value)
    .join(' ')
    .toLowerCase();
}

const WORDS = [
  ['one', 'first'],
  ['two', 'second'],
  ['three', 'third'],
  ['four', 'fourth'],
  ['five', 'fifth'],
  ['six', 'sixth'],
  ['seven', 'seventh'],
  ['eight', 'eighth'],
  ['nine', 'ninth'],
  ['ten', 'tenth'],
];

function getNumbers(record) {
  // Deliberately simple: any number in $n or a series $v, or after a volume word in the title.
  const title = getText(record, ['245'], ['a', 'b', 'p']);
  const afterWord = title.matchAll(
    /(?:#|\b(?:vol(?:ume)?|book|season|series|part|no)\b)[\s.]*(\d+|[a-z]+)|(\w+) season/g,
  );
  const text = [
    getText(record, ['245'], ['n']),
    getText(record, ['490', '830', '800'], ['v']),
    ...[...afterWord].map((match) => match[1] ?? match[2]),
  ].join(' ');
  const numbers = (text.match(/\d+/g) ?? []).map(Number);
  WORDS.forEach((words, n) => {
    if (words.some((word) => new RegExp(`\\b${word}\\b`).test(text))) {
      numbers.push(n + 1);
    }
  });
  return [...new Set(numbers)].sort((a, b) => a - b).join('+');
}

function isLargePrint(record) {
  const field008 = record.fields.find((field) => field['008'])?.['008'] ?? '';
  return (
    (/^.{6}[at]/.test(record.leader) && field008[23] === 'd') ||
    /large[\s-]*(print|type)/.test(
      getText(record, ['245', '250', '264', '260', '300', '340', '490']),
    )
  );
}

function getVideoFormat(record) {
  const text = getText(record, ['245', '250', '300', '538']);
  if (/(?<!from )blu-?\s?ray/.test(text)) {
    return 'Blu-ray';
  }
  return /\bdvd/.test(text) ? 'DVD' : '';
}

// Phrases that say what kind of thing it is, not which one.
const GENERIC_SUBTITLE =
  /\b(?:(?:a|the) )?(?:graphic )?novel\b|\b(?:the )?(?:complete )?\w+ (?:season|series)\b|\b(?:season|series|volume|vol|book) \w+\b|\ba (?:film|memoir|story)\b/g;

const problems = {
  'more than one volume': (records) => distinct(records.map(getNumbers)),
  'more than one format': (records) => distinct(records.map(getVideoFormat)),
  'large print and regular print': (records) =>
    distinct(records.map((record) => (isLargePrint(record) ? 'large print' : 'regular print'))),
};
const warnings = {
  // 245$b is not in the key. Often harmless ("kimetsu no yaiba"), sometimes a different work.
  'different subtitles': (records) =>
    distinct(
      records.map((record) => {
        return getText(record, ['245'], ['b'])
          .replace(/'/g, '')
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .replace(GENERIC_SUBTITLE, '')
          .trim();
      }),
    ),
};

function distinct(values) {
  return [...new Set(values.filter(Boolean))];
}

function getClusters(records, getKey) {
  const clusters = new Map();
  for (const { name, marc } of records) {
    const key = getKey(JSON.stringify({ marc }));
    clusters.set(key, [...(clusters.get(key) ?? []), { name, marc }]);
  }
  return clusters;
}

function report(clusters, checks) {
  let found = 0;
  for (const [label, getValues] of Object.entries(checks)) {
    for (const [key, members] of clusters) {
      const values = getValues(members.map(({ marc }) => marc));
      if (values.length > 1) {
        found += 1;
        console.log(`\n  ${label}: ${values.join(' / ')}\n  ${key}`);
        for (const { name, marc } of members) {
          console.log(`    ${name}: ${getText(marc, ['245'])}`);
        }
      }
    }
  }
  if (found === 0) {
    console.log('  none');
  }
  return found;
}

const records = [];
for (const file of fs.readdirSync(folder).filter((f) => path.extname(f) === '.json')) {
  const content = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
  const list = Array.isArray(content) ? content : [content];
  list.forEach((marc, n) => {
    records.push({ name: list.length > 1 ? `${file}[${n}]` : file, marc });
  });
}

const clusters = getClusters(records, matchkey);
console.log(`Records:               ${records.length}`);
console.log(`Clusters, goldrush2024: ${getClusters(records, goldrush2024.matchkey).size}`);
console.log(`Clusters, mnlink2027:   ${clusters.size}`);
console.log('\nFalse matches (should be none):');
const falseMatches = report(clusters, problems);
console.log('\nCheck by eye:');
report(clusters, warnings);
process.exit(falseMatches ? 1 : 0);
