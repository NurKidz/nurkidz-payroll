-- SELF-TEST. Safe: it always rolls back (the "error" message below is the test result).
-- Expected: worked_s=28800, break_s=3600, overtime_s=7200, rest=false
do $$ declare r record; uid bigint; begin
  insert into att_users (full_name, username, password_hash, role, schedule_id) values ('TEST','zz_test','x','staff',(select min(id) from att_schedules)) returning id into uid;
  insert into att_time_entries (user_id, type, at) values
    (uid,'in','2026-12-01 08:30:00'),(uid,'break_start','2026-12-01 12:30:00'),(uid,'break_end','2026-12-01 13:30:00'),(uid,'out','2026-12-01 19:30:00');
  select * into r from att_daily_summary where user_id = uid;
  raise exception 'TEST RESULT: worked_s=% (expect 28800), break_s=% (expect 3600), overtime_s=% (expect 7200), rest=%', r.worked_s, r.break_s, r.overtime_s, r.rest;
end $$;
