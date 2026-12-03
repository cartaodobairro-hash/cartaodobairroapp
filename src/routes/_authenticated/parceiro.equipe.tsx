import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { usePartner } from "@/lib/auth";
import { PageHeader } from "@/components/shells";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maskCpf, maskPhone } from "@/lib/format";
import { useServerFn } from "@tanstack/react-start";
import { PasswordInput } from "@/components/ui/password-input";
import { createEmployeeAccess, deactivateEmployee, listEmployeeSales, setEmployeeSales } from "@/lib/partner-team.functions";

export const Route = createFileRoute("/_authenticated/parceiro/equipe")({
  staticData: { sitemap: false },
  component: PartnerTeam,
});

function PartnerTeam() {
  const { data: partner } = usePartner();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", cpf: "", phone: "", role: "Atendente" });

  const { data: employees } = useQuery({
    queryKey: ["employees", partner?.id],
    enabled: !!partner?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("*")
        .eq("partner_id", partner!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("employees").insert({
        partner_id: partner!.id,
        name: form.name,
        cpf: form.cpf || null,
        phone: form.phone || null,
        role: form.role,
        can_validate: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Colaborador adicionado");
      setForm({ name: "", cpf: "", phone: "", role: "Atendente" });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
    onError: (e: Error) => toast.error("Erro ao adicionar", { description: e.message }),
  });

  const toggle = useMutation({
    mutationFn: async ({ id, can }: { id: string; can: boolean }) => {
      const { error } = await supabase.from("employees").update({ can_validate: can }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["employees"] }),
  });

  const deactivateFn = useServerFn(deactivateEmployee);
  const accessFn = useServerFn(createEmployeeAccess);
  const salesFn = useServerFn(setEmployeeSales);
  const listSalesFn = useServerFn(listEmployeeSales);
  const [accessFor, setAccessFor] = useState<string | null>(null);
  const [access, setAccess] = useState({ email: "", password: "" });

  const { data: sales } = useQuery({
    queryKey: ["employee-sales", partner?.id],
    enabled: !!partner?.id,
    queryFn: () => listSalesFn(),
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["employees"] });
    queryClient.invalidateQueries({ queryKey: ["employee-sales"] });
  };

  const remove = useMutation({
    mutationFn: (id: string) => deactivateFn({ data: { employeeId: id } }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
  const grant = useMutation({
    mutationFn: (id: string) => accessFn({ data: { employeeId: id, ...access } }),
    onSuccess: () => {
      toast.success("Acesso criado", { description: "O colaborador já pode entrar com o e-mail e a senha." });
      setAccessFor(null);
      setAccess({ email: "", password: "" });
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggleSales = useMutation({
    mutationFn: (v: { id: string; enabled: boolean }) => salesFn({ data: { employeeId: v.id, enabled: v.enabled } }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader title="Equipe" description="Cada colaborador pode ter seu próprio login para validar cartões e vender planos" />

      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-card md:grid-cols-4">
        <div>
          <Label>Nome</Label>
          <Input className="mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <Label>CPF</Label>
          <Input
            className="mt-1"
            value={maskCpf(form.cpf)}
            onChange={(e) => setForm({ ...form, cpf: e.target.value })}
          />
        </div>
        <div>
          <Label>Telefone</Label>
          <Input
            className="mt-1"
            value={maskPhone(form.phone)}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </div>
        <div>
          <Label>Função</Label>
          <Input className="mt-1" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
        </div>
        <Button
          className="md:col-span-4 md:w-fit"
          disabled={!form.name.trim() || !partner?.id || create.isPending}
          onClick={() => create.mutate()}
        >
          Adicionar colaborador
        </Button>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Nome</th>
              <th className="p-3">Função</th>
              <th className="p-3">Login</th>
              <th className="p-3">Validar</th>
              <th className="p-3">Vender</th>
              <th className="p-3">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {(employees ?? []).map((e) => {
              const sale = sales?.find((x) => x.user_id === e.user_id);
              const selling = sale?.status === "ativo";
              return (
              <Fragment key={e.id}>
              <tr key={e.id} className="border-b border-border/60 last:border-0">
                <td className="p-3 font-medium">{e.name}</td>
                <td className="p-3 text-muted-foreground">{e.role ?? "—"}</td>
                <td className="p-3">
                  {e.user_id ? (
                    <span className="text-xs text-muted-foreground">{e.email}</span>
                  ) : e.status === "ativo" ? (
                    <Button size="sm" variant="outline" onClick={() => setAccessFor(accessFor === e.id ? null : e.id)}>
                      Criar acesso
                    </Button>
                  ) : "—"}
                </td>
                <td className="p-3">
                  <Button
                    size="sm"
                    variant={e.can_validate ? "default" : "outline"}
                    onClick={() => toggle.mutate({ id: e.id, can: !e.can_validate })}
                  >
                    {e.can_validate ? "Permitido" : "Bloqueado"}
                  </Button>
                </td>
                <td className="p-3">
                  {e.user_id && e.status === "ativo" ? (
                    <Button
                      size="sm"
                      variant={selling ? "default" : "outline"}
                      disabled={toggleSales.isPending}
                      onClick={() => toggleSales.mutate({ id: e.id, enabled: !selling })}
                    >
                      {selling ? "Permitido" : "Bloqueado"}
                    </Button>
                  ) : <span className="text-xs text-muted-foreground">—</span>}
                </td>
                <td className="p-3 text-xs uppercase">{e.status}</td>
                <td className="p-3 text-right">
                  {e.status === "ativo" ? (
                    <Button size="sm" variant="ghost" onClick={() => remove.mutate(e.id)}>
                      Desativar
                    </Button>
                  ) : null}
                </td>
              </tr>
              {accessFor === e.id ? (
                <tr key={e.id + "-access"} className="border-b border-border/60 bg-muted/40">
                  <td colSpan={7} className="p-3">
                    <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
                      <div>
                        <Label>E-mail de acesso</Label>
                        <Input className="mt-1" type="email" value={access.email} onChange={(ev) => setAccess({ ...access, email: ev.target.value })} />
                      </div>
                      <div>
                        <Label>Senha (mín. 6 caracteres)</Label>
                        <PasswordInput className="mt-1" value={access.password} onChange={(ev) => setAccess({ ...access, password: ev.target.value })} />
                      </div>
                      <Button disabled={grant.isPending || !access.email || access.password.length < 6} onClick={() => grant.mutate(e.id)}>
                        {grant.isPending ? "Criando..." : "Salvar acesso"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : null}
              </Fragment>
              );
            })}
          </tbody>
        </table>
        {!employees?.length ? (
          <p className="p-4 text-sm text-muted-foreground">Nenhum colaborador cadastrado.</p>
        ) : null}
      </div>
    </div>
  );
}
