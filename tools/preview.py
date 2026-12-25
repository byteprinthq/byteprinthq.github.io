"""Builds the site as it will be when extensions that are not public yet are on the list: python tools/preview.py <id>=<folder>... The result, with all checks, lies in .preview/."""
import json, os, re, shutil, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent.parent; box = HERE / '.preview'; sys.stdout.reconfigure(encoding='utf8', line_buffering=True)
if not sys.argv[1:]: sys.exit(__doc__)
skip = shutil.ignore_patterns('.git', 'dist', 'node_modules', 'tests', 'target', 'database', 'resources', '__pycache__', '*.php', '.dev')
shutil.rmtree(box, ignore_errors=True); box.mkdir()
for f in ('build.py', 'safe.py', 'fetch.py', 'check.py', 'settings.json', 'structure.json', 'style.css', 'copy.js'): shutil.copy(HERE / f, box / f)
for d in ('art', 'words', 'tools', 'cache'): shutil.copytree(HERE / d, box / d, ignore=skip)
listed = json.loads((box / 'cache/list.json').read_text(encoding='utf8')); have = {e['id']: e for e in listed['extensions']}
for one in sys.argv[1:]:
    id, folder = one.split('=', 1); about = json.loads((Path(folder) / 'extension.json').read_text(encoding='utf8')); v = about['version']; to = box / 'cache' / id
    new = {**have['market'], **have.get(id, {}), 'id': id, 'name': about['name'], 'version': v, 'date': max(e['date'] for e in have.values()), 'description': about['description'], 'file': f'https://github.com/byteprinthq/{id}/releases/download/v{v}/{id}-{v}.byp'}
    listed['extensions'] = [e for e in listed['extensions'] if e['id'] != id] + [new]; shutil.rmtree(to, ignore_errors=True); (to / 'art').mkdir(parents=True)
    for f in ('README.md', 'CHANGELOG.md'): shutil.copy(Path(folder) / f, to / f)
    for f in (Path(folder) / 'art').iterdir():
        if f.is_file(): shutil.copy(f, to / 'art' / f.name)
(box / 'cache/list.json').write_text(json.dumps(listed), encoding='utf8'); bad = 0
for tool in ('build.py', 'check.py', 'tools/check_words.py', 'tools/check_lines.py'): bad += subprocess.run([sys.executable, tool], cwd=box, env={**os.environ, 'PYTHONIOENCODING': 'utf8'}).returncode != 0
print('ready in .preview/out' if not bad else f'{bad} checks to look at'); sys.exit(1 if bad else 0)
