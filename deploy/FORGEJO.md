# Forgejo на git.ashirovazizz.space — задание для агента на сервере

Цель: свой git-хостинг на этом же VPS. Репозитории сайта и «Полки» переезжают туда с GitHub, сайт собирается из Forgejo, редактор `/admin/` потом переключится на него.

Правила:
- DNS не трогаешь, это делает владелец.
- Другие сервисы на сервере (кроме Caddy, куда добавляется один блок) не трогаешь.
- Пароли и токены не выводишь в отчёт и не просишь присылать их в чат. Где нужен пароль или токен, команду запускает владелец сам.
- Если шаг не сходится с тем, что видишь на сервере, остановись и спроси.
- В отчёте нет IP-адресов и данных сервера.

## 0. До начала (владелец)
A-запись `git.ashirovazizz.space` → IP этого сервера. Проверь: `getent hosts git.ashirovazizz.space` должен вернуть адрес этого сервера; если нет, подожди и не продолжай с шага 4.

## 1. Проверки
- `free -h`, `df -h /var` — Forgejo с SQLite хватает ~300 МБ RAM и пары ГБ диска.
- `ss -ltnp | grep ':3000 '` — порт 3000 свободен. Если занят, возьми другой и замени `3000` ниже везде.
- `git --version`; `gpg --version`.

## 2. Установка (последний LTS, не latest)
Версия: последний релиз ветки **LTS** со страницы https://forgejo.org/releases/ (на декабрь 2026 это v15.0.x). Нужна версия не ниже 12 — с ней работает редактор сайта.
```bash
V=15.0.13   # подставь актуальный LTS-патч
cd /tmp
curl -fLO https://codeberg.org/forgejo/forgejo/releases/download/v$V/forgejo-$V-linux-amd64
curl -fLO https://codeberg.org/forgejo/forgejo/releases/download/v$V/forgejo-$V-linux-amd64.asc
gpg --keyserver keys.openpgp.org --recv EB114F5E6C0DC2BCDD183550A4B61A2DC5923710
gpg --verify forgejo-$V-linux-amd64.asc forgejo-$V-linux-amd64   # должно быть "Good signature"
sudo install -m 755 forgejo-$V-linux-amd64 /usr/local/bin/forgejo
```
Если подпись не сходится — остановись. Архитектура не amd64 (`uname -m`) — возьми соответствующий файл.

Пользователь и каталоги (Debian/Ubuntu; на RHEL — `groupadd`/`useradd`, см. документацию Forgejo):
```bash
sudo adduser --system --shell /bin/bash --gecos 'Git Version Control' --group --disabled-password --home /home/git git
sudo mkdir -p /var/lib/forgejo/custom/public /etc/forgejo /var/backups/forgejo
sudo chown -R git:git /var/lib/forgejo /var/backups/forgejo && sudo chmod 750 /var/lib/forgejo /var/backups/forgejo
sudo chown root:git /etc/forgejo && sudo chmod 770 /etc/forgejo
```

## 3. Конфигурация
Секреты сгенерируй на месте и подставь, в отчёт не выводи:
```bash
SK=$(forgejo generate secret SECRET_KEY); IT=$(forgejo generate secret INTERNAL_TOKEN); JW=$(forgejo generate secret JWT_SECRET)
sudo tee /etc/forgejo/app.ini >/dev/null <<INI
APP_NAME = git · ashirovazizz.space
RUN_USER = git
RUN_MODE = prod
WORK_PATH = /var/lib/forgejo

[server]
PROTOCOL = http
DOMAIN = git.ashirovazizz.space
ROOT_URL = https://git.ashirovazizz.space/
HTTP_ADDR = 127.0.0.1
HTTP_PORT = 3000
DISABLE_SSH = true
START_SSH_SERVER = false
LFS_START_SERVER = false
OFFLINE_MODE = true

[database]
DB_TYPE = sqlite3
PATH = /var/lib/forgejo/data/forgejo.db

[repository]
ROOT = /var/lib/forgejo/data/forgejo-repositories
DEFAULT_BRANCH = main

[service]
DISABLE_REGISTRATION = true
DEFAULT_KEEP_EMAIL_PRIVATE = true

[openid]
ENABLE_OPENID_SIGNIN = false
ENABLE_OPENID_SIGNUP = false

[mailer]
ENABLED = false

[security]
INSTALL_LOCK = true
SECRET_KEY = $SK
INTERNAL_TOKEN = $IT

[oauth2]
JWT_SECRET = $JW

; редактор сайта (/admin/) ходит в API Forgejo из браузера с домена сайта
[cors]
ENABLED = true
ALLOW_DOMAIN = https://ashirovazizz.space,https://new.ashirovazizz.space
METHODS = GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS
HEADERS = Content-Type,User-Agent,Authorization
ALLOW_CREDENTIALS = false

[log]
MODE = console
LEVEL = Info
INI
unset SK IT JW
sudo chmod 750 /etc/forgejo && sudo chown root:git /etc/forgejo/app.ini && sudo chmod 640 /etc/forgejo/app.ini
```
Поисковые и ИИ-краулеры не нужны — всё публичное и так есть на сайте:
```bash
printf 'User-agent: *\nDisallow: /\n' | sudo -u git tee /var/lib/forgejo/custom/public/robots.txt >/dev/null
```

