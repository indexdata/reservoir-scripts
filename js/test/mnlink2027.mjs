import fs from 'node:fs';
import path from 'node:path';
import { matchkey } from '../matchers/mnlink2027/mnlink2027.mjs';

// Run from the "js" directory: node test/mnlink2027.mjs
// To rewrite the assertions file after an intended change: node test/mnlink2027.mjs --update

let testsNum = 0;
let testsFailedNum = 0;

function check(name, received, expected) {
  testsNum += 1;
  if (received !== expected) {
    testsFailedNum += 1;
    console.log(`Failed: ${name}\n  expected: ${expected}\n  received: ${received}`);
  }
}

function getKey(marcJson) {
  return matchkey(JSON.stringify({ marc: marcJson }));
}

// 1. Every record against its expected key.

const assertionsFile = 'test/assertions-mnlink2027.json';
const testsPaths = ['test/records', 'test/records/mnlink'];
const keys = {};
for (const testsPath of testsPaths) {
  if (fs.existsSync(testsPath)) {
    for (const file of fs.readdirSync(testsPath).filter((f) => path.extname(f) === '.json')) {
      const testFile = `${testsPath}/${file}`;
      try {
        keys[testFile] = getKey(JSON.parse(fs.readFileSync(testFile, 'utf8')));
      } catch (e) {
        keys[testFile] = e.message;
      }
    }
  }
}
if (process.argv.includes('--update')) {
  fs.writeFileSync(assertionsFile, `${JSON.stringify(keys, null, 2)}\n`);
}
const assertions = JSON.parse(fs.readFileSync(assertionsFile, 'utf8'));
for (const [testFile, key] of Object.entries(keys)) {
  check(testFile, key, assertions[testFile]);
}

// 2. Which records must, and must not, share a key.

const mnlinkKey = (name) => keys[`test/records/mnlink/${name}.json`];

function checkSame(...names) {
  for (const name of names.slice(1)) {
    check(`${names[0]} = ${name}`, mnlinkKey(name), mnlinkKey(names[0]));
  }
}

function checkDifferent(...names) {
  const distinct = new Set(names.map(mnlinkKey));
  check(`all different: ${names.join(', ')}`, distinct.size, names.length);
}

const hailMary = (numbers) => numbers.map((n) => `hail-mary-${String(n).padStart(2, '0')}`);
checkSame(...hailMary([1, 2, 6, 8]));
checkSame(...hailMary([3, 4, 9, 12, 13]));
checkDifferent(...hailMary([1, 3, 5, 7, 10, 11]));

checkSame('demon-slayer-16-in-a', 'demon-slayer-16-in-n');
checkDifferent(
  'demon-slayer-16-in-n',
  'demon-slayer-22',
  'demon-slayer-unnumbered-1',
  'demon-slayer-unnumbered-2',
);
checkSame('penguin-classics-1', 'penguin-classics-2', 'penguin-classics-no-490');
checkDifferent('lumberjanes-1', 'lumberjanes-3');
checkSame('komi-3-1', 'komi-3-2', 'komi-3-3', 'komi-3-4');
// The series is in the title of one, and only in 490 of the other. See the README.
checkDifferent('animorphs-4-series', 'animorphs-4-title');

checkDifferent('dunkirk-1958', 'dunkirk-2017-dvd', 'dunkirk-2017-bluray');
checkSame('dunkirk-2017-dvd', 'dunkirk-2017-dvd-special', 'dunkirk-2017-dvd-130');
checkDifferent('dunkirk-1958', 'dunkirk-2017-dvd-130');
checkSame('dunkirk-2017-bluray', 'dunkirk-2017-bluray-007');
checkDifferent('return-king-theatrical', 'return-king-extended');
checkSame('return-king-extended', 'return-king-extended-in-b');
checkSame('burn-notice-2-in-b', 'burn-notice-2-in-n');
checkDifferent('gilmore-girls-7', 'gilmore-girls-7-disc-1');

checkSame('christmas-song', 'christmas-song-other-label-name');
checkDifferent('christmas-song', 'christmas-song-deluxe');
checkDifferent('christmas-song', 'christmas-song-remastered');
checkSame('audiobook-unabridged', 'audiobook-no-edition');
checkSame('audiobook-abridged', 'audiobook-abridged-in-300');
checkDifferent('audiobook-unabridged', 'audiobook-abridged');

