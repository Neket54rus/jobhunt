# День 6: Express — теория

Конспект теории для задачи 6-го дня: переписываем CRUD вакансий с голого `node:http` на **Express**, разбираемся с **middleware**, **централизованной обработкой ошибок**, **валидацией через Zod** и **логированием запросов**.

---

## 1. Что такое Express и что он делает за тебя

**Express** — это тонкая и минималистичная обёртка над встроенным модулем `node:http`, на котором ты вчера писал сервер.

Он не изобретает новый HTTP. Под капотом всё те же `http.createServer`, `IncomingMessage` и `ServerResponse` — просто Express «подмешивает» к `req` и `res` удобные методы и даёт готовую архитектуру из **роутера** и **цепочки middleware**.

Если сравнить с твоим кодом из 5-го дня, видно, какую рутину фреймворк берёт на себя:

| Что ты писал руками в `day5` | Что даёт Express (+ Zod) |
| --- | --- |
| `createApi.ts` — массив роутов и цикл `for` | `express()` и `express.Router()` |
| `matchPath.ts` — разбор `:id` из URL | Автоматический разбор пути → `req.params.id` |
| `new URL(req.url, ...)` | Готовые `req.path`, `req.query`, `req.originalUrl` |
| `readJsonBody.ts` — чтение стрима, проверка `Content-Type`, лимит, `JSON.parse` | Одна строка: `app.use(express.json({ limit: '100kb' }))` → готовый `req.body` |
| `sendJSON.ts` — `JSON.stringify`, `Content-Type`, `Content-Length`, `res.end` | `res.status(200).json(data)` и `res.sendStatus(204)` |
| Верхнеуровневый `try/catch` в `createApi.ts` | Централизованный error-handling middleware `(err, req, res, next)` |
| Десятки `if (typeof body.name !== 'string')` в `server.ts` | Схемы **Zod**: и валидация в рантайме, и типы TS из одного места |

### Что установить для 6-го дня

```bash
npm i express zod
npm i -D @types/express
```

> **Важно про актуальные версии (Express 5 и Zod 4):** сейчас `npm i express` ставит **Express 5**, а `npm i zod` — **Zod 4**. В старых статьях часто показывают Express 4 и Zod 3. В этом конспекте сразу отмечены ключевые отличия, чтобы ты не споткнулся об устаревшие советы.

---

## 2. Базовые кирпичики Express: `app`, `Router`, `req`, `res`

### Минимальный сервер

```ts
import express from 'express'

const app = express()

app.use(express.json({ limit: '100kb' }))

app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
})

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000')
})
```

### `express.Router()` — не сваливаем всё в один файл

`Router` — это «мини-приложение», которое умеет хранить маршруты и middleware для одного ресурса. Его подключают к `app` с общим префиксом:

```ts
// vacancies.router.ts
import { Router } from 'express'

export const vacanciesRouter = Router()

vacanciesRouter.get('/', (_req, res) => { /* GET /vacancies */ })
vacanciesRouter.get('/:id', (req, res) => { /* GET /vacancies/:id */ })
vacanciesRouter.post('/', (req, res) => { /* POST /vacancies */ })
```

```ts
// app.ts
app.use('/vacancies', vacanciesRouter)
```

Префикс `/vacancies` пишется **один раз** при монтировании. Внутри самого роутера пути короткие: `'/'` и `'/:id'`.

### Что полезного есть в `req`

- `req.params` — параметры пути (`/:id` → `req.params.id`). Всегда **строки**.
- `req.query` — query-параметры (`?page=2&search=node` → `{ page: '2', search: 'node' }`). Тоже **строки** (или массивы строк).
  - *Нюанс Express 5:* `req.query` — это **геттер (только для чтения)**. Нельзя сделать `req.query = parsed` — упадёт `TypeError`.
- `req.body` — распарсенное тело запроса. Появляется **только** после `app.use(express.json())`.
  - *Нюанс Express 5:* если тело не распарсилось (не было `Content-Type: application/json` или пустое тело), `req.body` будет `undefined` (в Express 4 был `{}`).
