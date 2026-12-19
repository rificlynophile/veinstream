import "dotenv/config";
import { db } from "../src/db";
import {
  calls,
  jobs,
  anime,
  episodes,
  limits,
  library,
  notifications,
} from "../src/db/schema";
import { and, eq, lte, sql } from "drizzle-orm";
import { z } from "zod";
import Redis from "ioredis";
const url = new URL(process.env.ANIMEINDO_URL || "http://127.0.0.1:8082");
if (
  url.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(url.hostname)
)
  throw Error("HTTPS required");
const redis = process.env.REDIS_URL ? new Redis(process.env.REDIS_URL) : null;
const slug = z.string().regex(/^[a-z0-9-]{1,130}$/);
const item = z.object({
  slug,
  title: z.string().min(1),
  status: z.string(),
  type: z.string(),
  rating: z.string(),
  genres: z.array(z.string()),
  latest_episode: z.number().int().nonnegative(),
  updated_at: z.string().optional(),
});
const detail = z.object({
  slug,
  synopsis: z.string(),
  episodes: z.array(
    z.object({
      episode_number: z.number().int().positive(),
      released_on: z.string(),
      slug,
    }),
  ),
});
async function tick() {
  await db.transaction(async (tx) => {
    if (
      !(await tx.execute(sql`select pg_try_advisory_xact_lock(523801) locked`))
        .rows[0].locked
    )
      return;
    await tx.delete(limits).where(lte(limits.expires, new Date()));
    const stats = (
      await tx.execute(
        sql`select count(*) daily,count(*) filter(where at>now()-interval '1 minute') minute,max(at) last from provider_calls where at>now()-interval '1 day'`,
      )
    ).rows[0];
    if (
      Number(stats.daily) >= 1400 ||
      Number(stats.minute) >= 24 ||
      Date.now() - new Date(String(stats.last)).getTime() < 3000
    )
      return;
    const [cool] = await tx
      .select()
      .from(limits)
      .where(eq(limits.key, "provider"));
    if (cool) return;
    await tx
      .insert(jobs)
      .values(
        ["home", "latest", "ongoing", "series", "schedule", "genres"].map(
          (path) => ({ path }),
        ),
      )
      .onConflictDoNothing();
    const [job] = await tx
      .select()
      .from(jobs)
      .where(
        and(
          lte(jobs.due, new Date()),
          sql`${jobs.path} ~ '^(home|latest|ongoing|series|schedule|genres|series/[a-z0-9-]+|episode/[a-z0-9-]+|genres/[a-z0-9-]+|search[?]q=[a-zA-Z0-9+%-]+)$'`,
        ),
      )
      .orderBy(jobs.due)
      .limit(1);
    if (!job) return;
    const { path } = job;
    let status = 0,
      delay = 0;
    const at = new Date();
    try {
      if (["genres", "schedule"].includes(path)) {
        const info = await fetch(url.origin + "/", {
          signal: AbortSignal.timeout(4000),
          redirect: "error",
        });
        if ((await info.json()).mode !== "live")
          throw Error("Gateway is not live");
      }
      const res = await fetch(url.origin + "/v1/" + path, {
        signal: AbortSignal.timeout(9000),
        redirect: "error",
      });
      status = res.status;
      if (!res.ok) {
        const h = res.headers.get("retry-after");
        delay = Math.max(
          0,
          Number(h) * 1000 || Date.parse(h || "") - Date.now() || 0,
          status === 429 ? 300000 : 0,
        );
        throw Error("upstream " + status);
      }
      let size = 0;
      const chunks = [];
      const reader = res.body!.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 4194304) {
          await reader.cancel();
          throw Error("oversize");
        }
        chunks.push(value);
      }
      const raw = JSON.parse(Buffer.concat(chunks).toString());
      const d = raw.data;
      if (!d || d.mode === "sandbox" || raw.meta?.brand !== "AnimeIndo")
        throw Error("No verified live data");
      if (
        ["home", "latest", "series", "ongoing"].includes(path) ||
        path.startsWith("search?") ||
        path.startsWith("genres/")
      ) {
        for (const a of z.array(item).max(40).parse(d.items)) {
          const id = "indo-" + a.slug;
          const [previous] = await tx
            .select()
            .from(anime)
            .where(eq(anime.id, id));
          if (previous && Number(previous.meta.latest) < a.latest_episode) {
            const saved = await tx
              .select()
              .from(library)
              .where(and(eq(library.anime, id), eq(library.kind, "list")));
            if (saved.length)
              await tx
                .insert(notifications)
                .values(
                  saved.map((r) => ({
                    user: r.user,
                    message: `New episode: ${a.title} · ${a.latest_episode}`,
                    url: "anime/" + id,
                  })),
                );
          }
          const meta = {
            updated: a.updated_at,
            id,
            title: a.title,
            alt: "",
            description: "",
            day: "",
            poster: "",
            date: "",
            end: "",
            minutes: 0,
            members: 0,
            status: a.status,
            type: a.type,
            score: a.rating,
            genres: a.genres,
            count: 0,
            latest: a.latest_episode,
          };
          await tx
            .insert(anime)
            .values({ id, title: a.title, meta })
            .onConflictDoUpdate({
              target: anime.id,
              set: {
                title: a.title,
                meta: sql`${anime.meta} || ${JSON.stringify({ updated: a.updated_at, title: a.title, genres: a.genres, status: a.status, score: a.rating, latest: a.latest_episode })}::jsonb`,
                updated: new Date(),
              },
            });
          await tx
            .insert(jobs)
            .values({ path: "series/" + a.slug })
            .onConflictDoNothing();
        }
      } else if (path.startsWith("series/")) {
        const a = detail.parse(d);
        if (path !== "series/" + a.slug) throw Error("Mismatch");
        const id = "indo-" + a.slug;
        await tx
          .update(anime)
          .set({
            meta: sql`${anime.meta} || ${JSON.stringify({ description: a.synopsis, count: a.episodes.length })}::jsonb`,
          })
          .where(eq(anime.id, id));
        for (const e of a.episodes)
          await tx
            .insert(episodes)
            .values({
              anime: id,
              slug: e.slug,
              number: e.episode_number,
              date: e.released_on,
            })
            .onConflictDoNothing();
      }
      if (
        path === "schedule" &&
        !Object.values(d).some(
          (v) =>
            Array.isArray(v) &&
            v.length &&
            v.every((a) => typeof a === "string"),
        )
      )
        throw Error("No verified schedule entries");
      await tx
        .update(jobs)
        .set({
          cache: d,
          status: "OK",
          failures: 0,
          due: new Date(Date.now() + (path.includes("/") ? 86400000 : 1800000)),
        })
        .where(eq(jobs.path, path));
      await redis?.del("home").catch(() => {});
    } catch (e) {
      delay = Math.max(
        delay,
        Math.min(1800000, 30000 * 2 ** Math.min(6, job.failures)),
      );
      const expires = new Date(Date.now() + delay);
      await tx.insert(limits).values({ key: "provider", expires, count: 1 });
      await tx
        .update(jobs)
        .set({
          status: String(e).slice(0, 160),
          failures: job.failures + 1,
          due: expires,
        })
        .where(eq(jobs.path, path));
    }
    await tx.insert(calls).values({ path, status, at });
  });
}
if (!process.env.ANIMEINDO_URL)
  throw Error("Configure a live ANIMEINDO_URL first");
setInterval(() => tick().catch((e) => console.error(e.message)), 5000);
