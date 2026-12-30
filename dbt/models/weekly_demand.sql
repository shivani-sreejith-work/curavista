-- One row per state per week: how full hospitals were, and which variant was spreading
with hospital as (
    select
        *,
        occupancy - lag(occupancy) over (partition by place order by week) as change_from_last_week,
        occupancy - lead(occupancy) over (partition by place order by week) as change_from_next_week
    from {{ source('clean', 'hospital') }}
)

select
    h.*,
    s.region,
    h.pct_reporting < 50 as low_reporting,  -- under half of hospitals reported, so the numbers jump around
    -- a sudden spike or drop that is gone a week later is probably a reporting mistake
    coalesce(abs(change_from_last_week) > 15 and abs(change_from_next_week) > 15
        and change_from_last_week * change_from_next_week > 0, false) as odd_value,
    v.variant_week,
    v.top_variant,
    v.top_share,
    v.small_sample
from hospital as h
join {{ ref('state_region') }} as s
    on h.place = s.place
-- use the latest 4-week period that had already ended, never a future one
left join {{ ref('top_variant') }} as v
    on s.region = v.region
    and v.variant_week <= h.week
    and v.variant_week > h.week - interval '28 days'
