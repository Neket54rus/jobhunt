# День 10 (Неделя 2, День 4): Prisma и доменная логика — теория

Конспект теории для задачи 10-го дня: подключаем **Prisma + PostgreSQL** к твоему NestJS-проекту, проектируем схему с **миграциями** и связями **1:N** и **N:M (теги)**, строим модули **`companies`**, **`vacancies`**, **`applications`**, делаем **смену статуса отклика + запись в историю в одной транзакции**, а затем намеренно находим и чиним у себя **проблему N+1**.

---

## 0. Зачем нужна ORM и как устроена Prisma (простыми словами)

В 7-м и 8-м днях ты писал чистый SQL в Postgres — и теперь хорошо понимаешь, как работают таблицы, ключи, `JOIN`, индексы и транзакции. В 9-м дне ты собрал каркас на NestJS, но хранил данные в `Map` в памяти (после перезапуска всё пропадало).

Сегодня мы соединяем NestJS и PostgreSQL с помощью **Prisma**.

**ORM (Object-Relational Mapping)** — это прослойка, которая переводит привычные объекты и методы TypeScript в SQL-запросы и обратно. Но Prisma — не совсем «классическая» ORM вроде TypeORM:

| Часть Prisma | Что делает простыми словами |
| --- | --- |
| **`schema.prisma`** | Главный чертёж базы: таблицы (модели), колонки, связи, ограничения и индексы в одном читаемом файле. |
| **Prisma Migrate** | «Git для структуры базы». Ты правишь `schema.prisma`, а Prisma сама генерирует `.sql`-файлы миграций и применяет их к Postgres. |
| **Prisma Client** | Типизированный клиент для запросов. Он **генерируется заново** под твою схему — поэтому TypeScript заранее знает все поля, связи и ошибки (невозможно опечататься в имени колонки). |
| **Prisma Studio** | Встроенный браузерный просмотрщик таблиц (`npx prisma studio`), чтобы удобно смотреть и править данные глазами во время разработки. |

> **Важно про Prisma 7 (актуальная версия):** многие статьи и видео в интернете написаны под Prisma 5–6. Если ты поставишь свежую `prisma` через `npm`, попадёшь на **Prisma 7**. В ней три важных отличия от старых туториалов:
> 1. Строка подключения `DATABASE_URL` больше **не пишется** внутри `schema.prisma` — она переехала в файл **`prisma.config.ts`** в корне проекта.
> 2. В блоке `generator client` пишется `provider = "prisma-client"` и **обязательно** указывается `output` (куда положить сгенерированный клиент, например `../src/generated/prisma`).
> 3. `PrismaClient` подключается к Postgres через драйвер-адаптер **`@prisma/adapter-pg`** (передаётся в конструктор `new PrismaClient({ adapter })`).

Зная эти 3 пункта, ты не потратишь час на ошибки из устаревших гайдов.

---

## 1. Подключение Prisma к NestJS

### Шаг 1. Установка пакетов

В папке твоего NestJS-приложения:

```bash
npm i -D prisma @types/pg
npm i @prisma/client @prisma/adapter-pg pg dotenv
```

Инициализация Prisma:

```bash
npx prisma init
```

Команда создаст `prisma/schema.prisma`, `prisma.config.ts` и `.env` (если его ещё нет).

### Шаг 2. Настройка `.env` и `prisma.config.ts`

В `.env` лежит строка подключения к твоему Postgres (например, тому же Docker-контейнеру из дня 7, но лучше под отдельную базу `jobhunt`):

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/jobhunt?schema=public"
```

В `prisma.config.ts` (в корне NestJS-проекта) CLI Prisma узнаёт, где лежит схема, миграции и URL базы:

```ts
import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
```

### Шаг 3. Шапка `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
  // Если проект собирается в CommonJS (module: "commonjs"), раскомментируй строку ниже.
  // В твоём day9 в package.json стоит "type": "module" и module: "nodenext" (ESM) — там эта строка НЕ нужна!
  // moduleFormat = "cjs"
}

