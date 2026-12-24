-- Registered lodging's card (docs/desenho-hospedagem-cadastrada.md, 24/12/2026): whether the owner allows the business
-- WhatsApp on the itinerary ("Chamar no WhatsApp"), and the Cadastur number, a seal we check in the open register.
ALTER TABLE business_submissions ADD COLUMN whatsapp_publico INTEGER CHECK (whatsapp_publico IS NULL OR whatsapp_publico IN (0, 1));
ALTER TABLE business_submissions ADD COLUMN cadastur TEXT CHECK (cadastur IS NULL OR length(cadastur) <= 30);