checkSame('paperback-hardcover', 'paperback-trade', 'paperback-mass-market');
checkDifferent('solo-leveling-yen', 'solo-leveling-ize');

// Only 245$b tells these apart.
checkDifferent('sandman-worlds-end', 'sandman-game-of-you');

// 3. Single components, on records made up here.

const POSITIONS = {
  title: [0, 70],
  year: [70, 74],
  edition: [74, 81],
  publisher: [81, 86],
  type: [86, 87],
  volume: [117, 125],
  author: [125, 130],
  format: [145, 146],
  version: [146, 149],
};

function component(name, type, fields) {
  const marcJson = {
    leader: `00000n${type}m a2200000 i 4500`,
    fields: fields.map(([tag, ...subfields]) =>
      typeof subfields[0] === 'string'
        ? { [tag]: subfields[0] }
        : { [tag]: { ind1: ' ', ind2: ' ', subfields } },
    ),
  };
  return getKey(marcJson)
    .slice(...POSITIONS[name])
    .replace(/_+$/, '');
}

for (const [type, statement, expected] of [
  ['a', '2022 Ballantine Books trade paperback edition', '1'],
  ['a', 'Second William Morrow paperback edition', '1'],
  ['a', 'First Yen Press edition', '1'],
  ['a', "50th anniversary collector's edition", '1'],
  ['a', 'Tenth anniversary edition', '1'],
  ['a', 'Twenty-fifth anniversary edition', '1'],
  ['a', '[Revised and expanded edition]', '1__r'],
  ['a', 'Revised edition featuring a new afterword.', '1__r'],
  ['g', 'Special extended DVD edition', '1____x'],
  ['g', "Director's cut", '1____x'],
  ['a', 'Special extended DVD edition', '1'],
  ['i', 'Abridged.', '1___a'],
  ['i', 'Unabridged.', '1'],
  ['g', 'Widescreen format (1.85:1)', '1'],
  ['g', '[3D edition]', '1'],
  ['a', 'First large print edition', '1'],
  ['a', '2nd ed.', '2'],
  ['a', '3d ed.', '3'],
  ['a', 'Second edition', '2'],
  ['a', 'Twenty-second edition', '22'],
  ['a', '3rd revised edition', '3__r'],
  ['a', '4th ed., rev. and updated', '4__r'],
  ['a', '10th edition', '10'],
  ['j', '20th anniversary edition', '1_____m'],
  ['j', 'Legacy edition', '1_____m'],
]) {
  check(
    `edition: ${type} ${statement}`,
    component('edition', type, [
      ['245', { a: 'Title' }],
      ['250', { a: statement }],
    ]),
    expected,
  );
}
check('edition: no 250', component('edition', 'a', [['245', { a: 'Title' }]]), '1');

for (const [value, expected] of [
  ['Volume 16', '16'],
  ['vol. 16', '16'],
  ['16', '16'],
  ['Volume 01', '1'],
  ['I', '1'],
  ['XIV', '14'],
  ['Part V', '5'],
  ['v. 4', '4'],
  ['Season two', '2'],
  ['season 2', '2'],
  ['The complete tenth season', '10'],
  ['The complete 3rd series.', '3'],
  ['The fourteenth season', '14'],
  ['Book seven', '7'],
  ['[Volume eight],', '8'],
  ['Volume twenty-one', '21'],
  ['Volume 105', '105'],
  ['Book 3 of 5', '3'],
  ['Books 01-08', '1-8'],
  ['Season two. Disc three and four', '2+3+4'],
]) {
  check(
    `volume in $n: ${value}`,
    component('volume', 'a', [['245', { a: 'Title.' }, { n: value }]]),
    expected,
  );
}

for (const [a, expectedVolume, expectedTitle] of [
  ['Demon slayer 16 :', '16', 'demonslayer'],
  ['Solo leveling. I', '1', 'sololeveling'],
  ['Animorphs. 4', '4', 'animorphs'],
  ['Demon Slayer: Kimetsu No Yaiba, vol. 14', '14', 'demonslayerkimetsunoyaiba'],
  ['Curb your enthusiasm. The complete fourth season', '4', 'curbyourenthusiasm'],
  ['Wallander [2]', '2', 'wallander'],
  ['Planet Earth III', '', 'planetearthiii'],
  ['I survived the battle of D-Day, 1944', '', 'isurvivedthebattleofdday1944'],
  ['10th anniversary', '', '10thanniversary'],
  ['9 to 5', '', '9to5'],
  ['300', '', '300'],
  ['Prize money $1,000', '', 'prizemoney1000'],
]) {
  const fields = [['245', { a }]];
  check(`volume in $a: ${a}`, component('volume', 'a', fields), expectedVolume);
  check(`title: ${a}`, component('title', 'a', fields), expectedTitle);
}

