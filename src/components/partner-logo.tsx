import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getApprovedPartnerLogos } from "@/lib/partner-logo.functions";

export function useApprovedPartnerLogos(paths: (string | null | undefined)[]) {
  const fetchLogos = useServerFn(getApprovedPartnerLogos);
  const clean = [...new Set(paths.filter((path): path is string => !!path))];
  return useQuery({
    queryKey: ["approved-partner-logos", clean.slice().sort().join("|")],
    enabled: clean.length > 0,
    staleTime: 23 * 60 * 60 * 1000,
    queryFn: async () => {
      const external = Object.fromEntries(clean.filter((path) => /^https?:\/\//i.test(path)).map((path) => [path, path]));
      const stored = clean.filter((path) => !/^https?:\/\//i.test(path));
      return { ...external, ...(stored.length ? await fetchLogos({ data: stored }) : {}) };
    },
  });
}

export function PartnerLogo({ name, url }: { name: string; url: string | undefined }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-card text-sm font-bold text-muted-foreground">
      {url ? (
        <img src={url} alt={`Logo de ${name}`} loading="lazy" decoding="async" width={44} height={44} className="size-full object-contain" />
      ) : (
        <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "•"}</span>
      )}
    </span>
  );
}