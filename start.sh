#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-web}"
export OPENCODE_WEB_DIR

[[ "$PORT" =~ ^[0-9]+$ ]] || { printf 'PORT must be numeric, got %s\n' "$PORT" >&2; exit 1; }
(( PORT > 0 && PORT < 65536 )) || { printf 'PORT must be between 1 and 65535.\n' >&2; exit 1; }

cd "$PROJECT_DIR"
if [[ -f package.json ]]; then
  /usr/bin/time -p npm install --ignore-scripts --no-audit --no-fund
  has_build="$(/usr/bin/time -p node -e "const p=require('./package.json'); process.stdout.write(p.scripts && p.scripts.build ? 'yes' : 'no')")"
else
  has_build=no
fi

/usr/bin/time -p mkdir -p "$DIST_DIR"
if [[ "$has_build" == yes ]]; then
  /usr/bin/time -p npm run build
else
  /usr/bin/time -p cp -- index.html styles.css game.js "$DIST_DIR/"
fi
/usr/bin/time -p test -s "$DIST_DIR/index.html"
/usr/bin/time -p mkdir -p "$OPENCODE_WEB_DIR"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); const [project,directory,metadata]=process.argv.slice(1); fs.writeFileSync(path.join(metadata,"deployment-output.json"), JSON.stringify({project,directory},null,2)+"\n");' "$PROJECT_DIR" "$DIST_DIR" "$OPENCODE_WEB_DIR"
printf 'Serving %s on port %s\n' "$DIST_DIR" "$PORT"
/usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIST_DIR"
