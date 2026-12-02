import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { dateTimeBR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/comunicados")({
  staticData: { sitemap: false },
  component: Announcements,
  head: () => ({ meta: [{ title: "Comunicados | Cartão do Bairro" }, { name: "robots", content: "noindex" }] }),
});

const audiences = [
  { value: "clientes", label: "Clientes" },
  { value: "parceiros", label: "Parceiros" },
  { value: "todos", label: "Todos" },
] as const;

function Announcements() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<(typeof audiences)[number]["value"]>("clientes");
  const history = useQuery({
    queryKey: ["announcements"],
    queryFn: async () => {
      const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });
  const send = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("send_announcement", { _title: title, _message: message, _audience: audience });
      if (error) throw error;
      return data as number;
    },
    onSuccess: (n) => {
      toast.success(`Comunicado enviado para ${n} pessoa(s).`);
      setTitle(""); setMessage("");
      void qc.invalidateQueries({ queryKey: ["announcements"] });
      void qc.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: () => toast.error("Não foi possível enviar o comunicado."),
  });
  const valid = title.trim().length > 0 && message.trim().length > 0;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Comunicados</h1>
        <p className="text-sm text-muted-foreground">Envie avisos que aparecem na área de notificações do app de clientes e parceiros.</p>
      </div>
      <form className="space-y-3 rounded-2xl border border-border bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (valid && confirm("Enviar este comunicado agora?")) send.mutate(); }}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Público">
          {audiences.map((a) => (
            <Button key={a.value} type="button" size="sm" variant={audience === a.value ? "default" : "outline"} onClick={() => setAudience(a.value)}>{a.label}</Button>
          ))}
        </div>
        <Input aria-label="Título" placeholder="Título" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea aria-label="Mensagem" placeholder="Mensagem" maxLength={1000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
        <Button type="submit" disabled={!valid || send.isPending}>{send.isPending ? "Enviando…" : "Enviar comunicado"}</Button>
      </form>
      <div className="space-y-2">
        <h2 className="font-semibold">Enviados</h2>
        {history.isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
        {history.isError ? <p className="text-sm text-destructive">Não foi possível carregar o histórico.</p> : null}
        {history.data?.map((a) => (
          <div key={a.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
              <p className="min-w-0 truncate font-semibold">{a.title}</p>
              <span className="shrink-0 text-xs text-muted-foreground">{dateTimeBR(a.created_at)}</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{a.message}</p>
            <p className="mt-2 text-xs text-muted-foreground">{audiences.find((x) => x.value === a.audience)?.label} · {a.recipients} destinatário(s)</p>
          </div>
        ))}
        {history.data?.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum comunicado enviado ainda.</p> : null}
      </div>
    </div>
  );
}
