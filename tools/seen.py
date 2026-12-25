"""Says that the words of an extension were compared with its README as it is now: python tools/seen.py <id>... or all. build.py names those whose README changed since."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import build
seen = {i: f for i, f in build.SEEN.items() if i in build.EXT}
for id in (build.EXT if sys.argv[1:] == ['all'] else sys.argv[1:]): seen[id] = build.EXT[id]['fingerprint']
json.dump(dict(sorted(seen.items())), open(build.at('words', 'seen.json'), 'w', encoding='utf8', newline='\n'), indent=1); print(len(seen), 'marked')