- `req.method` — `'GET'`, `'POST'`, `'PATCH'`, `'DELETE'`.
- `req.originalUrl` — полный исходный путь с query (`/vacancies/42?full=1`). Внутри `vacanciesRouter` свойство `req.url` будет обрезанным (`'/42?full=1'`), поэтому для логов используй `req.originalUrl`.
- `req.headers` — все заголовки в нижнем регистре (удобный хелпер: `req.get('content-type')`).

### Что полезного есть в `res`

- `res.status(201).json(vacancy)` — ставит код ответа, заголовок `Content-Type: application/json`, сериализует объект и завершает ответ. Методы можно чейнить.
- `res.status(204).end()` или `res.sendStatus(204)` — отправляет пустой ответ без тела (идеально для `DELETE`).
- `res.location('/vacancies/42')` — ставит заголовок `Location` (хороший тон для `201 Created`).
- `res.locals` — пустой объект `{}` на время **одного** запроса. Идеальное место, куда middleware может положить данные для следующих обработчиков (например, провалидированные `params`/`query` или `requestId`).

---

## 3. Middleware — сердце Express

**Middleware (промежуточный обработчик)** — это просто функция, которая стоит на пути запроса между его приходом и отправкой ответа.

Представь конвейер на заводе: запрос едет по ленте и проходит через станции по очереди:

```text
Запрос
  │
  ▼
[1. Логгер]              ← засёк время, подписался на res.on('finish'), вызвал next()
  │
  ▼
[2. express.json()]      ← прочитал стрим, распарсил JSON в req.body, вызвал next()
  │
  ▼
[3. Валидация (Zod)]     ← проверил req.body / req.params; если ок → next(), если нет → next(err)
  │
  ▼
[4. Роут-хендлер]        ← сделал дело и отправил res.status(...).json(...)
  │
  ├── (если ни один роут не совпал) ──► [5. 404 middleware] ──► next(new HttpError(404, ...))
  │
  └── (если где-то случилась ошибка) ──► [6. Error middleware] ──► res.status(code).json({ error })
```

### Сигнатура обычного middleware

```ts
import type { Request, Response, NextFunction } from 'express'

function myMiddleware(req: Request, res: Response, next: NextFunction) {
    // 1. Можно что-то прочитать или записать (в res.locals, заголовки, логи)
    // 2. Либо завершить ответ: res.status(...).json(...)
    // 3. Либо передать эстафету дальше: next()
    next()
}
```

### Три главных правила `next`

1. **`next()` без аргументов** — передаёт управление следующей функции в цепочке.
2. **`next(err)` с аргументом** — **перепрыгивает** все обычные middleware и роуты и летит прямиком в ближайший **error-handling middleware** (исключение: строка `next('route')`, которая пропускает остаток обработчиков текущего роута, но на практике нужна редко).
3. **Завершил ответ — не зови `next()`** (и ставь `return`). Иначе код пойдёт дальше и попробует отправить ответ второй раз → падение с `ERR_HTTP_HEADERS_SENT`.
4. **Не завершил ответ и не вызвал `next()`** — запрос **зависнет навсегда**, пока клиент не отвалится по таймауту.

### Где можно повесить middleware

- **На всё приложение:** `app.use(logger)` — сработает для каждого запроса.
- **На префикс / роутер:** `router.use(authMiddleware)` — только для маршрутов этого роутера.
- **На конкретный маршрут:** можно передать сколько угодно функций подряд до основного хендлера:
  ```ts
  vacanciesRouter.post('/', validateBody(createVacancySchema), createVacancyHandler)
  ```

### Порядок регистрации критически важен

Express выполняет `app.use(...)` и роуты строго **сверху вниз**, в том порядке, в котором они написаны в коде:

