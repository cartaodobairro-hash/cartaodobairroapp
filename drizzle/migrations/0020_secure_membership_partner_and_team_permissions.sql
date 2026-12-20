CREATE OR REPLACE FUNCTION public.protect_customer_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin(auth.uid()) OR public.staff_can('clientes', true) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' AND NEW.status <> 'pendente' THEN
    RAISE EXCEPTION 'A ativação do cliente depende de pagamento ou liberação da administração.';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Somente pagamento ou administração pode alterar o status do cliente.';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_customers_protect_membership
BEFORE INSERT OR UPDATE ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.protect_customer_membership();

CREATE OR REPLACE FUNCTION public.enforce_dependent_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_max INT;
  v_count INT;
BEGIN
  IF NEW.removed_at IS NOT NULL OR NEW.status <> 'ativo' THEN
    RETURN NEW;
  END IF;

  SELECT p.max_dependents INTO v_max
  FROM public.subscriptions s
  JOIN public.plans p ON p.id = s.plan_id
  WHERE s.customer_id = NEW.customer_id
    AND s.status = 'ativo'
    AND (s.next_due_date IS NULL OR s.next_due_date >= CURRENT_DATE)
  ORDER BY s.next_due_date DESC NULLS LAST, s.created_at DESC
  LIMIT 1;

  v_max := COALESCE(v_max, 0);

  SELECT COUNT(*) INTO v_count
  FROM public.dependents d
  WHERE d.customer_id = NEW.customer_id
    AND d.removed_at IS NULL
    AND d.status = 'ativo'
    AND d.id <> NEW.id;

  IF v_count >= v_max THEN
    RAISE EXCEPTION 'Limite de dependentes do plano atingido (%).', v_max;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_plan_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.price IS DISTINCT FROM OLD.price THEN
    RAISE EXCEPTION 'Somente administradores podem definir ou alterar o preço do plano.';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_plans_protect_price
BEFORE INSERT OR UPDATE ON public.plans
FOR EACH ROW EXECUTE FUNCTION public.protect_plan_price();

CREATE OR REPLACE FUNCTION public.protect_partner_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin(auth.uid()) OR public.staff_can('parceiros', true) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pendente' OR NEW.sponsored OR NEW.initial_views <> 0 THEN
      RAISE EXCEPTION 'Somente a administração pode aprovar ou destacar o parceiro.';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.sponsored IS DISTINCT FROM OLD.sponsored
     OR NEW.initial_views IS DISTINCT FROM OLD.initial_views THEN
    RAISE EXCEPTION 'Somente a administração pode alterar a aprovação do parceiro.';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER protect_partner_moderation_insert
BEFORE INSERT ON public.partners
FOR EACH ROW EXECUTE FUNCTION public.protect_partner_moderation();

DROP POLICY IF EXISTS cards_own_read ON public.cards;
CREATE POLICY cards_own_read ON public.cards
FOR SELECT TO authenticated
USING (
  (
    public.owns_customer(customer_id)
    AND cards.status = 'ativo'
    AND EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = cards.customer_id
        AND c.status = 'ativo'
        AND EXISTS (
          SELECT 1 FROM public.subscriptions s
          WHERE s.customer_id = c.id
            AND s.status = 'ativo'
            AND (s.next_due_date IS NULL OR s.next_due_date >= CURRENT_DATE)
        )
    )
  )
  OR public.is_admin(auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.card_usage cu
    WHERE cu.card_id = cards.id
      AND (
        public.owns_partner(cu.partner_id)
        OR EXISTS (
          SELECT 1 FROM public.employees e
          WHERE e.partner_id = cu.partner_id
            AND e.user_id = auth.uid()
            AND e.status = 'ativo'
        )
      )
  )
);

