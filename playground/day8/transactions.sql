create table accounts (
    id bigint generated always as identity primary key,
    owner text not null,
    balance integer check(balance >= 0)
);

insert into accounts (owner, balance)
values
    ('Nikita', 1000),
    ('Kirill', 1000);