datasource db {
  provider = "postgresql"
}
```

> **Совет по Git:** папку `src/generated/prisma` обычно добавляют в `.gitignore`, потому что она полностью пересобирается командой `npx prisma generate`.

### Шаг 4. `PrismaService` и `PrismaModule` в NestJS

В NestJS принято оборачивать `PrismaClient` в отдельный провайдер `PrismaService`, чтобы:
- переиспользовать **один общий пул соединений** на всё приложение (сервисы в NestJS по умолчанию синглтоны);
- читать `DATABASE_URL` через `ConfigService` (как ты уже делал в 9-м дне);
- корректно подключаться при старте (`onModuleInit`) и закрывать соединения при остановке (`onModuleDestroy`).

```ts
// src/prisma/prisma.service.ts
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const connectionString = configService.getOrThrow<string>('DATABASE_URL');
    const adapter = new PrismaPg({ connectionString });

    super({
      adapter,
      // Включай 'query' на время отладки — увидишь каждый SQL-запрос в консоли!
      log: ['warn', 'error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

А сам `PrismaModule` удобно пометить декоратором `@Global()` — тогда его достаточно один раз импортировать в `AppModule`, и `PrismaService` станет доступен во всех модулях (`CompaniesModule`, `VacanciesModule`, `ApplicationsModule`) без лишнего копипаста в `imports`:

```ts
// src/prisma/prisma.module.ts
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

И в `main.ts` полезно добавить одну строчку:

```ts
app.enableShutdownHooks();
```

Без неё NestJS не вызовет `onModuleDestroy()` при нажатии `Ctrl+C`, и соединения с Postgres закроются жёстко, а не красиво.

---

## 2. Схема Prisma: модели, типы и связи (1:N и N:M)

### Важная мелочь перед стартом: `Int` vs `BigInt` для `id`

В 7-м дне в голом SQL ты делал `id BIGINT`. В TypeScript/JavaScript у `BigInt` есть неприятная особенность: `JSON.stringify({ id: 1n })` **падает с ошибкой** `TypeError: Do not know how to serialize a BigInt`.

Для JobHunt лучше выбрать один из двух вариантов:
- **`Int @id @default(autoincrement())`** — самый простой и удобный вариант (вмещает до 2.1 миллиарда записей, прекрасно сериализуется в JSON и работает с твоим `ParseIntPipe` из 9-го дня).
- **`String @id @default(uuid())`** — удобно, если не хочешь светить количество записей в URL (`/vacancies/1`, `/vacancies/2`).

Ниже в примерах используем `Int`, чтобы не усложнять без нужды.

### Из чего состоит модель в `schema.prisma`

```prisma
enum Experience {
  NO_EXPERIENCE
  BETWEEN_1_AND_3
  BETWEEN_3_AND_6
  MORE_THAN_6
}

enum WorkFormat {
  ON_SITE
  REMOTE
  HYBRID
  FIELD_WORK
}

model Company {
  id          Int       @id @default(autoincrement())
  name        String
  city        String
  description String?   // ? означает nullable (может быть NULL в БД)
  imageUrl    String?   @map("image_url")
  createdAt   DateTime  @default(now()) @map("created_at")

  // Обратная сторона связи 1:N (в самой таблице companies этой колонки НЕТ!)
  vacancies   Vacancy[]

  @@map("companies") // реальное имя таблицы в PostgreSQL
}
```

Ключевые атрибуты, которые ты будешь использовать постоянно:
- `@id` — первичный ключ.
- `@default(autoincrement())` / `@default(now())` / `@default(WAITING)` — значения по умолчанию.
- `@updatedAt` — Prisma сама автоматически обновляет дату при каждом `update`.
- `@unique` — уникальность одной колонки (например, `email` у пользователя или `name` у тега).
- `@@unique([userId, vacancyId])` — составной `UNIQUE` (один пользователь не может дважды откликнуться на одну и ту же вакансию).
- `@@index([companyId])` — индекс на внешнем ключе (вспомни День 8: Postgres **не** создаёт индекс на FK автоматически!).
- `@map("snake_case")` и `@@map("table_name")` — в TypeScript пишешь красивый `camelCase` (`companyId`, `createdAt`), а в Postgres всё по-взрослому в `snake_case` (`company_id`, `created_at`).
- `WorkFormat[]` — массивы enum прямо в PostgreSQL (как твой `work_formats TEXT[]` из 7-го дня!).

---

### Связь 1:N (один ко многим)

Пример: у одной **Компании** много **Вакансий**, а каждая **Вакансия** принадлежит одной **Компании**.

```prisma
model Vacancy {
  id             Int          @id @default(autoincrement())
  name           String
  salary         Int?
  experience     Experience
  workFormats    WorkFormat[] @map("work_formats")
  description    String
  createdAt      DateTime     @default(now()) @map("created_at")

  // 1) Реальная колонка в таблице vacancies (Foreign Key)
  companyId      Int          @map("company_id")
  // 2) Виртуальное поле для Prisma (чтобы делать include: { company: true })
  company        Company      @relation(fields: [companyId], references: [id], onDelete: Cascade)

  applications   Application[]

  @@index([companyId])
  @@map("vacancies")
}
```

**Как запомнить, где писать `@relation(fields: [...], references: [...])`?**
Всегда на стороне **«многие»** — там, где физически лежит внешний ключ (`company_id` лежит в `vacancies`, значит `@relation(...)` пишется в `Vacancy`).

**Что делает `onDelete` (поведение при удалении родителя):**
- `Cascade` — удалили компанию → автоматически удалятся все её вакансии (и их отклики).
- `Restrict` — Postgres **запретит** удалять компанию, пока у неё есть хоть одна вакансия (безопаснее от случайной потери данных).
- `SetNull` — удалили родителя → поле `companyId` станет `NULL` (работает, только если `companyId Int?`).

**Какие связи 1:N есть в JobHunt:**
- `Company (1) → Vacancy (N)`
- `User (1) → Application (N)`
- `Vacancy (1) → Application (N)`
- `Application (1) → ApplicationStatusHistory (N)` — у каждого отклика много записей в истории смены статусов.
- *(опционально, из таблицы фич)* `Application (1) → Note (N)` — заметки к отклику.

---

### Связь N:M (многие ко многим) — на примере тегов

У одной вакансии (или отклика) может быть много тегов (`NestJS`, `Удалёнка`, `Срочно`), и один и тот же тег может висеть на множестве вакансий.

В реляционной БД связь N:M всегда реализуется через **промежуточную таблицу** (join table). В Prisma её можно описать двумя способами:

#### Способ 1: Неявная (implicit) N:M — проще всего

Ты просто пишешь массивы с обеих сторон, а промежуточную таблицу `_TagToVacancy` Prisma создаст и спрячет сама:

```prisma
model Vacancy {
  id   Int   @id @default(autoincrement())
  name String
  tags Tag[] // просто массив
}

model Tag {
  id        Int       @id @default(autoincrement())
  name      String    @unique
  vacancies Vacancy[] // и здесь просто массив

  @@map("tags")
}
```

- **Плюсы:** минимум кода, супер-удобно привязывать/отвязывать теги через `connect`, `connectOrCreate`, `set`.
- **Минусы:** нельзя добавить дополнительные поля к самой связи (например, *когда* именно повесили тег или *кто* его повесил).

#### Способ 2: Явная (explicit) N:M — полный контроль

Ты сам описываешь промежуточную таблицу-модель с составным первичным ключом `@@id`:

```prisma
model VacancyTag {
  vacancyId Int      @map("vacancy_id")
  tagId     Int      @map("tag_id")
  addedAt   DateTime @default(now()) @map("added_at")

  vacancy   Vacancy  @relation(fields: [vacancyId], references: [id], onDelete: Cascade)
  tag       Tag      @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([vacancyId, tagId]) // пара (vacancyId, tagId) уникальна — дубль невозможен
  @@index([tagId])
  @@map("vacancy_tags")
}
```

- **Плюсы:** полный контроль над таблицей, можно хранить метаданные (`addedAt`, `order`), видно всё явно в SQL.
- **Минусы:** чуть длиннее запросы (приходится проходить через `vacancy.tags.map(vt => vt.tag)`).

**Что выбрать для JobHunt?**
Для обычных тегов (`name` + `color`) чаще всего хватает **неявной N:M** — код получается чистым и коротким. Явную бери только тогда, когда самой *связи* нужны свои колонки. На собесе полезно знать оба варианта и уметь объяснить, когда какой нужен.

---

## 3. Миграции: Git для твоей базы данных

### Как это работает

Когда ты меняешь `schema.prisma`, база данных об этом ещё ничего не знает. **Миграция** — это SQL-скрипт, который переводит БД из состояния «вчера» в состояние «сегодня» (например, `ALTER TABLE ... ADD COLUMN ...`).

Prisma хранит папку `prisma/migrations/` (она **коммитится в Git**!) и системную таблицу `_prisma_migrations` внутри самой БД, где отмечено, какие файлы уже выполнены.

### 5 команд, которые нужно знать наизусть

| Команда | Когда запускать | Что делает |
| --- | --- | --- |
| `npx prisma migrate dev --name add_tags` | **Локально**, после правки `schema.prisma` | Сравнивает схему с БД, генерирует SQL-файл миграции, применяет его к БД и перегенерирует Prisma Client. |
| `npx prisma generate` | После `git pull` или смены `generator` | Только перегенерирует TypeScript-клиент, БД не трогает. |
| `npx prisma migrate deploy` | **В продакшене / CI** | Накатывает все неприменённые миграции из папки `migrations`. Никогда не создаёт новых файлов и не стирает данные. |
| `npx prisma migrate reset` | Только локально, когда «всё поломал» | **Удаляет всю БД**, накатывает все миграции с нуля и запускает `seed`. |
| `npx prisma studio` | Локально, когда нужно посмотреть данные | Открывает удобную веб-админку для таблиц в браузере. |

> **Золотое правило:** никогда не редактируй вручную уже применённую и запушенную миграцию. Хочешь что-то поменять — правь `schema.prisma` и создавай **новую** миграцию.

### Бонус для собеса: как выкатить миграцию на большую таблицу без даунтайма?

Этот вопрос есть в списке самопроверки из твоего плана, и его очень любят бэкенд-тимлиды.

**В чём проблема:** в PostgreSQL многие `ALTER TABLE` и обычный `CREATE INDEX` берут жёсткую блокировку (`ACCESS EXCLUSIVE` / `SHARE` lock). На таблице в 50 миллионов строк это может «заморозить» все запросы пользователей на минуты — сервис ляжет.

**Как делают по-взрослому (паттерн Expand and Contract):**
1. **Не переименовывай и не удаляй колонку одним шагом.** Сначала добавь новую nullable-колонку (быстро, без блокировки чтения/записи), выкати код, который пишет в обе колонки, перенеси старые данные батчами, переключи чтение на новую колонку, и только следующим релизом удали старую.
2. **Индексы создавай с `CONCURRENTLY`** (`CREATE INDEX CONCURRENTLY ...`) — он строится дольше, но не блокирует запись в таблицу. В Prisma можно создать пустую миграцию (`npx prisma migrate dev --create-only`) и дописать `CONCURRENTLY` руками прямо в SQL-файл.
3. **Добавление `NOT NULL` на большую таблицу:** добавь `CHECK (col IS NOT NULL) NOT VALID` (быстро), провалидируй (`VALIDATE CONSTRAINT` — не блокирует запись), и только потом сделай `SET NOT NULL`.

---

## 4. Prisma Client: CRUD, связи и обработка ошибок

### Базовые запросы

```ts
// Найти все (с сортировкой)
const companies = await this.prisma.company.findMany({
  orderBy: { createdAt: 'desc' },
});

// Найти одну по уникальному полю (вернёт объект или null)
const company = await this.prisma.company.findUnique({
  where: { id },
});

// Создать
const created = await this.prisma.company.create({
  data: { name: 'Яндекс', city: 'Москва' },
});

// Обновить (бросит ошибку P2025, если записи с таким id нет!)
const updated = await this.prisma.company.update({
  where: { id },
  data: { city: 'Санкт-Петербург' },
});

// Удалить (тоже бросит P2025, если id не найден)
await this.prisma.company.delete({
  where: { id },
});
```

### `include` vs `select`

- **`include`** — вернуть **все** поля основной модели + подтянуть указанные связи:
  ```ts
  const vacancy = await this.prisma.vacancy.findUnique({
    where: { id },
    include: {
      company: true,
      tags: true,
    },
  });
  ```
- **`select`** — вернуть **только перечисленные** поля (идеально, чтобы не тащить лишние мегабайты и случайно не отдать `passwordHash` наружу!):
  ```ts
  const app = await this.prisma.application.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      user: {
        select: { id: true, email: true }, // passwordHash НЕ попадёт в ответ!
      },
      vacancy: {
        select: { id: true, name: true },
      },
    },
  });
  ```

> **Правило:** `select` и `include` нельзя писать на одном и том же уровне одновременно. Но внутри `select` можно выбирать связи, а внутри `include` можно использовать `select` для вложенной модели!

### Работа с тегами (N:M) при создании и обновлении

Prisma даёт шикарные операторы для связей — не нужно вручную делать 5 отдельных запросов:

```ts
// 1. Привязать существующие теги по id
await this.prisma.vacancy.create({
  data: {
    name: 'Node.js Developer',
    companyId: 1,
    // ...остальные поля
    tags: {
      connect: [{ id: 1 }, { id: 2 }],
    },
  },
  include: { tags: true },
});

