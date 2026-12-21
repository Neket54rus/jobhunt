CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('USER', 'ADMIN')) DEFAULT 'USER',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE companies (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    description TEXT,
    image_url TEXT
);

CREATE TABLE vacancies (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    salary INTEGER CHECK(salary >= 0),
    experience TEXT NOT NULL CHECK(experience IN ('NO_EXPERIENCE', 'BETWEEN_1_AND_3', 'BETWEEN_3_AND_6', 'MORE_THAN_6')),
    employment_form TEXT NOT NULL CHECK(employment_form IN ('FULL', 'PART', 'PROJECT', 'FLY_IN_FLY_OUT', 'SIDE_JOB')),
    work_formats TEXT[] NOT NULL CHECK (work_formats <@ ARRAY['ON_SITE', 'REMOTE', 'HYBRID', 'FIELD_WORK'] and cardinality(work_formats) > 0),
    description TEXT NOT NULL
);

create table applications (
    id bigint generated always as identity primary key,
    user_id bigint not null references users(id) on delete cascade,
    vacancy_id bigint not null references vacancies(id) on delete cascade,
    status text not null check(status in ('REFUSAL', 'INVITATION', 'WAITING')) default 'WAITING',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, vacancy_id)
);

insert into users (email, password_hash, role)
values
    ('nikita@example.com', 'fake_hash_1', 'USER'),
    ('admin@example.com',  'fake_hash_2', 'ADMIN'),
    ('kirill@example.com', 'fake_hash_3', 'USER');

INSERT INTO companies (name, city, description, image_url)
VALUES
    ('Яндекс', 'Москва', 'Крупная IT-компания, поиск, облако и сервисы', 'https://example.com/yandex.png'),
    ('Т-Банк', 'Москва', 'Финтех и высоконагруженные сервисы', 'https://example.com/tbank.png'),
    ('Авито', 'Москва', 'Крупнейший сервис объявлений в РФ', NULL),
    ('VK', 'Санкт-Петербург', 'Соцсети, почта и медиа-платформы', 'https://example.com/vk.png'),
    ('Selectel', 'Санкт-Петербург', 'Облачная инфраструктура и дата-центры', NULL),
    ('КазаньЭкспресс', 'Казань', 'Маркетплейс с быстрой доставкой', 'https://example.com/ke.png'),
    ('2ГИС', 'Новосибирск', 'Карты, навигатор и городской справочник', NULL),
    ('Стелс Стартап', 'Москва', NULL, NULL);

    INSERT INTO vacancies (company_id, name, salary, experience, employment_form, work_formats, description)
