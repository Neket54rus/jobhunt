# День 9 (Неделя 2, День 3): NestJS — теория

Конспект теории для задачи 9-го дня: разбираем **модули**, **контроллеры**, **провайдеры** и **Dependency Injection**, подробно проходим **жизненный цикл запроса** (`middleware → guard → interceptor → pipe → handler → filter`), настраиваем **DTO с `class-validator`** и **`ConfigModule`** — и переносим твой CRUD вакансий из Express (`day6`) на NestJS.

---

## 0. Зачем нужен NestJS после Express (простыми словами)

В 6-м дне ты писал CRUD на **Express**. Express хорош тем, что даёт полную свободу — но на большом проекте свобода быстро превращается в хаос: один разработчик кладёт валидацию в middleware, другой в контроллер, третий тащит базу через глобальный импорт, и тестировать это становится больно.

**NestJS** — это архитектурный фреймворк поверх того же самого Express (под капотом по умолчанию работает именно Express!). Он не заставляет учить HTTP заново, а даёт **единый стандарт**, как раскладывать код по полкам:

- **Модули** — делят приложение на независимые фичи (`VacanciesModule`, `UsersModule`, `AuthModule`).
- **Контроллеры** — принимают HTTP-запросы и отдают ответы.
- **Сервисы (провайдеры)** — содержат бизнес-логику и работу с данными.
- **DI-контейнер** — сам собирает классы и подставляет зависимости друг в друга.
- **Чёткий конвейер запроса** — вместо одной кучи «всего в middleware» у каждой задачи свой инструмент (`Guard`, `Pipe`, `Interceptor`, `Filter`).

### Твой `day6` (Express) → твой `day9` (NestJS)

Посмотри, как почти каждый файл из `playground/day6` раскладывается в NestJS:

| Что ты писал в `day6` (Express) | Во что это превращается в `day9` (NestJS) |
| --- | --- |
| `app.ts` + `server.ts` | `main.ts` (`NestFactory.create`) + корневой `AppModule` |
| `vacancies.router.ts` + `vacancies.controller.ts` | `vacancies.controller.ts` с декораторами `@Controller`, `@Get`, `@Post`... |
| `db.ts` + логика работы с `Map` внутри контроллера | `vacancies.service.ts` (`@Injectable()`) — логика выносится из контроллера |
| `vacancies.schemas.ts` (Zod) + `validate.ts` | `dto/create-vacancy.dto.ts`, `dto/update-vacancy.dto.ts` (`class-validator`) + `ValidationPipe` и `ParseIntPipe` |
| `errors/HttpError.ts` | Встроенные `NotFoundException`, `BadRequestException` и др. |
| `middleware/errorHandler.ts` | Встроенный обработчик ошибок NestJS (или свой `ExceptionFilter`) |
| `middleware/requestLogger.ts` | `LoggerMiddleware` или `LoggingInterceptor` |
| Хардкод порта `3000` в `server.ts` | `ConfigModule` + `ConfigService` + файл `.env` |

---

## 1. Декораторы и старт проекта

### Что такое декоратор простыми словами

В NestJS ты везде увидишь конструкцию с собачкой `@`: `@Module(...)`, `@Controller(...)`, `@Get(...)`, `@Injectable()`.

**Декоратор** — это просто функция-наклейка, которую вешают на класс, метод, свойство или параметр. Она прикрепляет к классу **метаданные** (подсказки), которые NestJS читает при запуске приложения.

Например:
- `@Controller('vacancies')` клеит на класс ярлык: *«это контроллер, все его маршруты начинаются с `/vacancies`»*.
- `@Get(':id')` клеит на метод ярлык: *«вызывай этот метод на `GET /vacancies/:id`»*.

> **Важно про `tsconfig.json`:** NestJS использует классические декораторы TypeScript и чтение типов параметров в рантайме (через `reflect-metadata`). Для этого в `tsconfig.json` Nest-проекта обязательно должны быть включены две опции:
> ```json
> {
>   "compilerOptions": {
>     "experimentalDecorators": true,
>     "emitDecoratorMetadata": true
>   }
> }
> ```
> Поэтому лучше создать Nest-приложение через Nest CLI (`npx @nestjs/cli new ...`) в отдельной папке со своим `package.json` и `tsconfig.json` — он сам настроит компиляцию, сборку и dev-режим, и не будет конфликтовать с корневым `tsconfig.json` из `jobhunt`.

