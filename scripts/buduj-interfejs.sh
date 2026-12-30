#!/usr/bin/env bash
# Nowy interfejs Makietki (React, plan przejścia – etap 1): interfejs/src → js/react/.
# Używają go: wdrożenie (scripts/buduj-strone.sh), testy (.github/workflows/testy.yml, tests/react-wyspy.test.cjs)
# i praca na własnym komputerze. Pakiety instaluje tylko, gdy ich brak albo zmienił się package-lock.json.
set -euo pipefail
cd "$(dirname "$0")/../interfejs"
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  npm ci --no-audit --no-fund --loglevel=error
fi
npm run --silent buduj
echo "Nowy interfejs zbudowany w js/react/"
