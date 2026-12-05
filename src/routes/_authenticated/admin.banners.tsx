import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { PageHeader } from "@/components/shells";
import { useMediaUrls, removeMedia, uploadMedia } from "@/lib/media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { readVideoDuration, validateStory } from "@/lib/homepage-stories";

export const Route = createFileRoute("/_authenticated/admin/banners")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Banners e carrossel | ADM Cartão do Bairro" },
    { name: "description", content: "Gerencie empresas, descontos e stories da página principal do Cartão do Bairro." },
    { property: "og:title", content: "Banners e carrossel | Cartão do Bairro" },
    { property: "og:description", content: "Gestão administrativa dos destaques do Cartão do Bairro." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminBanners,
});

type Form = {
  title: string;
  subtitle: string;
  link: string;
  type: string;
  city: string;
  discount: number;
};

const emptyForm: Form = { title: "", subtitle: "", link: "", type: "story", city: "", discount: 0 };

function AdminBanners() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const { data: banners } = useQuery({
    queryKey: ["admin-banners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .order("sort_order")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: media } = useMediaUrls("banners", (banners ?? []).map((b) => b.image_url));

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
    queryClient.invalidateQueries({ queryKey: ["banners"] });
    queryClient.invalidateQueries({ queryKey: ["homepage-stories"] });
  };

  const create = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Escolha uma imagem ou vídeo");
      let duration: number | null = null;
      if (form.type === "story") {
        if (!["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(file.type)) throw new Error("Escolha JPG, PNG, WebP ou MP4.");
        if (file.size > 50 * 1024 * 1024) throw new Error("O arquivo deve ter até 50 MB.");
        duration = file.type.startsWith("video") ? await readVideoDuration(file) : null;
        validateStory(form.discount, duration, file.type.startsWith("video"));
      }
      const path = await uploadMedia("banners", file, "", form.type === "story" ? "story" : "banner");
      const { error } = await supabase.from("banners").insert({
        title: form.title,
        subtitle: form.subtitle || null,
        link: form.link || null,
        type: form.type || "banner",
        city: form.city || null,
        discount_percentage: form.type === "story" ? form.discount : 0,
        video_duration: duration,
        image_url: path,
        media_type: file.type.startsWith("video") ? "video" : "image",
        sort_order: (banners?.length ?? 0) + 1,
        status: "ativo",
      });
      if (error) {
        await removeMedia("banners", path);
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("Anúncio publicado");
      setForm(emptyForm);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      invalidate();
    },
    onError: (e: Error) => toast.error("Erro ao publicar", { description: e.message }),
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TablesUpdate<"banners"> }) => {
      const { error } = await supabase.from("banners").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error("Erro ao atualizar", { description: e.message }),
  });

  const destroy = useMutation({
    mutationFn: async ({ id, path }: { id: string; path: string | null }) => {
      const { error } = await supabase.from("banners").delete().eq("id", id);
      if (error) throw error;
      await removeMedia("banners", path);
    },
    onSuccess: () => {
      toast.success("Banner removido");
      invalidate();
    },
    onError: (e: Error) => toast.error("Erro ao remover", { description: e.message }),
  });

  return (
    <div>
      <PageHeader
        title="Banners e carrossel"
        description="Empresas em destaque"
      />

      <div className="grid gap-3 border-b border-border py-4 md:grid-cols-2">
        <div className="flex items-center gap-3 md:col-span-2">
          <Checkbox id="public-story" checked={form.type === "story"} onCheckedChange={(checked) => setForm({ ...form, type: checked ? "story" : "banner" })} />
          <Label htmlFor="public-story">Carrossel da página principal (visível antes do login)</Label>
        </div>
        <div>
          <Label htmlFor="banner-title">{form.type === "story" ? "Nome da empresa" : "Título"}</Label>
          <Input
            id="banner-title"
            className="mt-1"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            maxLength={120}
            placeholder="Nome da empresa parceira"
          />
        </div>
        <div>
          <Label htmlFor="banner-discount">Desconto (%)</Label>
          <Input
            id="banner-discount"
            className="mt-1"
            type="number" min={0} max={100} step={1}
            disabled={form.type !== "story"}
            value={form.discount}
            onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })}
          />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="banner-subtitle">Descrição</Label>
          <Textarea
            id="banner-subtitle" maxLength={300}
            className="mt-1"
            rows={2}
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
          />
        </div>
        {form.type !== "story" && <div>
          <Label>Link ao clicar (opcional)</Label>
          <Input
            className="mt-1"
            value={form.link}
            onChange={(e) => setForm({ ...form, link: e.target.value })}
            placeholder="https://..."
          />
        </div>}
        <div>
          <Label>Cidade (opcional)</Label>
          <Input
            className="mt-1"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="banner-file">Imagem ou vídeo</Label>
          <Input
            id="banner-file"
            ref={fileRef}
            className="mt-1"
            type="file"
            accept={form.type === "story" ? "image/jpeg,image/png,image/webp,video/mp4" : "image/*,video/*"}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {form.type === "story" ? "Formato vertical 9:16 — recomendado 1080 × 1920. JPG, PNG, WebP ou vídeo MP4 de até 10 segundos. " : ""}
            Até 50 MB. Imagens são comprimidas automaticamente.
          </p>
          {preview && <div className={form.type === "story" ? "mt-3 aspect-[9/16] w-40 overflow-hidden rounded-lg bg-muted" : "mt-3 aspect-[2/1] w-64 overflow-hidden rounded-lg bg-muted"}>
            {file?.type.startsWith("video") ? <video src={preview} controls muted playsInline className="size-full object-cover" /> : <img src={preview} alt="Prévia do anúncio" className="size-full object-cover" />}
          </div>}
        </div>
        <div className="md:col-span-2">
          <Button
            disabled={!form.title.trim() || !file || create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ImagePlus className="size-4" />
            )}
            {form.type === "story" ? "Publicar no carrossel" : "Publicar banner"}
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {(banners ?? []).map((b) => {
          const url = b.image_url ? media?.[b.image_url] : undefined;
          return (
            <div key={b.id} className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
              <div className={b.type === "story" ? "relative mx-auto aspect-[9/16] w-48 bg-muted" : "aspect-[2/1] w-full bg-muted"}>
                {url && b.media_type === "video" ? (
                  <video src={url} className="size-full object-cover" muted loop controls playsInline />
                ) : url ? (
                  <img src={url} alt={b.title} loading="lazy" decoding="async" width={1200} height={600} className="size-full object-cover" />
                ) : null}
              </div>
              <div className="space-y-2 p-4">
                <p className="text-xs font-semibold text-primary">{b.type === "story" ? "Página principal · Story" : "Tela do associado · Banner"}</p>
                <Input
                  aria-label={`Nome de ${b.title}`}
                  defaultValue={b.title}
                  onBlur={(e) =>
                    e.target.value !== b.title &&
                    update.mutate({ id: b.id, patch: { title: e.target.value } })
                  }
                />
                <Input
                  aria-label={`Descrição de ${b.title}`}
                  defaultValue={b.subtitle ?? ""}
                  placeholder="Descrição"
                  onBlur={(e) =>
                    e.target.value !== (b.subtitle ?? "") &&
                    update.mutate({ id: b.id, patch: { subtitle: e.target.value || null } })
                  }
                />
                {b.type === "story" && <div>
                  <Label htmlFor={`discount-${b.id}`}>Desconto (%)</Label>
                  <Input id={`discount-${b.id}`} type="number" min={0} max={100} step={1} defaultValue={b.discount_percentage}
                    onBlur={(e) => {
                      try { const discount = Number(e.target.value); validateStory(discount, b.video_duration, b.media_type === "video");
                        if (discount !== b.discount_percentage) update.mutate({ id: b.id, patch: { discount_percentage: discount } });
                      } catch (error) { toast.error(error instanceof Error ? error.message : "Desconto inválido"); e.target.value = String(b.discount_percentage); }
                    }} />
                </div>}
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label={`Ordem de ${b.title}`} title="Ordem de exibição"
                    type="number"
                    className="w-24"
                    defaultValue={b.sort_order}
                    onBlur={(e) =>
                      update.mutate({ id: b.id, patch: { sort_order: Number(e.target.value) } })
                    }
                  />
                  <Button
                    aria-label={`Excluir ${b.title}`} title="Excluir anúncio"
                    size="sm"
                    variant={b.status === "ativo" ? "default" : "outline"}
                    onClick={() =>
                      update.mutate({
                        id: b.id,
                        patch: { status: b.status === "ativo" ? "inativo" : "ativo" },
                      })
                    }
                  >
                    {b.status === "ativo" ? "Ativo" : "Inativo"}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {b.impressions} views • {b.clicks} cliques
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto text-destructive"
                    onClick={() => destroy.mutate({ id: b.id, path: b.image_url })}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
        {!banners?.length ? (
          <p className="text-sm text-muted-foreground">Nenhum banner publicado ainda.</p>
        ) : null}
      </div>
    </div>
  );
}
