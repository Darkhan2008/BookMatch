# BookMatch

BookMatch — книжный сервис для рекомендаций, отзывов и обсуждений без
незапрошенных спойлеров. Адаптивный интерфейс получает каталог через API,
позволяет просматривать книги, а вошедшим в аккаунт читателям — добавлять и
изменять их, регистрироваться и входить.
Статусы чтения, отзывы и комментарии сохраняются в PostgreSQL отдельно для
каждой книги и аккаунта.

## Требования

- Node.js 22.18 или новее
- npm

## Запуск frontend

В отдельном терминале:

```powershell
cd client
npm.cmd install
npm.cmd run dev
```

Для production-сборки frontend:

```powershell
cd client
npm.cmd run build
```

Проверка frontend:

```powershell
cd client
npm.cmd run lint
npm.cmd run build
```

## Запуск backend

В другом терминале:

```powershell
cd server
npm.cmd install
npm.cmd run dev
```

Проверочный API-маршрут: `http://localhost:3001/api/health`.
Frontend должен быть открыт с origin `http://127.0.0.1:5173`, который настроен
для локальной защиты запросов регистрации, входа и выхода. Для другого адреса
задай соответствующий `APP_ORIGIN` в локальном окружении backend.

Проверка типов и сборка backend:

```powershell
cd server
npm.cmd run typecheck
npm.cmd run build
```

Каталог книг:

- `GET /api/books` и `GET /api/books/:id` доступны без входа.
- `POST /api/books`, `PATCH /api/books/:id` и `DELETE /api/books/:id`
  требуют активную сессию и тот же `Origin`, что и приложение.
- Любой вошедший читатель может добавлять и изменять общий каталог.

Статусы вошедшего пользователя:

- `GET /api/reading-statuses` — получить статусы своей полки.
- `PUT /api/reading-statuses/:bookId` с JSON `{"status":"READ"}` — добавить или
  изменить статус. Допустимые значения: `WANT_TO_READ`, `THINKING`,
  `NOT_INTERESTED`, `READ`.
- `DELETE /api/reading-statuses/:bookId` — убрать книгу со своей полки.

Эти маршруты требуют активную сессию. Сервер определяет пользователя по
случайному токену в HTTP-only cookie и не принимает `userId` от клиента.

Обсуждения книг:

- `GET /api/books/:bookId/discussion` — получить отзывы и комментарии книги.
- `POST /api/books/:bookId/reviews` — создать один отзыв пользователя на книгу.
- `PATCH /api/reviews/:reviewId` и `DELETE /api/reviews/:reviewId` — изменить
  или удалить собственный отзыв.
- `POST /api/books/:bookId/comments` — добавить комментарий.
- `PATCH /api/comments/:commentId` и `DELETE /api/comments/:commentId` —
  изменить или удалить собственный комментарий.

Для создания, изменения и удаления нужна активная сессия; изменение и удаление
доступны только автору. Все изменяющие запросы проверяют `Origin`. Текст
публикации, отмеченной как спойлер, сервер не отправляет в ответе, пока текущий
пользователь не установил для этой книги статус `READ`. Статус другого
пользователя не открывает спойлеры.

## Тесты backend

```powershell
cd server
npm.cmd test
```

Тесты используют временное хранилище в памяти и проверяют создание, просмотр,
изменение, удаление, регистрацию, вход, выход, статусы чтения, обсуждения,
защиту спойлеров, права автора и ошибки ввода без требований к установленной
базе.

## PostgreSQL и миграции

Сценарий первоначальной настройки создаёт учебную БД `bookmatch`, отдельного
пользователя приложения со случайным паролем и сохраняет подключение вне
папки проекта и OneDrive. Для запуска сценария открой PowerShell от имени
администратора:

```powershell
cd 'C:\Users\Дархан\OneDrive\Desktop\my mini project'
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
& '.\server\scripts\setup-local-postgres.ps1' -ConfigDirectory (Join-Path $env:LOCALAPPDATA 'BookMatch')
```

Разрешение действует только в текущем PowerShell-процессе и не меняет
постоянные настройки Windows. Сценарий ограничивает PostgreSQL `localhost`,
делает резервную копию его конфигурации и удаляет временное правило доступа.

Команды Prisma:

```powershell
cd server
npm.cmd run db:generate
npm.cmd run db:deploy
```

Команды сами загружают строку подключения из
`%LOCALAPPDATA%\BookMatch\server.env`. `db:migrate` создаёт локальную миграцию
в интерактивном режиме; `db:deploy` применяет сохранённые миграции.
SQL-миграция находится в `server/prisma/migrations/202612120001_init/migration.sql`.
Миграция аккаунтов и сессий — `server/prisma/migrations/202612130001_authentication/migration.sql`.
Миграция комментариев — `server/prisma/migrations/202612130002_discussions/migration.sql`.

Приложение читает файл `%LOCALAPPDATA%\BookMatch\server.env`. Если в нём нет
`DATABASE_URL`, API использует временное хранилище в памяти. При настроенном
PostgreSQL API использует Prisma и сохранённые миграции.

## Развёртывание для учебной проверки

`render.yaml` описывает бесплатный Node.js web service на Render. Production-
сервер отдаёт собранный frontend из `client/dist`, использует назначенный
хостингом `PORT` и запускает сохранённые Prisma-миграции перед стартом. Без
`DATABASE_URL` production-сервер останавливается с явной ошибкой.

Для отдельной учебной базы:

1. Создай проект PostgreSQL на Neon, выбрав регион Frankfurt и бесплатный тариф.
2. При создании Blueprint на Render подключи этот GitHub-репозиторий и ветку
   `master`. Передай строку подключения Neon как секретную переменную
   `DATABASE_URL` непосредственно в панели Render.
3. Не добавляй строку подключения в файлы проекта, Git, README или сообщения.
   Сервер использует автоматически назначенный `RENDER_EXTERNAL_URL` как
   `APP_ORIGIN`; в production cookie сессии получает флаг `Secure`.
4. После успешного деплоя проверь `/api/health`: ожидается
   `{"status":"ok","database":"configured"}`. Затем проверь регистрацию,
   создание и изменение книги, статусы и обсуждения.

У бесплатного web service Render есть ограничения: после 15 минут бездействия
он засыпает, а первый запрос после этого может запускаться около минуты.
Бесплатная база Neon масштабируется до нуля при бездействии. Эти тарифы подходят
для учебной проверки, но не являются гарантией production-доступности.

## Структура

- `client/` — React + TypeScript + Vite.
- `server/` — Express + TypeScript.
- `PLAN.md` — согласованный объём, этапы и критерии приёмки.

Пароль аккаунта сохраняется в PostgreSQL только в виде scrypt-хеша. Сессии
используют случайный токен: в базе хранится его хеш, а в браузере — cookie
`HttpOnly` с `SameSite=Lax`. В production cookie имеет флаг `Secure`.
Мутирующие запросы проверяют сессию и точный `Origin`. Пока нет подтверждения
email, восстановления пароля и ограничения частоты попыток входа; сервис
остаётся учебным. Любой вошедший пользователь может изменять общий каталог.

Ключи API нельзя добавлять в Git: локальные секреты хранятся вне папки проекта,
а для хостинга используются настройки окружения.
