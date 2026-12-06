ALTER TABLE public.courses ADD COLUMN thumbnail_key text;
ALTER TABLE public.demo_lectures ADD COLUMN thumbnail_key text;
ALTER TABLE public.teachers ADD COLUMN photo_key text, ALTER COLUMN is_active SET DEFAULT false;
