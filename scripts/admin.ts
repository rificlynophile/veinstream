import "dotenv/config";
import { db, pool } from "@/db";
import { users, tokens, audit } from "@/db/schema";
import { eq } from "drizzle-orm";
const name = process.argv[2];
if (!name) throw Error("Enter a registered username");
db.transaction(async (tx) => {
  const [user] = await tx
    .update(users)
    .set({ role: "admin" })
    .where(eq(users.name, name))
    .returning({ id: users.id });
  if (!user) throw Error("Unknown username");
  await tx.delete(tokens).where(eq(tokens.user, user.id));
  await tx
    .insert(audit)
    .values({ admin: user.id, action: "Operator promoted " + name });
  console.log("Admin provisioned. Sign in again.");
}).finally(() => pool.end());
