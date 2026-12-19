import { db } from "@/db";
import { anime, episodes, settings, jobs } from "@/db/schema";
import { eq, sql, inArray } from "drizzle-orm";
import data from "./catalog.json";
import ep from "./episodes.json";
export type Show = (typeof data)[number];
let init: Promise<void> | undefined;
export function ready() {
  return (init ??= db
    .transaction(async (tx) => {
      if ((await tx.select().from(anime).where(eq(anime.id, "52299"))).length)
        return;
      await tx
        .insert(anime)
        .values(data.map((meta) => ({ id: meta.id, title: meta.title, meta })))
        .onConflictDoNothing();
      await tx
        .insert(episodes)
        .values(ep.map((e) => ({ ...e, anime: "52299" })))
        .onConflictDoNothing();
    })
    .catch((e) => {
      init = undefined;
      throw e;
    }));
}
export async function prefs() {
  return Object.fromEntries(
    (await db.select().from(settings)).map((s) => [s.key, s.value]),
  ) as Record<string, string>;
}
export async function picks(ids: string[]) {
  if (!ids.length) return [];
  const list = await db.select().from(anime).where(inArray(anime.id, ids));
  return ids
    .map((id) => list.find((a) => a.id === id)?.meta as Show)
    .filter(Boolean);
}
export async function browse(
  q = "",
  filter = "",
  sort = "",
  page = 0,
  letter = "",
  genre = "",
) {
  const m = anime.meta;
  const title = anime.title;
  const order =
    sort === "A–Z"
      ? sql`${title}`
      : sort === "Rating"
        ? sql`nullif(${m}->>'score','')::numeric desc nulls last`
        : sort === "Newest"
          ? sql`${m}->>'date' desc`
          : filter === "Latest Episodes"
            ? sql`coalesce(nullif(${m}->>'end',''),${m}->>'date') desc`
            : sql`(${m}->>'members')::int desc`;
  const priority =
    filter === "Latest Episodes"
      ? sql`${m} ? 'latest' desc, ${m}->>'updated' desc nulls last`
      : sql`(${anime.id} like 'indo-%') desc`;
  const res = await db
    .select({ meta: m })
    .from(anime)
    .where(
      sql`(strpos(lower(${title}||' '||coalesce(${m}->>'alt','')),lower(${q}))>0) and left(upper(${title}),length(${letter}::text))=${letter} and (${genre}='' or (${m}->'genres') ? ${genre}) and ${filter === "Movies" ? sql`${m}->>'type'='MOVIE'` : ["Ongoing", "Completed"].includes(filter) ? sql`${m}->>'status'=${filter}` : filter === "Latest Episodes" ? sql`((${m}->>'type'='TV' and ${m}->>'end'<>'' and ${m}->>'end'<=current_date::text) or ${m} ? 'latest')` : sql`true`}`,
    )
    .orderBy(priority, order, anime.id)
    .limit(19)
    .offset(page * 18);
  return {
    items: res
      .slice(0, 18)
      .map((r) =>
        filter === "Latest Episodes" && r.meta.latest
          ? { ...(r.meta as Show), count: Number(r.meta.latest) }
          : (r.meta as Show),
      ),
    more: res.length > 18,
  };
}
export async function home() {
  await ready();
  const config = await prefs();
  const [j] = await db.select().from(jobs).where(eq(jobs.path, "schedule"));
  const schedule: Record<string, string[]> = {};
  if (j?.cache && typeof j.cache === "object")
    for (const [day, values] of Object.entries(j.cache))
      if (Array.isArray(values) && values.every((x) => typeof x === "string"))
        schedule[day] = values;
  const [slides, trend, popular, latest, ongoing, movies, genres] =
    await Promise.all([
      picks([config.feature || "52299", "40748", "52991", "16498", "38000"]),
      picks(["16498", "31964", "30276", "1535", "21", "32281", "11061"]),
      browse(),
      browse("", "Latest Episodes"),
      browse("", "Ongoing"),
      browse("", "Movies"),
      db.execute(
        sql`select distinct jsonb_array_elements_text(meta->'genres') genre from anime order by genre`,
      ),
    ]);
  return {
    schedule,
    slides,
    trend,
    popular: popular.items.slice(0, 6),
    latest: latest.items.slice(0, 6),
    ongoing: ongoing.items,
    movies: movies.items.slice(0, 6),
    genres: genres.rows.map((r) => String(r.genre)),
    announcement: config.announcement || "",
  };
}
export type Home = Awaited<ReturnType<typeof home>>;
export function media(id: string, ep: number) {
  const list =
    JSON.parse(process.env.AUTHORIZED_MEDIA || "{}")[`${id}:${ep}`] || [];
  const allow = (url: string) => {
    try {
      const u = new URL(url);
      return (
        u.protocol === "https:" &&
        process.env.MEDIA_HOSTS?.split(",").includes(u.hostname) &&
        !u.username &&
        !u.password
      );
    } catch {
      return false;
    }
  };
  return list.filter(
    (s: { url: string; sub?: string }) =>
      allow(s.url) && (!s.sub || allow(s.sub)),
  );
}
