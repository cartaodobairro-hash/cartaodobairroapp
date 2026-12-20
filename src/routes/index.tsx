import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgePercent,
  MapPin,
  QrCode,
  ShieldCheck,
  Store,
  Users,
  HeartPulse,
  Pill,
  Smile,
  Glasses,
  Scissors,
  PawPrint,
  ShoppingBasket,
  Utensils,
  Shirt,
  Wrench,
  Laptop,
  Car,
  Dumbbell,
  GraduationCap,
  Sparkles,
  House,
  NotebookPen,
  Stethoscope,
  Check,
  MessageCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand";
import { brl } from "@/lib/format";
import { supportWhatsappLink } from "@/lib/support";
import logo from "@/assets/cartao-bairro-logo.jpg.asset.json";
import { HomepageStories, homepageStoriesQuery } from "@/components/homepage-stories";

const publicCategoriesQuery = queryOptions({
  queryKey: ["public-categories"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name")
      .eq("status", "ativo")
      .order("sort_order")
      .order("name");
    if (error) throw error;
    return data;
  },
});

const categoryIcons: Record<string, typeof Store> = {
  "Saúde": HeartPulse,
  "Farmácias": Pill,
  "Odontologia": Smile,
  "Óticas": Glasses,
  "Barbearias": Scissors,
  "Pet Shops": PawPrint,
  "Mercados": ShoppingBasket,
  "Alimentação": Utensils,
  "Moda": Shirt,
  "Serviços": Wrench,
  "Tecnologia": Laptop,
  "Automotivo": Car,
  "Academia": Dumbbell,
  "Educação": GraduationCap,
  "Beleza": Sparkles,
  "Casa e Construção": House,
  "Papelaria": NotebookPen,
};

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(homepageStoriesQuery),
    context.queryClient.ensureQueryData(publicCategoriesQuery),
  ]),
  head: () => ({
    meta: [
      { title: "Cartão do Bairro — Desconto de verdade, perto de você" },
      {
        name: "description",
        content:
          "Assine o Cartão do Bairro e economize em saúde, farmácias, mercados, academias e serviços do seu bairro. Cartão digital com QR Code para toda a família.",
      },
      { property: "og:title", content: "Cartão do Bairro — Desconto de verdade, perto de você" },
      {
        property: "og:description",
        content: "Benefícios e descontos reais em empresas parceiras do seu bairro.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: logo.url },
      { name: "twitter:image", content: logo.url },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { data: plans } = useQuery({
    queryKey: ["public-plans"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plans").select("*").eq("status", "ativo").order("price");
      if (error) throw error;
      return data;
    },
  });

  const { data: categories } = useSuspenseQuery(publicCategoriesQuery);

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/planos">Planos</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/auth">Entrar</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/auth" search={{ modo: "cadastro" }}>
              Criar conta
            </Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-2 md:py-16">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-bold uppercase tracking-wide text-accent-foreground">
            <BadgePercent className="size-3.5" /> Benefícios do seu bairro
          </span>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
            Desconto de verdade.
            <span className="block text-primary">Perto de você.</span>
          </h1>
          <p className="mt-4 max-w-lg text-base text-muted-foreground">
            O Cartão do Bairro conecta moradores e empresas locais. Encontre parceiros próximos,
            apresente seu cartão digital e economize em saúde, alimentação, beleza, serviços e muito
            mais — com toda a família inclusa.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/auth" search={{ modo: "cadastro" }}>
                Quero meu cartão <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-auto min-h-14 w-full whitespace-normal px-6 py-4 text-base font-bold sm:w-auto sm:px-8">
              <Link to="/parceria">CADASTRAR MINHA EMPRESA GRÁTIS</Link>
            </Button>
          </div>
          <section aria-label="Consulta Médica" className="relative mt-8 max-w-lg overflow-hidden rounded-3xl border border-primary/25 bg-ink text-ink-foreground shadow-float">
            <div className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
            <div className="relative p-6 md:p-7">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                  <Stethoscope className="size-6" aria-hidden="true" />
                </span>
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Saúde perto de você</span>
              </div>
              <h2 className="mt-5 text-3xl font-extrabold tracking-tight md:text-4xl">Consulta Médica</h2>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-base text-ink-foreground/75">por</span>
                <span className="whitespace-nowrap text-5xl font-extrabold tracking-tight text-primary md:text-6xl">
                  <span className="mr-1.5 text-2xl font-semibold">R$</span>50
                </span>
              </div>
            </div>
            <div className="relative flex items-center gap-3 border-t border-ink-foreground/10 bg-ink-foreground/5 px-6 py-4 md:px-7">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-4" aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold md:text-base">Com retorno na nossa parceira.</p>
            </div>
          </section>
          {categories.length > 0 && (
            <div className="mt-7 max-w-lg">
              <div className="flex items-center gap-3">
                <span className="h-5 w-1 rounded-full bg-primary" aria-hidden="true" />
                <h2 className="text-lg font-extrabold tracking-tight text-foreground">Categorias de benefícios</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">Mais economia em cada parte do seu dia.</p>
              <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {categories.map((category) => {
                  const Icon = categoryIcons[category.name] ?? Store;
                  return (
                    <li key={category.id} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card p-3 shadow-card">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                        <Icon className="size-4.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 break-words text-xs font-semibold leading-snug text-card-foreground">{category.name}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="relative mx-auto w-full max-w-[260px] md:max-w-[340px]">
          <div className="absolute -inset-6 rounded-[2.5rem] bg-primary/15 blur-3xl" aria-hidden />
          <img
            src={logo.url}
            alt="Cartão do Bairro — desconto de verdade, perto de você"
            className="relative w-full rounded-3xl shadow-float"
          />
        </div>
      </section>

      <HomepageStories />

      <section className="border-y border-border bg-card py-14">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 md:grid-cols-4">
          <Feature icon={<Users className="size-5" />} title="Família inclusa">
            Cadastre dependentes e todos usam os mesmos benefícios.
          </Feature>
          <Feature icon={<MapPin className="size-5" />} title="Empresas próximas">
            Veja parceiros no mapa, distância, horário e rota até a porta.
          </Feature>
          <Feature icon={<QrCode className="size-5" />} title="Cartão digital">
            Apresente o QR Code, o parceiro valida e o desconto sai na hora.
          </Feature>
          <Feature icon={<ShieldCheck className="size-5" />} title="Seguro e transparente">
            Histórico de uso, pagamentos e avaliações sempre à mão.
          </Feature>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14">
        <h2 className="text-center text-3xl font-extrabold tracking-tight">Escolha seu plano</h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Sem carência. Uso imediato.
        </p>
        <div className="mx-auto mt-8 grid max-w-3xl gap-5 md:grid-cols-2">
          {(plans ?? []).map((plan, index) => (
            <div
              key={plan.id}
              className={
                index === 1
                  ? "rounded-2xl surface-ink p-6 shadow-float"
                  : "rounded-2xl border border-border bg-card p-6 shadow-card"
              }
            >
              <p className="text-xs font-bold uppercase tracking-widest text-primary">{plan.name}</p>
              <p className="mt-2 text-3xl font-extrabold">
                {brl(plan.price)}
                <span className="text-sm font-medium opacity-70">/{plan.period}</span>
              </p>
              <p className="mt-2 text-sm opacity-80">{plan.description}</p>
              <ul className="mt-4 space-y-1.5 text-sm">
                {plan.highlights.map((h) => (
                  <li key={h} className="flex gap-2">
                    <span className="text-primary">✓</span> {h}
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-5 w-full" variant={index === 1 ? "default" : "outline"}>
                <Link to="/auth" search={{ modo: "cadastro" }}>
                  Assinar {plan.name}
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border bg-ink py-10 text-ink-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-4">
          <BrandLogo onDark />
          <nav className="flex flex-wrap gap-4 text-sm opacity-80">
            <Link to="/parceria" className="hover:text-primary">
              <Store className="mr-1 inline size-4" />
              Seja parceiro
            </Link>
            <Link to="/termos" className="hover:text-primary">
              Termos de uso
            </Link>
            <Link to="/privacidade" className="hover:text-primary">
              Privacidade
            </Link>
            <Link to="/auth" className="hover:text-primary">
              Entrar
            </Link>
          </nav>
        </div>
      </footer>
      <a
        href={supportWhatsappLink()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Conversar no WhatsApp do Cartão do Bairro"
        className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 inline-flex min-h-14 items-center gap-2.5 rounded-full border border-primary-foreground/20 bg-primary px-5 py-3 text-primary-foreground shadow-float transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring md:right-6 md:bottom-6"
      >
        <MessageCircle className="size-6 shrink-0" aria-hidden="true" />
        <span className="text-sm font-bold">WhatsApp</span>
      </a>
    </div>
  );
}

function Feature({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="inline-flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
        {icon}
      </span>
      <h3 className="mt-3 font-bold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
