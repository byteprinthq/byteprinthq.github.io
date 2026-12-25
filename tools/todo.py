"""Prints what has to be written or translated for an extension: python tools/todo.py <language> <id>..."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.stdout.reconfigure(encoding='utf8')
import build
for id in sys.argv[2:]:
    e = build.EXT[id]; w = build.words(build.EN, 'ext', id) or {}
    print(json.dumps({'id': id, 'name': e['name'], 'short': e['short'], **w, 'features': {f['head']: [f['head'], f['text']] for f in e['features']}}, ensure_ascii=False, indent=1))
