# Выход наружу

Канон публикации: репозиторий, проверка, Netlify, Convex, где живут ключи, как откатиться. Правится заменой; история — в [journal.md](journal.md).

## Репозиторий

- Публичный репозиторий `cleaning-co` на GitHub, ветка `main` — чистое зеркало готового состояния. Публичным он стал из-за ограничения аккаунта `alexptr0880-ops` по торговым правилам США — запись `github-restricted-public` в [journal.md](journal.md); секретов в репозитории нет, `.env.local` в git не попадает.
- В `main` попадает только слиянием pull request. Worktree живут в `_wt/`, по одному на задачу.
- Настройка репозитория «Automatically delete head branches» включена: по ней следующая задача отличает влитый worktree от живого.

## Проверка

- Одна команда: `pnpm check`. Порядок — форматтер, линтер, типы, тесты; форматтер и линтер берут только файлы под git.
- Результат (зелёный/красный и время) пишется в `check-status.json` — его показывает `/admin`.
- CI: `.github/workflows/check.yml` гоняет `pnpm check` на каждый pull request и на каждый push в `main`, подставляя одноразовый `ADMIN_PASSWORD` для теста.
- Живой продакшен: `.github/workflows/prod-alive.yml` раз в час запрашивает адрес из переменной репозитория `PROD_URL` и падает с ошибкой, если ответ не 200.

## Netlify

- Сайт Netlify привязан к репозиторию: push в `main` запускает деплой, ветка pull request — превью (deploy-preview).
- Команда сборки живёт в `netlify.toml` и различается по deploy context:
  - **production** — `pnpm check && npx convex deploy --cmd 'pnpm build' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL`: проверка сначала пишет результат для `/admin`, потом Convex публикует production-деплой и задаёт адрес базы для сборки;
  - **превью** — `pnpm build`: приложение работает без Convex, потому что переменной базы на превью нет.
- Версия Node фиксируется файлом `.nvmrc`; pnpm Netlify подхватывает по `pnpm-lock.yaml` и `packageManager` в `package.json`.
- Адрес продакшена пишется в переменную репозитория `PROD_URL` (`gh variable set PROD_URL`), её же читает `prod-alive`.

## Convex

- Dev-деплой создаёт `npx convex dev` локально, production-деплой — `npx convex deploy` из `main/`.
- `npx convex deploy --cmd 'pnpm build' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL` во время сборки задаёт `NEXT_PUBLIC_CONVEX_URL` в окружении сборки — адрес продакшен-базы приходит в сборку сам, руками переменную не заводят.
- Панель: `npx convex dashboard --prod --no-open`.

## Где живут ключи

| Ключ                                          | Где живёт                                                                         | Кто кладёт                                         |
| --------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------- |
| `ADMIN_PASSWORD`                              | `.env.local` локально; секретная переменная Netlify (production и deploy-preview) | человек, `openssl rand -hex 16`                    |
| `CONVEX_DEPLOY_KEY`                           | секретная переменная Netlify (только production)                                  | человек, из панели Convex (Settings → Deploy Keys) |
| `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL` | `.env.local` локально; окружение сборки на Netlify                                | Convex CLI, руками не трогать                      |

`.env.local` никогда не коммитится. Секрет не проходит через чат: агент проверяет переменную по имени и не просит и не печатает значение.

## Как откатиться

1. **Сайт не отвечает** — `prod-alive` уже упал; открой панель Netlify, раздел **Deploys**, выбери рабочий деплой в списке и нажми **Publish to production**.
2. **Плохий код в `main`** — верни ветку на рабочий коммит: `git revert <коммит>` и pull request в `main`; push сам задеплоит откат.
3. **Сломана база** — `npx convex dashboard --prod --no-open`, смотри логи функций; dev-деплой (`npx convex dev`) от продакшена изолирован, его всегда можно пересоздать.
4. **Сменил `ADMIN_PASSWORD`** — старые входы гаснут разом (кука подписана сроком HMAC-SHA256 этим паролем), новый пароль положи в Netlify вручную и перезадеплой.
