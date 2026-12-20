import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const getHomepageStories = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Não foi possível carregar as empresas em destaque.");
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await client.from("banners")
    .select("id,title,subtitle,image_url,media_type,discount_percentage,video_duration,start_date,end_date")
    .eq("status", "ativo").eq("type", "story").order("sort_order").limit(50);
  if (error) throw new Error("Não foi possível carregar as empresas em destaque.");
  const stories = (data ?? []).filter((item) => item.image_url &&
    (!item.start_date || item.start_date <= today) && (!item.end_date || item.end_date >= today) &&
    (item.media_type !== "video" || (item.video_duration !== null && item.video_duration > 0 && item.video_duration <= 10)));
  const paths = stories.flatMap((item) => item.image_url && /^[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp|mp4)$/i.test(item.image_url) ? [item.image_url] : []);
  if (!paths.length) return [];
  // Sign only media referenced by active public stories, never arbitrary caller paths.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: signed, error: signError } = await supabaseAdmin.storage.from("banners").createSignedUrls(paths, 60 * 5);
  if (signError) throw new Error("Não foi possível carregar as imagens.");
  const urls = new Map((signed ?? []).flatMap((item) => item.path && item.signedUrl && !item.error ? [[item.path, item.signedUrl] as const] : []));
  return stories.flatMap((item) => {
    const mediaUrl = item.image_url ? urls.get(item.image_url) : null;
    return mediaUrl ? [{ id: item.id, title: item.title, subtitle: item.subtitle, media_type: item.media_type, discount_percentage: item.discount_percentage, mediaUrl }] : [];
  });
});