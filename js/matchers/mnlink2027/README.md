# Matcher - mnlink2027

MNLINK 2027.1, based on Goldrush December2024_0 (`goldrush2024` v1.3.0). Returns a single matchkey.

Never uses OCLC numbers (035, 019) or ISBNs (020). Do not combine it with `isxn` or `deepdish` in a pool: those cluster on shared ISBNs, which joins large print to regular print and one volume to another.

## Components

In order, padded with underscores.

| Component | Width | Source | Compared with goldrush2024 |
|---|---|---|---|
| Title | 70 | 245$a (series title if it is empty), first 245$p or distinctive 245$b | volume numbers removed; 245$b only as described below |
| Year | 4 | 008, 264$c, 260$c | same, except that the publication year wins over the copyright year (008/06 = t), other than for film |
| Edition | 7 | 250 | number (3), then flags `r` revised, `a` abridged, `x` extended (film), `m` remaster or anniversary (music) |
| Publisher | 5 | 264$b, 260$b | normalized; blank for film and sound (leader/06 g, i, j) |
| Type of record | 1 | Leader/06 | always one character |
| Title part | 30 | 245$p after the first | same |
| Volume | 8 | 245$n, 245$b, 245$a, then 490, 440, 8XX$v if 245$a is only the series title | replaces title number |
| Author | 5 | 100, 110, 111, 130 $a; for music with none of these, 700, 710, 711 $a | no 130 for film (leader/06 g); added entries for music (leader/06 j) |
| Inclusive dates | 15 | 245$f | same |
| Format | 1 | see below | new: `l` large print, `b` Blu-ray |
| Version | 3 | 300$a or 008/18-20; 753, 250, 538 | new: running time for film without a season number, console for games (leader/06 m). See below |
| Government document number | varies | 086$a | same |
| Electronic | 1 | 338, 008, 007, 337, then text | coded fields first |

Pagination is gone.

## Version values

These keep apart different works with the same title and year.

- `3`, `4`, `5`: a film's running time, in steps of 25 minutes (64, 89, 114, 139...). `tv`: over four hours. This separates the 1992 and 2019 "Aladdin", both released on disc in 2019. Blank if there is a season number, because those times vary more, or if no time is given.
- `nsw`, `ps5`, `xb1`: a game's console.

## Volume values

- `16`: a number. `1-8`: a range. `7+1`: season 7, disc 1.
- `n` + hash: 245$n has text but no number. Hash of the normalized $n only, so the same text matches.
- `h` + hash: too long to fit. Hash of the normalized volume only.
- `u` + hash: an unidentified volume of a series, kept in a cluster of its own. See below.

### Series numbers

A number in 490, 440 or 8XX is used only if 245$a is just the title of that same series. So "Scholastic reader. Level 2" is not a volume. Number 1 is dropped when there is no 245$p, because copies of a first book ("Wingbearer") often leave it out. Manga imprints keep it.

### Unidentified volumes

A record gets a `u` value only if it has no volume number, no 245$n text and no 245$p, and its title is just the series title. A film is never one, nor is a record with a distinctive 245$b ("Fly Guy presents : dogs"), unless a manga imprint is named in a series field, 250 or the publisher. Otherwise, it means one of:

- 245$a is empty.
- 245$a, or its part before ":" or "=", equals a series title from 490, 440 or 8XX.
- The only series named in 490, 440 or 8XX is an imprint, or there is none, and one of those fields or 250 names an imprint in `MULTIVOLUME_IMPRINTS`, such as "Shonen Jump". A 245$a with a volume number inside it, such as "Demon slayer Volume 16, Undying", is not isolated.

The hash is made from 001 + 003, so editing other fields doesn't move the record. A 001 is not used if it has no 003, if 003 is OCoLC, or if it starts with ocm, ocn or on, because it may be an OCLC number. Those records use their description instead (fields 100 to 589). Two such records with identical descriptions share a key, and editing the description changes it.

## Where this goes beyond, or departs from, the brief

- **245$b** is used when there is no volume number and no 245$p, so that "The Sandman : worlds' end" and "The Sandman : a game of you" stay apart. Generic subtitles ("a novel", "the graphic novel"), parallel titles after "=" and packaging are ignored. MNLINK chose this over dropping 245$b altogether. The cost is that "Dunkirk" and "Dunkirk : a race against time" don't match.
- **8XX series titles** come from $t in 800, 810 and 811, because $a there is a person or body. 830 uses $a.
- **Series words** such as "graphix" and "graphic novel" are dropped from the end of the series title. Otherwise "Animorphs graphix" never equals "Animorphs".
- **440** counts as a series field, like 490.
- **Ranges and discs** stay in the volume, so that "Books 1-8" is not book 1 and one disc is not the whole season.
- **Large print** is also recognized in 245 (including $h), 260/264, 650 and 655. 245$h is only read as evidence and is not in the key.
- **Extended** is also recognized in 245, and **abridged** audiobooks in 245, 300 and 500, since 250 is often blank.
- **Publisher** prefers a 264 with second indicator 1. "Publisher not identified" counts as blank.
- **Music artist**: about a quarter of music records have no 1XX. For those, the author is the 7XX name that comes first in 245$c, or the only 7XX name. It is blank if neither applies, as for most compilations and soundtracks.

## Known limits

- The title is cut at 70 characters, as in goldrush2024, so works that differ only after that point match.
- **The series fields count only when 245$a is just the series title**, as in "Demon slayer" with 490 "Demon slayer ; 16". Otherwise a novel would be split by whether, and how, the cataloger entered the series: "Bark of night" with and without "Andy Carpenter ; 19". The cost is that "The message" with 490 "Animorphs ; 4" doesn't match "Animorphs. 4, The message".
- Two copies of one film don't match if their running times fall in different steps (88 and 91 minutes), or if only one gives a time. Two different films with the same title and year match if their times are close.
- For film, a plain number at the end of 245$a is part of the title: "The equalizer 3" is not season 3 of "The equalizer". So "Cars 3" doesn't match "Cars" with $n "3".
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