### Точка входа: `src/main.ts`

```ts
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3000);

  await app.listen(port);
  console.log(`Server running on http://localhost:${port}`);
}
bootstrap();
```

`NestFactory.create(AppModule)` поднимает дерево модулей начиная с корневого `AppModule`, создаёт все провайдеры, связывает зависимости и регистрирует маршруты в Express.

---

## 2. Модули (`@Module`) — коробки приложения

**Модуль** — это класс с декоратором `@Module({...})`, который группирует всё, что относится к одной предметной области (например, вакансии).

В каждом приложении есть один корневой `AppModule`, который собирает остальные фича-модули (`VacanciesModule`, позже `CompaniesModule`, `AuthModule` и т.д.).

```ts
import { Module } from '@nestjs/common';
import { VacanciesController } from './vacancies.controller';
import { VacanciesService } from './vacancies.service';

@Module({
  imports: [],
  controllers: [VacanciesController],
  providers: [VacanciesService],
  exports: [VacanciesService],
})
export class VacanciesModule {}
```

### 4 свойства `@Module`

| Свойство | Что туда кладём | Простая аналогия |
| --- | --- | --- |
| `imports` | Другие модули, чьи сервисы нужны **внутри** этого модуля | Какие отделы мы вызываем на помощь |
| `controllers` | Контроллеры, которые принимают HTTP-запросы в этом модуле | Стойки ресепшена этого отдела |
| `providers` | Сервисы и другие классы, которые NestJS создаёт для этого модуля | Сотрудники отдела |
| `exports` | Подмножество `providers`, доступное **другим** модулям при импорте | Какие сотрудники готовы помогать другим отделам |

### Главное правило инкапсуляции

По умолчанию **все `providers` приватны внутри своего модуля**.

Если `ApplicationsModule` хочет использовать `VacanciesService`:
1. `VacanciesModule` должен добавить `VacanciesService` в свой **`exports`**.
2. `ApplicationsModule` должен добавить `VacanciesModule` в свой **`imports`**.

Нельзя просто сунуть `VacanciesService` в `providers` чужого модуля — тогда NestJS создаст **второй независимый экземпляр** сервиса, и у каждого модуля будет своя отдельная копия данных!

### Глобальные модули (`@Global()`)

Если сервис нужен вообще везде (например, `ConfigService` или завтра `PrismaService`), неудобно импортировать его модуль в 15 мест. Такой модуль помечают декоратором `@Global()` (или передают `isGlobal: true`, как в `ConfigModule`) — тогда его достаточно импортировать **один раз** в `AppModule`, и его `exports` станут доступны во всём приложении.

---

## 3. Контроллеры (`@Controller`) — приёмная HTTP-запросов

**Контроллер** отвечает только за HTTP-слой:
1. Принять запрос по нужному маршруту и методу.
2. Извлечь параметры (`params`, `query`, `body`, `headers`).
3. Передать их в **сервис** и вернуть результат.

**Важное правило:** в контроллере не должно быть бизнес-логики и прямого доступа к `Map` или базе данных. Контроллер должен оставаться «тонким».

```ts
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { VacanciesService } from './vacancies.service';
import { CreateVacancyDto } from './dto/create-vacancy.dto';
import { UpdateVacancyDto } from './dto/update-vacancy.dto';

@Controller('vacancies')
export class VacanciesController {
  constructor(private readonly vacanciesService: VacanciesService) {}

