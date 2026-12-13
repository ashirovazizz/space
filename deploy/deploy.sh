#!/usr/bin/env bash
# Собирает сайт из main и выкладывает в /var/www/space.
#   deploy/deploy.sh               собрать и выложить
#   deploy/deploy.sh --if-changed  только если в репозитории или в полке появились новые коммиты (для таймера)
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin main
git -C polka fetch -q origin main
if [[ "${1:-}" == "--if-changed" && -f /var/www/space/index.html \
      && "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" \
      && "$(git -C polka rev-parse HEAD)" == "$(git -C polka rev-parse origin/main)" ]]; then
  exit 0
fi
git merge -q --ff-only origin/main
git -C polka checkout -q origin/main   # библиотека всегда из свежей полки
npm ci --no-audit --no-fund
npm run build
rsync -a --delete dist/ /var/www/space/
echo "готово: $(date -Is) $(git rev-parse --short HEAD) polka $(git -C polka rev-parse --short HEAD)"