// 2. Найти тег по имени, а если его ещё нет — создать и сразу привязать!
await this.prisma.vacancy.create({
  data: {
    // ...
    tags: {
      connectOrCreate: ['NestJS', 'Remote'].map((name) => ({
        where: { name },
        create: { name },
      })),
    },
  },
});

// 3. При редактировании (PATCH) — полностью заменить список тегов
await this.prisma.vacancy.update({
  where: { id },
  data: {
    tags: {
      set: tagIds.map((tagId) => ({ id: tagId })),
    },
  },
});
```

### Обработка ошибок Prisma в NestJS

По умолчанию любая ошибка БД (например, `update` несуществующего `id` или нарушение `UNIQUE`) вылетает как необработанная `PrismaClientKnownRequestError` и отдаёт клиенту **500 Internal Server Error**. Так делать нельзя — клиент должен получить честный `404`, `409` или `400`.

Три главных кода ошибок Prisma, которые обязательно встретятся тебе сегодня:

| Код Prisma | Что случилось в PostgreSQL | Какой HTTP-статус вернуть в NestJS |
| --- | --- | --- |
| **`P2025`** | Запись для `update` / `delete` / `connect` не найдена | `404 NotFoundException` |
| **`P2002`** | Нарушен `UNIQUE` (повторный отклик на ту же вакансию, дубль тега/email) | `409 ConflictException` |
| **`P2003`** | Нарушен Foreign Key (указал несуществующий `companyId` или `vacancyId`) | `400 BadRequestException` или `404 NotFoundException` |

Как проверять аккуратно:

```ts
import { Prisma } from '../generated/prisma/client.js';