```ts
app.use(requestLogger)               // 1. Самым первым — чтобы видеть все запросы, даже 404 и 400
app.use(express.json({ limit: '100kb' })) // 2. До роутов — иначе в роутах req.body будет undefined

app.use('/vacancies', vacanciesRouter)    // 3. Основные роуты

app.use(notFoundHandler)             // 4. После всех роутов — ловит всё, что никуда не попало
app.use(errorHandler)                // 5. Самым последним — ловит ошибки из всех шагов выше
```

Поставишь `express.json()` после роутов — `req.body` будет `undefined`. Поставишь `errorHandler` до роутов — он не поймает ошибки из роутов.

---

## 4. Централизованная обработка ошибок

Без централизованного обработчика приходится в каждом роуте писать `try/catch` и руками следить, чтобы формат ответа с ошибкой везде совпадал.

С централизованным обработчиком роут становится чистым и читаемым: **если что-то пошло не так — просто бросаешь ошибку (`throw`)**, а один-единственный `errorHandler` в конце превращает любую ошибку в аккуратный JSON с нужным HTTP-статусом.

### Особая сигнатура: строго 4 аргумента!

Express отличает обработчик ошибок от обычного middleware **по количеству параметров функции (`fn.length === 4`)**:

```ts
import type { ErrorRequestHandler } from 'express'

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
    // ...
}
```

> **Ловушка #1 в Express:** если убрать четвёртый аргумент `next` (потому что он вроде не используется), `fn.length` станет равно `3`, Express решит, что это обычный middleware, и **ни одна ошибка сюда не попадёт**! В TypeScript используй `_next` (или тип `ErrorRequestHandler`), но никогда не удаляй четвёртый параметр.

### Как ошибки попадают в `errorHandler`

1. **Явный вызов `next(err)`** — работает всегда и в любых функциях.
2. **Синхронный `throw new HttpError(404, 'Not found')`** — Express ловит сам.
3. **`throw` или отклонённый `await` внутри `async`-хендлера:**
   - В **Express 5** — **ловится автоматически!** Пишешь `async (req, res) => { ... throw new HttpError(404, ...) }`, и Express сам пробросит ошибку в `errorHandler`.
   - В **Express 4** (часто спрашивают на собесах!) — Express **не ловил** rejected promises: запрос зависал, а процесс получал `UnhandledPromiseRejection`. Приходилось оборачивать каждый `async`-хендлер в `try/catch` + `next(err)` или хелпер `asyncHandler`.

### Свой класс `HttpError`

Ты уже сделал `HttpError` в 5-м дне — его можно перенести сюда почти без изменений и при желании добавить поле `details` (например, для списка ошибок по полям):

```ts
export class HttpError extends Error {
    constructor(
        public readonly statusCode: number,
        message: string,
        public readonly details?: unknown,
    ) {
        super(message)
        this.name = 'HttpError'
    }
}
```

Теперь в роуте вместо:
```ts
if (!vacancy) {
    res.status(404).json({ error: 'Not found' })
    return
}
```
можно просто написать:
```ts
if (!vacancy) {
    throw new HttpError(404, 'Vacancy not found')
}
```

### Что именно должен уметь `errorHandler`

Пройдись по 5 случаям сверху вниз:

1. **Ответ уже начал отправляться (`res.headersSent`):**
   ```ts
   if (res.headersSent) {
       next(err) // отдаём встроенному дефолтному обработчику Express, он закроет соединение
       return
   }
   ```
2. **Твоя ожидаемая ошибка (`err instanceof HttpError`):**
   Отдаёшь `err.statusCode` и `{ error: err.message, ...(err.details ? { details: err.details } : {}) }`.
3. **Ошибка валидации Zod (`err instanceof ZodError`):**
   Отдаёшь `400` (или `422`) и понятную структуру по полям (см. раздел 5).
4. **Ошибки от `express.json()`:**
   Когда клиент прислал битый JSON (например `{"name":`) или слишком большое тело, `express.json()` сам передаёт в `next(err)` ошибку со свойствами `status` и `type`:
   - `err.type === 'entity.parse.failed'` (или `err instanceof SyntaxError && err.status === 400`) → `400 Bad Request` (`{ error: 'Invalid JSON' }`).
   - `err.type === 'entity.too.large'` → `413 Payload Too Large` (`{ error: 'Payload too large' }`).