for (const [b, expected] of [
  ['season two', '2'],
  ['the complete tenth season', '10'],
  ['vol. 1, cruelty', '1'],
  ['[2]', '2'],
  ['3 mini-movies', ''],
  ['ten all-new mysteries', ''],
  ['a novel', ''],
]) {
  check(
    `volume in $b: ${b}`,
    component('volume', 'g', [['245', { a: 'Title :' }, { b }]]),
    expected,
  );
}

for (const [type, a, b, expected] of [
  ['a', 'The Sandman :', "worlds' end /", 'sandmanworldsend'],
  [
    'a',
    'Wings of fire :',
    'the brightest night : the graphic novel /',
    'wingsoffirebrightestnight',
  ],
  ['a', 'The measure :', 'a novel /', 'measure'],
  ['a', 'The message :', '[the graphic novel]', 'message'],
  [
    'a',
    'The serpent & the wings of night :',
    'a Crowns of Nyaxia novel',
    'serpentandthewingsofnight',
  ],
  ['g', 'The Vietnam War :', 'a film by Ken Burns', 'vietnamwar'],
  ['g', "Howl's moving castle =", 'Hauru no ugoku shiro', 'howlsmovingcastle'],
  ['g', 'The return of the king :', 'special extended edition', 'returnoftheking'],
  ['a', 'Holy Bible :', 'King James version', 'holybiblekingjamesversion'],
  ['g', 'Burn notice :', 'season two', 'burnnotice'],
]) {
  check(`subtitle: ${a} ${b}`, component('title', type, [['245', { a }, { b }]]), expected);
}
check(
  'subtitle = part title',
  component('title', 'a', [['245', { a: 'Lumberjanes :' }, { b: 'beware the kitten holy /' }]]),
  component('title', 'a', [['245', { a: 'Lumberjanes.' }, { p: 'Beware the kitten holy /' }]]),
);
check(
  'subtitle not used with a part title',
  component('title', 'a', [['245', { a: 'Lumberjanes :' }, { b: 'comics' }, { p: 'Stone cold' }]]),
  'lumberjanesstonecold',
);

for (const [series, expected] of [
  [['490', { a: 'Animorphs graphix ;' }, { v: '#4' }], '4'],
  [['490', { a: 'Animorphs graphix ; #4' }], '4'],
  [['830', { a: 'Animorphs graphix ;' }, { v: '4.' }], '4'],
  [['800', { a: 'Applegate, Katherine.' }, { t: 'Animorphs ;' }, { v: 'bk. 4.' }], '4'],
]) {
  // The series number counts when the title is only the series title.
  for (const title of [[{ a: 'Animorphs' }], [{ a: 'Animorphs.' }, { p: 'The message' }]]) {
    check(
      `volume in ${JSON.stringify([title, series])}`,
      component('volume', 'a', [['245', ...title], series]),
      expected,
    );
  }
  // It doesn't when the title says which book this is.
  const fields = [['245', { a: 'The message' }], series];
  check(`no volume with ${JSON.stringify(series)}`, component('volume', 'a', fields), '');
  check(`title with ${JSON.stringify(series)}`, component('title', 'a', fields), 'message');
}