try {
  return await this.prisma.application.create({ data });
} catch (error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw new ConflictException('Вы уже откликались на эту вакансию');
    }
    if (error.code === 'P2003') {
      throw new NotFoundException('Вакансия или пользователь не найдены');
    }
  }
  throw error;
}
```

*(Позже, в 12-м дне, ты сможешь вынести этот маппинг в единый `PrismaExceptionFilter`, чтобы не дублировать `try/catch` в каждом сервисе — или сделать это уже сегодня, если захочешь!)*

---

## 5. Транзакции в Prisma: смена статуса + история

Главная доменная фича 10-го дня: **смена статуса отклика + запись в таблицу истории в одной транзакции**.

### Зачем здесь транзакция (вспоминаем ACID из дня 8)

Представь, что ты делаешь два обычных `await` подряд без транзакции:

```ts
// ❌ ПЛОХО: два независимых запроса
await this.prisma.application.update({
  where: { id },
  data: { status: newStatus },
});
// ← представь, что ровно в эту миллисекунду моргнула сеть или упал процесс!
await this.prisma.applicationStatusHistory.create({
  data: { applicationId: id, fromStatus, toStatus: newStatus },
});
```

Результат: в `applications` статус уже `INVITATION`, а в истории изменений этой смены нет. База в **неконсистентном состоянии** (нарушена **Atomicity** — атомарность: «либо всё, либо ничего»).

### Как устроена таблица истории

```prisma
enum ApplicationStatus {
  SAVED
  APPLIED
  SCREENING
  INTERVIEW
  OFFER
  REJECTED
}