CREATE OR REPLACE FUNCTION public.protect_employee_account_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin(auth.uid()) OR public.staff_can('parceiros', true) THEN
    RETURN NEW;
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL)
     OR (TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    RAISE EXCEPTION 'O vínculo de acesso do colaborador só pode ser criado pelo fluxo seguro da equipe.';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_employees_protect_account_link
BEFORE INSERT OR UPDATE ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.protect_employee_account_link();

CREATE OR REPLACE FUNCTION public.lookup_card_for_validation(_code text)
RETURNS TABLE(id uuid, customer_id uuid, card_number text, status card_status, expires_at date)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_allowed boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Não autorizado';
  END IF;

  SELECT
    public.is_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.partners p WHERE p.user_id = auth.uid() AND p.status = 'aprovado')
    OR EXISTS (
      SELECT 1 FROM public.employees e
      JOIN public.partners p ON p.id = e.partner_id
      WHERE e.user_id = auth.uid() AND e.status = 'ativo' AND e.can_validate
        AND p.status = 'aprovado'
    )
  INTO v_allowed;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Não autorizado';
  END IF;

  IF _code IS NULL OR length(btrim(_code)) < 8 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT c.id, c.customer_id, c.card_number, c.status, c.expires_at
  FROM public.cards c
  WHERE c.qr_token = btrim(_code) OR c.card_number = btrim(_code)
  LIMIT 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.can_register_card_usage(_card_id uuid, _customer_id uuid, _partner_id uuid, _benefit_id uuid, _dependent_id uuid, _employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND (
      public.owns_partner(_partner_id)
      OR public.is_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.employees actor
        JOIN public.partners actor_partner ON actor_partner.id = actor.partner_id
        WHERE actor.user_id = auth.uid() AND actor.partner_id = _partner_id
          AND actor.status = 'ativo' AND actor.can_validate = true
          AND actor_partner.status = 'aprovado'
      )
    )
    AND EXISTS (
      SELECT 1 FROM public.cards card
      WHERE card.id = _card_id AND card.customer_id = _customer_id AND card.status = 'ativo'
    )
    AND (_benefit_id IS NULL OR EXISTS (
      SELECT 1 FROM public.benefits benefit
      WHERE benefit.id = _benefit_id AND benefit.partner_id = _partner_id AND benefit.status = 'ativo'
    ))
    AND (_dependent_id IS NULL OR EXISTS (
      SELECT 1 FROM public.dependents dependent
      WHERE dependent.id = _dependent_id AND dependent.customer_id = _customer_id
        AND dependent.status = 'ativo' AND dependent.removed_at IS NULL
    ))
    AND (_employee_id IS NULL OR EXISTS (
      SELECT 1 FROM public.employees employee
      JOIN public.partners employee_partner ON employee_partner.id = employee.partner_id
      WHERE employee.id = _employee_id AND employee.partner_id = _partner_id
        AND employee.status = 'ativo' AND employee.can_validate = true
        AND employee_partner.status = 'aprovado'
    ));
$function$;

CREATE OR REPLACE FUNCTION public.is_admin_internal(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('super_admin','admin','financeiro')
  );
$function$;

REVOKE ALL ON FUNCTION public.is_admin_internal(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_internal(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('super_admin','admin','financeiro')
  ) AND (
    auth.uid() IS NULL
    OR _user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles caller
      WHERE caller.user_id = auth.uid() AND caller.role IN ('super_admin','admin')
    )
  );
$function$;

CREATE OR REPLACE FUNCTION public.notify_customer_after_attendance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE owner_id uuid; partner_name text; customer_name text; details text;
BEGIN
 SELECT c.user_id, p.name INTO owner_id, customer_name FROM public.customers c LEFT JOIN public.profiles p ON p.id = c.user_id WHERE c.id = NEW.customer_id;
 SELECT trade_name INTO partner_name FROM public.partners WHERE id = NEW.partner_id;
 details := 'Parceiro: ' || COALESCE(partner_name,'Parceiro') || '. Produto/benefício: ' || COALESCE(NULLIF(btrim(NEW.product_description),''),(SELECT title FROM public.benefits WHERE id = NEW.benefit_id),'Não informado') || '. Economia: R$ ' || replace(to_char(NEW.amount_saved,'FM999999990.00'),'.',',') || '.';
 IF owner_id IS NOT NULL THEN
  INSERT INTO public.notifications(user_id,title,message,type,partner_id,card_usage_id)
  VALUES(owner_id,'Uso do cartão confirmado',details || ' Como foi seu atendimento? Avalie o parceiro.','avaliacao',NEW.partner_id,NEW.id);
 END IF;
 INSERT INTO public.notifications(user_id,title,message,type,partner_id,card_usage_id)
 SELECT DISTINCT r.user_id,'Cliente utilizou o cartão',COALESCE(customer_name,'Cliente') || ' realizou um atendimento. ' || details,'atendimento',NEW.partner_id,NEW.id
 FROM public.user_roles r JOIN public.profiles p ON p.id = r.user_id
 WHERE public.is_admin_internal(r.user_id) AND p.status = 'ativo'
 ON CONFLICT (user_id,card_usage_id) WHERE type = 'atendimento' AND card_usage_id IS NOT NULL DO NOTHING;
 RETURN NEW;
END;
$function$;