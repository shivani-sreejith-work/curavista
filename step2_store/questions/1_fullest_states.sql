-- Which 5 states have the fullest hospitals in the latest week?
select place, round(occupancy::numeric, 1) as percent_full
from weekly_demand
where week = (select max(week) from weekly_demand) and not low_reporting
order by occupancy desc
limit 5