model Application {
  id        Int               @id @default(autoincrement())
  userId    Int               @map("user_id")
  vacancyId Int               @map("vacancy_id")
  status    ApplicationStatus @default(APPLIED)
  note      String?
  createdAt DateTime          @default(now()) @map("created_at")
  updatedAt DateTime          @updatedAt @map("updated_at")

  user      User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  vacancy   Vacancy           @relation(fields: [vacancyId], references: [id], onDelete: Cascade)
  history   ApplicationStatusHistory[]

  @@unique([userId, vacancyId])
  @@index([userId])
  @@index([vacancyId])
  @@map("applications")
}

model ApplicationStatusHistory {
  id            Int                @id @default(autoincrement())
  applicationId Int                @map("application_id")
  fromStatus    ApplicationStatus? @map("from_status") // null при первом создании отклика
  toStatus      ApplicationStatus  @map("to_status")
  comment       String?
  changedAt     DateTime           @default(now()) @map("changed_at")

  application   Application        @relation(fields: [applicationId], references: [id], onDelete: Cascade)

  @@index([applicationId])
  @@map("application_status_history")
}
```

### Два способа запустить транзакцию в Prisma

#### 1. Пакетная (batch) транзакция — когда шаги не зависят друг от друга

```ts
const [updatedApp, historyRecord] = await this.prisma.$transaction([
  this.prisma.application.update({ where: { id }, data: { status: newStatus } }),
  this.prisma.applicationStatusHistory.create({ data: { /* ... */ } }),
]);
```

Подходит, если ты уже заранее знаешь все данные для обоих запросов. **Но для смены статуса этого мало!** Ведь сначала нужно прочитать из БД текущий статус (`fromStatus`), проверить, что отклик вообще существует и что новый статус отличается от старого — и всё это внутри одной транзакции.

#### 2. Интерактивная (interactive) транзакция — именно то, что тебе нужно!

Ты передаёшь `async`-функцию, а Prisma выдаёт тебе внутрь специальный клиент **`tx`**, привязанный к открытой транзакции (`BEGIN ... COMMIT / ROLLBACK`):

```ts
async changeStatus(id: number, toStatus: ApplicationStatus, comment?: string) {
  return this.prisma.$transaction(async (tx) => {
    // 1. Читаем текущий отклик ВНУТРИ транзакции
    const current = await tx.application.findUnique({
      where: { id },
    });

    if (!current) {
      throw new NotFoundException(`Отклик #${id} не найден`);
    }

    if (current.status === toStatus) {
      throw new BadRequestException(`Отклик уже имеет статус ${toStatus}`);
    }

    // 2. Обновляем статус
    const updated = await tx.application.update({
      where: { id },
      data: { status: toStatus },
    });

    // 3. Пишем запись в историю
    await tx.applicationStatusHistory.create({
      data: {
        applicationId: id,
        fromStatus: current.status,
        toStatus,
        comment,
      },
    });

    // Если любой шаг выше выбросит ошибку — Prisma автоматически сделает ROLLBACK!
    return updated;
  });
}
```

### 3 главные ловушки интерактивных транзакций

1. **Использовал `this.prisma` вместо `tx` внутри колбэка.**
   Если написать `await this.prisma.application.update(...)` внутри `async (tx) => { ... }`, запрос выполнится **вне транзакции** на другом соединении из пула! При ошибке он не откатится, а если строка заблокирована — ты поймаешь зависание (deadlock сам с собой). **Всегда используй только `tx`!**
2. **Долгая работа внутри транзакции.**
   Пока открыта транзакция, она держит соединение с БД и блокировки строк. Никогда не ходи внутрь `$transaction` во внешние API, не отправляй письма и не генерируй PDF. Только быстрая работа с БД!
3. **Гонка при одновременных запросах.**
   Если два запроса одновременно сменят статус одного отклика на `READ COMMITTED`, оба могут прочитать один и тот же `current.status`. По умолчанию Prisma использует уровень изоляции БД (`ReadCommitted`), но в `$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })` можно поднять изоляцию — или заблокировать строку через `SELECT ... FOR UPDATE` (как ты практиковал в 8-м дне). На собесе будет круто, если ты упомянешь этот нюанс!

---

## 6. Проблема N+1: как найти и исправить

Одна из самых частых и дорогих ошибок в бэкенде с ORM — и любимый вопрос на собеседованиях.

### Что такое N+1 простыми словами

Представь, что у тебя эндпоинт `GET /vacancies`, который должен вернуть список вакансий вместе с названием компании (или списком тегов / количеством откликов).

**Плохой код (классический N+1):**

```ts
// 1-й запрос: получили 100 вакансий
const vacancies = await this.prisma.vacancy.findMany();

