-- First migration: a table to confirm the database works.
create table if not exists meta (key text primary key, value text not null);
insert or ignore into meta (key, value) values ('created', datetime('now'));