5. **Любая другая (неожиданная) ошибка:**
   - **На сервере:** залогируй полностью (`console.error(err)`), чтобы увидеть стек и починить баг.
   - **Клиенту:** отдай строго `500` и нейтральное `{ error: 'Internal Server Error' }`. Никогда не отправляй `err.stack` или внутренние сообщения (пути файлов, SQL-ошибки) наружу — это утечка деталей безопасности.

### Не забывай про `404`

Express **не считает** отсутствие подходящего роута ошибкой — по умолчанию он просто отдаёт HTML-страницу `Cannot GET /something` со статусом 404. Для JSON-API ставим перед `errorHandler` свой middleware:

```ts
app.use((req, _res, next) => {
    next(new HttpError(404, `Route ${req.method} ${req.originalUrl} not found`))
})
```

Теперь даже 404 проходит через единый `errorHandler` и возвращает аккуратный JSON в том же формате, что и все остальные ошибки.

---

## 5. Валидация через Zod

### Зачем Zod, если у нас есть TypeScript?

TypeScript проверяет типы **только до запуска кода**. В момент, когда запрос прилетает по сети в работающий Node-процесс, никаких интерфейсов уже не существует — `req.body` и `req.params` для JS это просто `unknown` данные от недоверенного клиента.

**Zod решает сразу две проблемы из одного источника правды:**
1. В **рантайме** проверяет, очищает и при необходимости приводит типы входящих данных.
2. На этапе **компиляции** сам выводит TypeScript-тип из схемы через `z.infer<typeof schema>`. Не нужно отдельно писать интерфейс и отдельно 50 строк `if`-ов, которые потом разъедутся.

### Основные схемы, которые понадобятся для CRUD вакансий

```ts
import { z } from 'zod'

// 1. Создание вакансии (POST)
export const createVacancySchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    salary: z.number().positive('Salary must be positive'),
})

// Автоматически выведенный TS-тип: { name: string; salary: number }
export type CreateVacancyDto = z.infer<typeof createVacancySchema>

// 2. Частичное обновление (PATCH)
export const updateVacancySchema = createVacancySchema
    .partial() // все поля становятся опциональными
    .refine(
        (data) => Object.keys(data).length > 0,
        { error: 'At least one field must be provided' },
    )

export type UpdateVacancyDto = z.infer<typeof updateVacancySchema>
```

**Что делает `z.object(...)` с лишними полями?**
По умолчанию Zod **молча вырезает** (strip) лишние ключи, которых нет в схеме. Если клиент прислал `{ name: "Dev", salary: 100, isAdmin: true }`, после парсинга останется только `{ name: "Dev", salary: 100 }`. Это полезная защита от подмены полей (mass assignment). Если хочешь, чтобы лишние поля считались ошибкой — используй `z.strictObject(...)` (в Zod v3 это было `.strict()`).

### Валидация `req.params` и `req.query` (приведение типов)

Из URL всё приходит **строками**: в `/vacancies/42` значение `req.params.id` — это `"42"`, а не `42`.

У Zod есть два способа разобрать числовой `id`:

- **Через `z.coerce`** (приводит через `Number(val)`):
  ```ts
  export const vacancyIdParamsSchema = z.object({
      id: z.coerce.number().int().positive(),
  })
  ```
  *Подводный камень:* `Number("")` даёт `0`, а `Number(" 42 ")` — `42`. С `.positive()` пустая строка отсечётся (`0` не положительное), но если нужна совсем строгая проверка «только цифры без пробелов», можно написать:
  ```ts
  export const vacancyIdParamsSchema = z.object({
      id: z.string().regex(/^\d+$/, 'Invalid ID').transform(Number).pipe(z.number().int().positive()),
  })
  ```

### `parse` против `safeParse`