// + ещё 100 отдельных запросов в БД (по одному на каждую вакансию!)
const result = await Promise.all(
  vacancies.map(async (vacancy) => {
    const company = await this.prisma.company.findUnique({
      where: { id: vacancy.companyId },
    });
    return { ...vacancy, company };
  }),
);
```

Сколько SQL-запросов улетело в PostgreSQL?
- **1** запрос за списком вакансий (`SELECT * FROM vacancies`)
- **+ N** запросов за компаниями (`SELECT * FROM companies WHERE id = 1`, `id = 2`, ... `id = 100`)
- **Итого: N + 1 = 101 запрос** на один-единственный HTTP-вызов!

На локальном компе с 5 вакансиями ты даже не заметишь проблемы. А в проде на 500 записях каждый сетевой поход к БД занимает 1–3 мс — страница начнёт открываться по секунде, а пул соединений с Postgres забьётся и уронит сервер.

### Как увидеть N+1 своими глазами в Prisma

Включи логирование SQL-запросов в `PrismaService`:

```ts
super({
  adapter,
  log: [
    { emit: 'event', level: 'query' },
    'warn',
    'error',
  ],
});
```

Или ещё проще на время отладки: `log: ['query', 'warn', 'error']`.

Сделай один запрос `GET /vacancies` и посмотри в консоль NestJS:
- Если там высыпалась простыня из 20 однотипных `SELECT ... FROM "companies" WHERE id = $1` — **вот он, твой N+1!**
- Если там всего **1 или 2** SQL-запроса — всё отлично!

### Как исправить N+1 в Prisma (3 основных приёма)

#### Приём 1: `include` / `select` со связями (для 90% задач)

```ts
const vacancies = await this.prisma.vacancy.findMany({
  include: {
    company: {
      select: { id: true, name: true, city: true },
    },
    tags: true,
  },
});
```

Что сделает Prisma под капотом?
1. `SELECT * FROM vacancies`
2. `SELECT id, name, city FROM companies WHERE id IN (1, 2, 3, ...)`
3. `SELECT ... FROM tags ... WHERE vacancy_id IN (1, 2, 3, ...)`

Вместо **101** запроса будет всего **2–3 запроса**, независимо от того, 10 вакансий в базе или 10 000! (А если хочется вообще **1 запрос с `LEFT JOIN`**, в Prisma есть опция `relationLoadStrategy: 'join'` — можно заглянуть в SQL и сравнить).

#### Приём 2: `_count` — когда нужно только количество

Часто хочется вывести список компаний и рядом показать «сколько у неё открытых вакансий».
Не надо делать `include: { vacancies: true }` (вытаскивать все тексты описаний ради `.length`) и тем более не надо считать в цикле через `count()`. Используй `_count`:

```ts
const companies = await this.prisma.company.findMany({
  include: {
    _count: {
      select: { vacancies: true },
    },
  },
});
// Вернёт: { id: 1, name: 'Яндекс', _count: { vacancies: 3 } }
```

#### Приём 3: Батчинг через `IN` (если данные нельзя связать через `include`)

Если вдруг данные приходят из сложной логики без прямой связи, собери все уникальные ID в массив и сделай **один** запрос с `where: { id: { in: ids } }`, а затем разложи по `Map<number, Entity>` в памяти за `O(N)`.

---

## 7. Доменная логика и структура модулей JobHunt

В 10-м дне твоё приложение перестаёт быть учебным CRUD одной таблицы и превращается в настоящий модульный бэкенд:

```text
src/
├── main.ts
├── app.module.ts
├── prisma/
│   ├── prisma.module.ts       # @Global()
│   └── prisma.service.ts
├── companies/
│   ├── companies.module.ts
│   ├── companies.controller.ts
│   ├── companies.service.ts
│   └── dto/
├── vacancies/
│   ├── vacancies.module.ts
│   ├── vacancies.controller.ts
│   ├── vacancies.service.ts
│   └── dto/
├── applications/
│   ├── applications.module.ts
│   ├── applications.controller.ts
│   ├── applications.service.ts
│   └── dto/
└── tags/                      # можно сделать отдельным модулем или управлять через vacancies
```

### Что делать с `userId`, пока нет авторизации?

Авторизация (JWT + Guards) будет **завтра, в 11-м дне**. Но таблица `applications` уже сегодня должна быть связана с `users` (иначе завтра придётся ломать схему и миграции).

Самый чистый временный ход на сегодня:
1. Создай модель `User` в `schema.prisma` сразу (с `id`, `email`, `passwordHash`, `role`, `createdAt`).
2. Добавь в проект скрипт `prisma/seed.ts`, который через `upsert` создаёт 1–2 тестовых пользователей, несколько компаний, вакансий и тегов.
3. При создании отклика сегодня принимай `userId` в DTO (или временно бери `const userId = 1` с комментарием `// TODO(day11): брать userId из req.user (JWT)`). Завтра заменишь одну строчку, и ничего переделывать в БД не придётся!

