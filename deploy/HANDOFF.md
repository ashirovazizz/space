# Задание для агента, который управляет сервером

Развернуть личный сайт ashirovazizz.space на этом VPS. Сайт статический (Astro), собирается из GitHub-репозитория и раздаётся Caddy. Сейчас домен указывает на Bear Blog; переключение DNS делает владелец сайта в самом конце, после проверки.

Секретов и ключей это задание не требует. Не меняй DNS сам и не трогай другие сервисы на сервере.

## 1. Проверить, что есть на сервере
- ОС, свободное место, занятые порты 80 и 443 (`ss -ltnp`). Если 80/443 уже занимает другой веб-сервер (nginx, другой Caddy) — не останавливай его, а сообщи владельцу и предложи подключить сайт к нему как ещё один виртуальный хост.
- Есть ли `git`, `rsync`, Node.js 22 LTS (`node -v`), Caddy (`caddy version`).

## 2. Установить недостающее
- Node.js 22 LTS (из NodeSource или пакетов дистрибутива, если там 22+).
- Caddy — по официальной инструкции для дистрибутива (caddyserver.com/docs/install), как systemd-сервис.
- `git`, `rsync`.

## 3. Забрать сайт
```bash
sudo useradd --system --create-home --shell /bin/bash site || true
sudo mkdir -p /var/www/space && sudo chown site:site /var/www/space
sudo -u site git clone --recurse-submodules https://github.com/ashirovazizz/space /home/site/space
sudo -u site /home/site/space/deploy/deploy.sh
```
Репозиторий публичный, ключи не нужны. Если клон просит логин — значит, репозиторий сделали приватным: остановись и попроси владельца либо открыть его, либо добавить deploy key (только чтение); пароли и токены в чат не принимай.
Последняя команда должна закончиться строкой `готово: …`, а в `/var/www/space` должны появиться `index.html`, `1160/`, `library/`, `pagefind/`.

## 4. Проверить на временном адресе
Владелец добавляет DNS-запись `new.ashirovazizz.space` → IP этого сервера. В Caddyfile временно добавь блок:
```
new.ashirovazizz.space {
	root * /var/www/space
	encode zstd gzip
	@feed path /feed /feed/
	rewrite @feed /feed.xml
	file_server
	handle_errors {
		rewrite * /404.html
		file_server
	}
}
```
`sudo systemctl reload caddy`, затем проверь:
- `https://new.ashirovazizz.space/` — главная;
- `/1160/` — пост открывается, картинки грузятся;
- `/texts/` и `/new-post/` — перенаправляют на `/translations/…`;
- `/feed/` — отдаёт RSS (XML);
- `/search/` — поиск находит «инфраструктур»;
- `/no-such-page/` — страница «такой страницы нет».

## 5. Автообновление
Сайт пересобирается, когда в репозитории сайта или в «Полке» появляются новые коммиты:
```bash
sudo tee /etc/systemd/system/space-deploy.service >/dev/null <<'UNIT'
[Unit]
Description=Rebuild ashirovazizz.space if repo changed
[Service]
Type=oneshot
User=site
ExecStart=/home/site/space/deploy/deploy.sh --if-changed
UNIT
sudo tee /etc/systemd/system/space-deploy.timer >/dev/null <<'UNIT'
[Unit]
Description=Check ashirovazizz.space repo every 2 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
UNIT
sudo systemctl daemon-reload && sudo systemctl enable --now space-deploy.timer
```
Проверь `systemctl list-timers space-deploy.timer` и `journalctl -u space-deploy -n 20`.

## 6. Переключение домена (делает владелец, ты готовишь)
1. Скопируй `deploy/Caddyfile` в конфигурацию Caddy (блоки `ashirovazizz.space` и `www.ashirovazizz.space`), `caddy validate`, `systemctl reload caddy`. Блок `ashirovazizz.space` подключает `/etc/caddy/lab-auth.caddy`: если этого файла ещё нет, сначала сделай `deploy/LAB.md`. Блок `radar.ashirovazizz.space` копируй, только если сделан `deploy/RADAR.md`.
2. В `public/admin/config.yml` вернуть `site_url` и `display_url` на `https://ashirovazizz.space` (коммит в main).
3. Владелец меняет у регистратора A-запись (и `www`) с Bear Blog на IP сервера. Caddy сам получит сертификат, когда DNS обновится.
4. Повтори проверки из шага 4 уже на `https://ashirovazizz.space/`.
5. После этого временный блок `new.ashirovazizz.space` можно удалить.

## 7. Отчёт владельцу
Коротко: что установлено, версии, где лежит сайт, работает ли таймер, результаты проверок из шага 4, что осталось сделать владельцу (DNS). Не публикуй в отчёте IP-адреса и другие данные сервера, если владелец не просил.
