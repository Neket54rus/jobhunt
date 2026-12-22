create table big_vacancies (
    id bigint generated always as identity primary key,
    name text not null,
    created_at timestamptz not null default now(),
    salary integer CHECK(salary >= 0)
);

insert into big_vacancies (name, created_at, salary)
select
    'Vacancy #' || gs,
    now() - (random() * interval '365 days'),
    50000 + floor(random() * 400001)::int
from generate_series(1, 1000000) as gs;

analyze big_vacancies;

select
    pg_size_pretty(pg_relation_size('big_vacancies')),
    pg_size_pretty(pg_indexes_size('big_vacancies')),
    pg_size_pretty(pg_total_relation_size('big_vacancies'));

-- ДО индекса (name): Parallel Seq Scan (3 процесса), Execution Time: 33.6 ms
-- Прочитал 8334 страницы (~65 МБ), выкинул 999 999 строк ради 1 результата
explain (analyze, buffers)
select * from big_vacancies where name = 'Vacancy #44';

-- ПОСЛЕ индекса (name): Index Scan, Execution Time: 0.197 ms (~170x быстрее)
-- Прочитал всего 4 страницы (hit=1, read=3) вместо 8334 (~2000x меньше I/O)
create index if not exists idx_big_vacancies_name ON big_vacancies (name);

select salary from big_vacancies
where created_at >= now() - interval '30 days'
limit 1;

select * from big_vacancies
where salary = 225184 and created_at >= now() - interval '30 days'
order by created_at desc
limit 20;

select * from big_vacancies
where created_at >= now() - interval '1 day'
order by created_at desc
limit 20;
