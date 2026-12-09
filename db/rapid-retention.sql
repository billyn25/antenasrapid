-- Daily retention, scoped to Rapid data only.
create extension if not exists pg_cron;
select cron.schedule('rapid-central-purge', '33 3 * * *', 'select rapid_private.purge_expired()');
