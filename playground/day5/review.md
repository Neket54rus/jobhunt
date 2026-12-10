# Ревью 5-го дня (`playground/day5`)

Код получился очень достойный: чистая декомпозиция по файлам (`createApi`, `matchPath`, `readJsonBody`, `sendJSON`, `db`, `server`), аккуратный `register(method)` без дублирования, типобезопасный `ExtractParams<P>`, и **ноль ошибок `tsc`** по всей папке `day5`.

Ниже — список багов, уязвимостей и доработок, которые превратят этот учебный сервер в настоящий «продакшен-мышление» код.

---

## 1. Критичные баги (роняют сервер или портят данные)

- [ ] **Нет `try/catch` в `createApi.ts` (строки 32 и 51)**
  - **Что сломается:** если клиент пришлёт битый JSON (например `{name:}`), `JSON.parse` внутри `readJsonBody` бросит `SyntaxError`. Поскольку обработчик `http.createServer(async (req, res) => ...)` не обёрнут в `try/catch`, вылетит `UnhandledPromiseRejection` и запрос повиснет (или процесс упадёт). То же самое — при любом неожиданном `throw` внутри `route.cb`.
  - **Как правильно:**
    1. Оберни всё тело `createServer` в верхнеуровневый `try / catch`: в `catch` проверяй `if (!res.headersSent)` и отдавай `500 Internal Server Error` (а саму ошибку логируй в `console.error`).
    2. Вызов `await readJsonBody(req)` оберни отдельно (или кидай кастомный `HttpError(400, 'Invalid JSON')`), чтобы на битом JSON клиент получал **`400`**, а не `500`.
    3. В `Route['cb']` разреши возврат `void | Promise<void>` и вызывай `await route.cb(...)`, чтобы `try/catch` ловил ошибки и из `async`-роутов.

- [ ] **`GET /vacancies/:id` роняет сервер на несуществующем или кривом `id` (`server.ts:12–15`)**
  - **Что сломается:** на `GET /vacancies/999` или `GET /vacancies/abc` `vacancies.get(...)` вернёт `undefined`. Дальше `JSON.stringify(undefined)` вернёт `undefined`, и `res.write(undefined)` в `sendJSON.ts:11` уронит процесс с `ERR_INVALID_ARG_TYPE`.
  - **Как правильно:**
    1. Парси `id` через отдельный хелпер `parseId(params.id)`: проверяй `Number.isInteger(id) && id > 0` — если нет, отдавай **`400 Bad Request`** (`return`).
    2. Если `vacancies.get(id)` вернул `undefined` — отдавай **`404 Not Found`** (`return`).

- [ ] **`PATCH /vacancies/:id` создаёт битые записи и разрешает менять `id` (`server.ts:27–34`)**
  - **Что сломается:**
    1. `PATCH /vacancies/999` (или `/vacancies/abc`) с `{"salary": 300000}`: `vacancies.get(999)` вернёт `undefined`, `{ ...undefined, ...body }` молча **создаст** новую неполную запись без `id` и `name` (или вообще под ключом `NaN`).
    2. `PATCH /vacancies/1` с `{"id": 999}` перезапишет `id` внутри объекта на `999`, а ключ в `Map` останется `1` — данные рассинхронизируются.
    3. Нет проверки, что `body` — это действительно объект с валидными полями (`body as Vacancy` просто отключает TypeScript).
  - **Как правильно:** проверь `id` (`400`), проверь что вакансия существует (`404`), провалидируй поля `body` (`400`), и при обновлении всегда фиксируй `id` последним: `{ ...existing, ...validPatch, id }`.

- [ ] **`POST /vacancies` не валидирует `body` и не проставляет `id` на сервере (`server.ts:17–25`)**
  - **Что сломается:**
    1. `newVacancy as Vacancy` пропустит в `Map` хоть `undefined`, хоть `"строку"`, хоть `{}` без `name` и `salary`.
    2. Ключ в `Map` генерируется, а поле `id` внутри самого объекта берётся из тела клиента (или его вообще нет).
    3. `[...vacancies].at(-1)` на каждый `POST` копирует весь `Map` в массив, а после удаления последней записи может переиспользовать старый `id`.
  - **Как правильно:**
    1. Заведи счётчик `let nextId = 3` рядом с `vacancies` в `db.ts` (или инкапсулируй операции в функции `createVacancy`, `updateVacancy`, `deleteVacancy`).
    2. Напиши простую функцию-валидатор `isCreateVacancyDto(body: unknown)` (проверяет, что это не-`null` объект, `name` — непустая строка, `salary` — конечное положительное число). Если не прошло — `400 Bad Request`.
    3. Собирай новый объект явно: `{ id, name: dto.name, salary: dto.salary }` — так клиент не подсунет лишние поля и не сломает `id`.

---

## 2. Безопасность и устойчивость

