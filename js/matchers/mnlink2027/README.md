# Matcher - mnlink2027

MNLINK 2027.1, based on Goldrush December2024_0 (`goldrush2024` v1.3.0). Returns a single matchkey.

Never uses OCLC numbers (035, 019) or ISBNs (020). Do not combine it with `isxn` or `deepdish` in a pool: those cluster on shared ISBNs, which joins large print to regular print and one volume to another.

## Components

In order, padded with underscores.

| Component | Width | Source | Compared with goldrush2024 |
|---|---|---|---|
| Title | 70 | series title (if there is a volume number and the title lacks it), 245$a, first 245$p or distinctive 245$b | volume numbers removed; 245$b only as described below |
| Year | 4 | 008, 264$c, 260$c | same |
| Edition | 7 | 250 | number (3), then flags `r` revised, `a` abridged, `x` extended (film), `m` remaster or anniversary (music) |
| Publisher | 5 | 264$b, 260$b | normalized; blank for film and sound (leader/06 g, i, j) |
| Type of record | 1 | Leader/06 | always one character |
| Title part | 30 | 245$p after the first | same |
| Volume | 8 | 245$n, 245$b, 490, 440, 8XX$v, 245$a | replaces title number |
| Author | 5 | 100, 110, 111, 130 $a | no 130 for film (leader/06 g) |
| Inclusive dates | 15 | 245$f | same |
| Format | 1 | see below | new: `l` large print, `b` Blu-ray |
| Government document number | varies | 086$a | same |
| Electronic | 1 | 338, 008, 007, 337, then text | coded fields first |

Pagination is gone.

## Volume values

- `16`: a number. `1-8`: a range. `7+1`: season 7, disc 1.
- `n` + hash: 245$n has text but no number. Hash of the normalized $n only, so the same text matches.
- `h` + hash: too long to fit. Hash of the normalized volume only.
- `u` + hash: an unidentified volume of a series, kept in a cluster of its own. See below.

### Unidentified volumes

A record gets a `u` value only if it has no volume number, no 245$n text and no 245$p, and its title is just the series title. That means one of:

- 245$a is empty.
- 245$a, or its part before ":" or "=", equals a series title from 490, 440 or 8XX. The subtitle doesn't count, because "Demon slayer : kimetsu no yaiba" still doesn't say which volume it is.
- The only series named in 490, 440 or 8XX is an imprint, or there is none, and one of those fields or 250 names an imprint in `MULTIVOLUME_IMPRINTS`, such as "Shonen Jump". A 245$a with a volume number inside it, such as "Demon slayer Volume 16, Undying", is not isolated.

The hash is made from 001 + 003, so editing other fields doesn't move the record. A 001 is not used if it has no 003, if 003 is OCoLC, or if it starts with ocm, ocn or on, because it may be an OCLC number. Those records use their description instead (fields 100 to 589). Two such records with identical descriptions share a key, and editing the description changes it.

## Where this goes beyond, or departs from, the brief

- **245$b** is used when there is no volume number and no 245$p, so that "The Sandman : worlds' end" and "The Sandman : a game of you" stay apart. Generic subtitles ("a novel", "the graphic novel"), parallel titles after "=" and packaging are ignored. MNLINK chose this over dropping 245$b altogether. The cost is that "Dunkirk" and "Dunkirk : a race against time" don't match.
- **8XX series titles** come from $t in 800, 810 and 811, because $a there is a person or body. 830 uses $a.
- **Series words** such as "graphix" and "graphic novel" are dropped from the end of the series title. Otherwise "Animorphs graphix" never equals "Animorphs". Imprint series ("Shonen Jump") are not put in front of the title.
- **440** counts as a series field, like 490.
- **Ranges and discs** stay in the volume, so that "Books 1-8" is not book 1 and one disc is not the whole season.
- **Large print** is also recognized in 245 (including $h), 260/264, 650 and 655. 245$h is only read as evidence and is not in the key.
- **Extended** is also recognized in 245, and **abridged** audiobooks in 245, 300 and 500, since 250 is often blank.
- **Publisher** prefers a 264 with second indicator 1. "Publisher not identified" counts as blank.

## Known limits

- The title is cut at 70 characters, as in goldrush2024, so works that differ only after that point match.
- **The series title is put in front of the title only when there is a volume number.** So "Pride and prejudice" matches with or without an unnumbered 490 "Penguin classics", but a numbered one ("Penguin classics ; 45") doesn't match a copy without the number. "The message" with an unnumbered 490 "Animorphs" doesn't match "Animorphs. The message".
- An unnumbered volume with no series field and no imprint in 250 can't be recognized, so it can match other such volumes.
- DVD, VHS and other video share one format value. So do CD, cassette and other audio. 3D and 4K discs count as ordinary Blu-ray.
- Records with miscoded Leader/06 stay apart.

## Tests

From the `js` directory:

- `node test/mnlink2027.mjs` runs the tests. Add `--update` to rewrite `test/assertions-mnlink2027.json`.
- `node matchers/mnlink2027/summary.mjs [folder]` compares cluster counts with goldrush2024 and lists suspicious clusters.

## Adding to reservoir-scripts

Copy the `js` folder over the one in the repository, then:

- `js/package.json`, in `scripts`: `"test-mnlink2027": "node test/mnlink2027.mjs"`
- `matchers-summary.json`: `{ "name": "mnlink2027", "type": "javascript", "script": "js/matchers/mnlink2027/mnlink2027.mjs" }`
- `js/matchers/README.md`: an entry linking to this directory
- `npm install`, `npm run biome-check` and `npm run test-mnlink2027`

On Windows, clone with `git clone -c core.autocrlf=false`. The checks expect LF line endings.

The configuration files here are examples. Replace `COMMIT_SHA` with a real commit.
