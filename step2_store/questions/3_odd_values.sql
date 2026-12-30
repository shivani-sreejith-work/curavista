-- Which hospital numbers look like reporting mistakes?
select place, week::date, beds, beds_used, round(occupancy::numeric, 1) as percent_full
from weekly_demand
where odd_value and not low_reporting
order by abs(change_from_last_week) desc