// The same novel, with the series number missing, or the series named or numbered differently.
for (const [title, ...seriesFields] of [
  [
    'Bark of night',
    ['490', { a: 'An Andy Carpenter novel ;' }, { v: '19' }],
    ['490', { a: 'Andy Carpenter' }],
  ],
  [
    'Escape',
    ['490', { a: 'Billy Harney ;' }, { v: '3' }],
    ['490', { a: 'A Billy Harney thriller ;' }, { v: '3' }],
  ],
  [
    'Desert star',
    ['490', { a: 'Harry Bosch novels ;' }, { v: '24' }],
    ['490', { a: 'Renee Ballard ;' }, { v: '5' }],
  ],
  ['Grumpy monkey too many bugs', ['490', { a: 'Step into reading. Step 2' }]],
]) {
  const plain = [['245', { a: title }]];
  for (const field of seriesFields) {
    for (const name of ['title', 'volume']) {
      check(
        `${name} unaffected by series: ${title} ${JSON.stringify(field)}`,
        component(name, 'a', [...plain, field]),
        component(name, 'a', plain),
      );
    }
  }
}
// A number in the title itself still counts.
check(
  'volume in 245 wins over 490',
  component('volume', 'a', [
    ['245', { a: 'Animorphs.' }, { n: '4' }],
    ['490', { a: 'Graphix ;' }, { v: '12' }],
  ]),
  '4',
);

for (const [name, expected] of [
  ['VIZ Media, LLC,', 'viz'],
  ['Viz,', 'viz'],
  ['Twentieth Century Fox Home Entertainment,', '20thc'],
  ['20th Century Fox,', '20thc'],
  ['The Penguin Press', 'pengu'],
  ['Distributed by Warner Home Video ; New Line,', 'newli'],
  ['Distributed in the USA and Canada by Warner Home Video,', 'warne'],
  ['[Publisher not identified],', ''],
  ['Ize Press, an imprint of Yen Press,', 'ize'],
]) {
  check(
    `publisher: ${name}`,
    component('publisher', 'a', [
      ['245', { a: 'Title' }],
      ['264', { b: name }],
    ]),
    expected,
  );
}
check(
  'publisher: blank for film',
  component('publisher', 'g', [
    ['245', { a: 'Title' }],
    ['264', { b: 'Showtime,' }],
  ]),
  '',
);

for (const [type, field, expected] of [
  ['a', ['300', { a: '500 pages (large print)' }], 'l'],
  ['a', ['340', { n: 'large print' }], 'l'],
  ['a', ['250', { a: 'Large-type edition' }], 'l'],
  ['a', ['300', { a: '500 pages' }], ''],
  ['g', ['300', { a: '1 Blu-ray disc' }], 'b'],
  ['g', ['250', { a: 'DVD copy from bluray set.' }], ''],
  ['g', ['300', { a: '1 DVD' }], ''],
]) {
  check(
    `format: ${type} ${JSON.stringify(field)}`,
    component('format', type, [['245', { a: 'Title' }], field]),
    expected,
  );
}

// Same title and year, but different works or versions.

for (const [type, extent, expected] of [
  ['g', '1 videodisc (approximately 128 min.)', '5'],
  ['g', '1 videodisc (ca. 90 min.)', '4'],
  ['g', '1 videodisc (100 minutes)', '4'],
  ['g', '1 videodisc (86 minutes)', '3'],
  ['g', '1 videodisc (1 hr., 50 min.)', '4'],
  ['g', '1 videodisc (2 hours)', '5'],
  ['g', '2 videodiscs (285 min.)', 'tv'],
  ['g', '1 videodisc', ''],
  ['i', '4 audio discs (300 min.)', ''],
]) {
  check(
    `running time: ${type} ${extent}`,
    component('version', type, [
      ['245', { a: 'Title' }],
      ['300', { a: extent }],
    ]),
    expected,
  );
}
check(
  'running time from 008',
  component('version', 'g', [
    ['008', '210504s2017    nyu110            vleng d'],
    ['245', { a: 'Title' }],
  ]),
  '4',
);
check(
  'running time not used with a season number',
  component('version', 'g', [
    ['245', { a: 'Title.' }, { n: 'Season 3' }],
    ['300', { a: '4 videodiscs (763 min.)' }],
  ]),
  '',
);

for (const [field, expected] of [
  [['753', { a: 'Nintendo Switch' }], 'nsw'],
  [['753', { a: 'Nintendo Switch 2' }], 'ns2'],
  [['250', { a: 'PlayStation 5. Deluxe edition.' }], 'ps5'],
  [['250', { a: 'Xbox Series X. Xbox One.' }], 'xb1'],
  [['538', { a: 'System requirements: PlayStation 4 game console.' }], 'ps4'],
  [['538', { a: 'System requirements: Windows 10.' }], ''],
]) {
  check(
    `platform: ${JSON.stringify(field)}`,
    component('version', 'm', [['245', { a: 'Title' }], field]),
    expected,
  );
}

// Rules from the review of the test pool.

