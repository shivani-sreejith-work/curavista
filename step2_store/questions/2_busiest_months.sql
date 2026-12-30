-- Which months are usually the busiest?
select to_char(week, 'Mon') as month, round(avg(occupancy)::numeric, 1) as percent_full
from weekly_demand
where not low_reporting and not odd_value
group by month
order by percent_full desc
limit 5
