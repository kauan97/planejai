-- E-mails to the person behind a "Cadastre seu negócio" submission (23/12/2026, docs/desenho-emails-negocios.md):
-- "recebido" when it arrives and "aprovado" from a button in /admin/negocios, once the place is in the app and
-- `roteiro_link` (an itinerary with it, via=negocio, never counted) is filled by the curation routine.
-- Each status: 'enviado' | 'sem-email' | 'bloqueado' (outside production, not on EMAIL_ALLOWLIST) | 'falhou:<code>'.
-- Only a code, never the address or the provider's message.
ALTER TABLE business_submissions ADD COLUMN email_recebido TEXT;
ALTER TABLE business_submissions ADD COLUMN email_recebido_at TEXT;
ALTER TABLE business_submissions ADD COLUMN email_aprovado TEXT;
ALTER TABLE business_submissions ADD COLUMN email_aprovado_at TEXT;
ALTER TABLE business_submissions ADD COLUMN roteiro_link TEXT;
