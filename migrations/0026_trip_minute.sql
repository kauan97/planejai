-- The minute the itinerary was made (24/12/2026, tech lead: the list showed only the hour). UTC minute of created_hour;
-- null for itineraries made before this column.
ALTER TABLE trips ADD COLUMN created_min INTEGER CHECK (created_min IS NULL OR (created_min >= 0 AND created_min <= 59));
