-- INNER JOIN: список всех вакансий с названием и городом компании.
select v.name as vacancy, c.name as company, c.city as city
from vacancies v
inner join companies c on v.company_id = c.id;

-- LEFT JOIN: все компании и их вакансии (включая компании без вакансий).
select c.name as company, v.name as vacancy
from companies c
left join vacancies v on c.id = v.company_id;

-- LEFT JOIN + IS NULL: компании, у которых пока нет ни одной вакансии.
select c.name
from companies c
left join vacancies v on c.id = v.company_id
where v.id is null;

-- RIGHT JOIN: все отклики и соответствующие заметки к ним (или вакансии и теги).
select a.id as response, v.name as vacancy
from applications a
right join vacancies v on a.vacancy_id = v.id;

-- FULL OUTER JOIN: Вывести всех пользователей и все вакансии через applications.
select v.name as vacancy, u.email as user_email
from applications a
full outer join users u on a.user_id = u.id
full outer join vacancies v on a.vacancy_id = v.id;

-- Вывести список всех пользователей и названия вакансий, на которые они откликнули. Бонус с STRING_AGG: для каждого пользователя (или для каждой вакансии) схлопнуть названия вакансий (или email-ы кандидатов) в одну строку через запятую с помощью STRING_AGG(..., ', ') + GROUP BY.
select u.email as user_email, string_agg(v.name, ', ') as vacancy
from users u
left join applications a on u.id = a.user_id
left join vacancies v on a.vacancy_id = v.id
group by u.id, u.email;

-- SELF JOIN вакансии с одинаковым опытом
select v1.name as vacancy_1, v2.name as vacancy_2
from vacancies v1
join vacancies v2 on v1.experience = v2.experience;

-- GROUP BY + HAVING (7–11):
-- 7. Количество вакансий и средняя зарплата salary_from по каждой компании (учитывая компании с 0 вакансий!).
select c.name as company, count(v.company_id) as count_vacancies, round(avg(v.salary)) as avg_salary
from companies c
left join vacancies v on c.id = v.company_id
group by c.id, c.name;

-- 8. Города, в которых открыто больше 2 вакансий (GROUP BY + HAVING).
select c.city as city
from companies c
left join vacancies v on v.company_id = c.id
group by c.city
having count(v.company_id) >= 2;

-- 9. Воронка откликов пользователя: сколько откликов в каждом статусе + процент приглашений (попробуй FILTER (WHERE ...)).
select
    u.email as user_email,
    count(a.id) as total,
    count(a.id) filter (where a.status = 'INVITATION') as invitation,
    count(a.id) filter (where a.status = 'WAITING') as waiting,
    count(a.id) filter (where a.status = 'REFUSAL') as refulasls,
    round(count(a.id) filter (where a.status = 'INVITATION') * 100.0 / nullif(count(a.id), 0), 1) as invitation_rate
from users u
left join applications a on u.id = a.user_id
group by u.id, u.email;

-- 10. Топ самых популярных форматов работы по количеству вакансий (HAVING COUNT(*) >= 2), сортировка по убыванию..
select wf as work_format, count(v.id) as total
from vacancies v
cross join unnest(v.work_formats) as wf
group by wf
having count(v.id) >= 2
order by count(v.id) desc;

-- 11. Компании, у которых средняя зарплата по вакансиям выше заданного порога (исключая вакансии без указанной зарплаты).
select c.name as company, round(avg(v.salary)) as avg_salary
from companies c
inner join vacancies v on c.id = v.company_id
group by c.id, c.name
having avg(v.salary) > 100000
order by avg_salary desc;

-- Подзапросы (12–15):
-- 12. Скалярный подзапрос: Вывести вакансии, у которых salary выше средней salary по всей таблице vacancies.
select v.name as vacancy
from vacancies v
where v.salary > (select avg(v.salary) from vacancies v);

-- 13. IN: компании, у которых есть формат работы 'REMOTE'.
select c.name as company
from companies c
where c.id in (
    select v.company_id
    from vacancies v
    where 'REMOTE' = any(v.work_formats)
);