- `schema.parse(data)` — если данные валидны, возвращает типизированный и очищенный результат (с уже сработавшим `.trim()`, `.transform()` и вырезанными лишними ключами!). Если нет — **бросает `ZodError`**.
- `schema.safeParse(data)` — никогда не бросает исключение; возвращает дискриминированный union:
  - `{ success: true, data: ... }`
  - `{ success: false, error: ZodError }`

В Express с централизованным `errorHandler` удобно использовать оба варианта:
- при `parse` ошибка `ZodError` сама улетит в `errorHandler`;
- при `safeParse` ты сам форматируешь ошибку и передаёшь `next(new HttpError(400, 'Validation failed', details))`.

### Как красиво отформатировать `ZodError`

Сырой `ZodError` слишком громоздкий, чтобы отдавать его клиенту как есть. Из него достают:

1. **`err.issues`** — массив всех проблем, работает одинаково в Zod v3 и v4:
   ```ts
   const details = err.issues.map((issue) => ({
       field: issue.path.join('.') || 'root',
       message: issue.message,
   }))
   // [{ field: 'name', message: 'Name is required' }, { field: 'salary', message: '...' }]
   ```
2. **`z.flattenError(err)`** (в Zod v4; в Zod v3 было `err.flatten()`) — плоский объект:
   ```ts
   // {
   //   formErrors: ['At least one field must be provided'],
   //   fieldErrors: { name: ['Name is required'], salary: ['Salary must be positive'] }
   // }
   ```

### Паттерн: универсальный middleware для валидации

Вместо того чтобы писать `createVacancySchema.parse(req.body)` внутри каждого роута, обычно делают **фабрику middleware** — функцию, которая принимает схемы и возвращает готовый middleware:

```ts
import type { RequestHandler } from 'express'
import type { ZodType } from 'zod'

interface ValidateSchemas {
    body?: ZodType
    params?: ZodType
    query?: ZodType
}

export function validate(schemas: ValidateSchemas): RequestHandler {
    return (req, res, next) => {
        if (schemas.params) {
            res.locals.params = schemas.params.parse(req.params)
        }
        if (schemas.query) {
            res.locals.query = schemas.query.parse(req.query)
        }
        if (schemas.body) {
            req.body = schemas.body.parse(req.body)
        }
        next()
    }
}
```

И подключение на роут читается как предложение на английском:

```ts
vacanciesRouter.patch(
    '/:id',
    validate({ params: vacancyIdParamsSchema, body: updateVacancySchema }),
    (req, res) => {
        const { id } = res.locals.params as { id: number }
        const patch = req.body as UpdateVacancyDto
        // ...
    },
)
```

> **Почему `params` и `query` лучше класть в `res.locals`, а не перезаписывать на `req`?**
> 1. В Express 5 `req.query` — геттер, его вообще нельзя перезаписать.
> 2. В типах `@types/express` у `req.params` значения имеют тип `string`, а после Zod твой `id` уже `number`.
> 3. `req.body` перезаписать можно — и даже нужно, чтобы в хендлер пришли данные уже после `.trim()` и без лишних полей.

> **Нюанс твоего `tsconfig.json` (`exactOptionalPropertyTypes: true`):**
> В проекте включён строгий флаг `exactOptionalPropertyTypes: true`. Когда ты делаешь `.partial()` в Zod, поля имеют тип `string | undefined`, а объект вида `{ name?: string }` при этом флаге не разрешает явно присваивать `undefined`. Поэтому при слиянии `PATCH` не делай просто `{ ...vacancy, ...patch }`, если в `patch` могут быть ключи со значением `undefined` — либо отфильтруй `undefined` (`Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined))`), либо обновляй поля проверками `if (patch.name !== undefined)`.

---

## 6. Логирование запросов

На бэкенде без логов ты «слепой»: когда клиент говорит «у меня что-то упало», именно логи показывают, какой запрос пришёл, какой статус сервер отдал и сколько миллисекунд он думал.