for (const [name, fields1, fields2, isSame] of [
  [
    'first book of a series named after it',
    [
      ['245', { a: 'Wingbearer' }],
      ['490', { a: 'Wingbearer ;' }, { v: 'book 1' }],
    ],
    [['245', { a: 'Wingbearer' }]],
    true,
  ],
  [
    'second book is not the first',
    [
      ['245', { a: 'Wingbearer' }],
      ['490', { a: 'Wingbearer ;' }, { v: 'book 2' }],
    ],
    [['245', { a: 'Wingbearer' }]],
    false,
  ],
  [
    'first volume from a manga imprint keeps its number',
    [
      ['245', { a: 'Naruto' }],
      ['264', { b: 'Viz,' }],
      ['490', { a: 'Naruto ;' }, { v: '1' }],
    ],
    [
      ['245', { a: 'Naruto.' }, { n: 'Vol. 1' }],
      ['264', { b: 'Viz,' }],
    ],
    true,
  ],
  [
    'level of a reader series is not a volume',
    [
      ['245', { a: 'Fly Guy presents :' }, { b: 'dogs' }],
      ['490', { a: 'Fly Guy presents' }],
      ['490', { a: 'Scholastic reader. Level 2' }],
    ],
    [
      ['245', { a: 'Fly Guy presents :' }, { b: 'dogs' }],
      ['490', { a: 'Fly Guy presents' }],
    ],
    true,
  ],
  [
    'title as subtitle or part title, number in the series',
    [
      ['245', { a: 'Cat Kid :' }, { b: 'on purpose' }],
      ['490', { a: 'Cat Kid ;' }, { v: '3' }],
    ],
    [
      ['245', { a: 'Cat Kid.' }, { p: 'On purpose' }],
      ['490', { a: 'Cat Kid ;' }, { v: '3' }],
    ],
    true,
  ],
  [
    'publisher with "A" in front',
    [
      ['245', { a: 'Title' }],
      ['264', { b: 'A Tordotcom Book, published by Tom Doherty Associates,' }],
    ],
    [
      ['245', { a: 'Title' }],
      ['264', { b: 'Tor Dot Com, Tor Publishing Group,' }],
    ],
    true,
  ],
  [
    'publication year, not copyright year',
    [
      ['008', '210504t20222020nyu'],
      ['245', { a: 'Title' }],
    ],
    [
      ['008', '210504r20222020nyu'],
      ['245', { a: 'Title' }],
    ],
    true,
  ],
]) {
  const [key1, key2] = [fields1, fields2].map((fields) =>
    ['title', 'year', 'publisher', 'volume'].map((part) => component(part, 'a', fields)).join('|'),
  );
  check(`review: ${name}: ${key1} / ${key2}`, key1 === key2, isSame);
}
check(
  'season in $p',
  ['title', 'volume']
    .map((part) =>
      component(part, 'g', [['245', { a: 'The 100.' }, { p: 'The complete first season' }]]),
    )
    .join(),
  '100,1',
);
check(
  'film with the title of its series is not isolated',
  component('volume', 'g', [
    ['245', { a: 'Pet sematary' }],
    ['490', { a: 'Pet sematary' }],
  ]),
  '',
);

// Music with no 1XX: the artist from 7XX.
for (const [type, credit, names, expected] of [
  ['j', 'Jimmy Buffett.', [['700', 'Buffett, Jimmy,']], 'buffe'],
  [
    'j',
    'Jordan Smith.',
    [
      ['710', 'Mormon Tabernacle Choir,'],
      ['700', 'Smith, Jordan,'],
    ],
    'smith',
  ],
  ['j', 'the Lumineers.', [['710', 'Lumineers (Musical group)']], 'lumin'],
  [
    'j',
    'Van Morrison and Joey DeFrancesco.',
    [
      ['700', 'DeFrancesco, Joey,'],
      ['700', 'Morrison, Van,'],
    ],
    'morri',
  ],
  ['j', '', [['700', 'Lunn, John,']], 'lunnj'],
  [
    'j',
    'various artists.',
    [
      ['700', 'Bowie, David,'],
      ['700', 'Jackson, Michael,'],
    ],
    '',
  ],
  [
    'j',
    'Jordan Smith.',
    [
      ['100', 'Porter, Gregory,'],
      ['700', 'Smith, Jordan,'],
    ],
    'porte',
  ],
  ['a', 'Jordan Smith.', [['700', 'Smith, Jordan,']], ''],
]) {
  check(
    `music artist: ${type} ${JSON.stringify([credit, names])}`,
    component('author', type, [
      ['245', { a: 'Title /' }, { c: credit }],
      ...names.map(([tag, a]) => [tag, { a }]),
    ]),
    expected,
  );
}
check(
  'music artist: not a 700 with $t',
  component('author', 'j', [
    ['245', { a: 'Title' }],
    ['700', { a: 'Bach, Johann Sebastian,' }, { t: 'Suites' }],
  ]),
  '',
);