### Тонкий контроллер, умный сервис

- **Контроллер** отвечает только за HTTP: принять параметры/DTO, вызвать метод сервиса, вернуть результат и нужный HTTP-код (`201`, `200`, `204`). Контроллер **не должен** импортировать `PrismaService` напрямую.
- **Сервис** отвечает за **доменную логику** (правила предметной области):
  - Не дать создать дубликат отклика на одну вакансию (`409`).
  - Не дать перевести отклик в тот же статус, в котором он уже находится (`400`).
  - При создании отклика сразу создавать первую запись в `ApplicationStatusHistory` (`fromStatus: null, toStatus: status`) — тоже в транзакции!
  - Возвращать историю отклика отсортированной по `changedAt: 'asc'` (или `'desc'`).

---

## 8. Частые ошибки новичков в Prisma + NestJS

1. **Поправил `schema.prisma`, а TypeScript подчёркивает новые поля красным.**
   Ты забыл прогнать `npx prisma migrate dev` (или `npx prisma generate`). Типы Prisma Client не обновляются сами при сохранении файла.
2. **Внутри `prisma.$transaction(async (tx) => ...)` вызвал `this.prisma...` вместо `tx...`.**
   Запрос вылетел за пределы транзакции. Всегда проверяй, что внутри колбэка везде стоит `tx`.
3. **Поставил `BigInt` в качестве `id` и словил `500` на `GET`.**
   NestJS использует `JSON.stringify`, который не умеет сериализовать `BigInt`. Используй `Int` (или `String` с `uuid()`).
4. **Пытался написать `url = env("DATABASE_URL")` в `schema.prisma` в Prisma 7.**
   Prisma 7 ругается на это — URL теперь задаётся в `prisma.config.ts` и передаётся через `PrismaPg` в `PrismaService`.
5. **Удалил таблицу руками через DBeaver/psql в обход миграций.**
   Prisma Migrate запоминает состояние схемы и начнёт ругаться на *migration drift* (рассинхрон). Все изменения схемы делай через `schema.prisma` + `migrate dev`.