  @Get()
  findAll() {
    return this.vacanciesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.vacanciesService.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateVacancyDto) {
    return this.vacanciesService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVacancyDto,
  ) {
    return this.vacanciesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number) {
    this.vacanciesService.remove(id);
  }
}
```

### Что нужно запомнить про контроллеры

- **HTTP-методы:** `@Get()`, `@Post()`, `@Put()`, `@Patch()`, `@Delete()`. Путь внутри декоратора склеивается с префиксом из `@Controller('vacancies')`: `@Get(':id')` → `GET /vacancies/:id`.
- **Извлечение данных:**
  - `@Param('id')` — один параметр пути (`req.params.id`), `@Param()` — весь объект.
  - `@Body()` — тело запроса (`req.body`). Express `json()` парсер уже подключён в NestJS по умолчанию!
  - `@Query('search')` или `@Query()` — query-параметры (`?search=node`).
  - `@Headers('authorization')` — заголовки.
- **Коды ответов по умолчанию:**
  - Для `@Post()` NestJS автоматически ставит **`201 Created`**.
  - Для всех остальных (`@Get`, `@Patch`, `@Delete`) — **`200 OK`**.
  - Если хочешь вернуть **`204 No Content`** (как у тебя в `day6` на `DELETE`), повесь `@HttpCode(HttpStatus.NO_CONTENT)` и ничего не возвращай (`void`).
- **Просто возвращай объект (`return`):** NestJS сам сериализует его в JSON и выставит `Content-Type: application/json`. Не используй `@Res() res: Response` без крайней необходимости (например, для стриминга файлов или выставления cookie позже): как только ты внедрил `@Res()`, NestJS отключает авто-ответ и часть фич (например, интерцепторы), и тебе придётся руками звать `res.json(...)` (либо писать `@Res({ passthrough: true })`).

---

## 4. Провайдеры (`@Injectable`) и Dependency Injection (DI)

### Что такое провайдер

**Провайдер** — это любой класс с декоратором `@Injectable()`, который можно «внедрить» (инжектить) как зависимость в контроллер или другой сервис. Чаще всего провайдеры — это **сервисы** (`VacanciesService`), репозитории, хелперы, клиенты внешних API.

### Что такое Dependency Injection (DI) простыми словами

Представь, что у тебя **нет** DI, и ты пишешь контроллер так:

```ts
// Плохо: жёсткая связность
class VacanciesController {
  private service = new VacanciesService(new PrismaService());
}
```

Что здесь плохого?
1. Контроллер сам должен знать, как собирать `VacanciesService` и все его внутренние зависимости.
2. Если `VacanciesService` нужен в двух местах — ты случайно создашь два разных экземпляра.
3. В юнит-тесте ты не сможешь подсунуть вместо настоящего `VacanciesService` (который ходит в Postgres) лёгкий фейковый объект-мок.

**Dependency Injection (внедрение зависимостей)** переворачивает схему (это называется **IoC — Inversion of Control**, инверсия управления):
- Класс **не создаёт** свои зависимости сам, а просто **просит** их в `constructor`:
  ```ts
  constructor(private readonly vacanciesService: VacanciesService) {}
  ```
- **DI-контейнер NestJS** при старте смотрит на тип `VacanciesService` в конструкторе (благодаря `emitDecoratorMetadata`), ищет его в `providers` текущего модуля (или `exports` импортированных модулей), создаёт один экземпляр и передаёт его в конструктор сам.

### Пример сервиса для `day9`

```ts
import { Injectable, NotFoundException } from '@nestjs/common';

export interface Vacancy {
  id: number;
  name: string;
  salary: number;
}

@Injectable()
export class VacanciesService {
  private readonly vacancies = new Map<number, Vacancy>([
    [1, { id: 1, name: 'Frontend developer', salary: 200000 }],
    [2, { id: 2, name: 'Fullstack developer', salary: 210000 }],
  ]);

  findAll(): Vacancy[] {
    return Array.from(this.vacancies.values());
  }

