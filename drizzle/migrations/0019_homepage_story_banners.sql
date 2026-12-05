ALTER TABLE public.banners ADD COLUMN discount_percentage integer NOT NULL DEFAULT 0;
ALTER TABLE public.banners ADD COLUMN video_duration numeric;
CREATE OR REPLACE FUNCTION public.validate_homepage_story() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.type = 'story' THEN
    IF NEW.discount_percentage < 0 OR NEW.discount_percentage > 100 THEN RAISE EXCEPTION 'Desconto deve estar entre 0 e 100%%.'; END IF;
    IF NEW.media_type = 'video' AND (NEW.video_duration IS NULL OR NEW.video_duration <= 0 OR NEW.video_duration > 10) THEN RAISE EXCEPTION 'O vídeo deve ter até 10 segundos.'; END IF;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER validate_homepage_story BEFORE INSERT OR UPDATE ON public.banners FOR EACH ROW EXECUTE FUNCTION public.validate_homepage_story();