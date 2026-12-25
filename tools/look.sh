#!/usr/bin/env bash
# look.sh <plan.json>: looks at the finished site in a browser on the test server; pictures and result.json come back to shots/. One place of slot.sh, nothing stays there.
set -eo pipefail; cd "$(dirname "$0")/.."; w=/root/site-look; s=../server/s.sh; plan=${1:?plan}
stamp=$(cd out && find p s w f i -type f 2>/dev/null | wc -l)
there=$(bash $s "mkdir -p $w; cat $w/stamp 2>/dev/null" || true)
if [ "$there" = "$stamp" ]; then (cd out && tar --exclude=./p --exclude=./s -czf - .) | bash $s "cd $w && mkdir -p out && find out -name '*.html' -delete && tar -xzmf - -C out"; else tar -cf - out | bash $s "cd $w && rm -rf out && tar -xmf - && echo $stamp > stamp"; fi
if [ -d shots/share ]; then tar -cf - -C shots share | bash $s "tar -xmf - -C $w"; fi
tar -cf - -C tools look.mjs -C "$(cd "$(dirname "$plan")" && pwd)" "$(basename "$plan")" | bash $s "tar -xmf - -C $w && cd $w && rm -rf shots && { [ "$(basename "$plan")" = plan.json ] || mv "$(basename "$plan")" plan.json; }"
for try in 1 2 3 4 5 6 7 8; do code=0; bash ../server/slot.sh "docker run --rm --cpu-shares 128 --cpus 2 --memory 1500m --shm-size 512m -v $w:/w -w /w byteprint-browser:1 timeout 500 node look.mjs out shots plan.json" || code=$?; [ $code = 75 ] || break; done; [ $code = 0 ]
mkdir -p shots; bash $s "cd $w/shots && tar -cf - ." | tar -xmf - -C shots