  findOne(id: number): Vacancy {
    const vacancy = this.vacancies.get(id);
    if (!vacancy) {
      throw new NotFoundException(`Vacancy #${id} not found`);
    }
    return vacancy;
  }
}
```

### Важные детали про DI (часто спрашивают на собесах)

1. **Singleton по умолчанию:** NestJS создаёт **один** экземпляр провайдера на всё приложение и переиспользует его везде. Поэтому `private readonly vacancies = new Map(...)` внутри `VacanciesService` сохраняет данные между запросами, а позже `PrismaService` держит один общий пул соединений к БД.
   *(Есть ещё `Scope.REQUEST` — новый экземпляр на каждый HTTP-запрос — и `Scope.TRANSIENT` — новый на каждое внедрение, но в 99% случаев нужен дефолтный `DEFAULT` синглтон, потому что `REQUEST`-скоуп просаживает производительность.)*
2. **Токен зависимости:** обычно токеном служит сам класс (`VacanciesService`). Но иногда зависимость — это не класс (например, строка, объект конфига или интерфейс). Тогда используют кастомный провайдер и декоратор `@Inject('TOKEN_NAME')`:
   ```ts
   // В модуле:
   providers: [
     { provide: 'API_KEY', useValue: 'secret' },
     // также бывают useClass и useFactory (когда создание асинхронное или зависит от ConfigService)
   ]

   // В сервисе:
   constructor(@Inject('API_KEY') private readonly apiKey: string) {}
   ```
   В `day9` тебе это писать не обязательно, но понимать этот механизм важно — именно через `useFactory` позже подключаются Redis, JWT и очереди!

---

## 5. Жизненный цикл запроса (Request Lifecycle)

Это **главная схема NestJS**, которую нужно знать как таблицу умножения (и на практике, и на собесах).

Когда приходит HTTP-запрос, он проходит через строго определённую последовательность слоёв:

```text
  HTTP-запрос
       │
       ▼
  ┌─────────────────────────┐
  │ 1. Middleware           │  (Global → Module) — сырой Express req/res, ещё не знает про контроллер
  └───────────┬─────────────┘
              ▼
  ┌─────────────────────────┐
  │ 2. Guards               │  (Global → Controller → Route) — «пускать или 403/401?»
  └───────────┬─────────────┘
              ▼
  ┌─────────────────────────┐
  │ 3. Interceptors (ДО)    │  (Global → Controller → Route) — засечь время, логировать вход
  └───────────┬─────────────┘
              ▼
  ┌─────────────────────────┐
  │ 4. Pipes                │  (Global → Controller → Route → Param) — преобразовать и провалидировать данные
  └───────────┬─────────────┘
              ▼
  ┌─────────────────────────┐
  │ 5. Route Handler        │  Контроллер → Сервис (основная логика)
  └───────────┬─────────────┘
              ▼
  ┌─────────────────────────┐
  │ 6. Interceptors (ПОСЛЕ) │  (Route → Controller → Global) — замерить итог, обернуть ответ
  └───────────┬─────────────┘
              │
              │  (если на шагах 2–6 вылетела ошибка → прыжок сюда ⤵)
              ▼
  ┌─────────────────────────┐
  │ 7. Exception Filters    │  (Route → Controller → Global) — превратить ошибку в JSON-ответ
  └───────────┬─────────────┘
              ▼
         HTTP-ответ