### Что должно быть в логе HTTP-запроса

Минимум для каждой строки:
- **Время** (timestamp, например `new Date().toISOString()`)
- **HTTP-метод** (`POST`)
- **URL** (`req.originalUrl`, например `/vacancies/42`)
- **Статус ответа** (`201`, `404`, `500`)
- **Длительность в мс** (`3.4 ms`)

Пример читаемого вывода в консоли:
```text
[2026-12-11T08:15:02.114Z] POST /vacancies 201 2.4ms
[2026-12-11T08:15:05.890Z] GET /vacancies/999 404 0.8ms
```

### Как написать свой логгер-middleware

Ключевой момент: когда запрос только вошёл в логгер, мы **ещё не знаем** ни итоговый `res.statusCode`, ни время выполнения.

Нельзя просто написать `next(); console.log(res.statusCode)` — если роут асинхронный, `next()` вернётся мгновенно, ещё до того, как роут закончит работу!

Правильный способ — подписаться на событие **`finish`** объекта `res` (оно срабатывает ровно в тот момент, когда весь ответ отправлен клиенту):

```ts
import type { RequestHandler } from 'express'

export const requestLogger: RequestHandler = (req, res, next) => {
    const start = performance.now()

    res.on('finish', () => {
        const durationMs = (performance.now() - start).toFixed(1)
        console.log(
            `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`,
        )
    })

    next()
}
```

> **Маленький плюс про событие `close`:** если клиент оборвал соединение, не дождавшись ответа, `finish` не сработает (сработает `close` с `res.writableEnded === false`). Для 6-го дня достаточно `res.on('finish', ...)`, но знать разницу полезно.

### А что используют в проде?

- **`morgan`** — популярный готовый middleware-логгер для Express, удобен для локальной разработки (`app.use(morgan('dev'))`).
- **`pino` / `pino-http`** — индустриальный стандарт для Node.js в продакшене: пишет очень быстро и в формате **структурированного JSON** (`{"level":30,"method":"GET","url":"/vacancies","statusCode":200,"responseTime":2}`), который легко искать и фильтровать в системах сбора логов (ELK, Grafana Loki). К `pino` ты вернёшься на 4-й неделе.

На 6-й день лучше написать логгер **своими руками** (10 строк выше) — так ты на практике почувствуешь, как работают middleware и события `res`.

---

## 7. Частые грабли в Express (чек-лист, если что-то не работает)

1. **`req.body` равен `undefined`** → забыл `app.use(express.json())`, поставил его после роутов, или в запросе не передал заголовок `Content-Type: application/json`.
2. **`errorHandler` никогда не вызывается** → забыл 4-й параметр `next` в `(err, req, res, next)` или подключил `app.use(errorHandler)` раньше роутов.
3. **Запрос висит вечно** → в каком-то middleware забыл вызвать `next()` и не отправил ответ `res.json(...)` / `res.end()`.
4. **`ERR_HTTP_HEADERS_SENT`** → отправил ответ (`res.json(...)`), но не сделал `return`, и ниже код вызвал `res.json(...)` или `next(err)` ещё раз.
5. **`TypeError: Cannot set property query`** → в Express 5 `req.query` только для чтения; храни провалидированные данные в `res.locals`.
6. **Мелочи REST из 5-го дня, которые легко поправить сейчас:**
   - `POST /vacancies` по REST должен возвращать **`201 Created`** и **саму созданную вакансию** (а не `200` со всем списком), плюс можно добавить `res.location(\`/vacancies/${created.id}\`)`.
   - `DELETE /vacancies/:id` должен возвращать **`204 No Content`** **без тела**: `res.status(204).end()` (не `res.status(204).json({})`).
   - Выноси создание `app` (без `app.listen`) в отдельный файл `app.ts`, а запуск сервера — в `server.ts`. Это стандартная привычка: позже в тестах (3-я неделя, Supertest) ты сможешь импортировать `app` без реального открытия порта.

---

## 8. Ориентиры для задачи 6-го дня