- [ ] **Нет лимита размера тела в `readJsonBody.ts`**
  - **Проблема:** злоумышленник может отправить `POST` на 1 ГБ — цикл `for await` положит всё в RAM и уронит Node по OOM.
  - **Как правильно:** передавай `maxBytes = 1024 * 1024` (1 МБ), веди счётчик `totalBytes += chunk.length`. Если превысило лимит — бросай ошибку (в `listen` отвечай **`413 Payload Too Large`**) и вызывай `req.destroy()`.

- [ ] **Нет проверки `Content-Type` для запросов с телом (`createApi.ts`)**
  - **Проблема:** если прислать `Content-Type: text/plain`, сервер всё равно попытается распарсить это как JSON.
  - **Как правильно:** для `POST`/`PUT`/`PATCH` проверяй `req.headers['content-type']?.toLowerCase().startsWith('application/json')` — иначе возвращай **`415 Unsupported Media Type`**.

- [ ] **Не декодируются параметры URL в `matchPath.ts:17`**
  - **Проблема:** если в параметре придёт пробел или кириллица (`%20`, `%D0%BF...`), `params[name]` останется в `%`-кодировке.
  - **Как правильно:** оборачивай значение в `decodeURIComponent(pathnameSegments[i]!)` (внутри `try/catch`, потому что битая последовательность вроде `%ZZ` кидает `URIError` — на это стоит отвечать `400`).

---

## 3. Чего не хватает до полноценного CRUD и программы 5-го дня

- [ ] **Добавить `DELETE /vacancies/:id` (и по желанию `PUT /vacancies/:id`)**
  - Сейчас реализованы `C`, `R`, `U`, но нет `D`.
  - В `createApi.ts` добавь `delete: register('DELETE')` (в `server.ts`: проверка `id` → `400`, проверка наличия → `404`, `vacancies.delete(id)` → ответ **`204 No Content`** с пустым телом).
  - Если добавишь ещё `PUT /vacancies/:id` (полная замена всех обязательных полей) — руками закрепишь разницу с `PATCH`.

- [ ] **Поправить HTTP-статус и ответ у `POST /vacancies` (`server.ts:23–24`)**
  - Сейчас возвращается `200` и весь список вакансий.
  - По REST на создание ресурса возвращают **`201 Created`**, только **созданную вакансию** и (хороший тон) заголовок `Location: /vacancies/${created.id}`.

- [ ] **Отличать `404 Not Found` от `405 Method Not Allowed` (`createApi.ts:34–44`)**
  - Сейчас на `DELETE /vacancies` вернётся `404`, хотя путь `/vacancies` существует — просто метод не поддерживается.
  - Как сделать просто: в цикле собирай массив `allowedMethods: string[]` для всех роутов, у которых совпал `matchPath`. Если после цикла `allowedMethods.length > 0`, отвечай **`405 Method Not Allowed`** с заголовком `Allow: allowedMethods.join(', ')`; иначе — `404`.

- [ ] **Добавить базовый CORS и обработку `OPTIONS` (`createApi.ts`)**
  - В начале обработчика `createServer` выставляй CORS-заголовки (`Access-Control-Allow-Origin`, `Access-Control-Allow-Methods`, `Access-Control-Allow-Headers`), а на `req.method === 'OPTIONS'` сразу отвечай `204` и делай `return`.

---

## 4. Мелочи и чистота кода

- [ ] **`sendJSON.ts`:**
  - `res.write(payload)` + `res.end()` можно объединить в один вызов `res.end(payload)` и добавить заголовок `'Content-Length': Buffer.byteLength(payload)`.
  - Добавь рядом хелпер `sendNoContent(res)` (статус `204`, без `Content-Type` и без тела) — пригодится для `DELETE` и `OPTIONS`.
  - В `sendJSON` дженерик `<D extends unknown>` лишний — достаточно `data: unknown`. Защитись от `data === undefined`, чтобы функция никогда не падала на `res.end(undefined)`.

- [ ] **`readJsonBody.ts`:**
  - Явно укажи тип `const chunks: Buffer[] = []` (строка 4) вместо неявного `any[]`.
  - Проверяй `if (!raw.trim()) return undefined` (строка 12), чтобы строка из пробелов/переносов не ломала `JSON.parse`.

- [ ] **`createApi.ts`:**
  - На строке 47 для `GET`/`DELETE` лучше передавать `body: undefined`, а не `body: {}` — консистентно с пустым телом.
  - Можно прокинуть `query: url.searchParams` в `ctx` — тогда легко добавишь фильтрацию вроде `GET /vacancies?name=full`.

- [ ] **Прогнать мини-проверку (руками или `fetch`-скриптом):**
  - Полный цикл: `POST` (`201`) → `GET` (`200`) → `GET/:id` (`200`) → `PATCH/:id` (`200`) → `DELETE/:id` (`204`) → `GET/:id` (`404`).
  - Негативные кейсы: битый JSON (`400`), нечисловой `id` (`400`), несуществующий `id` (`404`), лишний метод (`405`), `OPTIONS` (`204`).
