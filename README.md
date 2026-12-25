# The website of Byteprint

Pages that explain every extension of [Byteprint](https://github.com/byteprinthq) in seven languages, so that people find them: one page for each extension and each game, guides, and what is new.
Made by [Zrzur](https://zrzur.com). Plain HTML and CSS, one small script for the Copy buttons, no counters, nothing from other servers.

## Build

    pip install -r requirements.txt
    python fetch.py         gets the public list and every released extension from GitHub into cache/
    python build.py         writes the site into out/
    python check.py         links, titles, languages, headings, pictures, contrast, weight, and that nothing foreign stands on a page
    python tools/check_lines.py   every command on the pages against the help of byp
    python tests/hostile.py       builds from repositories somebody tampered with; has to stop or come out harmless; ends with "81 tried, 0 wrong"
    python tests/new.py           new extensions without words, changed READMEs and words that wait for a release have to go through

Version, date, features, pictures and changes are read from the repositories, so a page is never older than the release. An extension that is on the public list appears
by itself. Until its words are written, its page says in every language what its README and the list say, in English and with a note about that. A feature that is new in a README is shown the same way.
`build.py` names both and goes on. The workflow does all of this every night.

## What comes from the repositories

It is read as data somebody else could have changed (`safe.py`). Names, versions, addresses, pictures and icons have one allowed form, and anything else stops the build with a plain message.
A new extension without words here is left out instead until it is right, so that it cannot hold the others up. The build names it.
Free text is escaped. The command that installs byp stands in `settings.json` and is only compared with the README of byp. When the two differ, nothing is published until a person has looked.

## Where things are

| | |
|---|---|
| `settings.json` | the address of the site and where the list lies |
| `structure.json` | languages, groups, games, what goes well together |
| `words/` | all texts, one folder for each language. How to write them: [words/README.md](words/README.md) |
| `worlds.json`, `tools/draw.mjs` | which drawn world of the theme Roost lies behind which page |
| `tools/check_words.py`, `tools/todo.py` | compare a language with English, print what is to be translated |
| `tools/seen.py` | after comparing the words with a changed README |
| `tools/look.sh`, `tools/share.py` | look at pages in a real browser on our test server, draw the pictures for shared links |

## Another address

Change `base` in `settings.json` and build. For the old home: build it once more with the old address, then `python build.py --moved https://new.example/`
writes `out-moved/`, where every old address leads to its new one, for people and for search engines. Publish that folder at the old place.

## Licence

The texts and pictures belong to Zrzur. The font Rubik is under the [SIL Open Font License](art/fonts/OFL.txt).
