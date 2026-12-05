import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Pause, Play, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { getHomepageStories } from "@/lib/homepage-stories.functions";

export const homepageStoriesQuery = queryOptions({
  queryKey: ["homepage-stories"], queryFn: () => getHomepageStories(), staleTime: 1000 * 60 * 10,
});

function StoryVideo({ src, paused }: { src: string; paused: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !paused && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        void video.play().catch(() => undefined);
      } else video.pause();
    }, { threshold: 0.6 });
    observer.observe(video);
    return () => { observer.disconnect(); video.pause(); };
  }, [paused]);
  return <video ref={ref} src={src} muted loop playsInline controls preload="metadata" className="size-full object-cover" />;
}

export function HomepageStories() {
  const { data: stories } = useSuspenseQuery(homepageStoriesQuery);
  const [api, setApi] = useState<CarouselApi>();
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  useEffect(() => {
    if (!api || paused || interacting || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => api.canScrollNext() ? api.scrollNext() : api.scrollTo(0), 10000);
    return () => window.clearInterval(timer);
  }, [api, paused, interacting]);
  if (!stories.length) return null;
  return (
    <section className="border-t border-border bg-card py-8" aria-label="Empresas em destaque">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase text-primary"><Store className="size-4" /> No seu bairro</p>
            <h2 className="text-2xl font-extrabold">Empresas em destaque</h2>
          </div>
          <div className="flex gap-2">
            <Button size="icon" variant="outline" title={paused ? "Reproduzir carrossel" : "Pausar carrossel"} aria-label={paused ? "Reproduzir carrossel" : "Pausar carrossel"} onClick={() => setPaused(!paused)}>{paused ? <Play className="size-4" /> : <Pause className="size-4" />}</Button>
            <Button size="icon" variant="outline" aria-label="Empresa anterior" onClick={() => { setPaused(true); api?.scrollPrev(); }}><ArrowLeft className="size-4" /></Button>
            <Button size="icon" variant="outline" aria-label="Próxima empresa" onClick={() => { setPaused(true); if (api?.canScrollNext()) api.scrollNext(); else api?.scrollTo(0); }}><ArrowRight className="size-4" /></Button>
          </div>
        </div>
        <Carousel setApi={setApi} opts={{ align: "start", containScroll: "trimSnaps" }}
          onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)}
          onFocusCapture={() => setInteracting(true)} onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false); }}>
          <CarouselContent>
            {stories.map((story) => (
              <CarouselItem key={story.id} className="basis-[78%] sm:basis-1/3 md:basis-1/4 lg:basis-1/5">
                <article className="overflow-hidden rounded-lg border border-border bg-background">
                  <div className="relative aspect-[9/16] overflow-hidden bg-muted">
                    {story.media_type === "video" ? <StoryVideo src={story.mediaUrl} paused={paused || interacting} /> :
                      <img src={story.mediaUrl} alt={story.title} loading="lazy" decoding="async" width={1080} height={1920} className="size-full object-cover" />}
                    {story.discount_percentage > 0 && <span className="absolute left-3 top-3 rounded-md bg-primary px-3 py-2 text-primary-foreground shadow-card"><strong className="block text-2xl">{story.discount_percentage}%</strong><span className="text-xs font-semibold">de desconto</span></span>}
                  </div>
                  <div className="space-y-2 p-3">
                    <h3 className="break-words text-base font-bold">{story.title}</h3>
                    {story.subtitle && <p className="line-clamp-2 break-words text-sm text-muted-foreground">{story.subtitle}</p>}
                    <Button asChild variant="outline" size="sm" className="w-full"><Link to="/auth" search={{ modo: "cadastro" }}>Quero aproveitar <ArrowRight className="size-4" /></Link></Button>
                  </div>
                </article>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    </section>
  );
}