import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import sharp from "sharp";
const origin = process.env.TEST_ORIGIN || "http://localhost:3000";
function client() {
  const name = "test_" + randomBytes(6).toString("hex");
  const pass = randomBytes(20).toString("hex");
  const email = name + "@example.invalid";
  let cookie = "";
  async function call(action, data = {}) {
    const r = await fetch(origin + "/api/platform", {
      method: "POST",
      headers: { "content-type": "application/json", origin, cookie },
      body: JSON.stringify({ action, ...data }),
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const d = await r.json();
    if (!r.ok) throw Error(action + ": " + d.error);
    return d;
  }
  return {
    name,
    pass,
    email,
    call,
    register: () => call("register", { name, email, pass }),
    login: () => call("login", { email, pass }),
  };
}
const a = client(),
  b = client();
try {
  assert.equal(
    (await a.call("browse", { value: "solo leveling" })).items.find(
      (x) => x.id === "52299",
    ).title,
    "Solo Leveling",
  );
  assert.equal((await a.call("detail", { id: "52299" })).eps.length, 12);
  console.log("Catalog OK");
  await a.register();
  await b.register();
  const uid = (await a.call("me")).me.id;
  assert.equal((await a.call("me")).me.xp, 0);
  await a.call("logout");
  assert.ok(!(await a.call("me")).me);
  await a.login();
  assert.equal((await a.call("me")).me.xp, 3);
  console.log("Accounts OK");
  const img =
    "data:image/png;base64," +
    (
      await sharp({
        create: { width: 60, height: 60, channels: 3, background: "red" },
      })
        .png()
        .toBuffer()
    ).toString("base64");
  await a.call("save", {
    profile: {
      avatar: img,
      banner: img,
      accent: "#9922ff",
      title: "Anime Enthusiast",
    },
  });
  assert.ok(
    (await a.call("profile", { name: a.name })).profile.avatar.startsWith(
      "data:image/webp",
    ),
  );
  await a.call("library", { id: "52299", kind: "favorite" });
  assert.equal((await a.call("me")).shows[0].id, "52299");
  console.log("Profile and library OK");
  const post = await a.call("post", {
    value: "Temporary discussion " + a.name,
    flag: true,
  });
  const target = post.id;
  await b.call("post", { value: "Reply to @" + a.name, target });
  await b.call("react", { target, kind: "like" });
  assert.equal((await a.call("me")).me.xp, 10);
  const list = await a.call("posts");
  assert.equal(list.find((x) => x.pid === target).spoiler, true);
  assert.equal((await a.call("posts", { target })).length, 1);
  await a.call("edit", { target, value: "Edited " + a.name });
  await b.call("report", { target, value: "Test report" });
  await b.call("link", { target: uid, kind: "follow" });
  assert.equal((await a.call("profile", { name: a.name })).followers, 1);
  assert.ok((await a.call("notes")).length >= 3);
  assert.ok((await a.call("leaders")).length >= 2);
  await b.call("link", { target: uid, kind: "block" });
  assert.equal(
    (await b.call("posts")).some((x) => x.pid === target),
    false,
  );
  await b.call("link", { target: uid, kind: "block", flag: true });
  console.log("Community, XP, notifications and block visibility OK");
  await a.call("remove", { target });
  await a.call("revoke", { pass: a.pass });
  assert.ok(!(await a.call("me")).me);
  await a.login();
  console.log("Session revocation OK");
} finally {
  for (const person of [a, b]) {
    if (!(await person.call("me")).me) await person.login().catch(() => {});
    if ((await person.call("me")).me)
      await person.call("delete", { pass: person.pass });
  }
}