6. **Вернул модель `User` целиком через `include: { user: true }`.**
   В JSON утечёт `passwordHash`! Всегда ограничивай поля пользователя через `select: { id: true, email: true, role: true }`.

---

## 9. Ориентиры для практики 10-го дня

Задача из плана:
> **Prisma и доменная логика. Схема, миграции, связи 1:N и N:M (теги). Модули companies, vacancies, applications. Смена статуса отклика + запись в историю в одной транзакции. Найти и исправить у себя проблему N+1.**

### Пошаговый план практики

1. **Подготовь базу и Prisma:**
   - Подними PostgreSQL в Docker (если ещё не запущен), создай чистую БД `jobhunt`.
   - Установи Prisma 7 + `@prisma/adapter-pg` + `pg`, настрой `prisma.config.ts` и `.env`.
   - Сделай глобальный `PrismaModule` + `PrismaService` с `ConfigService` и `app.enableShutdownHooks()`.
2. **Спроектируй `prisma/schema.prisma` и прогони первую миграцию:**
   - Модели: `User`, `Company`, `Vacancy`, `Tag` (N:M с `Vacancy` или `Application`), `Application`, `ApplicationStatusHistory` (и при желании `Note`).
   - Расставь `@@map` / `@map`, `@@unique([userId, vacancyId])`, индексы на FK (`@@index`), enum для статусов/опыта/форматов работы.
   - Запусти `npx prisma migrate dev --name init` и проверь таблицы в `npx prisma studio` или DBeaver.
   - Напиши небольшой `seed`-скрипт (1 тестовый юзер, 3–5 компаний, 10–15 вакансий, несколько тегов), чтобы не набивать данные руками после каждого сброса.
3. **Собери модули в NestJS (пиши руками, по очереди):**
   - **`CompaniesModule`**: CRUD компаний (`GET /companies`, `GET /companies/:id` вместе с вакансиями или `_count`, `POST`, `PATCH`, `DELETE`).
   - **`VacanciesModule`**: CRUD вакансий с привязкой к `companyId` и тегами (создание/обновление тегов через `connectOrCreate` / `set`). Перенеси сюда свой опыт из `day9` — теперь данные живут в Postgres!
   - **`ApplicationsModule`**:
     - `POST /applications` — создать отклик + первую запись в `ApplicationStatusHistory` в одной транзакции. Обработай `P2002` (повторный отклик → `409`) и `P2003` (несуществующая вакансия → `404`).
     - `GET /applications` и `GET /applications/:id` — получить отклик вместе с вакансией, компанией и историей статусов.
     - `PATCH /applications/:id/status` — смена статуса + запись в `ApplicationStatusHistory` в **интерактивной транзакции** (`tx`) с проверкой, что статус реально изменился.
4. **Эксперимент с N+1 (обязательно сделай руками!):**
   - Включи `log: ['query']` в `PrismaService`.
   - Намеренно напиши один «наивный» вариант `GET /vacancies` (сначала `findMany()`, потом в `Promise.all` дозапрашивай компанию/теги для каждой вакансии).
   - Сделай запрос — посчитай количество SQL-запросов в консоли (запиши цифру!).
   - Исправь на `include` (и при желании попробуй `_count` для компаний).
   - Снова сделай тот же запрос и убедись, что вместо `N + 1` запросов осталось `1–2`.

### Вопросы для проговаривания вслух вечером (подготовка к собесу)

Попробуй ответить на каждый за 1–2 минуты без подглядывания:
1. Чем Prisma отличается от классической ORM (вроде TypeORM) и какие три части в неё входят?
2. Чем неявная связь N:M в Prisma отличается от явной? Когда нужно выбрать явную?
3. В чём разница между `prisma migrate dev` и `prisma migrate deploy`? Почему `migrate dev` нельзя запускать в продакшене?
4. Как выкатить миграцию (добавление колонки, переименование, индекс) на большую таблицу в проде без даунтайма?
5. В чём разница между пакетной и интерактивной транзакцией в Prisma? Что будет, если внутри `$transaction(async (tx) => ...)` случайно вызвать `this.prisma` вместо `tx`?
6. Что такое проблема N+1, чем она опасна в продакшене, как ты её нашёл у себя в JobHunt и как исправил?
7. Зачем нужен `select`, если есть `include`, и какую проблему безопасности он помогает избежать?

---

## Что за скобками

Сознательно не разбирались аутентификация, хэширование паролей и JWT-гарды (это 11-й день), cursor/offset-пагинация, полнотекстовый поиск и статистика воронки на `$queryRaw` (это 12-й день), а также сложные паттерны вроде Prisma Client Extensions и soft delete — добавишь их только когда реально понадобятся.
