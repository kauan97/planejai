-- Tour agencies in "Cadastre seu negócio" (21/12/2026, tech lead: many agencies sell the same boat and island tours).
-- passeios: ids of the city's tours.json the agency runs (comma-separated); passeios_outros: tours we do not have yet,
-- the curation queue. Plain new columns: no CHECK changes, so no rebuild.
ALTER TABLE business_submissions ADD COLUMN passeios TEXT CHECK (passeios IS NULL OR length(passeios) <= 2000);
ALTER TABLE business_submissions ADD COLUMN passeios_outros TEXT CHECK (passeios_outros IS NULL OR length(passeios_outros) <= 300);