// A number at the end of a film title is part of the title.
for (const [type, a, expectedTitle, expectedVolume] of [
  ['g', 'The equalizer 3 /', 'equalizer3', ''],
  ['g', 'The 100.', '100', ''],
  ['g', 'The equalizer. Season 3 /', 'equalizer', '3'],
  ['g', 'Wallander [2]', 'wallander', '2'],
  ['a', 'Demon slayer 3 /', 'demonslayer', '3'],
]) {
  const fields = [['245', { a }]];
  check(`film number, title: ${type} ${a}`, component('title', type, fields), expectedTitle);
  check(`film number, volume: ${type} ${a}`, component('volume', type, fields), expectedVolume);
}

// Unnumbered volumes: isolated ("u" + hash) only if the title is just the series title.

for (const [title, others, isIsolated] of [
  [
    [{ a: 'Demon slayer :' }, { b: 'kimetsu no yaiba /' }],
    [['490', { a: 'Shonen Jump manga' }]],
    true,
  ],
  [
    [{ a: 'Demon slayer :' }, { b: 'kimetsu no yaiba /' }],
    [['250', { a: 'Shonen Jump edition.' }]],
    true,
  ],
  [
    [{ a: 'Demon slayer :' }, { b: 'kimetsu no yaiba /' }],
    [
      ['264', { b: 'Viz Media,' }],
      ['490', { a: 'Demon slayer' }],
    ],
    true,
  ],
  // Not a manga imprint, and the subtitle says which book it is.
  [[{ a: 'Fly Guy presents :' }, { b: 'dogs /' }], [['490', { a: 'Fly Guy presents' }]], false],
  [[{ a: 'Wingbearer' }], [['490', { a: 'Wingbearer ;' }, { v: 'book 1' }]], false],
  [[{ a: 'Demon slayer' }], [['490', { a: 'Demon slayer = Kimetsu no yaiba' }]], true],
  [[{ a: 'Warriors, the graphic novel' }], [['830', { a: 'Warriors (Graphic novel)' }]], true],
  [[{ a: 'Animorphs' }], [['800', { a: 'Applegate, K. A.' }, { t: 'Animorphs.' }]], true],
  [[{ a: '' }], [], true],
  [[{ a: 'Pride and prejudice' }], [['490', { a: 'Penguin classics' }]], false],
  [
    [{ a: 'The serpent & the wings of night' }],
    [['490', { a: 'A Crowns of Nyaxia novel' }]],
    false,
  ],
  [[{ a: 'Project Hail Mary' }], [['490', { a: 'Random House large print' }]], false],
  [[{ a: 'Demon slayer.' }, { p: 'Undying' }], [['490', { a: 'Demon slayer' }]], false],
  [[{ a: 'Dunkirk' }], [], false],
  [[{ a: 'Demon slayer Volume 16, Undying' }], [['250', { a: 'Shonen Jump edition.' }]], false],
  [[{ a: 'Spy x family. 2 Mission start' }], [['250', { a: 'Shonen Jump edition.' }]], false],
]) {
  check(
    `isolated: ${JSON.stringify([title, others])}`,
    component('volume', 'a', [['245', ...title], ...others]).startsWith('u'),
    isIsolated,
  );
}

check(
  'series title not put in front',
  component('title', 'a', [
    ['245', { a: 'The message' }],
    ['490', { a: 'Animorphs graphix' }],
  ]),
  'message',
);

