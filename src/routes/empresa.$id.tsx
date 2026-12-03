import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Heart, MapPin, Phone, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { brl, mapsDirectionsUrl, mapsEmbedUrl, partnerAddress } from "@/lib/format";
import { getActiveBenefitImages } from "@/lib/benefit-image.functions";
import { AttendanceReview } from "@/components/attendance-review";

type PartnerView = Pick<
  Database["public"]["Tables"]["partners"]["Row"],
  | "id"
  | "trade_name"
  | "description"
  | "whatsapp"
  | "state"
  | "city"
  | "neighborhood"
  | "street"
  | "number"
  | "latitude"
  | "longitude"
  | "opening_hours"
  | "rating"
  | "reviews_count"
> & {
  categories: Pick<Database["public"]["Tables"]["categories"]["Row"], "name" | "icon"> | null;
  benefits: Database["public"]["Tables"]["benefits"]["Row"][];
};

export const Route = createFileRoute("/empresa/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Empresa parceira — Cartão do Bairro" },
      {
        name: "description",
        content: "Veja benefícios, endereço e contato desta empresa parceira do Cartão do Bairro.",
      },
      { property: "og:title", content: "Empresa parceira — Cartão do Bairro" },
      { property: "og:description", content: "Benefícios exclusivos para associados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PartnerPage,
});

function PartnerPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    supabase.rpc("record_partner_view", { _partner_id: id }).then(({ error }) => {
      if (error) console.warn("record_partner_view", error.message);
    });
  }, [id, user?.id]);

  const { data: partner, isLoading } = useQuery({
    queryKey: ["partner", id, user?.id ?? "public"],
    queryFn: async () => {
      const request = user
        ? supabase.from("partners").select("*, categories(name, icon), benefits(*)").eq("id", id).maybeSingle()
        : supabase
            .from("partners")
            .select("id, trade_name, description, state, city, neighborhood, street, number, latitude, longitude, opening_hours, rating, reviews_count, categories(name, icon), benefits(*)")
            .eq("id", id)
            .maybeSingle();
      const { data, error } = await request;
      if (error) throw error;
      return data as unknown as PartnerView | null;
    },
  });

  const { data: favorite } = useQuery({
    queryKey: ["favorite", id, user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("favorites")
        .select("id")
        .eq("partner_id", id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: reviews } = useQuery({
    queryKey: ["partner-reviews", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("reviews").select("id, rating, comment, created_at").eq("partner_id", id).eq("status", "ativo").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });
  const { data: pendingAttendance } = useQuery({
    queryKey: ["my-reviews", user?.id, id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return null;
      const [{ data: notifications, error }, { data: ownReviews, error: reviewError }] = await Promise.all([
        supabase.from("notifications").select("card_usage_id").eq("user_id", user.id).eq("partner_id", id).eq("type", "avaliacao").order("created_at", { ascending: false }),
        supabase.from("reviews").select("card_usage_id").eq("user_id", user.id).eq("partner_id", id),
      ]);
      if (error || reviewError) throw error ?? reviewError;
      return notifications?.find((n) => n.card_usage_id && !ownReviews?.some((r) => r.card_usage_id === n.card_usage_id))?.card_usage_id ?? null;
    },
  });

  const fetchBenefitImages = useServerFn(getActiveBenefitImages);
  const imagePaths = [...new Set((partner?.benefits ?? []).filter((b) => b.status === "ativo").map((b) => b.image_url).filter((path): path is string => !!path))];
  const { data: benefitImages } = useQuery({
    queryKey: ["active-benefit-images", imagePaths.slice().sort().join("|")],
    enabled: imagePaths.length > 0,
    staleTime: 23 * 60 * 60 * 1000,
    queryFn: () => fetchBenefitImages({ data: imagePaths }),
  });

  async function toggleFavorite() {
    if (!user) {
      toast.error("Entre na sua conta para favoritar");
      return;
    }
    if (favorite) {
      await supabase.from("favorites").delete().eq("id", favorite.id);
    } else {
      await supabase.from("favorites").insert({ partner_id: id, user_id: user.id });
    }
    queryClient.invalidateQueries({ queryKey: ["favorite", id] });
    queryClient.invalidateQueries({ queryKey: ["favorites"] });
  }

  if (isLoading) return <p className="p-6 text-sm text-muted-foreground">Carregando...</p>;
  if (!partner) return <p className="p-6 text-sm text-muted-foreground">Empresa não encontrada.</p>;

  const address = partnerAddress(partner);
  const activeBenefits = (partner.benefits ?? []).filter((b) => b.status === "ativo");

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl bg-background pb-16">
      <div className="flex items-center justify-between p-4">
        <Button asChild size="icon" variant="ghost">
          <Link to="/app/explorar" search={{ q: "", categoria: "" }}>
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <Button size="icon" variant="ghost" onClick={toggleFavorite}>
          <Heart className={`size-5 ${favorite ? "fill-primary text-primary" : ""}`} />
        </Button>
      </div>

      <header className="px-4">
        <h1 className="text-2xl font-extrabold tracking-tight">{partner.trade_name}</h1>
        <p className="text-sm text-muted-foreground">
          {partner.categories?.icon} {partner.categories?.name}
        </p>
        <p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
          <Star className="size-4 fill-primary text-primary" />
          {Number(partner.rating ?? 0).toFixed(1)} ({partner.reviews_count} avaliações)
        </p>
        {partner.description ? (
          <p className="mt-3 text-sm text-muted-foreground">{partner.description}</p>
        ) : null}
      </header>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Benefícios
        </h2>
        <div className="space-y-3">
          {activeBenefits.map((b) => (
            <div key={b.id} className="rounded-2xl border border-border bg-card p-4 shadow-card">
              {b.image_url && benefitImages?.[b.image_url] ? (
                <img src={benefitImages[b.image_url]} alt={b.title} loading="lazy" decoding="async" width={1280} height={720} className="mb-3 aspect-[16/9] w-full rounded-md object-cover" />
              ) : null}
              <div className="flex items-start justify-between gap-3">
                <p className="font-bold">{b.title}</p>
                <span className="rounded-full surface-brand px-3 py-1 text-xs font-bold">
                  {b.discount_percentage}% OFF
                </span>
              </div>
              {b.description ? (
                <p className="mt-1 text-sm text-muted-foreground">{b.description}</p>
              ) : null}
              {b.normal_price ? (
                <p className="mt-2 text-sm">
                  <span className="text-muted-foreground line-through">{brl(b.normal_price)}</span>{" "}
                  <strong>{brl(b.discount_price)}</strong>
                </p>
              ) : null}
              {b.rules ? <p className="mt-2 text-xs text-muted-foreground">{b.rules}</p> : null}
            </div>
          ))}
          {!activeBenefits.length ? (
            <p className="text-sm text-muted-foreground">Benefícios em cadastro.</p>
          ) : null}
        </div>
      </section>

      <section className="mt-6 space-y-4 px-4">
        <h2 className="text-sm font-bold uppercase text-muted-foreground">Avaliações</h2>
        {pendingAttendance ? <AttendanceReview key={pendingAttendance} usageId={pendingAttendance} onSuccess={() => {}} /> : null}
        {!user ? <Button asChild variant="outline"><Link to="/auth">Entrar para avaliar</Link></Button> : null}
        {reviews?.map((review) => <div key={review.id} className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-1" aria-label={`${review.rating} de 5 estrelas`}>{[1,2,3,4,5].map((note) => <Star key={note} className={`size-4 ${note <= review.rating ? "fill-primary text-primary" : "text-muted-foreground"}`} />)}</div>
          {review.comment ? <p className="mt-2 break-words text-sm">{review.comment}</p> : null}
        </div>)}
        {reviews?.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma avaliação ainda.</p> : null}
      </section>

      <section className="mt-6 px-4">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Onde fica
        </h2>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4" /> {address || "Endereço não informado"}
        </p>
        {address ? (
          <iframe
            title="Mapa da empresa"
            className="mt-3 h-56 w-full rounded-2xl border border-border"
            src={mapsEmbedUrl(address)}
            loading="lazy"
          />
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={mapsDirectionsUrl(partner)} target="_blank" rel="noreferrer">
              Como chegar
            </a>
          </Button>
          {partner.whatsapp ? (
            <Button asChild size="sm">
              <a
                href={`https://wa.me/55${partner.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
              >
                <Phone className="size-4" /> WhatsApp
              </a>
            </Button>
          ) : null}
        </div>
        {partner.opening_hours ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Horário: {partner.opening_hours}
          </p>
        ) : null}
      </section>
    </div>
  );
}
