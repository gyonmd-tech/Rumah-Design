-- Migration: 202611020009_project_click_daily.sql
-- Description: Daily demo/repository clicks for the studio dashboard (ADR-010),
-- and close anon access to the admin-only click summary.

begin;

-- One row per day (UTC) including days without clicks, oldest first.
-- Security invoker: RLS on project_clicks applies, so only admins see counts.
create or replace function public.project_click_daily(p_days integer default 30)
returns table (day date, demo bigint, repo bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select least(greatest(coalesce(p_days, 30), 1), 366) as days
  ),
  calendar as (
    select generate_series(
      (now() at time zone 'utc')::date - (select days - 1 from bounds),
      (now() at time zone 'utc')::date,
      interval '1 day'
    )::date as day
  )
  select
    calendar.day,
    count(clicks.id) filter (where clicks.target = 'demo'),
    count(clicks.id) filter (where clicks.target = 'repo')
  from calendar
  left join public.project_clicks as clicks
    on (clicks.clicked_at at time zone 'utc')::date = calendar.day
  group by calendar.day
  order by calendar.day;
$$;

revoke all on function public.project_click_daily(integer) from public, anon;
grant execute on function public.project_click_daily(integer) to authenticated;

-- Supabase grants new functions to anon by default; the summary is admin-only.
revoke execute on function public.project_click_stats() from anon;

commit;