function unnumbered({ id, agency, summary, extra = [] }) {
  return component('volume', 'a', [
    ...(id ? [['001', id]] : []),
    ...(agency ? [['003', agency]] : []),
    ['245', { a: 'Demon slayer' }],
    ['490', { a: 'Demon slayer' }],
    ...(summary ? [['520', { a: summary }]] : []),
    ...extra,
  ]);
}
const subject = ['650', { a: 'Demons' }];
const local = ['999', { a: 'Shelf 4' }];
const record1 = { id: '1', agency: 'MnTest' };
check(
  'u: other fields have no effect when there is a 001 and 003',
  unnumbered({ ...record1, summary: 'Changed.', extra: [subject, local] }),
  unnumbered(record1),
);
check('u: 001 matters', unnumbered(record1) !== unnumbered({ ...record1, id: '2' }), true);
check(
  'u: 003 matters',
  unnumbered(record1) !== unnumbered({ ...record1, agency: 'MnOther' }),
  true,
);
for (const [id1, id2, agency] of [
  ['123', '456', 'OCoLC'],
  ['ocm00000123', 'ocm00000456', 'MnTest'],
  ['on1234567890', 'on1234567891', 'MnTest'],
  ['123', '456', undefined],
]) {
  check(
    `u: possible OCLC number has no effect: ${id1} ${agency}`,
    unnumbered({ id: id1, agency }),
    unnumbered({ id: id2, agency }),
  );
}
check(
  'u: without a usable 001, subjects, local fields and ISBNs have no effect',
  unnumbered({ summary: 'One.', extra: [subject, local, ['020', { a: '0593135202' }]] }),
  unnumbered({ summary: 'One.' }),
);
check(
  'u: without a usable 001, the description matters',
  unnumbered({ summary: 'One.' }) !== unnumbered({ summary: 'Two.' }),
  true,
);

const volumeOf = (n, ...others) =>
  component('volume', 'a', [['245', { a: 'Title.' }, { n }], ...others]);
check(
  'n: same text matches',
  volumeOf('Supplement,', ['500', { a: 'Note' }]),
  volumeOf('[supplement]'),
);
check('n: hash of $n', /^n.{7}$/.test(volumeOf('Supplement')), true);
check('n: different text differs', volumeOf('Supplement') !== volumeOf('Appendix'), true);
check('h: hash of long volumes', /^h.{7}$/.test(volumeOf('Volumes 1001-1002')), true);
check(
  'h: same volume matches',
  volumeOf('Vols. 1001 to 1002', ['500', { a: 'Note' }]),
  volumeOf('Volumes 1001-1002'),
);
check(
  'h: different differs',
  volumeOf('Volumes 1001-1003') !== volumeOf('Volumes 1001-1002'),
  true,
);

const electronic = (type, ...fields) => keyWithFields(type, fields).slice(-1);
function keyWithFields(type, fields) {
  return getKey({
    leader: `00000n${type}m a2200000 i 4500`,
    fields: [{ 245: { subfields: [{ a: 'Title' }] } }, ...fields],
  });
}
const with008 = (position, value) => ({ '008': `${' '.repeat(position)}${value}`.padEnd(40) });
check('electronic: 338 cr', electronic('a', { 338: { subfields: [{ b: 'cr' }] } }), 'e');
check('electronic: 338 nc', electronic('a', { 338: { subfields: [{ b: 'nc' }] } }), 'p');
check('electronic: 008/23 o', electronic('a', with008(23, 'o')), 'e');
check('electronic: 008/29 o for film', electronic('g', with008(29, 'o')), 'e');
check('electronic: 008/23 is not form of item for film', electronic('g', with008(23, 'o')), 'p');
check(
  'electronic: 337 computer',
  electronic('a', { 337: { subfields: [{ a: 'computer' }] } }),
  'e',
);

check(
  'type: always one character',
  getKey({ leader: 'short', fields: [{ 245: { subfields: [{ a: 'Title' }] } }] }).length,
  getKey({ leader: '00000nam a2200000 i 4500', fields: [{ 245: { subfields: [{ a: 'T' }] } }] })
    .length,
);

const withNumbers = (...fields) => keyWithFields('a', fields);
check(
  'ISBN and OCLC numbers have no effect',
  withNumbers(
    { '019': { subfields: [{ a: '123' }] } },
    { '020': { subfields: [{ a: '0593135202' }] } },
    { '035': { subfields: [{ a: '(OCoLC)123' }] } },
  ),
  withNumbers(),
);

console.log(`\nRan ${testsNum} checks, failed ${testsFailedNum}`);
if (testsFailedNum) {
  process.exit(1);
}
