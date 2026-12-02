CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  audience text NOT NULL CHECK (audience IN ('clientes','parceiros','todos')),
  recipients integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "announcements_admin_read" ON public.announcements FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.send_announcement(_title text, _message text, _audience text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  IF _audience NOT IN ('clientes','parceiros','todos') THEN RAISE EXCEPTION 'Público inválido'; END IF;
  IF length(trim(coalesce(_title,''))) = 0 OR length(_title) > 120 THEN RAISE EXCEPTION 'Título inválido'; END IF;
  IF length(trim(coalesce(_message,''))) = 0 OR length(_message) > 1000 THEN RAISE EXCEPTION 'Mensagem inválida'; END IF;
  WITH targets AS (
    SELECT user_id FROM public.customers WHERE user_id IS NOT NULL AND _audience IN ('clientes','todos')
    UNION
    SELECT user_id FROM public.partners WHERE user_id IS NOT NULL AND _audience IN ('parceiros','todos')
  ), ins AS (
    INSERT INTO public.notifications (user_id, title, message, type)
    SELECT user_id, trim(_title), trim(_message), 'comunicado' FROM targets RETURNING 1
  ) SELECT count(*) INTO n FROM ins;
  INSERT INTO public.announcements (title, message, audience, recipients, created_by)
  VALUES (trim(_title), trim(_message), _audience, n, auth.uid());
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.send_announcement(text,text,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_announcement(text,text,text) TO authenticated;