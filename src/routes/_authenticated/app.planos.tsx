import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useCustomer } from "@/lib/auth";
import { PageHeader } from "@/components/shells";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PlanCard, PlanComparison, PlanSteps, type PlanRow } from "@/components/plans";
import { brl, dateBR } from "@/lib/format";
import { claimSellerReferral } from "@/lib/seller.functions";
import { supportWhatsappLink } from "@/lib/support";
import { planSwitchBlocked } from "@/lib/plan-change";

export const Route = createFileRoute("/_authenticated/app/planos")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Escolher plano | Cartão do Bairro" },
    { name: "description", content: "Escolha ou renove seu plano Individual ou Família do Cartão do Bairro." },
    { property: "og:title", content: "Escolher plano | Cartão do Bairro" },
    { property: "og:description", content: "Planos Individual e Família do Cartão do Bairro." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: AppPlans,
});

function AppPlans() {
  const { user } = useAuth();
  const { data: customer } = useCustomer();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [accepted, setAccepted] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const claimReferral = useServerFn(claimSellerReferral);

  const { data: plans } = useQuery({
    queryKey: ["plans-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans")
        .select("*")
        .eq("status", "ativo")
        .order("price");
      if (error) throw error;
      return data as unknown as PlanRow[];
    },
  });

  const { data: subscription } = useQuery({
    queryKey: ["subscription", customer?.id],
    enabled: !!customer?.id,
    queryFn: async () => {
      if (!customer?.id) return null;
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*, plans(name, price, period, max_dependents)")
        .eq("customer_id", customer.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  async function contract(plan: PlanRow) {
    if (!user) return;
    if (!accepted) {
      toast.error("Aceite os termos para continuar");
      return;
    }
    if (planSwitchBlocked(subscription, plan.id)) {
      toast.error("Você já tem um plano ativo", {
        description: "Para mudar de plano, fale com o suporte pelo WhatsApp.",
      });
      return;
    }
    setBusyId(plan.id);
    try {
      let customerId = customer?.id;
      if (!customerId) {
        const { data, error } = await supabase
          .from("customers")
          .insert({ user_id: user.id, plan_id: plan.id, terms_accepted_at: new Date().toISOString() })
          .select("id")
          .single();
        if (error) throw error;
        customerId = data.id;
      }

      const sellerCode = localStorage.getItem("cdb_seller_code") ?? undefined;
      const proposalToken = localStorage.getItem("cdb_proposal_token") ?? undefined;
      if (sellerCode || proposalToken) {
        await claimReferral({ data: {
          ...(sellerCode ? { sellerCode } : {}),
          ...(proposalToken ? { proposalToken } : {}),
        } });
        localStorage.removeItem("cdb_seller_code");
        localStorage.removeItem("cdb_proposal_token");
      }

      if (customerId && subscription?.plan_id === plan.id && subscription.status === "pendente") {
        await queryClient.invalidateQueries();
        navigate({ to: "/app/pagamento" });
        return;
      }

      if (customerId && subscription?.plan_id === plan.id && subscription.status === "ativo") {
        navigate({ to: "/app/pagamento" });
        return;
      }

      const { error: customerError } = await supabase.from("customers")
        .update({ plan_id: plan.id, terms_accepted_at: new Date().toISOString() })
        .eq("id", customerId);
      if (customerError) throw customerError;

      const next = new Date();
      if (plan.period === "anual") next.setFullYear(next.getFullYear() + 1);
      else next.setMonth(next.getMonth() + 1);
      const nextDue = next.toISOString().slice(0, 10);

      const { data: sub, error: subError } = await supabase
        .from("subscriptions")
        .insert({
          customer_id: customerId,
          plan_id: plan.id,
          amount: plan.price,
          status: "pendente",
          start_date: new Date().toISOString().slice(0, 10),
          next_due_date: nextDue,
          payment_method: "infinitepay",
        })
        .select("id")
        .single();
      if (subError) throw subError;

      const { error: payError } = await supabase.from("payments").insert({
        customer_id: customerId,
        subscription_id: sub.id,
        amount: plan.price,
        method: "infinitepay",
        status: "pendente",
      });
      if (payError) throw payError;

      await queryClient.invalidateQueries();
      toast.success(`Plano ${plan.name} selecionado`, {
        description: "Falta só o pagamento para liberar seu cartão.",
      });
      navigate({ to: "/app/pagamento" });

    } catch (e) {
      toast.error("Não foi possível contratar o plano", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusyId(null);
    }
  }

  const currentPlanId = subscription?.plan_id ?? customer?.plan_id ?? null;

  return (
    <div className="px-4 pt-5">
      <PageHeader
        title="Escolha seu cartão"
        description="Tenha benefícios e descontos perto de você."
      />

      {subscription ? (
        <div className="mb-4 rounded-2xl border border-border bg-card p-4 text-sm shadow-card">
          <p className="font-semibold">
            Assinatura {subscription.status} • {subscription.plans?.name ?? "—"}
          </p>
          <p className="text-xs text-muted-foreground">
            {brl(subscription.amount)} • próximo vencimento {dateBR(subscription.next_due_date)}
          </p>
          {subscription.status !== "cancelado" ? (
            <Button asChild size="sm" className="mt-2"><Link to="/app/pagamento">Pagar mensalidade</Link></Button>
          ) : null}
          {(subscription.plans?.max_dependents ?? 0) > 0 ? (
            <Button asChild size="sm" variant="outline" className="mt-2">
              <Link to="/app/dependentes">Gerenciar dependentes</Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      {subscription?.status === "ativo" ? (
        <p className="mb-4 rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground shadow-card">
          Você já tem um plano ativo. Para mudar de plano, fale com o suporte pelo{" "}
          <a
            href={supportWhatsappLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            WhatsApp
          </a>
          .
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {(plans ?? []).map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            featured={plan.max_dependents > 0}
            current={currentPlanId === plan.id && subscription?.status === "ativo"}
            action={
              planSwitchBlocked(subscription, plan.id) ? (
                <Button asChild variant="outline" className="w-full">
                  <a href={supportWhatsappLink()} target="_blank" rel="noopener noreferrer">
                    Falar com o suporte
                  </a>
                </Button>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg border-2 border-primary bg-card p-3 text-card-foreground">
                    <p className="mb-2 text-sm font-bold">Autorização e aceite</p>
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id={`terms-${plan.id}`}
                        checked={accepted}
                        onCheckedChange={(v) => setAccepted(v === true)}
                        className="mt-0.5 size-6 shrink-0"
                        aria-label={`Aceitar termos de uso do plano ${plan.name}`}
                      />
                      <label htmlFor={`terms-${plan.id}`} className="min-w-0 cursor-pointer text-sm leading-6">
                        Li e aceito os{" "}
                        <Link to="/termos" className="font-semibold underline underline-offset-2">
                          termos de uso
                        </Link>{" "}
                        e a{" "}
                        <Link to="/privacidade" className="font-semibold underline underline-offset-2">
                          política de privacidade
                        </Link>.
                      </label>
                    </div>
                  </div>
                <Button
                  className="w-full"
                  disabled={busyId !== null}
                  onClick={() => void contract(plan)}
                >
                  {busyId === plan.id ? "Processando..." : "Escolher plano"}
                </Button>
                </div>
              )
            }
          />
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wide text-muted-foreground">
        Comparação dos planos
      </h2>
      <PlanComparison
        individualPrice={plans?.find((p) => p.max_dependents === 0)?.price ?? 9.9}
        familyPrice={plans?.find((p) => p.max_dependents > 0)?.price ?? 19.9}
      />

      <h2 className="mb-3 mt-8 text-sm font-bold uppercase tracking-wide text-muted-foreground">
        Como funciona
      </h2>
      <div className="pb-6">
        <PlanSteps />
        <p className="mt-3 text-xs text-muted-foreground">
          O pagamento é feito com segurança pelo InfinitePay. Após a confirmação, a mensalidade recebe
          baixa e o cartão digital é liberado automaticamente.
        </p>
      </div>
    </div>
  );
}