Задача из плана:
> **Переписать тот же CRUD на Express: middleware, централизованная обработка ошибок, валидация через zod, логирование запросов. Записать в README, что именно фреймворк сделал за тебя.**

### Предлагаемая структура файлов в `playground/day6/`

Не усложняй, но разложи по смыслу — так код сразу похож на реальный бэкенд:

```text
playground/day6/
├── app.ts                  # сборка express-приложения: middleware, роуты, 404, errorHandler
├── server.ts               # только app.listen(PORT)
├── db.ts                   # in-memory хранилище (можно перенести из day5)
├── errors/
│   └── HttpError.ts        # класс HttpError
├── middleware/
│   ├── requestLogger.ts    # логирование метод + URL + статус + мс
│   ├── validate.ts         # универсальная валидация через Zod
│   └── errorHandler.ts     # централизованная обработка HttpError, ZodError, JSON-ошибок, 500
└── vacancies/
    ├── vacancies.schemas.ts # Zod-схемы (create, update, idParam) + типы через z.infer
    └── vacancies.router.ts  # CRUD-маршруты на express.Router()
```

### Что проверить вручную после запуска

- `POST /vacancies` с валидным телом → `201`, возвращается созданная вакансия с `id`, в консоли есть лог.
- `POST /vacancies` с лишним полем `{ name: "Dev", salary: 100, hack: true }` → лишнее поле вырезано Zod-ом.
- `POST /vacancies` с кривыми данными (`name: ""`, `salary: -5`) → `400`, понятный JSON со списком ошибок по полям.
- `POST /vacancies` с битым JSON (`{"name":`) → `400` (`Invalid JSON`), а не `500` и не падение сервера.
- `GET /vacancies/abc` → `400` (отловил Zod на `params`).
- `GET /vacancies/999` → `404` (кинул `HttpError`, поймал `errorHandler`).
- `PATCH /vacancies/1` с пустым `{}` → `400` (сработал `.refine`).
- `DELETE /vacancies/1` → `204` без тела; повторный `DELETE /vacancies/1` → `404`.
- `GET /unknown-route` → `404` в формате JSON (а не HTML `Cannot GET /unknown-route`), и этот запрос тоже залогирован.

### О чём написать в `README.md` вечером

По плану нужно зафиксировать, **что именно фреймворк сделал за тебя**. Хорошо сработает короткий список в 2 блока:
1. **Что пропало по сравнению с `day5`:** свой роутер и матчинг `:id`, ручное чтение стрима `req` и `JSON.parse` с лимитом, хелпер `sendJSON`, ручной `try/catch` в `createServer`, десятки ручных `if`-проверок полей.
2. **Что осталось твоей зоной ответственности:** структура приложения, бизнес-логика, описание схем валидации, единый формат ошибок, порядок подключения middleware и безопасность (не светить стектрейсы, ставить лимит на тело).

### Вопросы для проговаривания вслух (подготовка к собесу)

Попробуй вечером ответить на каждый за 1 минуту без подглядывания:
1. Как работает цепочка middleware в Express и зачем нужна функция `next`?
2. Почему в обработчике ошибок обязательно должно быть 4 аргумента `(err, req, res, next)`?
3. Чем обработка ошибок в `async`-роутах отличается в Express 4 и Express 5?
4. Почему для логирования статуса и длительности запроса подписываются на `res.on('finish')`, а не пишут `console.log` сразу после `next()`?
5. Зачем нужен Zod, если проект уже написан на строгом TypeScript?
6. Чем `express.Router()` отличается от `app` и зачем разделять `app.ts` и `server.ts`?

---

## Что за скобками

Сознательно не включены шаблонизаторы (`res.render`), статика (`express.static`), cookies/сессии, `helmet`, `cors`-пакет, rate limiting и загрузка файлов (`multer`) — всё это пригодится на 2–3 неделях (уже в NestJS). Для 6-го дня фокус строго на ядре Express: роутинг, middleware, ошибки, Zod и логирование.
