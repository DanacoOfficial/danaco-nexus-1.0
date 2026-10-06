-- citext gives case-insensitive e-mail and domain uniqueness without lower() in every query.
CREATE EXTENSION IF NOT EXISTS citext;
