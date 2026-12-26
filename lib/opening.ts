// Activities are insert-only. Keep one release timestamp per activity in the
// shared attempt-control store. Mixed case separates it from normalized login keys.
export const opening = `COALESCE((SELECT untilTime FROM sliegh.attempts WHERE identifier='Release:' || a.id AND count=0),a.opens)`

