-- "Personalizar" opened at least once for this itinerary (tech lead, 24/12/2026, pedido #3): the first time only,
-- like pdf_at and saved_at. Nothing about what was changed.
ALTER TABLE trips ADD COLUMN personalized_at TEXT;
