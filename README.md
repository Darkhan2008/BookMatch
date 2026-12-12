# BookMatch

BookMatch — книжный сервис для рекомендаций, отзывов и обсуждений без
незапрошенных спойлеров. Сейчас готовы адаптивный UI-прототип и PostgreSQL API
для создания, просмотра, изменения и удаления книг. Интерфейс пока показывает
пример книг, а статусы на полке временные; аккаунты, отзывы и обсуждения будут
подключаться отдельными этапами.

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

## Тесты backend

```powershell
cd server
npm.cmd test
```

Тесты используют временное хранилище в памяти и проверяют создание, просмотр,
изменение, удаление и ошибки ввода без требований к установленной базе.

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

Приложение читает файл `%LOCALAPPDATA%\BookMatch\server.env`. Если в нём нет
`DATABASE_URL`, API использует временное хранилище в памяти. При настроенном
PostgreSQL API использует Prisma и сохранённые миграции.

## Структура

- `client/` — React + TypeScript + Vite.
- `server/` — Express + TypeScript.
- `PLAN.md` — согласованный объём, этапы и критерии приёмки.

PostgreSQL и Prisma подключены для backend API. Книжный каталог и безопасные
ИИ-рекомендации будут подключаться отдельными этапами. Ключи API нельзя
добавлять в Git: локальные секреты хранятся вне папки проекта, а для хостинга
используются настройки окружения.
