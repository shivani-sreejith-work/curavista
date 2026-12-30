-- The most common virus variant in each region, for every 4-week period
with ranked as (
    select
        *,
        row_number() over (partition by region, week order by share desc, variant) as place_in_list
    from {{ source('clean', 'variants') }}
)

select region, week as variant_week, variant as top_variant, share as top_share, small_sample
from ranked
where place_in_list = 1
