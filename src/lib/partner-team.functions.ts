import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EMAIL_ALREADY_REGISTERED, normalizeEmail, registrationError } from "./registration";

type Ctx = { supabase: any; userId: string };

async function ownedPartner(context: Ctx) {
  const { data: partner } = await context.supabase
    .from("partners")
    .select("id, status, city, neighborhood")
    .eq("user_id", context.userId)
    .maybeSingle();
  if (!partner) throw new Error("Somente o dono do estabelecimento pode gerenciar a equipe.");
  return partner as { id: string; status: string; city: string | null; neighborhood: string | null };
}

async function setSellerAccess(admin: any, employee: any, partner: { city: string | null; neighborhood: string | null }, enabled: boolean) {
  const { data: existing } = await admin.from("sellers").select("id").eq("user_id", employee.user_id).maybeSingle();
  if (!enabled) {
    if (existing) await admin.from("sellers").update({ status: "inativo" }).eq("id", existing.id);
    return;
  }
  if (existing) {
    const { error } = await admin.from("sellers").update({ status: "ativo" }).eq("id", existing.id);
    if (error) throw new Error("Não foi possível liberar as vendas.");
  } else {
    let created = false;
    for (let i = 0; i < 5 && !created; i++) {
      const code = "E" + crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
      const { error } = await admin.from("sellers").insert({
        user_id: employee.user_id, seller_code: code, name: employee.name, email: employee.email,
        phone: employee.phone, whatsapp: employee.phone, cpf: employee.cpf,
        city: partner.city, neighborhood: partner.neighborhood,
      });
      if (!error) created = true;
      else if (error.code !== "23505") throw new Error("Não foi possível liberar as vendas.");
    }
    if (!created) throw new Error("Não foi possível gerar o código de vendas.");
  }
  const { data: role } = await admin.from("user_roles").select("id").eq("user_id", employee.user_id).eq("role", "seller").maybeSingle();
  if (!role) await admin.from("user_roles").insert({ user_id: employee.user_id, role: "seller" });
}

/** Cria o login próprio de um colaborador do parceiro (validar cartões e/ou vender). */
export const createEmployeeAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    employeeId: z.string().uuid(),
    email: z.string().trim().email("Informe um e-mail válido."),
    password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres.").max(72),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const partner = await ownedPartner(context as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: employee } = await supabaseAdmin.from("employees").select("*")
      .eq("id", data.employeeId).eq("partner_id", partner.id).maybeSingle();
    if (!employee) throw new Error("Colaborador não encontrado.");
    if (employee.user_id) throw new Error("Este colaborador já tem acesso.");
    const email = normalizeEmail(data.email);
    const { data: exists, error: emailError } = await supabaseAdmin.rpc("account_email_exists", { _email: email });
    if (emailError) throw new Error("Não foi possível verificar o e-mail.");
    if (exists) throw new Error(EMAIL_ALREADY_REGISTERED);

    const token = crypto.randomUUID();
    const { error: provErr } = await supabaseAdmin.from("account_provisioning")
      .upsert({ email, role: "employee", token, created_at: new Date().toISOString() });
    if (provErr) throw new Error("Não foi possível preparar o acesso.");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email, password: data.password, email_confirm: true,
      app_metadata: { provisioned_role: "employee" },
      user_metadata: { provisioning_token: token, name: employee.name, role: "employee" },
    });
    if (error || !created.user) {
      await supabaseAdmin.from("account_provisioning").delete().eq("email", email).eq("token", token);
      throw new Error(error ? registrationError(error) : "Não foi possível criar o acesso.");
    }
    const { error: linkErr } = await supabaseAdmin.from("employees")
      .update({ user_id: created.user.id, email }).eq("id", employee.id);
    if (linkErr) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Não foi possível vincular o acesso ao colaborador.");
    }
    return { ok: true };
  });

/** Liga/desliga a permissão de vender planos de um colaborador com login. */
export const setEmployeeSales = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ employeeId: z.string().uuid(), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const partner = await ownedPartner(context as Ctx);
    if (data.enabled && partner.status !== "aprovado") throw new Error("Vendas são liberadas após a aprovação do parceiro.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: employee } = await supabaseAdmin.from("employees").select("*")
      .eq("id", data.employeeId).eq("partner_id", partner.id).maybeSingle();
    if (!employee) throw new Error("Colaborador não encontrado.");
    if (!employee.user_id) throw new Error("Crie o acesso do colaborador primeiro.");
    if (data.enabled && employee.status !== "ativo") throw new Error("Colaborador desativado.");
    await setSellerAccess(supabaseAdmin, employee, partner, data.enabled);
    return { ok: true };
  });

/** Desativa o colaborador: bloqueia validação e vendas. */
export const deactivateEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ employeeId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const partner = await ownedPartner(context as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: employee } = await supabaseAdmin.from("employees").select("*")
      .eq("id", data.employeeId).eq("partner_id", partner.id).maybeSingle();
    if (!employee) throw new Error("Colaborador não encontrado.");
    await supabaseAdmin.from("employees").update({ status: "inativo" }).eq("id", employee.id);
    if (employee.user_id) await setSellerAccess(supabaseAdmin, employee, partner, false);
    return { ok: true };
  });

/** Lista quais colaboradores (por user_id) têm vendas ativas. */
export const listEmployeeSales = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const partner = await ownedPartner(context as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: emps } = await supabaseAdmin.from("employees").select("user_id").eq("partner_id", partner.id).not("user_id", "is", null);
    const ids = (emps ?? []).map((e) => e.user_id as string);
    if (!ids.length) return [] as { user_id: string; status: string; seller_code: string }[];
    const { data: sellers } = await supabaseAdmin.from("sellers").select("user_id, status, seller_code").in("user_id", ids);
    return (sellers ?? []) as { user_id: string; status: string; seller_code: string }[];
  });
