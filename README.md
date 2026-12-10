# BookMatch

BookMatch — книжный сервис для рекомендаций, отзывов и обсуждений без
незапрошенных спойлеров. Сейчас готов локальный UI-прототип: можно искать и
фильтровать пример книг, добавлять их на временную книжную полку и менять статус
прочтения. Данные пока хранятся только в памяти страницы; аккаунты, обсуждения,
PostgreSQL и каталог книг появятся на следующих этапах.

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

## Запуск backend

В другом терминале:

```powershell
cd server
npm.cmd install
npm.cmd run dev
```

Проверочный API-маршрут: `http://localhost:3001/api/health`.

Проверка типов и сборка backend:

```powershell
cd server
npm.cmd run typecheck
npm.cmd run build
```

## Структура

- `client/` — React + TypeScript + Vite.
- `server/` — Express + TypeScript.
- `PLAN.md` — согласованный объём, этапы и критерии приёмки.

PostgreSQL, Prisma, книжный каталог и ИИ будут подключаться отдельными этапами.
Ключи API нельзя добавлять в Git: они будут храниться только в локальном
`.env` или в настройках окружения хостинга.
