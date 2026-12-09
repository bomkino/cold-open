#!/usr/bin/env bash
# Cold Open: setup script for a Codex cloud environment.
# Paste `bash codex/setup.sh` into the environment's setup script field.
# It runs with internet access before the agent starts. Every step is
# allowed to fail without stopping the rest; the agent reads the report
# at /opt/cold-open/setup-report.txt and works around anything missing.
set -u
REPORT=/opt/cold-open/setup-report.txt
mkdir -p /opt/cold-open
: > "$REPORT"
ok()   { echo "OK   $*" | tee -a "$REPORT"; }
warn() { echo "MISS $*" | tee -a "$REPORT"; }
step() { local name="$1"; shift; if "$@" >/tmp/setup-step.log 2>&1; then ok "$name"; else warn "$name (see below)"; tail -5 /tmp/setup-step.log >> "$REPORT"; fi; }

cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
echo "repo: $(pwd)  date: $(date -u)" >> "$REPORT"

# Node 22 or later.
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "$NODE_MAJOR" -lt 22 ]; then
  if [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh"; step "node 22 via nvm" bash -c ". $HOME/.nvm/nvm.sh && nvm install 22 && nvm alias default 22"; else warn "node 22 (found $NODE_MAJOR, no nvm)"; fi
fi
echo "node: $(node -v 2>/dev/null)  npm: $(npm -v 2>/dev/null)  python: $(python3 -V 2>&1)" >> "$REPORT"

# Dev dependencies from the lockfile (TypeScript, Playwright, Canva SDK types).
step "npm ci" npm ci --no-audit --no-fund

# Chromium for Playwright, in a fixed place the agent can find.
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
step "playwright chromium" npx playwright install --with-deps chromium
grep -q PLAYWRIGHT_BROWSERS_PATH "$HOME/.bashrc" 2>/dev/null || echo 'export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers' >> "$HOME/.bashrc"
echo 'export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers' > /etc/profile.d/cold-open.sh 2>/dev/null || true

# Optional checkers: PPTX read-back, PDF inspection, PPTX-to-PNG rendering.
step "python-pptx, fonttools, pillow, brotli" bash -c "python3 -m pip install --quiet python-pptx fonttools pillow brotli || python3 -m pip install --quiet --break-system-packages python-pptx fonttools pillow brotli"
if command -v apt-get >/dev/null; then
  step "apt update" apt-get update -qq
  step "poppler-utils" apt-get install -y -qq poppler-utils
  step "libreoffice-impress" apt-get install -y -qq --no-install-recommends libreoffice-impress fonts-dejavu-core
fi

# Font cache: OFL families likely in Canva's library, from google/fonts,
# so the agent can audition type with or without internet later.
FONTS=/opt/fonts-cache
FAMILIES="ofl/inter ofl/dmsans ofl/dmserifdisplay ofl/playfairdisplay ofl/librebaskerville ofl/lora ofl/cormorantgaramond ofl/ebgaramond ofl/bebasneue ofl/anton ofl/oswald ofl/archivo ofl/archivonarrow ofl/barlow ofl/barlowcondensed ofl/spacegrotesk ofl/ibmplexsans ofl/ibmplexsanscondensed ofl/ibmplexserif ofl/ibmplexmono ofl/worksans ofl/fraunces ofl/instrumentserif ofl/instrumentsans ofl/syne ofl/manrope ofl/librefranklin ofl/sourceserif4 ofl/crimsonpro ofl/abrilfatface ofl/bigshouldersdisplay ofl/leaguespartan ofl/leaguegothic ofl/courierprime ofl/spectral ofl/unbounded ofl/youngserif ofl/bodonimoda ofl/cinzel ofl/sixcaps ofl/fjallaone ofl/robotocondensed ofl/robotoserif ofl/notoserifdisplay ofl/newsreader ofl/literata ofl/gloock ofl/delagothicone ofl/chivo ofl/publicsans ofl/epilogue ofl/bricolagegrotesque ofl/montserrat ofl/opensans"
if [ ! -d "$FONTS/.git" ]; then
  step "google/fonts sparse clone" git clone --quiet --depth 1 --filter=blob:none --sparse https://github.com/google/fonts "$FONTS"
fi
if [ -d "$FONTS/.git" ]; then
  # shellcheck disable=SC2086
  step "font families checkout" git -C "$FONTS" sparse-checkout set $FAMILIES
  echo "font families present: $(ls "$FONTS/ofl" 2>/dev/null | tr '\n' ' ')" >> "$REPORT"
fi

echo "done: $(date -u)" >> "$REPORT"
cat "$REPORT"
exit 0
