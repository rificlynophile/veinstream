import { db } from "@/db";
import { users, tokens, limits, notifications, ledger } from "@/db/schema";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";
import nodemailer from "nodemailer";
import sharp from "sharp";
import { level, rewards } from "./model";
export type User = typeof users.$inferSelect;
export function fail(message: string): never {
  throw new Error("Public:" + message);
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function limit(key: string, max: number, seconds = 60) {
  const expires = new Date(Date.now() + seconds * 1000);
  const [r] = await db
    .insert(limits)
    .values({ key: digest(key), count: 1, expires })
    .onConflictDoUpdate({
      target: limits.key,
      set: {
        count: sql`case when ${limits.expires}<now() then 1 else ${limits.count}+1 end`,
        expires: sql`case when ${limits.expires}<now() then excluded.expires else ${limits.expires} end`,
      },
    })
    .returning();
  if (r.count > max)
    fail("Too many requests. Please wait before trying again.");
}
async function token(user: number, kind: string, ms: number) {
  const key = randomBytes(32).toString("hex");
  await db
    .insert(tokens)
    .values({
      user,
      kind,
      digest: digest(key),
      expires: new Date(Date.now() + ms),
    });
  return key;
}
export async function current() {
  const key = (await cookies()).get("av_session")?.value;
  if (!key) return;
  const [row] = await db
    .select({ u: users })
    .from(tokens)
    .innerJoin(users, eq(tokens.user, users.id))
    .where(
      and(
        eq(tokens.digest, digest(key)),
        eq(tokens.kind, "session"),
        gt(tokens.expires, new Date()),
        eq(users.banned, false),
      ),
    );
  return row?.u;
}
export async function mail(user: User, kind: string) {
  if (!process.env.SMTP_URL || !process.env.APP_ORIGIN)
    fail("Email delivery is not configured.");
  const key = await token(user.id, kind, 1800000);
  await nodemailer
    .createTransport(process.env.SMTP_URL)
    .sendMail({
      to: user.email,
      from: process.env.MAIL_FROM,
      subject:
        kind === "reset"
          ? "Reset your AniVerse password"
          : "Verify your AniVerse email",
      text: `Open this link within 30 minutes: ${process.env.APP_ORIGIN}/#${kind}/${key}`,
    });
}
const password = (v: string) =>
  hash(z.string().min(10).max(128).parse(v), {
    algorithm: 2,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
export async function auth(
  action: string,
  name: string,
  email: string,
  pass: string,
  value: string,
  user?: User,
) {
  const jar = await cookies();
  if (action === "logout") {
    await db
      .delete(tokens)
      .where(eq(tokens.digest, digest(jar.get("av_session")?.value || "")));
    jar.delete("av_session");
    return;
  }
  if (action === "reset" || action === "verify") {
    const h = action === "reset" ? await password(pass) : null;
    await db.transaction(async (tx) => {
      const [t] = await tx
        .delete(tokens)
        .where(
          and(
            eq(tokens.digest, digest(value)),
            eq(tokens.kind, action),
            gt(tokens.expires, new Date()),
          ),
        )
        .returning();
      if (!t) fail("Invalid or expired link.");
      await tx
        .update(users)
        .set(h ? { hash: h } : { verified: true })
        .where(eq(users.id, t.user));
      if (h) await tx.delete(tokens).where(eq(tokens.user, t.user));
    });
    return;
  }
  if (user && ["change", "delete", "revoke", "send"].includes(action)) {
    if (action === "send") return mail(user, "verify");
    if (!(await verify(user.hash, pass))) fail("Incorrect password.");
    const h = action === "change" ? await password(value) : null;
    await db.transaction(async (tx) => {
      await tx.delete(tokens).where(eq(tokens.user, user.id));
      if (action === "delete")
        await tx.delete(users).where(eq(users.id, user.id));
      if (h)
        await tx.update(users).set({ hash: h }).where(eq(users.id, user.id));
    });
    jar.delete("av_session");
    return;
  }
  email = z.string().email().max(254).parse(email.trim().toLowerCase());
  await limit("auth:" + email, 8, 300);
  let [u] = await db.select().from(users).where(eq(users.email, email));
  if (action === "forgot") {
    if (!process.env.SMTP_URL) fail("Email delivery is not configured.");
    if (u) await mail(u, "reset");
    return;
  }
  if (action === "register") {
    name = z
      .string()
      .regex(/^[a-z0-9_]{3,22}$/)
      .parse(name.toLowerCase());
    [u] = await db
      .insert(users)
      .values({ name, email, hash: await password(pass) })
      .onConflictDoNothing()
      .returning();
    if (!u) fail("Username or email already registered.");
    if (process.env.SMTP_URL) await mail(u, "verify").catch(() => {});
  } else if (
    action !== "login" ||
    !u ||
    u.banned ||
    !(await verify(u.hash, pass))
  )
    fail("Invalid credentials or account unavailable.");
  const ms = 14 * 86400000;
  const key = await token(u.id, "session", ms);
  jar.set("av_session", key, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.LOCAL_HTTP,
    path: "/",
    maxAge: ms / 1000,
  });
  return u;
}
export async function photo(s: string, w: number, h: number) {
  if (!s) return "";
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(s) || s.length > 1500000)
    fail("Please choose a PNG, JPEG or WebP under 1 MB.");
  const img = sharp(Buffer.from(s.split(",")[1], "base64"), {
    limitInputPixels: 16000000,
  });
  if (!["png", "jpeg", "webp"].includes((await img.metadata()).format || ""))
    fail("Unsupported image.");
  return (
    "data:image/webp;base64," +
    (await img.resize(w, h).webp({ quality: 80 }).toBuffer()).toString("base64")
  );
}
export async function notify(user: number, message: string, url: string) {
  const [r] = await db
    .select({ profile: users.profile })
    .from(users)
    .where(eq(users.id, user));
  if (r && r.profile.quiet !== "yes")
    await db.insert(notifications).values({ user, message, url });
}
export async function award(
  user: number,
  kind: "like" | "comment" | "daily" | "achievement" | "episode" | "series",
  event: string,
  c: typeof rewards,
) {
  await db.transaction(async (tx) => {
    const [u] = await tx
      .select()
      .from(users)
      .where(eq(users.id, user))
      .for("update");
    if (!u) return;
    const [r] = await tx
      .select({ sum: sql<number>`coalesce(sum(amount),0)::int` })
      .from(ledger)
      .where(and(eq(ledger.user, user), sql`${ledger.created}>=current_date`));
    const amount = Math.min(c[kind], c.cap - r.sum);
    if (amount <= 0) return;
    const inserted = await tx
      .insert(ledger)
      .values({ user, kind, event, amount })
      .onConflictDoNothing()
      .returning();
    if (!inserted.length) return;
    const xp = u.xp + amount;
    await tx.update(users).set({ xp }).where(eq(users.id, user));
    const n = level(xp, c).n;
    if (n > level(u.xp, c).n)
      await tx
        .insert(notifications)
        .values({
          user,
          message: `Level up! You reached level ${n}.`,
          url: "profile/" + u.name,
        });
  });
}