VALUES
  -- 1. Яндекс (Москва) — 3 вакансии, две с одинаковой зарплатой 250 000
  (1, 'Senior Node.js Developer', 350000, 'MORE_THAN_6',     'FULL',    ARRAY['HYBRID', 'REMOTE'], 'Разработка высоконагруженных API на NestJS и PostgreSQL'),
  (1, 'Middle Fullstack Developer', 250000, 'BETWEEN_1_AND_3', 'FULL',  ARRAY['HYBRID'],           'React + TypeScript + Node.js в команде сервисов'),
  (1, 'Backend TypeScript Developer', 250000, 'BETWEEN_3_AND_6', 'FULL', ARRAY['REMOTE'],          'Микросервисы, очереди, Redis и SQL-оптимизация'),

  -- 2. Т-Банк (Москва) — 3 вакансии, одна без зарплаты (NULL)
  (2, 'Lead Backend Engineer', 400000, 'MORE_THAN_6',        'FULL',    ARRAY['HYBRID', 'ON_SITE'], 'Архитектура финтех-сервисов'),
  (2, 'Middle Node.js Developer', 220000, 'BETWEEN_1_AND_3', 'FULL',    ARRAY['REMOTE'],            'Разработка внутренних инструментов'),
  (2, 'Junior Frontend Developer', NULL, 'NO_EXPERIENCE',    'FULL',    ARRAY['ON_SITE'],           'Старт в команде веб-разработки, зарплата по итогам собеса'),

  -- 3. Авито (Москва) — 2 вакансии
  (3, 'Fullstack JS Developer', 280000, 'BETWEEN_3_AND_6',   'FULL',    ARRAY['HYBRID', 'REMOTE'],  'Развитие личного кабинета и API'),
  (3, 'Backend Intern', 90000, 'NO_EXPERIENCE',              'PART',    ARRAY['HYBRID'],            'Стажировка на 20 часов в неделю'),

  -- 4. VK (Санкт-Петербург) — 2 вакансии, зарплата 200 000 совпадает с Selectel
  (4, 'Senior Fullstack Developer', 310000, 'BETWEEN_3_AND_6', 'FULL',  ARRAY['HYBRID'],            'Высоконагруженный фронтенд и BFF на Node.js'),
  (4, 'Middle Frontend Developer', 200000, 'BETWEEN_1_AND_3',  'FULL',  ARRAY['REMOTE', 'HYBRID'],  'React, TypeScript, дизайн-система'),

  -- 5. Selectel (Санкт-Петербург) — 2 вакансии
  (5, 'Node.js Backend Developer', 200000, 'BETWEEN_1_AND_3', 'FULL',   ARRAY['REMOTE'],            'Панель управления облачными серверами'),
  (5, 'DevOps / Node Automation', NULL, 'BETWEEN_3_AND_6',    'PROJECT', ARRAY['REMOTE'],           'Автоматизация деплоя и CI/CD'),

  -- 6. КазаньЭкспресс (Казань) — 1 вакансия
  (6, 'Fullstack Developer', 180000, 'BETWEEN_1_AND_3',      'FULL',    ARRAY['ON_SITE', 'HYBRID'], 'Сервисы логистики и складского учёта'),

  -- 7. 2ГИС (Новосибирск) — 1 вакансия
  (7, 'Frontend Engineer (React)', 190000, 'BETWEEN_1_AND_3', 'FULL',   ARRAY['REMOTE'],            'Веб-клиент карт и поиска');

INSERT INTO applications (user_id, vacancy_id, status, created_at, updated_at)
VALUES
  -- Пользователь 1 (7 откликов: 3 приглашения, 2 отказа, 2 ожидания)
  (1, 1,  'INVITATION', NOW() - INTERVAL '10 days', NOW() - INTERVAL '8 days'),
  (1, 2,  'WAITING',    NOW() - INTERVAL '9 days',  NOW() - INTERVAL '9 days'),
  (1, 3,  'REFUSAL',    NOW() - INTERVAL '8 days',  NOW() - INTERVAL '5 days'),
  (1, 4,  'REFUSAL',    NOW() - INTERVAL '7 days',  NOW() - INTERVAL '6 days'),
  (1, 5,  'INVITATION', NOW() - INTERVAL '5 days',  NOW() - INTERVAL '3 days'),
  (1, 7,  'WAITING',    NOW() - INTERVAL '3 days',  NOW() - INTERVAL '3 days'),
  (1, 9,  'INVITATION', NOW() - INTERVAL '2 days',  NOW() - INTERVAL '1 day'),

  -- Пользователь 2 (5 откликов: часть пересекается по вакансиям 1, 2, 5, плюс новые 10, 11)
  (2, 1,  'WAITING',    NOW() - INTERVAL '6 days',  NOW() - INTERVAL '6 days'),
  (2, 2,  'INVITATION', NOW() - INTERVAL '5 days',  NOW() - INTERVAL '4 days'),
  (2, 5,  'REFUSAL',    NOW() - INTERVAL '4 days',  NOW() - INTERVAL '2 days'),
  (2, 10, 'WAITING',    NOW() - INTERVAL '2 days',  NOW() - INTERVAL '2 days'),
  (2, 11, 'INVITATION', NOW() - INTERVAL '1 day',   NOW() - INTERVAL '12 hours');
