import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { dateTimeBR } from "@/lib/format";
import { useNotifications } from "@/lib/notifications";

export const Route = createFileRoute("/_authenticated/parceiro/avisos")({
  staticData: { sitemap: false },
  component: PartnerNotices,
  head: () => ({ meta: [{ title: "Avisos | Cartão do Bairro" }, { name: "robots", content: "noindex" }] }),
});

function PartnerNotices() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: items, isLoading, isError, refetch } = useNotifications();
  const markAll = useMutation({
    mutationFn: async () => {
      if (!user) return;
      const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const unread = (items ?? []).filter((n) => !n.read_at).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0"><h1 className="text-2xl font-bold">Avisos</h1><p className="text-sm text-muted-foreground">{unread ? `${unread} não lido(s)` : "Tudo em dia"}</p></div>
        {unread ? <Button size="sm" variant="outline" onClick={() => markAll.mutate()}>Marcar como lidos</Button> : null}
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
      {isError ? <Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button> : null}
      {(items ?? []).map((n) => (
        <div key={n.id} className={`rounded-2xl border p-4 ${n.read_at ? "border-border bg-card" : "border-primary/40 bg-primary/5"}`}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><p className="min-w-0 font-semibold">{n.title}</p><span className="shrink-0 text-xs text-muted-foreground">{dateTimeBR(n.created_at)}</span></div>
          {n.message ? <p className="mt-1 text-sm text-muted-foreground">{n.message}</p> : null}
        </div>
      ))}
      {!isLoading && !isError && !items?.length ? <p className="text-sm text-muted-foreground">Você ainda não tem avisos.</p> : null}
    </div>
  );
}
