-- ============================================================================
--  Romiia — disable free-tier metering (kill switch)
--  Requested 2026-07-30: remove the daily AI usage cap while testing. Revert
--  later with the one-line UPDATE at the bottom — no need to remember or
--  restore any of consume_credit()'s original logic, it's untouched below.
--  Idempotent: safe to re-run.
-- ============================================================================

-- 1) A single toggle row. `false` = metering disabled (everyone unlimited,
--    regardless of `profiles.plan`). `true` = normal free/pro behavior.
create table if not exists public.app_settings (
  key   text primary key,
  value boolean not null
);

alter table public.app_settings enable row level security;

-- Anyone signed in may read it (consume_credit() checks it via SECURITY
-- DEFINER anyway, but the client-side usage-remaining display may want it
-- too); nobody may write it from the client — dashboard/SQL editor only.
drop policy if exists "app_settings_read_all" on public.app_settings;
create policy "app_settings_read_all" on public.app_settings
  for select using (true);

insert into public.app_settings (key, value)
values ('metering_enabled', false)
on conflict (key) do update set value = excluded.value;

-- 2) consume_credit() — same signature and return shape as before, with one
--    early-exit check added at the top. When metering is enabled this is
--    IDENTICAL to the original function (copy-pasted below, unchanged).
create or replace function public.consume_credit(p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_plan  text;
  v_exp   timestamptz;
  v_limit int;
  v_count int;
  v_metering_enabled boolean;
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'remaining', 0, 'plan', 'anon', 'limit', 0);
  end if;

  select plan, plan_expires_at into v_plan, v_exp
  from public.profiles where id = v_uid;

  v_plan := coalesce(v_plan, 'free');

  select value into v_metering_enabled from public.app_settings where key = 'metering_enabled';

  -- Kill switch: metering off => everyone unlimited. Still records usage
  -- (so counts/analytics aren't lost for whenever this is turned back on).
  if coalesce(v_metering_enabled, true) = false then
    insert into public.usage_counters (user_id, kind, count)
      values (v_uid, p_kind, 0)
    on conflict (user_id, day, kind) do nothing;

    update public.usage_counters
    set count = count + 1
    where user_id = v_uid and kind = p_kind
      and day = (now() at time zone 'utc')::date;

    return jsonb_build_object('allowed', true, 'remaining', -1, 'plan', v_plan, 'limit', -1);
  end if;

  -- Active pro subscription => unlimited, unmetered.
  if v_plan = 'pro' and (v_exp is null or v_exp > now()) then
    return jsonb_build_object('allowed', true, 'remaining', -1, 'plan', 'pro', 'limit', -1);
  end if;

  -- Free-tier daily limits per action kind.
  v_limit := case p_kind
    when 'idea'     then 3
    when 'build'    then 2
    when 'image'    then 3
    when 'chat'     then 25
    when 'validate' then 5
    else 10
  end;

  insert into public.usage_counters (user_id, kind, count)
    values (v_uid, p_kind, 0)
  on conflict (user_id, day, kind) do nothing;

  select count into v_count
  from public.usage_counters
  where user_id = v_uid and kind = p_kind
    and day = (now() at time zone 'utc')::date
  for update;

  if v_count >= v_limit then
    return jsonb_build_object('allowed', false, 'remaining', 0, 'plan', 'free', 'limit', v_limit);
  end if;

  update public.usage_counters
  set count = count + 1
  where user_id = v_uid and kind = p_kind
    and day = (now() at time zone 'utc')::date;

  return jsonb_build_object('allowed', true, 'remaining', v_limit - (v_count + 1), 'plan', 'free', 'limit', v_limit);
end;
$$;

grant execute on function public.consume_credit(text) to authenticated;

-- ============================================================================
-- TO REVERT (turn the free-tier cap back on): run just this one line —
--
--   update public.app_settings set value = true where key = 'metering_enabled';
--
-- ============================================================================
