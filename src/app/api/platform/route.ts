import { collection } from "@/progression";
import { inventory, artifacts } from "@/db/schema";
import { db } from "@/db";
import {
  anime,
  episodes,
  users,
  tokens,
  links,
  posts,
  library,
  ledger,
  notifications,
  reactions,
  reports,
  settings,
  audit,
  jobs,
  calls,
} from "@/db/schema";
import { and, eq, or, desc, sql, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import {
  current,
  auth,
  fail,
  award,
  notify,
  limit,
  photo,
  digest,
} from "@/security";
import { ready, browse, media, picks, prefs } from "@/catalog";
import { level, rewards, titles } from "@/model";
const input = z.object({
  action: z.string().max(32),
  name: z.string().max(30).default(""),
  value: z.string().max(1800).default(""),
  email: z.string().max(254).default(""),
  pass: z.string().max(128).default(""),
  kind: z.string().max(60).default(""),
  id: z
    .string()
    .regex(/^[a-z0-9-]{0,140}$/)
    .default(""),
  target: z.number().int().nonnegative().default(0),
  room: z
    .string()
    .regex(
      /^(community|profile\/[a-z0-9_]+|anime\/[a-z0-9-]+|watch\/[a-z0-9-]+\/[0-9]+)$/,
    )
    .default("community"),
  flag: z.boolean().default(false),
  page: z.number().int().min(0).max(500).default(0),
  ep: z.number().int().nonnegative().max(50000).default(0),
  seconds: z.number().int().nonnegative().max(86400).default(0),
  profile: z.record(z.string().max(20), z.string().max(1500000)).optional(),
});
const publicFields = sql`u.id,u.name,u.xp,u.profile->>'avatar' avatar,u.profile->>'display' display,u.profile->>'title' title`;
async function run(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (
    !origin ||
    !(process.env.APP_ORIGIN
      ? origin === process.env.APP_ORIGIN
      : new URL(origin).host === host) ||
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    fail("Invalid request origin.");
  const ip = process.env.TRUSTED_IP_HEADER
    ? req.headers.get(process.env.TRUSTED_IP_HEADER) || "shared"
    : "shared";
  await limit("api:" + ip, 300);
  if (Number(req.headers.get("content-length")) > 3200000)
    fail("Upload too large.");
  const stream = req.body?.getReader();
  if (!stream) fail("Missing request body.");
  const chunks = [];
  let size = 0;
  while (true) {
    const { value, done } = await stream.read();
    if (done) break;
    size += value.length;
    if (size > 3200000) {
      await stream.cancel();
      fail("Upload too large.");
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  const b = input.parse(JSON.parse(raw));
  const {
    action: a,
    value: v,
    kind: k,
    name,
    id,
    target: t,
    room,
    ep,
    page,
    flag,
  } = b;
  await ready();
  const u = await current();
  const uid = u?.id || 0;
  const admin = u?.role === "admin";
  const cfg = await prefs();
  const c = { ...rewards };
  for (const key of Object.keys(c) as (keyof typeof rewards)[])
    if (cfg[key]) c[key] = Number(cfg[key]);
  const blocked = sql`not exists (select 1 from links l where kind='block' and ((l.user=${uid} and l.target=u.id) or (l.target=${uid} and l.user=u.id)))`;
  const check = async (target: number) => {
    if (!target || target === uid) fail("Invalid target.");
    if (
      !(
        await db.execute(
          sql`select id from users u where id=${target} and not banned and ${blocked}`,
        )
      ).rows.length
    )
      fail("Account unavailable.");
  };
  if (
    [
      "register",
      "login",
      "logout",
      "forgot",
      "reset",
      "verify",
      "send",
      "change",
      "delete",
      "revoke",
    ].includes(a)
  ) {
    await limit("authip:" + ip, 25);
    const person = await auth(a, name, b.email, b.pass, v, u);
    if (a === "login" && person)
      await award(person.id, "daily", new Date().toISOString().slice(0, 10), c);
    return {};
  }
  if (
    a === "browse" &&
    flag &&
    process.env.ANIMEINDO_URL &&
    /^[a-zA-Z0-9 -]{2,60}$/.test(v) &&
    !page
  ) {
    const path = "search?q=" + encodeURIComponent(v.toLowerCase());
    await limit("remote-search:" + ip, 10);
    await db.insert(jobs).values({ path }).onConflictDoNothing();
  }
  if (a === "browse")
    return browse(v.slice(0, 80), k, name, page, id.toUpperCase(), b.email);
  if (a === "detail") {
    const [show] = await picks([id]);
    if (!show) fail("Title not found.");
    const eps = await db
      .select()
      .from(episodes)
      .where(eq(episodes.anime, id))
      .orderBy(episodes.number)
      .limit(2000);
    if (id.startsWith("indo-")) {
      const slug = eps.find((e) => e.number === ep)?.slug;
      if (slug)
        await db
          .insert(jobs)
          .values({ path: "episode/" + slug })
          .onConflictDoNothing();
    }
    return {
      show,
      eps,
      sources: ep ? media(id, ep) : [],
      related: (await browse("", "", "Rating", 0, "", show.genres[0])).items
        .filter((x) => x.id !== id)
        .slice(0, 6),
    };
  }
  if (a === "me") {
    if (!u) return { c };
    const earned = await collection(uid, c, true);
    const { hash, ...me } = u;
    await db.update(users).set({ seen: new Date() }).where(eq(users.id, uid));
    const rows = await db
      .select()
      .from(library)
      .where(eq(library.user, uid))
      .orderBy(desc(library.updated))
      .limit(200);
    return {
      me: { ...me, ...earned },
      c,
      rows,
      shows: await picks([...new Set(rows.map((r) => r.anime))]),
      unread: await db.$count(
        notifications,
        and(eq(notifications.user, uid), eq(notifications.read, false)),
      ),
    };
  }
  if (a === "profile") {
    const [p] = await db
      .select()
      .from(users)
      .where(and(eq(users.name, name), eq(users.banned, false)));
    if (!p) fail("Profile unavailable.");
    const [link] = await db
      .select()
      .from(links)
      .where(and(eq(links.user, uid), eq(links.target, p.id)));
    if (link?.kind === "block") return { blocked: true, id: p.id };
    if (p.id !== uid) {
      await check(p.id);
      if (p.profile.private === "yes") fail("This profile is private.");
    }
    const rows = await db
      .select()
      .from(library)
      .where(
        and(
          eq(library.user, p.id),
          inArray(library.kind, ["favorite", "list"]),
        ),
      )
      .limit(50);
    const visible = (index: string) =>
      p.id === uid || (p.profile.order || "01234").includes(index);
    const profile = { ...p.profile };
    if (!visible("0")) {
      delete profile.bio;
      delete profile.characters;
      delete profile.genres;
    }
    return {
      ...(visible("3") ? await collection(p.id, c) : { items: [], stats: {} }),
      id: p.id,
      name: p.name,
      profile,
      xp: p.xp,
      joined: p.joined,
      online: Date.now() - p.seen.getTime() < 120000,
      following: link?.kind === "follow",
      followers: await db.$count(
        links,
        and(eq(links.target, p.id), eq(links.kind, "follow")),
      ),
      follows: await db.$count(
        links,
        and(eq(links.user, p.id), eq(links.kind, "follow")),
      ),
      comments: await db.$count(
        posts,
        and(eq(posts.user, p.id), eq(posts.removed, false)),
      ),
      favorites: !visible("1")
        ? []
        : await picks(
            rows.filter((r) => r.kind === "favorite").map((r) => r.anime),
          ),
      list: !visible("2")
        ? []
        : await picks(
            rows.filter((r) => r.kind === "list").map((r) => r.anime),
          ),
    };
  }
  if (a === "connections") {
    const [p] = await db.select().from(users).where(eq(users.name, name));
    if (!p || p.banned || (p.profile.private === "yes" && p.id !== uid))
      fail("Account unavailable.");
    if (p.id !== uid) await check(p.id);
    return (
      await db.execute(
        sql`select ${publicFields} from users u join links f on ${k === "Followers" ? sql`u.id=f.user and f.target=${p.id}` : sql`u.id=f.target and f.user=${p.id}`} where f.kind='follow' and not u.banned and ${blocked} and coalesce(u.profile->>'private','')!='yes' order by u.name limit 20 offset ${page * 20}`,
      )
    ).rows;
  }
  if (a === "leaders") {
    const days = k === "Weekly" ? 7 : k === "Monthly" ? 30 : 99999;
    const score =
      name === "Viewers"
        ? sql`(select count(*) from completed_episodes e where e.user=u.id and e.created>now()-${days}*interval '1 day')`
        : name === "Collectors"
          ? sql`(select count(*) from inventory i where i.user=u.id and i.created>now()-${days}*interval '1 day')`
          : name === "Completed"
            ? sql`(select count(*) from (select a.id from anime a join completed_episodes e on a.id=e.anime where e.user=u.id and a.meta->>'status'='Completed' group by a.id having count(*)=(a.meta->>'count')::integer and max(e.created)>now()-${days}*interval '1 day') as finished)`
            : name === "Comments"
              ? sql`(select count(*) from posts where posts.user=u.id and not removed and posts.created>now()-${days}*interval '1 day')`
              : sql`(select coalesce(sum(amount),0) from xp_ledger x where x.user=u.id and x.created>now()-${days}*interval '1 day' ${name === "Helpful" ? sql`and kind='like'` : sql``})`;
    return (
      await db.execute(
        sql`select ${publicFields},${score} score from users u where not banned and coalesce(profile->>'private','')!='yes' and ${blocked} order by score desc,u.id limit 20 offset ${page * 20}`,
      )
    ).rows;
  }
  let guest = 0;
  if (room.startsWith("profile/")) {
    const [p] = await db
      .select()
      .from(users)
      .where(eq(users.name, room.split("/")[1]));
    if (
      !p ||
      p.banned ||
      ((p.profile.private === "yes" ||
        !(p.profile.order || "01234").includes("4")) &&
        uid !== p.id)
    )
      fail("Private guestbook.");
    guest = p.id;
    if (guest !== uid) await check(guest);
  }
  if (a === "posts") {
    const order =
      k === "Oldest"
        ? sql`p.id`
        : k === "Top"
          ? sql`likes desc,p.id desc`
          : k === "Discussed"
            ? sql`replies desc,p.id desc`
            : sql`p.id desc`;
    return (
      await db.execute(
        sql`select ${publicFields},p.id pid,p.body,p.spoiler,p.parent,p.created,p.pin,p.history,(select count(*) from posts r where r.parent=p.id and not removed) replies,(select kind from reactions where post=p.id and "user"=${uid}) mine,(select count(*) from reactions where post=p.id and kind='like') likes,(select json_object_agg(kind,n) from (select kind,count(*) n from reactions where post=p.id group by kind) z) counts from posts p join users u on p.user=u.id where room=${room} and not removed and not banned and ${blocked} and coalesce(parent,0)=${t} order by pin desc,${order} limit 12 offset ${page * 12}`,
      )
    ).rows;
  }
  if (!u) fail("Sign in to continue.");
  await limit("member:" + uid, 100);
  if (a === "save") {
    const p = b.profile || {};
    const profile: Record<string, string> = {};
    for (const key of [
      "bio",
      "display",
      "status",
      "genres",
      "characters",
      "theme",
      "accent",
      "frame",
      "badges",
      "order",
      "private",
      "quiet",
      "motion",
      "title",
      "effect",
      "bannerColor",
    ])
      profile[key] = (p[key] || "").slice(0, key === "bio" ? 500 : 80);
    if (
      !/^(?:-|[0-4]{0,5})$/.test(profile.order) ||
      new Set(profile.order).size !== profile.order.length
    )
      fail("Invalid layout.");
    if (
      profile.title &&
      !(await collection(uid, c)).items.some(
        (x) => x.kind === "Title" && x.name === profile.title && x.owned,
      ) &&
      !titles.some(([s, n]) => s === profile.title && n <= level(u.xp, c).n)
    )
      fail("Title is locked.");
    for (const key of ["accent", "bannerColor"])
      if (profile[key] && !/^#[0-9a-f]{6}$/i.test(profile[key]))
        fail("Invalid color.");
    if (
      !["", "classic", "double", "aurora"].includes(profile.frame) ||
      (profile.frame === "aurora" && level(u.xp, c).n < 10)
    )
      fail("Avatar frame locked.");
    if (profile.badges) {
      const ids = profile.badges.split(",");
      const { items } = await collection(uid, c);
      if (
        ids.length > 3 ||
        ids.some(
          (id) =>
            !items.some(
              (x) => x.owned && x.kind === "Badge" && String(x.id) === id,
            ),
        )
      )
        fail("Badge not owned.");
    }
    profile.avatar =
      p.avatar === u.profile.avatar
        ? p.avatar
        : await photo(p.avatar || "", 160, 160);
    profile.banner =
      p.banner === u.profile.banner
        ? p.banner
        : await photo(p.banner || "", 1000, 280);
    await db.update(users).set({ profile }).where(eq(users.id, uid));
    return {};
  }
  if (a === "library") {
    if (!["list", "favorite", "history"].includes(k)) fail("Invalid library.");
    const n = k === "history" ? ep : 0;
    if (flag)
      await db
        .delete(library)
        .where(
          and(
            eq(library.user, uid),
            eq(library.kind, k),
            id ? eq(library.anime, id) : undefined,
            id ? eq(library.ep, n) : undefined,
          ),
        );
    else {
      if (k === "history" && !media(id, n).length) fail("Stream unavailable.");
      await db
        .insert(library)
        .values({ user: uid, anime: id, kind: k, ep: n, seconds: b.seconds })
        .onConflictDoUpdate({
          target: [library.user, library.anime, library.kind, library.ep],
          set: { updated: new Date(), seconds: b.seconds },
        });
    }
    return {};
  }
  if (a === "notes") {
    if (flag)
      await db
        .update(notifications)
        .set({ read: true })
        .where(eq(notifications.user, uid));
    return db
      .select()
      .from(notifications)
      .where(eq(notifications.user, uid))
      .orderBy(desc(notifications.id))
      .offset(page * 20)
      .limit(20);
  }
  if (a === "link") {
    if (t === uid) fail("Invalid user.");
    await limit("links:" + uid, 25);
    if (
      !flag &&
      k === "follow" &&
      (await db.$count(links, and(eq(links.user, uid), eq(links.target, t))))
    )
      fail("Relationship already exists.");
    if (flag || k === "follow")
      await db
        .delete(links)
        .where(
          and(eq(links.user, uid), eq(links.target, t), eq(links.kind, k)),
        );
    if (!flag) {
      if (k === "follow") await check(t);
      else if (k === "block")
        await db
          .delete(links)
          .where(
            and(
              eq(links.user, t),
              eq(links.target, uid),
              eq(links.kind, "follow"),
            ),
          );
      else fail("Invalid action.");
      await db
        .insert(links)
        .values({ user: uid, target: t, kind: k })
        .onConflictDoUpdate({
          target: [links.user, links.target],
          set: { kind: k },
        });
      if (k === "follow")
        await notify(t, `@${u.name} followed you`, "profile/" + u.name);
    }
    return {};
  }
  if (["post", "edit", "remove", "react", "report", "pin"].includes(a)) {
    const [p] = await db
      .select()
      .from(posts)
      .where(and(eq(posts.id, t), eq(posts.removed, false)));
    if (t && !p) fail("Post unavailable.");
    if (p && p.user !== uid) await check(p.user);
    if (p?.room.startsWith("profile/") && !admin) {
      const [owner] = await db
        .select()
        .from(users)
        .where(eq(users.name, p.room.split("/")[1]));
      if (owner?.id !== uid) {
        if (!owner || owner.profile.private === "yes")
          fail("Private discussion.");
        await check(owner.id);
      }
    }
    if (["post", "edit", "report"].includes(a) && !v.trim())
      fail("Enter a message.");
    if (a === "post") {
      await limit("post:" + uid, 5);
      if (t && p.room !== room) fail("Incorrect discussion.");
      const key = digest(v.trim().toLowerCase());
      await limit("duplicate:" + uid + key, 1, 3600);
      const [row] = await db
        .insert(posts)
        .values({
          user: uid,
          body: v.trim(),
          room,
          spoiler: flag,
          parent: t || null,
        })
        .returning();
      await award(uid, "comment", key, c);
      const recipients = new Set([guest, p?.user]);
      for (const m of v.matchAll(/@(\w{3,22})/g)) {
        if (recipients.size >= 7) break;
        const r = await db.execute(
          sql`select id from users u where name=${m[1]} and ${blocked}`,
        );
        if (r.rows[0]) recipients.add(Number(r.rows[0].id));
      }
      if (room === "community" && !t) {
        const followers = await db
          .select()
          .from(links)
          .where(and(eq(links.kind, "follow"), eq(links.target, uid)))
          .limit(100);
        followers.forEach((f) => recipients.add(f.user));
      }
      for (const r of recipients)
        if (r && r !== uid)
          await notify(
            r,
            `@${u.name} ${p?.user === r ? "replied to you" : r === guest ? "signed your guestbook" : "posted an update"}`,
            room,
          );
      return { id: row.id };
    }
    if (a === "report") {
      await limit("reports:" + uid, 5, 3600);
      const target = p?.user || ep;
      await check(target);
      await db
        .insert(reports)
        .values({ user: uid, target, post: t || null, reason: v });
      return {};
    }
    if (!p) fail("Post unavailable.");
    if (a === "react") {
      if (!["like", "dislike", "🔥", "❤️", "😂"].includes(k))
        fail("Unknown reaction.");
      if (flag)
        await db
          .delete(reactions)
          .where(and(eq(reactions.user, uid), eq(reactions.post, t)));
      else {
        await db
          .insert(reactions)
          .values({ user: uid, post: t, kind: k })
          .onConflictDoUpdate({
            target: [reactions.user, reactions.post],
            set: { kind: k },
          });
        if (k === "like" && p.user !== uid) {
          await award(p.user, "like", uid + ":" + t, c);
          if (
            (await db.$count(
              notifications,
              and(
                eq(notifications.user, p.user),
                eq(notifications.message, `@${u.name} liked your post`),
                eq(notifications.url, p.room),
              ),
            )) === 0
          )
            await notify(p.user, `@${u.name} liked your post`, p.room);
        }
      }
      return {};
    }
    if (a === "edit" && p.user === uid)
      await db
        .update(posts)
        .set({ body: v, history: [...p.history, p.body].slice(-10) })
        .where(eq(posts.id, t));
    else if (a === "remove" && (admin || p.user === uid))
      await db.update(posts).set({ removed: true }).where(eq(posts.id, t));
    else if (a === "pin" && admin)
      await db.update(posts).set({ pin: flag }).where(eq(posts.id, t));
    else fail("Permission denied.");
    if (admin && a !== "edit")
      await db.insert(audit).values({ admin: uid, action: a + " post " + t });
    return {};
  }
  if (!admin) fail("Permission denied.");
  if (a === "admin")
    return {
      cfg,
      artifacts: await db.select().from(artifacts).orderBy(artifacts.id),
      stats: {
        users: await db.$count(users),
        active: await db.$count(users, sql`seen>now()-interval '2 minutes'`),
        anime: await db.$count(anime),
        episodes: await db.$count(episodes),
        comments: await db.$count(posts, ne(posts.room, "community")),
        posts: await db.$count(posts, eq(posts.room, "community")),
        views: await db.$count(library, eq(library.kind, "history")),
        requests24h: await db.$count(calls, sql`at>now()-interval '24 hours'`),
        errors: await db.$count(calls, ne(calls.status, 200)),
        rateLimits: await db.$count(calls, eq(calls.status, 429)),
      },
      users: await db
        .select({
          id: users.id,
          name: users.name,
          banned: users.banned,
          role: users.role,
        })
        .from(users)
        .where(sql`strpos(name,lower(${v}))>0`)
        .limit(60),
      reports: await db
        .select()
        .from(reports)
        .where(eq(reports.closed, false))
        .limit(50),
      jobs: await db
        .select({ path: jobs.path, status: jobs.status, due: jobs.due })
        .from(jobs)
        .limit(30),
      audit: await db.select().from(audit).orderBy(desc(audit.id)).limit(30),
    };
  await db.transaction(async (tx) => {
    if (a === "createItem") {
      const item = z
        .object({
          name: z.string().trim().min(2).max(60),
          description: z.string().min(1).max(150),
          kind: z.enum(["Title", "Badge"]),
          rarity: z.enum(["Common", "Rare", "Legendary"]),
          rule: z.enum([
            "level",
            "episodes",
            "series",
            "likes",
            "posts",
            "list",
            "admin",
          ]),
          threshold: z.coerce.number().int().min(1).max(100000),
        })
        .parse(b.profile);
      await tx.insert(artifacts).values(item);
    } else if (a === "grant") {
      const [item] = await tx
        .select()
        .from(artifacts)
        .where(eq(artifacts.id, ep));
      if (item?.rule !== "admin") fail("Not a manual item.");
      if (flag) {
        await tx
          .delete(inventory)
          .where(and(eq(inventory.user, t), eq(inventory.item, ep)));
        await tx.execute(
          sql`update users set profile=profile-'title' where id=${t} and profile->>'title'=${item.name}`,
        );
      } else {
        const [row] = await tx
          .insert(inventory)
          .values({ user: t, item: ep })
          .onConflictDoNothing()
          .returning();
        if (row)
          await tx.insert(notifications).values({
            user: t,
            message: `${item.kind} granted: ${item.name}`,
            url: "settings",
          });
      }
    } else if (a === "set") {
      if (k in rewards && Object.hasOwn(rewards, k))
        z.coerce
          .number()
          .int()
          .min(k === "base" ? 10 : 0)
          .max(1000)
          .parse(v);
      else if (k === "feature") {
        if (!(await picks([v])).length) fail("Unknown anime ID.");
      } else if (k !== "announcement") fail("Unknown setting.");
      await tx
        .insert(settings)
        .values({ key: k, value: v })
        .onConflictDoUpdate({ target: settings.key, set: { value: v } });
    } else if (a === "close")
      await tx.update(reports).set({ closed: true }).where(eq(reports.id, t));
    else if (a === "sync")
      await tx.update(jobs).set({ due: new Date() }).where(eq(jobs.path, k));
    else if (t !== uid && ["ban", "role"].includes(a)) {
      await tx
        .update(users)
        .set(
          a === "ban" ? { banned: flag } : { role: flag ? "admin" : "member" },
        )
        .where(eq(users.id, t));
      await tx.delete(tokens).where(eq(tokens.user, t));
    } else fail("Invalid operation.");
    await tx.insert(audit).values({
      admin: uid,
      action: [a, k, t, v, flag, ep, b.profile?.name].join(" "),
    });
  });
  return {};
}
export async function POST(req: Request) {
  try {
    return Response.json(await run(req));
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    if (!message.startsWith("Public:") && !(e instanceof z.ZodError))
      console.error("Platform request failed", message.slice(0, 75));
    return Response.json(
      {
        error: message.startsWith("Public:")
          ? message.slice(7)
          : "Invalid request. Check your input and try again.",
      },
      { status: 400 },
    );
  }
}