-- 14. NOT EXISTS: вакансии, на которые конкретный пользователь ещё не откликался. 6, 8, 10, 11, 12, 13, 14
select v.id as vacancy_id, v.name as vacancy
from vacancies v
where not exists (
    select 1
    from applications a
    where v.id = a.vacancy_id and a.user_id = 1
)
order by vacancy_id asc;

-- 15. Коррелированный подзапрос: для каждой вакансии показать, выше ли её зарплата, чем средняя по её собственной компании.
select
    v.id as vacancy_id,
    v.name as vacancy_name,
    v.salary as vacancy_salary,
    v.salary > (
        select avg(v2.salary)
        from vacancies v2
        where v2.company_id = v.company_id
    )
from vacancies v;

-- CTE (16–17):
-- 16. Через два CTE посчитать количество откликов по каждой вакансии и вывести только те вакансии, куда откликались чаще среднего.
with response_count as (
    select v.id as vacancy_id, v.name as vacancy_name, count(a.id) as vacancy_count
    from vacancies v
    left join applications a on v.id = a.vacancy_id
    group by v.id, v.name
),
avg_responses as (
    select avg(rc.vacancy_count) as avg_count
    from response_count rc
)
select
    rc.vacancy_id,
    rc.vacancy_name,
    rc.vacancy_count,
    round(ar.avg_count, 2) as avg_count
from response_count rc
cross join avg_responses ar
where rc.vacancy_count > ar.avg_count
order by rc.vacancy_count desc;

-- 17. Через CTE избежать проблемы умножения строк (fan-out): вывести для каждой вакансии одновременно количество её тегов и количество откликов на неё.
with format_counts as (
    select v.id as vacancy_id, count(wf) as formats_count
    from vacancies v
    cross join unnest(v.work_formats) as wf
    group by v.id
),
app_counts as (
    select a.vacancy_id, count(a.id) as apps_count
    from applications a
    group by a.vacancy_id
)
select
    v.id,
    v.name,
    coalesce(fc.formats_count, 0) as formats_count,
    coalesce(ac.apps_count, 0) as apps_count
from vacancies v
left join format_counts fc on fc.vacancy_id = v.id
left join app_counts ac on ac.vacancy_id = v.id
order by v.id

-- Оконные функции (18–20):
-- 18. ROW_NUMBER(): топ-2 самых высокооплачиваемых вакансии в каждой компании.
with ranked as (
    select
        v.company_id,
        v.name,
        v.salary,
        row_number() over (
            partition by v.company_id
            order by v.salary desc nulls last, v.id asc
        ) as rn
    from vacancies v
)
select c.name as company, r.name as vacancy, r.salary
from ranked r
join companies c on c.id = r.company_id
where r.rn <= 2;

-- 19. RANK() и DENSE_RANK() в одном запросе: рейтинг вакансий по зарплате внутри каждого города (сравни столбцы на одинаковых зарплатах!).
select
    c.city,
    c.name as company,
    v.name as vacancy,
    v.salary,
    rank() over (
        partition by c.city
        order by v.salary desc nulls last
    ) as salary_rank,
    dense_rank() over (
        partition by c.city
        order by v.salary desc nulls last
    ) as salary_dense_rank
from vacancies v
join companies c on c.id = v.company_id
order by c.city, salary_rank, v.id;

-- 20. AVG() OVER или LAG(): для каждой вакансии вывести её зарплату, среднюю зарплату по её компании и разницу между ними или для таблицы application_status_history показать, сколько времени прошло между соседними сменами статуса (changed_at - LAG(changed_at) OVER (...)).
select
    c.name as company,
    v.name as vacancy,
    v.salary,
    round(avg(v.salary) over (partition by v.company_id)) as company_avg_salary,
    round(v.salary - avg(v.salary) over (partition by v.company_id)) as diff_from_avg
from vacancies v
join companies c on c.id = v.company_id
order by c.name, v.salary desc nulls last;
