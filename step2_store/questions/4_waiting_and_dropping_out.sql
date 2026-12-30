-- Do patients who wait longer drop out more? (synthetic patients)
select
    case when wait_days <= 7 then '1. up to a week'
         when wait_days <= 21 then '2. up to 3 weeks'
         else '3. longer' end as waited,
    count(*) as patients,
    round(avg(dropped_out) * 100, 1) as percent_dropped_out
from patient_summary
group by waited
order by waited