```

Обрати внимание на **порядок вложенности**:
- **На входе** (Middleware, Guards, Interceptors ДО, Pipes): от общего к частному — `Global → Controller → Route`.
- **На выходе** (Interceptors ПОСЛЕ, Exception Filters): наоборот, от частного к общему — `Route → Controller → Global` (как луковица!).

Теперь разберём каждый из 5 перехватчиков на пальцах.

---

### 5.1. Middleware — «как в Express»

Работает **самым первым**, точно так же, как твои middleware в `day6`: получает `(req, res, next)`.

**Особенность:** middleware ничего не знает про NestJS-контроллеры и декораторы (ещё не известно, какой метод-хендлер будет вызван).

**Когда использовать:**
- Базовое логирование запросов, `requestId`.
- Готовые Express-библиотеки (`helmet`, `cookie-parser`, `cors`).

```ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();
    res.on('finish', () => {
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} - ${Date.now() - start}ms`);
    });
    next();
  }
}
```

Подключается в методе `configure` модуля (класс модуля реализует `NestModule`):
```ts
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
```
*(А обычную Express-функцию вроде `helmet()` можно повесить глобально прямо в `main.ts` через `app.use(...)`.)*

---

### 5.2. Guards — «охранник на входе»

**Guard** решает один бинарный вопрос: **можно ли этому запросу идти дальше?**

- Реализует интерфейс `CanActivate` с методом `canActivate(context: ExecutionContext): boolean | Promise<boolean>`.
- Если вернул `true` — запрос идёт дальше.
- Если вернул `false` — NestJS автоматически отдаёт **`403 Forbidden`** (или сам guard может кинуть `UnauthorizedException` → `401`).

**Чем Guard лучше Middleware для авторизации?**
У Guard есть **`ExecutionContext`** — через него он знает, **какой именно контроллер и метод** сейчас будут вызваны, и может прочитать с них метаданные (например, декоратор `@Roles('admin')`, который мы сделаем на 5-й день недели).

```ts
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const apiKey = req.headers['x-api-key'];

    if (apiKey !== 'secret-key') {
      throw new UnauthorizedException('Invalid API key');
    }
    return true;
  }
}
```

Вешается декоратором `@UseGuards(ApiKeyGuard)` на отдельный метод, на весь контроллер или глобально в `main.ts` (`app.useGlobalGuards(...)`).

---

### 5.3. Interceptors — «обёртка до и после»

**Interceptor** оборачивает выполнение обработчика **с двух сторон** (как «матрешка»): может выполнить код **до** контроллера и **после** того, как контроллер вернул результат.

Работает на базе **RxJS** (`Observable`), потому что NestJS абстрагирован от чистого HTTP (интерцепторы так же работают в WebSockets и микросервисах). Для практики достаточно знать один паттерн:
- Всё, что написано **до** `return next.handle()`, выполняется **ДО** контроллера.
- Всё, что внутри `.pipe(tap(...))` или `.pipe(map(...))`, выполняется **ПОСЛЕ** контроллера:
  - `tap` — подсмотреть результат, не меняя его (идеально для логирования и замера времени).
  - `map` — преобразовать данные ответа (например, обернуть всё в `{ data, timestamp }`).

```ts
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

@Injectable()
export class TimingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const start = Date.now();

    // Код ДО контроллера
    return next.handle().pipe(
      // Код ПОСЛЕ контроллера
      tap(() => {
        console.log(`[Interceptor] ${req.method} ${req.url} took ${Date.now() - start}ms`);
      }),
    );
  }
}
```

Подключается через `@UseInterceptors(TimingInterceptor)` или `app.useGlobalInterceptors(...)`.

---

### 5.4. Pipes — «фильтр и преобразователь аргументов»

**Pipe** работает прямо перед вызовом метода контроллера и обрабатывает его **аргументы** (`@Param`, `@Body`, `@Query`).

У пайпов ровно две задачи:
1. **Трансформация** — превратить входные данные в нужный тип (например, строку `'42'` из URL в число `42`).
2. **Валидация** — проверить данные и кинуть `400 Bad Request`, если они кривые.

В NestJS уже есть готовые встроенные пайпы:
- `ValidationPipe` — валидирует DTO через `class-validator` (разберём подробно в разделе 6).
- `ParseIntPipe` — превращает строку в целое число, иначе `400 Bad Request`.
- `ParseUUIDPipe`, `ParseBoolPipe`, `DefaultValuePipe`.

```ts
// Пример: если придёт /vacancies/abc — Nest сам вернёт 400 до входа в метод!
@Get(':id')
findOne(@Param('id', ParseIntPipe) id: number) {
  return this.vacanciesService.findOne(id);
}
```

Если нужен свой пайп (например, проверить, что `id` не просто целое число, а строго **положительное** `> 0`, как у тебя было `.positive()` в Zod):

```ts
import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class PositiveIntPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const num = Number(value);
    if (!Number.isInteger(num) || num <= 0) {
      throw new BadRequestException('id must be a positive integer');
    }
    return num;
  }
}
```

---

### 5.5. Exception Filters — «единый перехватчик ошибок»

Помнишь, в `day6` ты писал свой класс `HttpError` и `errorHandler`? В NestJS это уже встроено из коробки!

Просто бросай в любом сервисе или контроллере встроенное исключение (наследник `HttpException`):
- `throw new BadRequestException('...')` → `400`
- `throw new UnauthorizedException('...')` → `401`
- `throw new ForbiddenException('...')` → `403`
- `throw new NotFoundException('Vacancy not found')` → `404`
- `throw new ConflictException('Email already exists')` → `409`

Встроенный глобальный Exception Filter сам поймает его и вернёт аккуратный JSON:
```json
{
  "statusCode": 404,
  "message": "Vacancy #99 not found",
  "error": "Not Found"
}
```
А если вылетит неожиданная ошибка (`Error`, баг в коде), встроенный фильтр **не отдаст стектрейс клиенту**, а залогирует ошибку в консоль и вернёт безопасный `500 Internal Server Error`.

**Когда писать свой `ExceptionFilter`?**
Когда нужен свой единый формат ошибок для фронта (например, добавить `timestamp`, `path`) или красиво обрабатывать ошибки БД (например, код уникальности Prisma/Postgres превращать в `409 Conflict`).

```ts
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch() // пустой @Catch() ловит ВСЕ ошибки; @Catch(HttpException) — только HTTP-исключения
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : 'Internal server error';

    res.status(status).json({
      statusCode: status,
      path: req.url,
      timestamp: new Date().toISOString(),
      error: exceptionResponse,
    });
  }
}
```

Подключается через `@UseFilters(...)` или глобально в `main.ts`: `app.useGlobalFilters(new AllExceptionsFilter())`.

---

## 6. DTO, `class-validator` и `ValidationPipe`

**DTO (Data Transfer Object)** — это объект, который описывает, в какой форме данные приходят в API (или уходят из него).

### Почему в NestJS DTO — это `class`, а не `interface` или `type`?

Это самый частый вопрос новичков и популярный вопрос на собесах:
- **`interface` и `type` существуют только на этапе проверки типов TypeScript.** Когда TS компилируется в JS, они **полностью исчезают** — в рантайме их нет.
- **`class` остаётся в скомпилированном JavaScript**, и декораторы (`@IsString()`, `@IsPositive()`) прикрепляют к нему правила валидации, которые `ValidationPipe` реально проверяет при каждом HTTP-запросе.

### Какие пакеты нужны

```bash
npm i class-validator class-transformer @nestjs/mapped-types
```

- `class-validator` — даёт декораторы проверки (`@IsString`, `@IsNumber`, `@Min`, ...).
- `class-transformer` — превращает сырой JSON-объект из `req.body` в реальный экземпляр класса DTO и умеет трансформировать значения (например, `.trim()`). **Без него `ValidationPipe` не заработает.**
- `@nestjs/mapped-types` — даёт утилиты `PartialType`, `PickType`, `OmitType` (аналог TS utility types, только для классов с сохранением всех декораторов валидации!).

### Пример DTO для твоих вакансий из `day6`

В `day6` у тебя была схема: `name` (строка с `trim`, непустая, до 120 символов) и `salary` (положительное число). Вот как она выглядит на `class-validator`:

```ts
// dto/create-vacancy.dto.ts
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsPositive, IsString, MaxLength } from 'class-validator';

export class CreateVacancyDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  @MaxLength(120)
  name: string;

  @IsNumber()
  @IsPositive({ message: 'Salary must be positive' })
  salary: number;
}
```

А для `PATCH /vacancies/:id` не нужно копипастить все декораторы с `@IsOptional()` — просто наследуемся от `PartialType`:

```ts
// dto/update-vacancy.dto.ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateVacancyDto } from './create-vacancy.dto';

export class UpdateVacancyDto extends PartialType(CreateVacancyDto) {}
```

`PartialType` автоматически делает все поля опциональными (`@IsOptional()`) и сохраняет все остальные правила (`@IsString`, `@MaxLength`, `@IsPositive`, `@Transform`)!

> **Нюанс из твоего `day6`:** в Zod у тебя была проверка `.refine((data) => Object.keys(data).length > 0)` — чтобы `PATCH` с пустым телом `{}` возвращал `400`, а не делал бессмысленное обновление. `PartialType` сам по себе пропустит `{}`! Самый простой способ сохранить это поведение — проверить `Object.keys(dto).length === 0` в методе `update` сервиса (или в контроллере) и бросить `new BadRequestException('At least one field must be provided')`.

### Три главные настройки `ValidationPipe` в `main.ts`

```ts
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
```

Зачем нужна каждая опция:
1. **`whitelist: true`** — **обязательно для безопасности!** Автоматически удаляет из `req.body` любые поля, которых нет в DTO с декораторами. Если злоумышленник пришлёт `{ "name": "Dev", "salary": 100, "role": "admin" }`, поле `role` будет выкинуто.
2. **`forbidNonWhitelisted: true`** — работает в паре с `whitelist`: вместо тихого удаления лишних полей сразу отвечает клиенту `400 Bad Request` (`property role should not exist`). Удобно ловить опечатки фронта на этапе разработки.
3. **`transform: true`** — преобразует простой JSON в экземпляр класса DTO. **Без него не сработает `@Transform(...)`** (например, `trim()`), и `dto instanceof CreateVacancyDto` будет `false`.

---

## 7. Конфигурация через `ConfigModule` (`@nestjs/config`)

Хардкодить порт, пароли БД и секретные ключи прямо в коде нельзя — настройки должны жить в **переменных окружения** (`.env` локально, env-переменные на сервере в проде).

В NestJS для этого есть официальный пакет `@nestjs/config` (под капотом он использует `dotenv`).

### Установка

```bash
npm i @nestjs/config
```

### Подключение в `AppModule`

```ts
// app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { VacanciesModule } from './vacancies/vacancies.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // чтобы не импортировать ConfigModule в каждый модуль
    }),
    VacanciesModule,
  ],
})
export class AppModule {}
```

Рядом с `package.json` создай два файла:
- `.env` — реальные локальные значения (**добавить в `.gitignore`!**):
  ```env
  PORT=3000
  NODE_ENV=development
  ```
- `.env.example` — шаблон без секретов (**коммитить в git**, чтобы другой разработчик или ты сам через месяц знал, какие переменные нужны):
  ```env
  PORT=3000
  NODE_ENV=development
  ```

### Как читать значения через `ConfigService`

1. **Внутри любого сервиса / контроллера** — через обычный DI:
   ```ts
   @Injectable()
   export class AppService {
     constructor(private readonly config: ConfigService) {}

     getEnv(): string {
       // get — вернёт undefined или значение по умолчанию
       const env = this.config.get<string>('NODE_ENV', 'development');
       // getOrThrow — упадёт с понятной ошибкой, если переменной нет (удобно для обязательных секретов!)
       const port = this.config.getOrThrow<string>('PORT');
       return `${env}:${port}`;
     }
   }
   ```
2. **В `main.ts`** (где нет конструктора с DI) — через `app.get(ConfigService)`:
   ```ts
   const configService = app.get(ConfigService);
   const port = configService.get<number>('PORT', 3000);
   await app.listen(port);
   ```

### Валидация `.env` при старте (Fail Fast)

По умолчанию `process.env` хранит всё как строки (или `undefined`). Хорошая практика — проверять конфиг **в момент запуска сервера** с помощью опции `validate` в `ConfigModule.forRoot`. Если забыл переменную в `.env`, приложение сразу честно скажет об этом при старте, а не сломается посреди работы.

Поскольку ты уже знаешь **Zod**, можешь провалидировать конфиг прямо им (или простой функцией):

```ts
ConfigModule.forRoot({
  isGlobal: true,
  validate: (config: Record<string, unknown>) => {
    const port = Number(config.PORT ?? 3000);
    if (!Number.isInteger(port) || port <= 0) {
      throw new Error('Invalid PORT in .env');
    }
    return { ...config, PORT: port };
  },
})
```

---

## 8. Частые ошибки новичков в NestJS

1. **«Nest can't resolve dependencies of VacanciesController (?)»**
   - Забыл добавить `VacanciesService` в массив `providers` модуля.
   - Или сервис лежит в другом модуле, и ты забыл экспортировать его (`exports`) / импортировать тот модуль (`imports`).
   - Или забыл декоратор `@Injectable()` над сервисом.
2. **DTO описан через `interface` или без декораторов `class-validator`.**
   - При `whitelist: true` поле без хотя бы одного декоратора `class-validator` будет **вырезано**! Если поле необязательное — обязательно вешай `@IsOptional()`.
3. **Забыл `transform: true` в `ValidationPipe`.**
   - Декоратор `@Transform(({ value }) => value.trim())` просто не запустится, потому что `class-transformer` не вызывался.
4. **Не установил `class-transformer`.**
   - `ValidationPipe` падает при старте с ошибкой, что не может найти `class-transformer`, даже если ты им явно не пользовался.
5. **Использовал `@Res()` и забыл про него.**
   - Как только в аргументах метода есть `@Res() res`, обычный `return data` перестаёт отправлять ответ — запрос зависает навсегда (если не указан `@Res({ passthrough: true })`).
6. **Хранишь `Map` в глобальной переменной вместо поля сервиса.**
   - В NestJS состояние (пока нет БД) лучше держать прямо полем внутри `@Injectable()`-сервиса — он синглтон, а в тестах его легко пересоздавать с чистым состоянием.

---

## 9. Ориентиры для практики 9-го дня

Задача из плана:
> **NestJS. Модули, контроллеры, провайдеры, Dependency Injection, жизненный цикл запроса (middleware → guard → interceptor → pipe → handler → filter). DTO с `class-validator`, `ConfigModule`. Перенести CRUD из Express.**

### Рекомендуемый шаг 0: как развернуть проект

Поскольку завтра (День 10) ты уже добавляешь сюда Prisma и начинаешь строить настоящий бэкенд JobHunt, есть два хороших варианта:
- Создать NestJS-проект в `playground/day9/` (если хочешь оставить `playground` чистым полигоном для тренировок, а сам JobHunt API поднять отдельно), **или**
- Сразу инициализировать NestJS-приложение через CLI:
  ```bash
  npx @nestjs/cli new . # внутри нужной папки (или указать имя папки, например api / day9)
  ```
  Затем доустановить пакеты для сегодняшней задачи:
  ```bash
  npm i class-validator class-transformer @nestjs/mapped-types @nestjs/config
  ```

*(Совет: полезно попробовать команды генератора Nest CLI — `npx nest g module vacancies`, `npx nest g controller vacancies`, `npx nest g service vacancies` — но в первый раз можно написать файлы руками, чтобы прочувствовать каждую строчку.)*

### Пошаговый план практики

1. **Настрой `ConfigModule` и `.env`:**
   - Подключи `ConfigModule.forRoot({ isGlobal: true, validate: ... })` в `AppModule`.
   - Вынеси `PORT` в `.env` (добавь `.env` в `.gitignore`, создай `.env.example`), читай порт в `main.ts` через `ConfigService`.
2. **Перенеси CRUD вакансий из `day6`:**
   - `VacanciesModule` + `VacanciesController` + `VacanciesService` (данные пока в `Map<number, Vacancy>` внутри сервиса).
   - 5 маршрутов:
     - `GET /vacancies` → `200` и массив вакансий
     - `GET /vacancies/:id` → `200` или `404` (`NotFoundException`)
     - `POST /vacancies` → `201` и созданная вакансия
     - `PATCH /vacancies/:id` → `200`, `400` на пустое тело `{}` или кривые поля, `404` если нет `id`
     - `DELETE /vacancies/:id` → `204` (`@HttpCode(HttpStatus.NO_CONTENT)`) или `404`
3. **Настрой валидацию:**
   - Глобальный `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` в `main.ts`.
   - `CreateVacancyDto` (`name` с `trim`, непустая, max 120; `salary` — положительное число) и `UpdateVacancyDto` через `PartialType`.
   - Для `:id` — `ParseIntPipe` (или свой `PositiveIntPipe`, чтобы отсекать `id <= 0`, как в `day6`).
4. **Пощупай руками жизненный цикл запроса:**
   - Напиши `LoggerMiddleware` (логирует метод, URL, статус и время — замена `requestLogger` из `day6`) и подключи его в `AppModule`.
   - Напиши `TimingInterceptor` (логирует вход и выход из хендлера).
   - Напиши учебный `Guard` (например, проверь заголовок на одном из роутов или просто залогируй срабатывание и верни `true`).
   - Напиши кастомный `HttpExceptionFilter` (единый формат ошибок, как в `day6`).
   - Добавь `console.log` в каждый из них, сделай 2 запроса (успешный `GET /vacancies/1` и ошибочный `GET /vacancies/999` или кривой `POST`) и **убедись глазами в консоли**, что порядок именно `Middleware → Guard → Interceptor (до) → Pipe → Handler → Interceptor (после) / Filter`!

### Вопросы для проговаривания вслух вечером (подготовка к собесу)

Попробуй ответить на каждый за 1–2 минуты без подглядывания:
1. Зачем брать NestJS поверх Express, если Express уже умеет всё?
2. Что такое Dependency Injection и Inversion of Control? Как NestJS понимает, какой сервис передать в конструктор?
3. В чём разница между `imports`, `providers` и `exports` в `@Module`? Что будет, если забыть `exports`?
4. Назови полный жизненный цикл запроса в NestJS по порядку. В чём принципиальная разница между `Middleware`, `Guard` и `Interceptor`?
5. Почему DTO в NestJS делают через `class`, а не `interface`? Зачем в `ValidationPipe` опции `whitelist`, `forbidNonWhitelisted` и `transform`?
6. Какой scope у провайдеров в NestJS по умолчанию и почему это важно помнить?
7. Зачем валидировать переменные окружения в `ConfigModule` при старте приложения?

---

## Что за скобками

Сознательно не разбирались Prisma и работа с БД (это 10-й день), Passport / JWT-стратегии (11-й день), Swagger / Helmet (12-й день), адаптер Fastify, циклическая зависимость `forwardRef`, `DynamicModule` (`forRootAsync` понадобится позже для Redis/JWT) и микросервисы — на этом этапе они только перегрузили бы конспект.