systemd-юнит — официальный из `contrib`:
```bash
sudo curl -fLo /etc/systemd/system/forgejo.service https://codeberg.org/forgejo/forgejo/raw/branch/forgejo/contrib/systemd/forgejo.service
```
Открой его и проверь: `User=git`, `WorkingDirectory=/var/lib/forgejo/`, `ExecStart=/usr/local/bin/forgejo web --config /etc/forgejo/app.ini`, `FORGEJO_WORK_DIR=/var/lib/forgejo`. Строки про MySQL/PostgreSQL оставь закомментированными. Затем:
```bash
sudo systemctl daemon-reload && sudo systemctl enable --now forgejo
curl -s http://127.0.0.1:3000/api/v1/version   # {"version":"15.0.…"}
```

## 4. Caddy
Добавь в конфигурацию Caddy блок (рядом с блоками сайта):
```
git.ashirovazizz.space {
	encode zstd gzip
	reverse_proxy 127.0.0.1:3000
}
```
`caddy validate --config /etc/caddy/Caddyfile` (или где лежит конфиг), `sudo systemctl reload caddy`. Проверь, что `https://git.ashirovazizz.space/` открывается и регистрации нет.

Проверка CORS для редактора — в ответе должен быть `Access-Control-Allow-Origin: https://new.ashirovazizz.space`:
```bash
curl -si -X OPTIONS https://git.ashirovazizz.space/api/v1/version \
  -H 'Origin: https://new.ashirovazizz.space' \
  -H 'Access-Control-Request-Method: GET' \
  -H 'Access-Control-Request-Headers: authorization' | grep -i '^access-control'
```

## 5. Учётная запись (владелец сам, пароль увидит только он)
Попроси владельца выполнить в своём терминале на сервере (имя `ashirovazizz` — такое же, как на GitHub, на нём держатся пути к подмодулю «Полки»):
```bash
sudo -u git forgejo -w /var/lib/forgejo -c /etc/forgejo/app.ini admin user create \
  --username ashirovazizz --email <почта> --admin --random-password --random-password-length 20
```
Владелец входит на `https://git.ashirovazizz.space/`, меняет пароль, включает двухфакторную аутентификацию (Настройки → Безопасность).

## 6. Перенос репозиториев (владелец, в веб-интерфейсе)
«+» → «Новая миграция» → GitHub:
- `https://github.com/ashirovazizz/space` → владелец `ashirovazizz`, имя `space`, **публичный**, не зеркало (обычный репозиторий);
- `https://github.com/ashirovazizz/polka` → `polka`, публичный, не зеркало.

Токен GitHub для публичных репозиториев не нужен. `radar1` пока не переносим.

## 7. Сайт собирается из Forgejo
Только после того, как владелец сделал шаги 5 и 6 и репозитории `space` и `polka` видны на `https://git.ashirovazizz.space/ashirovazizz`.
```bash
cd /home/site/space
sudo -u site git remote set-url origin http://127.0.0.1:3000/ashirovazizz/space.git
sudo -u site git fetch origin && sudo -u site git merge --ff-only origin/main
sudo -u site git submodule sync      # подмодуль «Полки» теперь тоже из Forgejo (путь в .gitmodules относительный)
sudo -u site git -C polka remote -v  # должно быть http://127.0.0.1:3000/ashirovazizz/polka
sudo -u site deploy/deploy.sh
```
Заодно таймер: в `/etc/systemd/system/space-deploy.timer` должно быть `OnUnitActiveSec=2min`; если там 10min — поправь, `daemon-reload`, `systemctl restart space-deploy.timer`.

## 8. Бэкап
Ежедневная копия Forgejo (репозитории + база), хранить 14 дней:
```bash
sudo tee /etc/systemd/system/forgejo-backup.service >/dev/null <<'UNIT'
[Unit]
Description=Forgejo dump
[Service]
Type=oneshot
User=git
WorkingDirectory=/var/lib/forgejo
ExecStart=/bin/sh -c '/usr/local/bin/forgejo -w /var/lib/forgejo -c /etc/forgejo/app.ini dump -q --type tar.gz -t /var/lib/forgejo/tmp --file /var/backups/forgejo/forgejo-$(date +%%F).tar.gz && find /var/backups/forgejo -name "forgejo-*.tar.gz" -mtime +14 -delete'
UNIT
sudo tee /etc/systemd/system/forgejo-backup.timer >/dev/null <<'UNIT'
[Unit]
Description=Daily Forgejo dump
[Timer]
OnCalendar=*-*-* 04:20
Persistent=true
[Install]
WantedBy=timers.target
UNIT
sudo -u git mkdir -p /var/lib/forgejo/tmp
sudo systemctl daemon-reload && sudo systemctl enable --now forgejo-backup.timer
sudo systemctl start forgejo-backup.service && ls -lh /var/backups/forgejo
```
Копия лежит на том же сервере — от поломки диска она не спасает. Внешнюю копию владелец решит отдельно (см. шаг 9).

## 9. Необязательно: GitHub как запасная копия (владелец)
Если владелец хочет, чтобы GitHub оставался зеркалом (и сайт «Полки» на GitHub Pages обновлялся): в Forgejo, в настройках репозитория → «Синхронизация» → «Push-зеркало», адрес `https://github.com/ashirovazizz/<репозиторий>.git`, логин `ashirovazizz`, пароль — fine-grained токен GitHub (Contents: Read and write, только этот репозиторий). Токен вводит сам владелец в форме Forgejo.

## 10. Отчёт владельцу
Коротко: версия Forgejo, работает ли `https://git.ashirovazizz.space/`, результат проверки CORS, сайт собран из Forgejo (строка `готово: …` из deploy.sh), бэкап создан, что осталось сделать владельцу (шаги 5, 6, 9). Без IP, паролей и токенов.
