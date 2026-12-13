# Пароль на /lab/ — задание для агента на сервере

На сайте есть раздел `/lab/` — прототипы инструментов (сейчас `/lab/workshops/`). Он должен открываться только по паролю. Пароль задаёт владелец сам, в своём терминале; ни пароль, ни хеш не пишутся в чат и в репозиторий.

## 1. Владелец создаёт файл с паролем
Попроси владельца выполнить на сервере (Caddy дважды спросит пароль и не покажет его на экране):
```bash
H=$(caddy hash-password) && printf 'basic_auth /lab/* {\n\tlab %s\n}\n' "$H" | sudo tee /etc/caddy/lab-auth.caddy >/dev/null && sudo chmod 640 /etc/caddy/lab-auth.caddy && sudo chown root:caddy /etc/caddy/lab-auth.caddy
```
Логин — `lab`, пароль — тот, что ввёл владелец. Проверь только, что файл есть и в нём три строки (`sudo wc -l /etc/caddy/lab-auth.caddy`); содержимое не выводи.

## 2. Подключить файл в Caddyfile
В блоки `new.ashirovazizz.space { … }` и `ashirovazizz.space { … }` (если он уже есть на сервере) добавь первой строкой внутри блока:
```
	import /etc/caddy/lab-auth.caddy
```
Затем `caddy validate --config /etc/caddy/Caddyfile` и `sudo systemctl reload caddy`. Если validate ругается — не перезагружай, верни как было и сообщи ошибку.

## 3. Проверка
```bash
curl -s -o /dev/null -w '%{http_code}\n' https://new.ashirovazizz.space/lab/workshops/   # 401
curl -s -o /dev/null -w '%{http_code}\n' https://new.ashirovazizz.space/                 # 200
curl -s -o /dev/null -w '%{http_code}\n' https://new.ashirovazizz.space/tools/           # 200
```
Владелец открывает `https://new.ashirovazizz.space/lab/workshops/` в браузере и входит с логином `lab`.

## Отчёт
Коды ответов из проверки и в каких блоках Caddyfile стоит `import`. Без IP, паролей и хешей.
