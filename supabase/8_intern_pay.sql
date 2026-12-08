-- Run once in Supabase > SQL Editor (safe to run again).
-- Intern pay: reads the Attendance records for people whose payroll Position contains the word "intern".
-- Deduct days = approved leave (any type, including MC) + working days with no clock-in and no leave.
create or replace function att_payroll_intern(p_year int, p_month int, p_keyword text default 'intern')
returns table (employee_id uuid, working_days int, attended_days int, leave_days numeric, absent_days int, deduct_days numeric)
language sql security definer set search_path = public as $$
  with m as (select make_date(p_year,p_month,1) d0, (make_date(p_year,p_month,1) + interval '1 month - 1 day')::date d1,
                    (now() at time zone 'Asia/Kuala_Lumpur')::date today),
  days as (
    select u.id uid, u.employee_id eid, g::date d, sc.work_days, m.today
    from att_users u
    join employees e on e.id = u.employee_id
    left join att_schedules sc on sc.id = u.schedule_id
    cross join m
    cross join lateral generate_series(greatest(m.d0, coalesce(e.start_date, m.d0)), least(m.d1, coalesce(e.last_day, m.d1)), interval '1 day') g
    where auth_is_admin() and coalesce(p_keyword,'') <> '' and coalesce(e.position,'') ilike '%' || p_keyword || '%'
  ),
  wd as (
    select * from days
    where (case when work_days is null then extract(dow from d)::int between 1 and 5
                else extract(dow from d)::int::text = any (string_to_array(work_days, ',')) end)
      and not exists (select 1 from att_holidays h where h.date = to_char(d,'YYYY-MM-DD'))
  ),
  per as (
    select wd.eid, wd.d, wd.today,
      exists (select 1 from att_daily_summary s where s.user_id = wd.uid and s.day = wd.d) att,
      coalesce((select sum(case when r.half_day = 1 then 0.5 else 1 end) from att_leave_requests r
                where r.user_id = wd.uid and r.status = 'approved'
                  and r.start_date <= to_char(wd.d,'YYYY-MM-DD') and r.end_date >= to_char(wd.d,'YYYY-MM-DD')), 0) lv
    from wd
  )
  select eid, count(*)::int, (count(*) filter (where att))::int,
    coalesce(sum(least(1, lv)), 0),
    (count(*) filter (where lv = 0 and not att and d < today))::int,
    coalesce(sum(case when lv > 0 then least(1, lv) when att then 0 when d < today then 1 else 0 end), 0)
  from per group by eid $$;
revoke all on function att_payroll_intern(int,int,text) from public, anon;
grant execute on function att_payroll_intern(int,int,text) to authenticated;
