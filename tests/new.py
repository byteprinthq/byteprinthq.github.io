"""Puts new extensions without words and changed READMEs into a copy of the site: python tests/new.py, after fetch.py.
The build and all checks have to go through, and every page has to say what it can say. Ends with 0 only then."""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parent.parent; sys.stdout.reconfigure(encoding='utf8', line_buffering=True)
box = Path(tempfile.mkdtemp(prefix='.test-', dir=HERE)); bad = tried = 0
def say(name, good, why=''):
    global bad, tried; tried += 1; bad += not good; print('  ok  ' if good else '  BAD ', name, '' if good else f'\n       {why}')
def run(*a): r = subprocess.run([sys.executable, *a], cwd=box, capture_output=True, text=True, encoding='utf8', env={**os.environ, 'PYTHONIOENCODING': 'utf8'}); return r.returncode, r.stdout + r.stderr
def put(file, text): p = box / 'cache' / file; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(text, encoding='utf8')
def page(path): p = box / 'out' / path / 'index.html'; return p.read_text(encoding='utf8') if p.exists() else ''
README = '''# Harbour

Harbour keeps the boats of your server in order.

Made by [Zrzur](https://zrzur.com), part of Byteprint.

![A page](art/page.webp)

## What you get

A page "Harbour" on every server:

- **Boats** in a list — sorted by name,
  over two lines
- A link to [the docs](docs/more.md)

## Every feature in pictures

### See the boats

All boats → on one page. `byp harbour sail` is no command.

![All boats](art/page.webp)

### A feature without a sentence

![An old kind of picture](art/old.gif)

### In Arabic and on a phone

<img src="art/arabic.webp" alt="Arabic">

## Limits

- Boats that sank are not raised.
'''
try:
    for f in ('build.py', 'safe.py', 'fetch.py', 'check.py', 'settings.json', 'structure.json', 'style.css', 'copy.js'): shutil.copy(HERE / f, box / f)
    for d in ('art', 'words', 'tools'): shutil.copytree(HERE / d, box / d, ignore=shutil.ignore_patterns('__pycache__'))
    shutil.copytree(HERE / 'cache', box / 'cache', ignore=shutil.ignore_patterns('.git', 'dist', 'node_modules', 'tests', 'target', 'database', 'resources', '*.php'))
    listed = json.loads((box / 'cache/list.json').read_text(encoding='utf8')); like = next(e for e in listed['extensions'] if e['id'] == 'market')
    def new(id, name, text, **more): listed['extensions'].append({**like, 'id': id, 'name': name, 'version': '1.0.0', 'date': '2026-12-25', 'description': text, 'file': f'https://github.com/byteprinthq/{id}/releases/download/v1.0.0/{id}-1.0.0.byp', **more})
    new('harbour', 'Harbour', 'Boats of your server in order.'); put('harbour/README.md', README); put('harbour/CHANGELOG.md', '# Changelog\n\n## 1.0.0\n\n- First version\n')
    for f in ('page.webp', 'arabic.webp', 'icon.svg'): (box / 'cache/harbour/art').mkdir(parents=True, exist_ok=True); shutil.copy(box / 'cache/market/art' / f, box / 'cache/harbour/art' / f)
    new('empty', 'Empty', 'Only an entry on the list.')                      # its repository cannot be read yet
    new('twin', 'Harbour', 'The same name once more.'); put('twin/README.md', '')
    new('odd', 'Odd', 'Its icon carries a script.'); put('odd/README.md', '# Odd\n'); put('odd/art/icon.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')
    (box / 'cache/list.json').write_text(json.dumps(listed), encoding='utf8')
    old = (box / 'cache/logs/README.md').read_text(encoding='utf8'); heads = re.findall(r'^### (.+)$', old, re.M); assert heads
    put('logs/README.md', old.replace(f'### {heads[0]}\n', '### A heading nobody translated\n', 1).replace('## Limits', '## Borders'))
    put('news/README.md', '# News\n\nWritten anew, without any part the site knows.\n')
    (box / 'words/de/ext/files.json').unlink()                                # translated into six languages only
    for d in (box / 'words').iterdir():                                       # words that wait: for an extension, for a version, and for one that is there
        if not (d / 'ext/market.json').exists(): continue
        for f, line in (('ghost', 'GHOST LINE'), ('market@market-999.0.0', 'TOO EARLY'), ('market@market-0.0.1', 'IN TIME'), ('market@ghost-0.0.1', 'OTHER GHOST')): (d / f'ext/{f}.json').write_text(json.dumps({**json.loads((d / 'ext/market.json').read_text(encoding='utf8')), 'line': line}), encoding='utf8')
    code, out = run('build.py'); say('the build goes through', code == 0, out[-600:])
    for part in ('harbour: no words yet', 'empty: no words yet', 'odd: LEFT OUT', 'A heading nobody translated', 'news: the README changed', 'de/files: no words yet'): say(f'it names: {part}', part in out, out[-1500:])
    langs = [''] + [l[1] for l in json.loads((box / 'structure.json').read_text(encoding='utf8'))['languages'] if l[1]]; ui = {l[1]: json.loads((box / 'words' / l[0] / 'ui.json').read_text(encoding='utf8')) for l in json.loads((box / 'structure.json').read_text(encoding='utf8'))['languages']}
    for d in langs:
        at = f'{d}/' if d else ''; h, e, n = (page(f'{at}extensions/{i}') for i in ('harbour', 'empty', 'logs')); en = 'lang="en" dir="ltr"'
        say(f'{d or "en"}: the new one says what its README says', all(x in h for x in ('keeps the boats', 'sorted by name, over two lines', 'All boats &gt; on one page', 'Boats that sank', 'byp install ', 'First version')), h[:300])
        say(f'{d or "en"}: its points stand below their sentence', h.find('on every server:') < h.find('sorted by name') and 0 < h.find('on every server:'))
        say(f'{d or "en"}: one that is only on the list has a page', 'Only an entry on the list' in e)
        say(f'{d or "en"}: a new feature of a known one is shown', 'A heading nobody translated' in n)
        if d: say(f'{d}: a note says that the text is English', ui[d]['plain_note'] in h and en in h and ui[d]['part_note'] in n and ui[d]['plain_note'] not in n)
        say(f'{d or "en"}: it stands in the list of extensions', 'extensions/harbour/' in page(f'{at}extensions') and 'extensions/harbour/' in page(f'{at}new'))
        say(f'{d or "en"}: the one that is not right has no page', not page(f'{at}extensions/odd'))
    everything = ''.join(p.read_text(encoding='utf8') for f in ('*.html', '*.md', '*.txt', '*.xml') for p in (box / 'out').rglob(f))
    say('words without a public extension do not show', 'GHOST' not in everything and 'extensions/ghost' not in everything); say('words for a later version do not show', 'TOO EARLY' not in everything)
    say('words for the version that is out take over in every language', all('IN TIME' in page((f'{d}/' if d else '') + 'extensions/market') for d in langs))
    say('de: a missing translation shows the English words', ui['de']['plain_note'] in page('de/extensions/files'))
    for tool in ('check.py', 'tools/check_lines.py'): code, out = run(tool); say(f'{tool} goes through', code == 0, out[-900:])
finally: shutil.rmtree(box, ignore_errors=True)
print(f'{tried} tried, {bad} wrong'); sys.exit(1 if bad or not tried else 0)
