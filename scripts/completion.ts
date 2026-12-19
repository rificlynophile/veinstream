// Offline import only. Input must come from audited, licensed server playback logs.
import "dotenv/config";
import { db, pool } from "@/db";
import { completed } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { award } from "@/security";
import { picks, prefs } from "@/catalog";
import { rewards } from "@/model";
import { collection } from "@/progression";
import { z } from "zod";
async function run() {
  const [raw, id, n, s] = process.argv.slice(2);
  const user = z.coerce.number().int().positive().parse(raw);
  const ep = z.coerce.number().int().positive().parse(n);
  const seconds = z.coerce.number().int().positive().max(86400).parse(s);
  const [a] = await picks([id]);
  if (
    !a ||
    ep > a.count ||
    !a.minutes ||
    seconds < a.minutes * 54 ||
    seconds > a.minutes * 66
  )
    throw Error("Invalid playback record");
  const cfg = await prefs();
  const c = { ...rewards };
  for (const key of Object.keys(c) as (keyof typeof c)[])
    if (cfg[key]) c[key] = Number(cfg[key]);
  const [entry] = await db
    .insert(completed)
    .values({ user, anime: id, ep, seconds })
    .onConflictDoNothing()
    .returning();
  if (!entry) return;
  await award(user, "episode", id + ":" + ep, c);
  if (
    a.status === "Completed" &&
    (await db.$count(
      completed,
      and(eq(completed.user, user), eq(completed.anime, id)),
    )) === a.count
  )
    await award(user, "series", id, c);
  await collection(user, c, true);
}
run().finally(() => pool.end());
