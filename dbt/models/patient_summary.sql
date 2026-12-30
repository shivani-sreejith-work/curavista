-- One row per patient, with their note and how many advocates could suit them
select
    p.*,
    n.note,
    (
        select count(*)
        from {{ source('clean', 'advocates') }} as a
        where a.specialty = p.condition and a.language = p.language
    ) as matching_advocates
from {{ source('clean', 'patients') }} as p
join {{ source('clean', 'notes') }} as n
    on p.patient_id = n.patient_id
