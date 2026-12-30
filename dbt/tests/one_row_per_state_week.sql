-- This test fails if any state appears twice in the same week
select place, week
from {{ ref('weekly_demand') }}
group by place, week
having count(*) > 1
