"""Compares every command the site shows with the help of byp: python tools/check_lines.py [path of byp]. Without a path the help is read from the source of byp in cache/byteprint."""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.stdout.reconfigure(encoding='utf8')
import build
src = ''.join(build.read('cache', 'byteprint', 'src', f) for f in sorted(os.listdir(build.at('cache', 'byteprint', 'src'))) if f.endswith('.rs'))
help_ = subprocess.run([sys.argv[1], '--help'], capture_output=True, text=True, encoding='utf8').stdout if sys.argv[1:] else src
known = set(re.findall(r'^\s*byp ([a-z-]+)', help_, re.M) if sys.argv[1:] else re.findall(r'^    \("([a-z-]+)[^"]*", "', build.read('cache', 'byteprint', 'src', 'main.rs'), re.M)) | set(re.findall(r'Also: byp ([a-z-]+)', help_)); flags = set(re.findall(r'(--[a-z-]+)', help_))
ours = json.dumps([build.load(*os.path.relpath(os.path.join(d, f), build.HERE).split(os.sep)) for d, _, fs in os.walk(build.at('words')) for f in fs if f.endswith('.json')], ensure_ascii=False)  # what we wrote ourselves
kits = {k['id'] for k in build.load('cache', 'list.json').get('kits', [])}; bad = []; seen = set()
for folder, _, files in os.walk(build.at('out')):
    for f in files:
        if f != 'index.md': continue
        text = open(os.path.join(folder, f), encoding='utf8').read()
        for line in re.findall(r'`(byp [^`\n]+)`|^ *(byp [a-z][^\n]*)$', text, re.M): seen.add(line[0] or line[1])
        for line in re.findall(r'curl -[^\n`]*', text): seen.add(line.strip())
for line in sorted(seen):
    if line.startswith('curl'):
        if line != build.CURL: bad.append(line)
        continue
    parts = line.split()[1:]; name, rest = parts[0], [p for p in parts[1:] if not p.startswith('--')]
    if name.startswith('--') and name in flags: continue
    if name not in known: bad.append(f'{line}: no such command'); continue
    bad += [f'{line}: no flag {p}' for p in parts if p.startswith('--') and p.split('=')[0] not in flags]
    if name in ('install', 'off', 'on', 'remove', 'update', 'show', 'query') and rest:
        what = rest[0].removeprefix(build.GITHUB).removesuffix('.byp').rstrip('/')
        if what not in build.EXT and not what.startswith('<'): bad.append(f'{line}: not on the list')
    if name == 'kit' and rest and rest[0] not in kits | {'save'}: bad.append(f'{line}: no such kit')
soft = [b for b in bad if not b.startswith('curl') and b.split(': ')[0] not in ours]  # stands only in a README: named, but it does not hold the site up
print(len(seen), 'commands,', len(known), 'known to byp'); [print('  ' + b + (' (from a README, does not stop the site)' if b in soft else '')) for b in bad]; sys.exit(1 if len(bad) > len(soft) else 0)
