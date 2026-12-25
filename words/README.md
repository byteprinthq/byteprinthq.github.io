# The words of the site

One folder for each language, the same files in each: `ui.json`, `pages.json`, `ext/<id>.json`, `games/<game>.json`, `guides/<guide>.json`.
English is the source. What the README of an extension says about its features ("Every feature in pictures") is read from there and stands in no English file here.

## An extension in English (`en/ext/<id>.json`)

| Key | What |
|---|---|
| `title` | What people type into a search engine, then the name if it fits. 40 to 60 characters, unique. Contains "Pterodactyl" |
| `description` | For the list of results. 120 to 158 characters, unique, one or two full sentences, contains "Pterodactyl v2" |
| `line` | Stands under the name in the title. At most 65 characters, no full stop, says what it does in search words |
| `problem` | Two paragraphs. First the trouble a person has today, concrete, 30 to 45 words. Then what the extension does about it, 35 to 55 words |
| `qa` | 4 or 5 pairs. Questions as people ask them, answers of 1 to 3 sentences, only what the README says |
| `limits` | 3 to 6 sentences: what it cannot do and what was not tried with the real thing, from the README. The honest ones first |

## A translation (`<language>/ext/<id>.json`)

The same keys and the same number of entries, and two more:

- `short`: the sentence of the public list (`description` of the extension in `cache/list.json`), translated.
- `features`: for every feature of the README: `"English heading": ["heading", "sentence"]`. The key is the English heading exactly as it stands there.
  `python tools/todo.py <language> <id>` prints everything that has to be translated.

Between backticks stands code: never translated, never changed. Names stay: Byteprint, Roost, Zrzur, Pterodactyl, byp, the names of extensions (Market, Tools for Rust), of games and programs.

## Words that wait for a release

Words may be written before their extension or its new version is public. Nothing of them shows until then, and the nightly build changes over by itself:

- `ext/<id>.json` of an extension that is not on the public list is not used.
- `ext/plans@plans-2.0.0.json` takes the place of `ext/plans.json` as soon as Plans 2.0.0 or newer is on the list. The same works for a page of a game:
  `games/terraria@terraria-1.0.0.json`. Afterwards the old file can be deleted and the new one renamed.
- `python tools/preview.py <id>=<folder of the extension>` builds the site as it will be then, into `.preview/out/`.

## How we write

Plain, short sentences, as one says it to a friend who runs a server. Say what happens, not how great it is. No "powerful, seamless, effortless, ultimate, unlock, boost, robust, simply".
No dashes as punctuation, no middle dots, no arrows, no exclamation marks, no capitals for effect, no rhetorical triples. No comparison with other products, no numbers that stand nowhere.
Never the name of another chat platform; only Zrzur. In translations: the usual words of people who run game servers in that language, not word for word; informal "du" in German, "tú" in Spanish, "vous" in French, «вы» in Russian, 你 in Chinese, Modern Standard Arabic.
