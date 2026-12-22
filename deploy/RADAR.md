> Устарело (декабрь 2026): Радар не ставится на сервер. Он работает запланированными задачами Claude на подписке автора, данные — в закрытом репозитории masterskaya, окно — страница /radar/ на сайте. Не выполняйте это задание.

# Радар на radar.ashirovazizz.space — задание для агента на сервере

Радар — отдельный сервис (репозиторий `https://github.com/ashirovazizz/radar1`, Docker Compose: FastAPI + свой SearXNG). Он слушает только `127.0.0.1:8090` и сам спрашивает пароль. Подробная инструкция — в его README, здесь порядок для этого сервера.

Правила: ключи и пароли вводит владелец сам, в своём терминале или редакторе на сервере. Не выводи `.env` на экран и не пиши его содержимое в чат. Не трогай DNS и чужие сервисы.

## 0. DNS (делает владелец)
A-запись `radar.ashirovazizz.space` → IP этого сервера. Проверь `getent hosts radar.ashirovazizz.space`; пока адрес не тот — не делай шаг 4.

## 1. Docker
`docker compose version`. Если Docker нет — поставь из пакетов дистрибутива (Ubuntu/Debian: `sudo apt install -y docker.io docker-compose-v2`) и сообщи, что поставил.

## 2. Код и настройки
```bash
sudo git clone https://github.com/ashirovazizz/radar1 /opt/radar
cd /opt/radar && sudo cp .env.example .env && sudo chmod 600 .env
# секрет SearXNG — сгенерировать прямо в файл, не печатая
sudo sed -i "s/^SEARXNG_SECRET=.*/SEARXNG_SECRET=$(openssl rand -hex 32)/" .env
```
Если клон просит логин — остановись: репозиторий приватный, нужен deploy key только на чтение, его добавляет владелец.

Попроси владельца открыть `sudo nano /opt/radar/.env` и вписать `LLM_API_KEY` (ключ провайдера моделей) и `RADAR_PASSWORD` (пароль на страницу Радара). Дождись, пока он скажет «готово».

## 3. Запуск
```bash
cd /opt/radar && sudo docker compose up -d --build
sudo docker compose run --rm radar python -m radar.importer /import   # темы, источники, старые подборки
curl -s localhost:8090/healthz   # {"ok":true}
```

## 4. Caddy
Добавь в Caddyfile:
```
radar.ashirovazizz.space {
	encode zstd gzip
	reverse_proxy 127.0.0.1:8090
}
```
`caddy validate --config /etc/caddy/Caddyfile`, затем `sudo systemctl reload caddy`.

## 5. Проверка
```bash
curl -s -o /dev/null -w '%{http_code}\n' https://radar.ashirovazizz.space/        # 401 — без пароля не пускает
```
Владелец открывает `https://radar.ashirovazizz.space/` (логин `radar`, пароль из `.env`) и нажимает «Собрать подборку сейчас»; журнал прогона виден на странице.

## Отчёт
Версия Docker, `healthz`, код ответа без пароля, импортировано ли старое (строка импортёра), прошёл ли первый прогон. Без IP, ключей и паролей.
