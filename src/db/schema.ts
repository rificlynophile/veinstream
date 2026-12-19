import {
  pgTable as table,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  serial,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
const time = () => timestamp({ withTimezone: true }).defaultNow().notNull();
export const anime = table(
  "anime",
  {
    id: text().primaryKey(),
    title: text().notNull(),
    meta: jsonb().$type<Record<string, unknown>>().notNull(),
    updated: time(),
  },
  (t) => [index().on(t.title)],
);
const aid = () =>
  text()
    .notNull()
    .references(() => anime.id, { onDelete: "cascade" });
export const episodes = table(
  "episodes",
  {
    anime: aid(),
    number: integer().notNull(),
    slug: text(),
    title: text(),
    date: text(),
  },
  (t) => [primaryKey({ columns: [t.anime, t.number] })],
);
export const users = table("users", {
  id: serial().primaryKey(),
  name: text().unique().notNull(),
  email: text().unique().notNull(),
  hash: text().notNull(),
  role: text().default("member").notNull(),
  verified: boolean().default(false),
  banned: boolean().default(false),
  joined: time(),
  seen: time(),
  xp: integer().notNull().default(0),
  profile: jsonb().$type<Record<string, string>>().default({}).notNull(),
});
const uid = () =>
  integer()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });
export const tokens = table(
  "tokens",
  {
    digest: text().primaryKey(),
    user: uid(),
    kind: text().notNull(),
    expires: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index().on(t.user)],
);
export const library = table(
  "library",
  {
    user: uid(),
    anime: aid(),
    kind: text().notNull(),
    ep: integer().default(0).notNull(),
    seconds: integer().default(0),
    updated: time(),
  },
  (t) => [primaryKey({ columns: [t.user, t.anime, t.kind, t.ep] })],
);
export const posts = table(
  "posts",
  {
    id: serial().primaryKey(),
    user: uid(),
    room: text().notNull(),
    parent: integer(),
    body: text().notNull(),
    spoiler: boolean().default(false),
    pin: boolean().default(false),
    removed: boolean().default(false),
    created: time(),
    history: jsonb().$type<string[]>().default([]).notNull(),
  },
  (t) => [index().on(t.room, t.created)],
);
export const reactions = table(
  "reactions",
  {
    user: uid(),
    post: integer()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    kind: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.user, t.post] })],
);
export const links = table(
  "links",
  { user: uid(), target: uid(), kind: text().notNull() },
  (t) => [primaryKey({ columns: [t.user, t.target] })],
);
export const notifications = table(
  "notifications",
  {
    id: serial().primaryKey(),
    user: uid(),
    message: text().notNull(),
    url: text().notNull(),
    read: boolean().default(false),
    created: time(),
  },
  (t) => [index().on(t.user, t.created)],
);
export const ledger = table(
  "xp_ledger",
  {
    id: serial().primaryKey(),
    user: uid(),
    kind: text().notNull(),
    event: text().notNull(),
    amount: integer().notNull(),
    created: time(),
  },
  (t) => [uniqueIndex().on(t.user, t.kind, t.event)],
);
export const reports = table("reports", {
  id: serial().primaryKey(),
  user: uid(),
  target: uid(),
  post: integer(),
  reason: text().notNull(),
  closed: boolean().default(false),
  created: time(),
});
export const audit = table("admin_log", {
  id: serial().primaryKey(),
  admin: uid(),
  action: text().notNull(),
  created: time(),
});
export const settings = table("settings", {
  key: text().primaryKey(),
  value: text().notNull(),
});
export const limits = table("limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  expires: time(),
});
export const jobs = table("provider_jobs", {
  path: text().primaryKey(),
  due: time(),
  status: text(),
  failures: integer().notNull().default(0),
  cache: jsonb(),
});
export const calls = table(
  "provider_calls",
  {
    id: serial().primaryKey(),
    path: text().notNull(),
    at: time(),
    status: integer(),
  },
  (t) => [index().on(t.at)],
);
export const artifacts = table("artifacts", {
  id: serial().primaryKey(),
  kind: text().notNull(),
  name: text().notNull().unique(),
  description: text().notNull(),
  rarity: text().notNull(),
  rule: text().notNull(),
  threshold: integer().notNull(),
});
export const inventory = table(
  "inventory",
  {
    user: uid(),
    item: integer()
      .notNull()
      .references(() => artifacts.id, { onDelete: "cascade" }),
    created: time(),
  },
  (t) => [primaryKey({ columns: [t.user, t.item] })],
);
export const completed = table(
  "completed_episodes",
  {
    user: uid(),
    anime: aid(),
    ep: integer().notNull(),
    seconds: integer().notNull(),
    created: time(),
  },
  (t) => [primaryKey({ columns: [t.user, t.anime, t.ep] })],
);
