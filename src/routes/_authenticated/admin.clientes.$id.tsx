import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Copy, KeyRound, MessageCircle, Pencil, Printer, Trash2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { grantImmediateAccess, resetCustomerPassword } from "@/lib/account.functions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/shells";
import { Button } from "@/components/ui/button";
import { WhatsappBillingButton } from "@/components/whatsapp-billing-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl, dateBR, dateTimeBR, firstOf, maskCpf, maskPhone, waLink } from "@/lib/format";
import { isAdminRole, useRoles } from "@/lib/auth";
import { useAdminAccess } from "@/lib/staff-access";
import { StatusPill } from "./admin.clientes.index";


export const Route = createFileRoute("/_authenticated/admin/clientes/$id")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Ficha do cliente | Cartão do Bairro" },
    { name: "description", content: "Gerencie o cadastro, a assinatura e as cobranças do cliente no Cartão do Bairro." },
    { property: "og:title", content: "Ficha do cliente | Cartão do Bairro" },
    { property: "og:description", content: "Gestão administrativa do cadastro, assinatura e cobranças do cliente." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminCustomerDetail,
  errorComponent: ({ error }) => (
    <p role="alert" className="text-sm text-destructive">
      {(error as Error).message}
    </p>
  ),
  notFoundComponent: () => <p className="text-sm text-muted-foreground">Cliente não encontrado.</p>,
});

const genericStatuses = ["ativo", "pendente", "inativo", "bloqueado", "cancelado"] as const;
type GenericStatus = (typeof genericStatuses)[number];

