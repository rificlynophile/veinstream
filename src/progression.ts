import { db } from "@/db";
import {
  artifacts,
  inventory,
  completed,
  ledger,
  users,
  posts,
  library,
  notifications,
} from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { level, rewards } from "./model";
import { award } from "./security";
const base = [
  ["First Episode", "episodes", 1],
  ["First Completed Anime", "series", 1],
  ["Community Contributor", "posts", 10],
  ["Helpful Commenter", "likes", 10],
  ["Anime Collector", "list", 10],
  ["Anime Veteran", "level", 20],
  ["100 Episodes Watched", "episodes", 100],
  ["500 Episodes Watched", "episodes", 500],
  ["1,000 Episodes Watched", "episodes", 1000],
  ["Prestige", "level", 100],
] as const;
let init: Promise<unknown> | undefined;
export async function collection(
  user: number,
  c: typeof rewards,
  unlock = false,
) {
  await (init ??= db
    .insert(artifacts)
    .values(
      base.map(([name, rule, threshold]) => ({
        name,
        rule,
        threshold,
        rarity:
          threshold >= 100 ? "Legendary" : threshold >= 10 ? "Rare" : "Common",
        kind: "Badge",
        description: `Reach ${threshold} ${rule}`,
      })),
    )
    .onConflictDoNothing()
    .execute());
  const [u] = await db
    .select({ xp: users.xp })
    .from(users)
    .where(eq(users.id, user));
  const [totals] = await db
    .select({
      count: sql<number>`count(*)::int`,
      seconds: sql<number>`coalesce(sum(seconds),0)::int`,
    })
    .from(completed)
    .where(eq(completed.user, user));
  const stats: Record<string, number> = {
    episodes: totals.count,
    seconds: totals.seconds,
    level: level(u.xp, c).n,
    posts: await db.$count(
      posts,
      and(eq(posts.user, user), eq(posts.removed, false)),
    ),
    list: await db.$count(
      library,
      and(eq(library.user, user), eq(library.kind, "list")),
    ),
    likes: await db.$count(
      ledger,
      and(eq(ledger.user, user), eq(ledger.kind, "like")),
    ),
    series: Number(
      (
        await db.execute(
          sql`select count(*) from (select a.id from anime a join completed_episodes e on a.id=e.anime where e.user=${user} and a.meta->>'status'='Completed' group by a.id having count(*)=(a.meta->>'count')::integer) q`,
        )
      ).rows[0].count,
    ),
  };
  const items = await db
    .select({ item: artifacts, date: inventory.created })
    .from(artifacts)
    .leftJoin(
      inventory,
      and(eq(inventory.item, artifacts.id), eq(inventory.user, user)),
    )
    .orderBy(artifacts.id)
    .limit(250);
  const result = [];
  for (const { item, date } of items) {
    let owned = date;
    const progress = stats[item.rule] || 0;
    if (
      unlock &&
      !owned &&
      item.rule !== "admin" &&
      progress >= item.threshold
    ) {
      const [grant] = await db
        .insert(inventory)
        .values({ user, item: item.id })
        .onConflictDoNothing()
        .returning();
      if (grant) {
        owned = grant.created;
        await db
          .insert(notifications)
          .values({
            user,
            message: `${item.kind} unlocked: ${item.name}`,
            url: "settings",
          });
        await award(user, "achievement", String(item.id), c);
      }
    }
    result.push({ ...item, owned, progress });
  }
  return { items: result, stats };
}