type ProfileForm = { name: string; cpf: string; phone: string; birth_date: string };
type SubForm = {
  amount: string;
  next_due_date: string;
  status: string;
  plan_id: string;
  payment_method: string;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-card">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function AdminCustomerDetail() {
  const { id } = Route.useParams();
  const queryClient = useQueryClient();
  const { data: roles } = useRoles();
  const isAdmin = isAdminRole(roles);
  const access = useAdminAccess();
  const [granting, setGranting] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSub, setSavingSub] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [monthsToGenerate, setMonthsToGenerate] = useState("12");
  const [profileForm, setProfileForm] = useState<ProfileForm | null>(null);
  const [subForm, setSubForm] = useState<SubForm | null>(null);
  const [editing, setEditing] = useState<{
    id: string;
    amount: string;
    date: string;
    status: string;
  } | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [receipt, setReceipt] = useState<{
    amount: number;
    date: string;
    method: string;
    status: string;
  } | null>(null);



  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-customer", id] });
    queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
  };

  const { data, isError, refetch } = useQuery({
    queryKey: ["admin-customer", id],
    queryFn: async () => {
      const { data: customer, error } = await supabase
        .from("customers")
        .select(
          "*, plans(id, name, price, period, max_dependents), cards(id, card_number, status, expires_at), dependents(*), subscriptions(*, plans(name, max_dependents)), payments(*)",
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!customer) return null;
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", customer.user_id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw new Error("Cadastro indisponível");
      const { data: plans } = await supabase
        .from("plans")
        .select("id, name, price, period, max_dependents")
        .order("sort_order");
      return { customer, profile, plans: plans ?? [] };
    },
  });

  if (isError) {
    return <div role="alert" className="space-y-3"><p>Não foi possível carregar os dados cadastrais do cliente.</p><Button onClick={() => void refetch()}>Tentar novamente</Button></div>;
  }

  if (!data?.customer) {
    return <p className="text-sm text-muted-foreground">Carregando cliente...</p>;
  }

  const { customer, profile, plans } = data;
  const subscription = [...(customer.subscriptions ?? [])].sort(
    (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
  )[0];
  const card = firstOf(customer.cards);
  const dependents = customer.dependents ?? [];
  const activeDependents = dependents.filter((d) => !d.removed_at && d.status === "ativo");
  const payments = [...(customer.payments ?? [])].sort(
    (a, b) =>
      +new Date(a.paid_at ?? a.created_at) - +new Date(b.paid_at ?? b.created_at),
  );

  const pv = {
    name: profileForm?.name ?? profile?.name ?? "",
    cpf: profileForm?.cpf ?? profile?.cpf ?? "",
    phone: profileForm?.phone ?? profile?.phone ?? "",
    birth_date: profileForm?.birth_date ?? profile?.birth_date ?? "",
  };
  const whatsappPhone = profile?.whatsapp || profile?.phone || "";

  const sv = {
    amount: subForm?.amount ?? String(subscription?.amount ?? customer.plans?.price ?? ""),
    next_due_date: subForm?.next_due_date ?? subscription?.next_due_date ?? "",
    status: subForm?.status ?? subscription?.status ?? "pendente",
    plan_id: subForm?.plan_id ?? subscription?.plan_id ?? customer.plan_id ?? "",
    payment_method: subForm?.payment_method ?? subscription?.payment_method ?? "",
  };

  async function saveProfile() {
    if (!profile?.id) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        name: pv.name,
        cpf: pv.cpf.replace(/\D/g, "") || null,
        phone: pv.phone.replace(/\D/g, "") || null,
        birth_date: pv.birth_date || null,
      })
      .eq("id", profile.id);
    setSavingProfile(false);
    if (error) {
      toast.error("Erro ao salvar", { description: error.message });
      return;
    }
    toast.success("Dados do cliente atualizados");
    invalidate();
  }

  async function saveSubscription() {
    setSavingSub(true);
    const payload = {
      customer_id: customer.id,
      plan_id: sv.plan_id || null,
      amount: Number(sv.amount || 0),
      status: sv.status as GenericStatus,
      next_due_date: sv.next_due_date || null,
      payment_method: sv.payment_method || null,
    };
    const { error } = subscription
      ? await supabase.from("subscriptions").update(payload).eq("id", subscription.id)
      : await supabase
          .from("subscriptions")
          .insert({ ...payload, start_date: new Date().toISOString().slice(0, 10) });
    if (!error && sv.plan_id && sv.plan_id !== customer.plan_id) {
      await supabase.from("customers").update({ plan_id: sv.plan_id }).eq("id", customer.id);
    }
    setSavingSub(false);
    if (error) {
      toast.error("Erro ao salvar assinatura", { description: error.message });
      return;
    }
    toast.success("Assinatura atualizada");
    invalidate();
  }

  async function setCustomerStatus(status: GenericStatus) {
    const { error } = await supabase.from("customers").update({ status }).eq("id", customer.id);
    if (error) {
      toast.error("Erro", { description: error.message });
      return;
    }
    toast.success(`Cliente marcado como ${status}`);
    invalidate();
  }

  async function registerPayment() {
    const amount = Number(sv.amount || 0);
    if (!amount) {
      toast.error("Informe o valor da mensalidade");
      return;
    }
    const { error } = await supabase.from("payments").insert({
      customer_id: customer.id,
      subscription_id: subscription?.id ?? null,
      amount,
      method: sv.payment_method || "manual",
      status: "pago",
      paid_at: new Date().toISOString(),
    });
    if (error) {
      toast.error("Erro ao registrar", { description: error.message });
      return;
    }
    const next = new Date();
    next.setMonth(next.getMonth() + 1);
    if (subscription) {
      await supabase
        .from("subscriptions")
        .update({ status: "ativo", next_due_date: next.toISOString().slice(0, 10) })
        .eq("id", subscription.id);
    }
    toast.success("Mensalidade registrada");
    setSubForm(null);
    invalidate();
  }

  async function togglePaymentStatus(paymentId: string, status: string) {
    const { error } = await supabase
      .from("payments")
      .update({
        status: status === "pago" ? "pendente" : "pago",
        paid_at: status === "pago" ? null : new Date().toISOString(),
      })
      .eq("id", paymentId);
    if (error) {
      toast.error("Erro", { description: error.message });
      return;
    }
    invalidate();
  }

  async function savePaymentEdit() {
    if (!editing) return;
    const amount = Number(editing.amount.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Valor inválido");
      return;
    }
    if (!editing.date) {
      toast.error("Informe a data");
      return;
    }
    const iso = new Date(`${editing.date}T12:00:00`).toISOString();
    setSavingPayment(true);
    const { error } = await supabase
      .from("payments")
      .update({
        amount,
        created_at: iso,
        paid_at: editing.status === "pago" ? iso : null,
      })
      .eq("id", editing.id);
    setSavingPayment(false);
    if (error) {
      toast.error("Não foi possível alterar", { description: error.message });
      return;
    }
    toast.success("Mensalidade atualizada");
    setEditing(null);
    invalidate();
  }

  function printReceipt() {
    if (!receipt) return;
    const escapeHtml = (value: unknown) => String(value ?? "—").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]!);
    const win = window.open("", "_blank", "width=520,height=680");
    if (!win) {
      toast.error("Permita janelas pop-up para imprimir o comprovante");
      return;
    }
    win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <title>Comprovante de pagamento</title>
      <style>
        body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;padding:32px;color:#1c1917}
        h1{font-size:18px;margin:0 0 4px}
        .sub{color:#78716c;font-size:12px;margin-bottom:24px}
        .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e7e5e4;font-size:14px}
        .row span:first-child{color:#78716c}
        .total{font-size:22px;font-weight:700;margin-top:20px}
        .foot{margin-top:28px;font-size:11px;color:#a8a29e}
      </style></head><body>
      <h1>Comprovante de pagamento — Cartão do Bairro</h1>
      <div class="sub">Emitido em ${new Date().toLocaleString("pt-BR")}</div>
       <div class="row"><span>Cliente</span><strong>${escapeHtml(profile?.name)}</strong></div>
       <div class="row"><span>CPF</span><strong>${escapeHtml(profile?.cpf ? maskCpf(profile.cpf) : "—")}</strong></div>
       <div class="row"><span>Plano</span><strong>${escapeHtml(subscription?.plans?.name ?? customer.plans?.name)}</strong></div>
       <div class="row"><span>Data do pagamento</span><strong>${escapeHtml(dateBR(receipt.date))}</strong></div>
       <div class="row"><span>Forma de pagamento</span><strong>${escapeHtml(receipt.method)}</strong></div>
      <div class="row"><span>Situação</span><strong>${receipt.status === "pago" ? "PAGO" : "PENDENTE"}</strong></div>
       <div class="total">${escapeHtml(brl(receipt.amount))}</div>
      <div class="foot">Documento gerado eletronicamente pelo painel Cartão do Bairro.</div>
      <script>window.onload=()=>window.print()<\/script>
      </body></html>`);
    win.document.close();
  }

  function receiptText() {
    if (!receipt) return "";
    return [
      "*Comprovante de pagamento — Cartão do Bairro*",
      `Cliente: ${profile?.name ?? "—"}`,
      `Plano: ${subscription?.plans?.name ?? customer.plans?.name ?? "—"}`,
      `Valor: ${brl(receipt.amount)}`,
      `Data: ${dateBR(receipt.date)}`,
      `Forma: ${receipt.method}`,
      `Situação: ${receipt.status === "pago" ? "PAGO" : "PENDENTE"}`,
    ].join("\n");
  }

  async function deletePayment(paymentId: string) {
    if (!window.confirm("Excluir esta mensalidade? Esta ação não pode ser desfeita.")) return;
    const { error } = await supabase.from("payments").delete().eq("id", paymentId);
    if (error) {
      toast.error("Não foi possível excluir", { description: error.message });
      return;
    }
    toast.success("Mensalidade excluída");
    invalidate();
  }

  async function generateUpcoming() {
    const amount = Number(sv.amount || 0);
    if (!amount) {
      toast.error("Informe o valor da mensalidade");
      return;
    }
    const months = Number(monthsToGenerate);
    const base = sv.next_due_date ? new Date(`${sv.next_due_date}T12:00:00`) : new Date();
    const rows = Array.from({ length: months }, (_, i) => {
      const due = new Date(base);
      due.setMonth(due.getMonth() + i);
      return {
        customer_id: customer.id,
        subscription_id: subscription?.id ?? null,
        amount,
        method: sv.payment_method || "manual",
        status: "pendente" as const,
        created_at: due.toISOString(),
      };
    });
    setGenerating(true);
    const { error } = await supabase.from("payments").insert(rows);
    setGenerating(false);
    if (error) {
      toast.error("Erro ao gerar mensalidades", { description: error.message });
      return;
    }
    toast.success(`${months} mensalidades geradas`);
    invalidate();
  }


  return (
    <div className="space-y-4 pb-8">
      <Link
        to="/admin/clientes"
        className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground"
      >
        <ArrowLeft className="size-3" /> Voltar para clientes
      </Link>

      <PageHeader
        title={profile?.name || "Cliente"}
        description={`${profile?.email ?? "sem e-mail"} • cartão ${card?.card_number ?? "não emitido"}`}
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <p className="text-xs uppercase text-muted-foreground">Plano</p>
          <p className="mt-1 font-bold">
            {subscription?.plans?.name ?? customer.plans?.name ?? "Sem plano"}
          </p>
          <p className="text-xs text-muted-foreground">
            {brl(subscription?.amount ?? customer.plans?.price)} /{" "}
            {customer.plans?.period ?? "mês"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <p className="text-xs uppercase text-muted-foreground">Assinatura</p>
          <div className="mt-1">
            <StatusPill status={subscription?.status ?? "sem assinatura"} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Vence em {subscription?.next_due_date ? dateBR(subscription.next_due_date) : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <p className="text-xs uppercase text-muted-foreground">Cartão</p>
          <div className="mt-1">
            <StatusPill status={card?.status ?? null} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Validade {card?.expires_at ? dateBR(card.expires_at) : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
          <p className="text-xs uppercase text-muted-foreground">Dependentes</p>
          <p className="mt-1 font-bold">
            {activeDependents.length}
            {customer.plans?.max_dependents ? ` / ${customer.plans.max_dependents}` : ""}
          </p>
          <p className="text-xs text-muted-foreground">vinculados no plano</p>
        </div>
      </div>

      <Section title="Dados pessoais">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Nome completo</Label>
            <Input
              className="mt-1"
              value={pv.name}
              onChange={(e) => setProfileForm({ ...pv, name: e.target.value })}
            />
          </div>
          <div>
            <Label>CPF</Label>
            <Input
              className="mt-1"
              value={maskCpf(pv.cpf)}
              onChange={(e) => setProfileForm({ ...pv, cpf: e.target.value })}
            />
          </div>
          <div>
            <Label>Celular</Label>
            <Input
              className="mt-1"
              value={maskPhone(pv.phone)}
              onChange={(e) => setProfileForm({ ...pv, phone: e.target.value })}
            />
          </div>
          <div>
            <Label>Data de nascimento</Label>
            <Input
              type="date"
              className="mt-1"
              value={pv.birth_date}
              onChange={(e) => setProfileForm({ ...pv, birth_date: e.target.value })}
            />
          </div>
          <div>
            <Label>E-mail</Label>
            <Input className="mt-1" value={profile?.email ?? ""} disabled />
          </div>
          <div>
            <Label>Endereço</Label>
            <Input
              className="mt-1"
              value={[customer.street, customer.number, customer.neighborhood, customer.city]
                .filter(Boolean)
                .join(", ")}
              disabled
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => void saveProfile()} disabled={savingProfile}>
            {savingProfile ? "Salvando..." : "Salvar dados"}
          </Button>
          <span className="text-xs text-muted-foreground">Cadastro:</span>
          <StatusPill status={customer.status} />
          {genericStatuses.map((s) => (
            <Button
              key={s}
              size="sm"
              variant={customer.status === s ? "default" : "outline"}
              onClick={() => void setCustomerStatus(s)}
            >
              {s}
            </Button>
          ))}
          <Button
            size="sm"
            variant="outline"
            disabled={!whatsappPhone}
            title={whatsappPhone ? "Abrir conversa no WhatsApp" : "Cliente sem WhatsApp cadastrado"}
            onClick={() => window.open(waLink(whatsappPhone), "_blank", "noopener,noreferrer")}
          >
            <MessageCircle className="size-4" /> Conversar no WhatsApp
          </Button>
          {access.can("clientes") ? (
            <WhatsappBillingButton
              name={profile?.name ?? null}
              phone={whatsappPhone}
              amount={subscription?.amount ?? null}
              dueDate={subscription?.next_due_date ?? null}
              status={subscription?.status ?? customer.status}
            />
          ) : null}
          {isAdmin ? (
            <Button
              size="sm"
              disabled={granting}
              onClick={async () => {
                setGranting(true);
                try {
                  const r = await grantImmediateAccess({ data: { customerId: id } });
                  toast.success("Acesso liberado por 30 dias", { description: `Vence em ${dateBR(r.due)}` });
                  queryClient.invalidateQueries({ queryKey: ["admin-customer", id] });
                  queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
                } catch (e) {
                  toast.error("Não foi possível liberar", { description: (e as Error).message });
                } finally {
                  setGranting(false);
                }
              }}
            >
              {granting ? "Liberando..." : "Liberar acesso imediato (30 dias)"}
            </Button>
          ) : null}
        </div>
        {isAdmin ? <ResetPasswordBox customerId={id} /> : null}
      </Section>

      <Section title="Financeiro / mensalidade">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Plano</Label>
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={sv.plan_id}
              onChange={(e) => setSubForm({ ...sv, plan_id: e.target.value })}
            >
              <option value="">Sem plano</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {brl(p.price)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Valor da mensalidade</Label>
            <Input
              className="mt-1"
              type="number"
              step="0.01"
              value={sv.amount}
              onChange={(e) => setSubForm({ ...sv, amount: e.target.value })}
            />
          </div>
          <div>
            <Label>Próximo vencimento</Label>
            <Input
              className="mt-1"
              type="date"
              value={sv.next_due_date}
              onChange={(e) => setSubForm({ ...sv, next_due_date: e.target.value })}
            />
          </div>
          <div>
            <Label>Situação da assinatura</Label>
            <select
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={sv.status}
              onChange={(e) => setSubForm({ ...sv, status: e.target.value })}
            >
              {genericStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Forma de pagamento</Label>
            <Input
              className="mt-1"
              placeholder="pix, cartão, dinheiro..."
              value={sv.payment_method}
              onChange={(e) => setSubForm({ ...sv, payment_method: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => void saveSubscription()} disabled={savingSub}>
            {savingSub ? "Salvando..." : subscription ? "Atualizar assinatura" : "Criar assinatura"}
          </Button>
          <Button variant="outline" onClick={() => void registerPayment()}>
            Registrar mensalidade paga
          </Button>
          <select
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            value={monthsToGenerate}
            onChange={(e) => setMonthsToGenerate(e.target.value)}
          >
            {[3, 6, 12, 24].map((n) => (
              <option key={n} value={String(n)}>
                {n} meses
              </option>
            ))}
          </select>
          <Button variant="outline" disabled={generating} onClick={() => void generateUpcoming()}>
            {generating ? "Gerando..." : "Gerar próximas mensalidades"}
          </Button>
        </div>

        <p className="mt-2 text-xs text-muted-foreground">
          Ativar a assinatura emite ou reativa o cartão digital automaticamente; inativar bloqueia o
          cartão.
        </p>
      </Section>

      <Section title={`Dependentes (${activeDependents.length})`}>
        <div className="space-y-2">
          {dependents.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
            >
              <div>
                <p className="text-sm font-semibold">{d.name}</p>
                <p className="text-xs text-muted-foreground">
                  {d.cpf ? `CPF ${maskCpf(d.cpf)} • ` : ""}
                  {d.relationship ?? "dependente"} • incluído em{" "}
                  {dateBR(d.added_at ?? d.created_at)}
                  {d.removed_at ? ` • removido em ${dateBR(d.removed_at)}` : ""}
                </p>
              </div>
              <StatusPill status={d.removed_at ? "inativo" : d.status} />
            </div>
          ))}
          {!dependents.length ? (
            <p className="text-sm text-muted-foreground">Nenhum dependente cadastrado.</p>
          ) : null}
        </div>
      </Section>

      <Section title="Histórico de pagamentos">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2">Data</th>
                <th className="py-2">Valor</th>
                <th className="py-2">Forma</th>
                <th className="py-2">Status</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-border/60">
                  <td className="py-2 text-muted-foreground">
                    {dateTimeBR(p.paid_at ?? p.created_at)}
                  </td>
                  <td className="py-2 font-semibold">{brl(p.amount)}</td>
                  <td className="py-2 text-xs uppercase text-muted-foreground">{p.method}</td>
                  <td className="py-2">
                    <StatusPill status={p.status === "pago" ? "ativo" : "pendente"} />
                  </td>
                  <td className="py-2 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void togglePaymentStatus(p.id, p.status)}
                    >
                      {p.status === "pago" ? "Marcar pendente" : "Marcar pago"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Gerar comprovante"
                      onClick={() =>
                        setReceipt({
                          amount: Number(p.amount),
                          date: p.paid_at ?? p.created_at,
                          method: p.method,
                          status: p.status,
                        })
                      }
                    >
                      <Printer className="size-4" />
                    </Button>
                    {isAdmin ? (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Editar valor e data"
                          onClick={() =>
                            setEditing({
                              id: p.id,
                              amount: String(p.amount).replace(".", ","),
                              date: new Date(p.paid_at ?? p.created_at)
                                .toISOString()
                                .slice(0, 10),
                              status: p.status,
                            })
                          }
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => void deletePayment(p.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </>
                    ) : null}
                  </td>

                </tr>
              ))}
            </tbody>
          </table>
          {!payments.length ? (
            <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
          ) : null}
        </div>
      </Section>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar mensalidade</DialogTitle>
            <DialogDescription>Altere o valor e a data desta mensalidade.</DialogDescription>
          </DialogHeader>
          {editing ? (
            <div className="grid gap-4 py-2 sm:grid-cols-2">
              <div>
                <Label htmlFor="payment-amount">Valor</Label>
                <Input
                  id="payment-amount"
                  className="mt-1"
                  inputMode="decimal"
                  value={editing.amount}
                  onChange={(event) => setEditing({ ...editing, amount: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="payment-date">Data</Label>
                <Input
                  id="payment-date"
                  className="mt-1"
                  type="date"
                  value={editing.date}
                  onChange={(event) => setEditing({ ...editing, date: event.target.value })}
                />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button disabled={savingPayment} onClick={() => void savePaymentEdit()}>
              {savingPayment ? "Salvando..." : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(receipt)} onOpenChange={(open) => !open && setReceipt(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Comprovante de pagamento</DialogTitle>
            <DialogDescription>Confira os dados antes de imprimir ou compartilhar.</DialogDescription>
          </DialogHeader>
          {receipt ? (
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm">
              <div className="flex justify-between border-b py-2"><span className="text-muted-foreground">Cliente</span><strong>{profile?.name ?? "—"}</strong></div>
              <div className="flex justify-between border-b py-2"><span className="text-muted-foreground">Plano</span><strong>{subscription?.plans?.name ?? customer.plans?.name ?? "—"}</strong></div>
              <div className="flex justify-between border-b py-2"><span className="text-muted-foreground">Data</span><strong>{dateBR(receipt.date)}</strong></div>
              <div className="flex justify-between border-b py-2"><span className="text-muted-foreground">Forma</span><strong className="uppercase">{receipt.method}</strong></div>
              <div className="flex justify-between pt-3 text-lg"><span>Valor</span><strong>{brl(receipt.amount)}</strong></div>
            </div>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              variant="outline"
              onClick={() => window.open(waLink(profile?.whatsapp || profile?.phone, receiptText()), "_blank", "noopener,noreferrer")}
            >
              Enviar por WhatsApp
            </Button>
            <Button onClick={printReceipt}><Printer className="size-4" /> Imprimir / PDF</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function generateTempPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function ResetPasswordBox({ customerId }: { customerId: string }) {
  const reset = useServerFn(resetCustomerPassword);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  async function save() {
    if (password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    setSaving(true);
    try {
      await reset({ data: { customerId, password } });
      setSaved(password);
      toast.success("Senha redefinida.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    if (!saved) return;
    await navigator.clipboard.writeText(`Sua nova senha do Cartão do Bairro é: ${saved}`);
    toast.success("Senha copiada para enviar pelo WhatsApp.");
  }

  return (
    <div className="mt-4 space-y-2 border-t border-border pt-4">
      <Label htmlFor="admin-new-password">Redefinir senha do cliente</Label>
      <div className="flex flex-wrap gap-2">
        <Input
          id="admin-new-password"
          className="max-w-xs"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Nova senha"
          autoComplete="new-password"
        />
        <Button type="button" variant="outline" onClick={() => setPassword(generateTempPassword())}>
          <KeyRound className="size-4" /> Gerar temporária
        </Button>
        <Button type="button" disabled={saving} onClick={() => void save()}>
          {saving ? "Salvando..." : "Salvar nova senha"}
        </Button>
        {saved ? (
          <Button type="button" variant="outline" onClick={() => void copy()}>
            <Copy className="size-4" /> Copiar para WhatsApp
          </Button>
        ) : null}
      </div>
    </div>
  );
}
