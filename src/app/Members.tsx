"use client";
import { useState, useEffect } from "react";
import { X, Shield, Lock, Check, Medal, UserPlus, Trash2 } from "lucide-react";
import {
  api,
  useData,
  useApp,
  Avatar,
  Wait,
  Empty,
  Card,
  Data,
  Row,
} from "./ui";
import { Discussion, Connections } from "./Social";
import { rewards, titles, level, sections, colors } from "@/model";
const labels: Record<string, string> = {
  login: "Sign In",
  register: "Create account",
  forgot: "Request reset link",
  reset: "Reset password",
  verify: "Verify email",
};
export function Account({
  mode,
  close,
  token,
}: {
  mode: string;
  close: () => void;
  token?: string;
}) {
  const [a, set] = useState(mode);
  const [error, err] = useState("");
  const [busy, wait] = useState(false);
  const { refresh, notice } = useApp();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true">
        <button aria-label="Close" className="close" onClick={close}>
          <X />
        </button>
        <h2>{labels[a]}</h2>
        <form
          key={a}
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            try {
              await api(a, {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                value: token,
              });
              await refresh();
              notice(
                a === "forgot"
                  ? "If registered, check your inbox."
                  : a === "reset"
                    ? "Password changed"
                    : a === "verify"
                      ? "Email verified"
                      : "Welcome to AniVerse",
              );
              close();
            } catch (e) {
              err((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          {a === "register" && (
            <label>
              Username
              <input
                autoFocus
                required
                name="name"
                pattern="[A-Za-z0-9_]{3,22}"
                placeholder="3–22 letters, numbers or _"
              />
            </label>
          )}
          {!token && (
            <label>
              Email
              <input required type="email" name="email" autoComplete="email" />
            </label>
          )}
          {!["forgot", "verify"].includes(a) && (
            <label>
              {a === "reset" ? "New password" : "Password"}
              <input
                required
                type="password"
                name="pass"
                autoComplete={
                  a === "login" ? "current-password" : "new-password"
                }
                minLength={a === "login" ? 1 : 10}
                placeholder={a === "login" ? "" : "At least 10 characters"}
              />
            </label>
          )}
          {error && <span className="error">{error}</span>}
          <button className="btn primary" disabled={busy}>
            {busy ? "Please wait…" : labels[a]}
          </button>
          {!token && (
            <>
              <button
                type="button"
                onClick={() => {
                  set(a === "login" ? "register" : "login");
                  err("");
                }}
              >
                {a === "login"
                  ? "New to AniVerse? Create account"
                  : "Back to sign in"}
              </button>
              {a === "login" && (
                <button
                  type="button"
                  className="active"
                  onClick={() => {
                    set("forgot");
                    err("");
                  }}
                >
                  Forgot password?
                </button>
              )}
            </>
          )}
        </form>
      </div>
    </div>
  );
}
export function Library() {
  const { shows, rows, act } = useApp();
  const [kind, set] = useState("list");
  const list = rows.filter((x) => x.kind === kind);
  return (
    <>
      <h1>My List</h1>
      <div className="tabs">
        {["list", "favorite", "history"].map((x, i) => (
          <button
            key={x}
            className={kind === x ? "selected" : ""}
            onClick={() => set(x)}
          >
            {["Watchlist", "Favorites", "Watch History"][i]}
          </button>
        ))}
        {list.length > 0 && kind === "history" && (
          <button
            onClick={() =>
              confirm("Clear playback history?") &&
              act("library", { kind, flag: true })
            }
          >
            Clear history
          </button>
        )}
      </div>
      {!list.length ? (
        <Empty>
          Nothing here yet.{" "}
          <a href="#browse-anime" className="active">
            Browse Anime
          </a>
        </Empty>
      ) : (
        <div className="grid">
          {list.map((x) => {
            const a = shows.find((s) => s.id === x.anime);
            return (
              a && (
                <div key={a.id + x.ep}>
                  <Card a={a} />
                  {!!x.ep && (
                    <a className="active" href={`#watch/${a.id}/${x.ep}`}>
                      Resume EP {x.ep} · {Math.floor(x.seconds / 60)} min
                    </a>
                  )}
                  <div>
                    <button
                      className="muted"
                      onClick={() =>
                        act("library", { kind, flag: true, id: a.id, ep: x.ep })
                      }
                    >
                      <Trash2 size={15} />
                      Remove
                    </button>
                  </div>
                </div>
              )
            );
          })}
        </div>
      )}
    </>
  );
}
function Identity({ u }: { u: Data }) {
  const { c } = useApp();
  const p = u.profile || {};
  const { n, start, next } = level(u.xp, c);
  const accent = p.accent || colors[0];
  const badges: Data[] = (p.badges || "")
    .split(",")
    .map((id: string) =>
      u.items?.find((x: Data) => String(x.id) === id && x.owned),
    )
    .filter(Boolean);
  return (
    <div
      className={
        "profile " +
        (p.effect === "yes" ? "glow" : "") +
        (p.theme === "stars" ? " stars" : "") +
        (p.motion === "yes" ? " reduced" : "") +
        (p.frame === "aurora"
          ? " aurora"
          : p.frame === "double"
            ? " double"
            : "")
      }
      style={{ "--accent": accent } as React.CSSProperties}
    >
      <div
        className="banner"
        style={{
          background: p.banner
            ? `url(${p.banner})`
            : `linear-gradient(130deg,${accent},${p.bannerColor || "#15101f"})`,
        }}
      />
      <div className="identity">
        <Avatar u={u} />
        <div className="spread">
          <h2>{p.display || u.name}</h2>
          <strong style={{ color: accent }}>{p.title}</strong>
        </div>
        <small>
          @{u.name} · ID {u.id} · Joined{" "}
          {new Date(u.joined).toLocaleDateString()} {u.online && " · Online"}
        </small>
        <p>{p.status}</p>
        {!!badges.length && (
          <div className="tabs">
            {badges.map((b) => (
              <span key={b.id} className="check" title={b.description}>
                <Medal color={accent} size={17} />
                {b.name}
              </span>
            ))}
          </div>
        )}
        <div className="spread">
          <b>Level {n}</b>
          <small>
            {u.xp} XP · {next - u.xp} to next level
          </small>
        </div>
        <div className="progress">
          <div
            style={{ width: `${(100 * (u.xp - start)) / (next - start)}%` }}
          />
        </div>
        {u.followers != null && (
          <small>
            {u.followers} followers · {u.follows} following
          </small>
        )}
      </div>
    </div>
  );
}
function About({ p }: { p: Data }) {
  return (
    <div className="panel">
      <h2>About me</h2>
      <p>{p.bio || "No bio yet."}</p>
      {p.genres && <p>Favorite genres · {p.genres}</p>}
      {p.characters && <p>Favorite characters · {p.characters}</p>}
    </div>
  );
}
function Inventory({ xp }: { xp: number }) {
  const { c } = useApp();
  const { n } = level(xp, c);
  return (
    <div className="panel stack">
      <h2>Title inventory</h2>
      {titles.map(([title, min]) => (
        <div className="spread" key={min}>
          <span className="check">
            {min <= n ? <Check className="active" /> : <Lock size={17} />}
            {title}
          </span>
          <small>
            {min > 9 ? "Rare" : "Common"} · Level {min}
          </small>
        </div>
      ))}
    </div>
  );
}
function Badges({ u }: { u: Data }) {
  const items: Data[] = u.items || [];
  return (
    <details className="panel">
      <summary>
        Achievements · {items.filter((a) => a.owned).length} / {items.length}
      </summary>
      <small>
        {u.stats?.episodes} episodes · {u.stats?.series} completed series ·{" "}
        {Math.round(u.stats?.seconds / 60)} minutes completed
      </small>
      {items.map((x) => (
        <div key={x.id} className="spread post">
          <div>
            <b className="check">
              <Medal color={x.owned ? "#ffcc45" : "#888"} />
              {x.name}
            </b>
            <small>
              {x.rarity} {x.kind} · {x.description}
            </small>
          </div>
          <small>
            {x.owned
              ? "Unlocked " + new Date(x.owned).toLocaleDateString()
              : x.rule === "admin"
                ? "Admin grant"
                : Math.min(x.progress, x.threshold) + " / " + x.threshold}
          </small>
        </div>
      ))}
    </details>
  );
}
export function Profile({ name }: { name: string }) {
  const { me, act } = useApp();
  const [rev, set] = useState(0);
  const { data: u, error } = useData("profile", { name }, rev);
  if (!u) return <Wait error={error} />;
  const change = async (kind: string, flag = false) => {
    if (await act("link", { target: u.id, kind, flag })) set(rev + 1);
  };
  if (u.blocked)
    return (
      <button className="pill" onClick={() => change("block", true)}>
        Unblock @{name}
      </button>
    );
  const order = (u.profile.order || "01234").split("");
  return (
    <>
      <Identity u={u} />
      <div className="tabs">
        {me?.id === u.id ? (
          <a href="#settings">Edit profile</a>
        ) : (
          <>
            <button onClick={() => change("follow", u.following)}>
              <UserPlus />
              {u.following ? "Unfollow" : "Follow"}
            </button>
            <button onClick={() => change("block")}>Block</button>
            <button
              onClick={() => {
                const v = prompt("Report reason");
                if (v) act("report", { ep: u.id, value: v });
              }}
            >
              Report
            </button>
          </>
        )}
      </div>
      <Connections key={rev} name={name} />
      {order.map((i: string) =>
        i === "0" ? (
          <About p={u.profile} key={i} />
        ) : i === "1" || i === "2" ? (
          <Row
            key={i}
            title={sections[+i]}
            items={i === "1" ? u.favorites : u.list}
          />
        ) : i === "3" ? (
          <div className="columns" key={i}>
            <Inventory xp={u.xp} />
            <Badges u={u} />
          </div>
        ) : i === "4" ? (
          <section key={i}>
            <h2>Guestbook</h2>
            <Discussion room={"profile/" + u.name} />
          </section>
        ) : null,
      )}
    </>
  );
}
function Upload({
  label,
  onChange,
}: {
  label: string;
  onChange: (s: string) => void;
}) {
  const { notice } = useApp();
  const [src, set] = useState("");
  const [zoom, z] = useState(1);
  const [x, h] = useState(50);
  const [y, v] = useState(50);
  useEffect(() => {
    if (!src) return;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const w = (canvas.width = label === "Avatar" ? 220 : 1000);
      const h = (canvas.height = label === "Avatar" ? 220 : 280);
      const scale = zoom * Math.max(w / image.width, h / image.height);
      canvas
        .getContext("2d")!
        .drawImage(
          image,
          ((w - image.width * scale) * x) / 100,
          ((h - image.height * scale) * y) / 100,
          image.width * scale,
          image.height * scale,
        );
      onChange(canvas.toDataURL("image/webp", 0.85));
    };
    image.src = src;
  }, [src, zoom, x, y]);
  return (
    <div className="stack">
      <label>
        {label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 1048576)
              return notice("Choose an image under 1 MB");
            const r = new FileReader();
            r.onload = () => set(String(r.result));
            r.readAsDataURL(file);
          }}
        />
      </label>
      {src && (
        <>
          <label>
            Zoom
            <input
              type="range"
              min="1"
              max="3"
              step=".05"
              value={zoom}
              onChange={(e) => z(+e.target.value)}
            />
          </label>
          <label>
            Horizontal
            <input
              type="range"
              value={x}
              onChange={(e) => h(+e.target.value)}
            />
          </label>
          <label>
            Vertical
            <input
              type="range"
              value={y}
              onChange={(e) => v(+e.target.value)}
            />
          </label>
        </>
      )}
      <button
        type="button"
        className="muted"
        onClick={() => {
          set("");
          onChange("");
        }}
      >
        Reset {label}
      </button>
    </div>
  );
}
function Presets({ set }: { set: (k: string, v: string) => void }) {
  const apply = (src: string, banner = false) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const w = (canvas.width = banner ? 1000 : 200);
      const h = (canvas.height = banner ? 280 : 200);
      const scale = Math.max(w / img.width, h / img.height);
      canvas
        .getContext("2d")!
        .drawImage(
          img,
          (w - img.width * scale) * 0.72,
          (h - img.height * scale) * 0.4,
          img.width * scale,
          img.height * scale,
        );
      set(banner ? "banner" : "avatar", canvas.toDataURL("image/webp", 0.85));
    };
    img.src = src;
  };
  return (
    <>
      {[false, true].map((b) => (
        <div key={String(b)}>
          <small>{b ? "Banner" : "Avatar"} presets</small>
          <div className="tabs">
            {["spotlight", "40748", "52991", "16498", "38000"].map((x, i) => (
              <button
                key={x}
                aria-label={
                  "Apply " + (b ? "banner" : "avatar") + " " + (i + 1)
                }
                type="button"
                style={{
                  padding: 0,
                  background: `url(/${x}.jpg) 72% center /cover`,
                  width: b ? 84 : 44,
                  height: 44,
                  borderRadius: b ? 8 : 40,
                }}
                onClick={() => apply("/" + x + ".jpg", b)}
              />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
export function Settings() {
  const { me, act, c, notice } = useApp();
  const [p, update] = useState<Data>(me.profile);
  const set = (key: string, v: string) =>
    update((old) => ({ ...old, [key]: v }));
  const order: string = p.order || "01234";
  const [pass, password] = useState("");
  const [value, newPass] = useState("");
  const handle = async (a: string) => {
    if (await act(a, { pass, value })) {
      notice(a === "send" ? "Check your inbox" : "Account updated");
      if (a !== "send") location.hash = "home";
    }
  };
  return (
    <>
      <h1>Account settings</h1>
      <div className="columns">
        <div className="stack">
          <form
            className="stack panel"
            onSubmit={(e) => {
              e.preventDefault();
              act("save", { profile: p });
            }}
          >
            <h2>Customize profile</h2>
            {Object.entries({
              display: "Display name",
              status: "Status",
              genres: "Favorite genres",
              characters: "Favorite characters",
            }).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  maxLength={80}
                  value={p[k] || ""}
                  onChange={(e) => set(k, e.target.value)}
                />
              </label>
            ))}
            <label>
              Bio
              <textarea
                maxLength={500}
                value={p.bio || ""}
                onChange={(e) => set("bio", e.target.value)}
              />
            </label>
            <label>
              Profile title
              <select
                value={p.title || ""}
                onChange={(e) => set("title", e.target.value)}
              >
                <option value="">No title</option>
                {me.items
                  ?.filter((x: Data) => x.owned && x.kind === "Title")
                  .map((x: Data) => (
                    <option key={x.id}>{x.name}</option>
                  ))}
                {titles.map(([s, n]) => (
                  <option key={s} disabled={level(me.xp, c).n < n} value={s}>
                    {s} · Level {n}
                  </option>
                ))}
              </select>
            </label>
            <details>
              <summary>Avatar & banner</summary>
              <Presets set={set} />
              <label>
                Avatar frame
                <select
                  value={p.frame || ""}
                  onChange={(e) => set("frame", e.target.value)}
                >
                  <option value="">Classic</option>
                  <option value="double">Double ring</option>
                  <option value="aurora" disabled={level(me.xp, c).n < 10}>
                    Aurora · Level 10
                  </option>
                </select>
              </label>
              <Upload label="Avatar" onChange={(v) => set("avatar", v)} />
              <Upload label="Banner" onChange={(v) => set("banner", v)} />
            </details>
            <details>
              <summary>Theme & layout</summary>
              <label className="check">
                <input
                  type="checkbox"
                  checked={p.theme === "stars"}
                  onChange={(e) =>
                    set("theme", e.target.checked ? "stars" : "")
                  }
                />
                Starlight banner effect
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={p.motion === "yes"}
                  onChange={(e) => set("motion", e.target.checked ? "yes" : "")}
                />
                Reduce profile motion
              </label>
              <button
                type="button"
                className="pill"
                onClick={() =>
                  update({
                    ...p,
                    theme: "",
                    frame: "",
                    effect: "",
                    accent: "",
                    bannerColor: "",
                    order: "01234",
                  })
                }
              >
                Reset theme and layout
              </button>
              <div className="tabs">
                {colors.map((color) => (
                  <button
                    type="button"
                    key={color}
                    style={{ background: color }}
                    onClick={() => set("accent", color)}
                    aria-label={color}
                  >
                    {color === p.accent ? "✓" : "　"}
                  </button>
                ))}
                <label>
                  Accent
                  <input
                    type="color"
                    value={p.accent || colors[0]}
                    onChange={(e) => set("accent", e.target.value)}
                  />
                </label>
                <label>
                  Gradient
                  <input
                    type="color"
                    value={p.bannerColor || "#15101f"}
                    onChange={(e) => set("bannerColor", e.target.value)}
                  />
                </label>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={p.effect === "yes"}
                  onChange={(e) => set("effect", e.target.checked ? "yes" : "")}
                />
                Border glow
              </label>
              <p>Drag to reorder sections</p>
              {[
                ...order,
                ..."01234".split("").filter((i) => !order.includes(i)),
              ]
                .filter((i) => i !== "-")
                .map((i) => (
                  <div
                    className="pill spread"
                    key={i}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", i)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const k = e.dataTransfer.getData("text/plain");
                      if (order.includes(i) && /^[0-4]$/.test(k) && i !== k)
                        set("order", order.replace(k, "").replace(i, k + i));
                    }}
                  >
                    {sections[+i]}
                    <input
                      aria-label={sections[+i]}
                      type="checkbox"
                      checked={order.includes(i)}
                      onChange={(e) =>
                        set(
                          "order",
                          e.target.checked
                            ? order.replace("-", "") + i
                            : order.replace(i, "") || "-",
                        )
                      }
                    />
                  </div>
                ))}
            </details>
            <label className="check">
              <input
                type="checkbox"
                checked={p.private === "yes"}
                onChange={(e) => set("private", e.target.checked ? "yes" : "")}
              />
              Private profile · hide from rankings
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={p.quiet === "yes"}
                onChange={(e) => set("quiet", e.target.checked ? "yes" : "")}
              />
              Mute social notifications
            </label>
            <details>
              <summary>Badge showcase</summary>
              <small>Choose up to three unlocked badges.</small>
              {me.items
                ?.filter((x: Data) => x.kind === "Badge")
                .map((x: Data) => {
                  const ids = (p.badges || "").split(",").filter(Boolean);
                  const id = String(x.id);
                  return (
                    <label key={id} className="check">
                      <input
                        type="checkbox"
                        disabled={
                          !x.owned || (!ids.includes(id) && ids.length >= 3)
                        }
                        checked={ids.includes(id)}
                        onChange={(e) =>
                          set(
                            "badges",
                            (e.target.checked
                              ? [...ids, id]
                              : ids.filter((v: string) => v !== id)
                            ).join(","),
                          )
                        }
                      />
                      {x.name}
                      {!x.owned && <Lock size={12} />}
                    </label>
                  );
                })}
            </details>
            <button className="btn primary">Save changes</button>
            <button type="button" onClick={() => update(me.profile)}>
              Discard changes
            </button>
          </form>
          <details className="panel">
            <summary>Security & sessions</summary>
            <div className="stack">
              <small>
                {me.email} · {me.verified ? "Verified" : "Not verified"}
              </small>
              {!me.verified && (
                <button onClick={() => handle("send")}>
                  Send verification email
                </button>
              )}
              <input
                placeholder="Current password"
                type="password"
                value={pass}
                onChange={(e) => password(e.target.value)}
              />
              <input
                placeholder="New password (10+ characters)"
                type="password"
                value={value}
                onChange={(e) => newPass(e.target.value)}
              />
              <button className="pill" onClick={() => handle("change")}>
                Change password
              </button>
              <button onClick={() => handle("revoke")}>
                Sign out all sessions
              </button>
              <button
                className="error"
                onClick={() =>
                  confirm("Permanently delete account and posts?") &&
                  handle("delete")
                }
              >
                Delete account
              </button>
            </div>
          </details>
        </div>
        <div className="stack md:sticky md:top-4">
          <Identity u={{ ...me, profile: p }} />
          {order.includes("0") && <About p={p} />}
          <Inventory xp={me.xp} />
          <Badges u={me} />
          <a href={"#profile/" + me.name}>View profile →</a>
        </div>
      </div>
    </>
  );
}
export function Admin() {
  const { me, act } = useApp();
  const [rev, set] = useState(0);
  const [value, query] = useState("");
  const { data: d, error } = useData("admin", { value }, rev);
  const change = async (a: string, p: Data) => {
    if (await act(a, p)) set(rev + 1);
  };
  if (me.role !== "admin") return <Empty>Access denied.</Empty>;
  if (!d) return <Wait error={error} />;
  return (
    <>
      <h1>Administration</h1>
      <div className="stats">
        {Object.entries(d.stats).map(([k, v]) => (
          <div className="panel" key={k}>
            <small>{k}</small>
            <b>{String(v)}</b>
          </div>
        ))}
      </div>
      <details className="panel" open>
        <summary>Members</summary>
        <form
          className="flex"
          onSubmit={(e) => {
            e.preventDefault();
            query(String(new FormData(e.currentTarget).get("name")));
          }}
        >
          <input name="name" placeholder="Username" defaultValue={value} />
          <button>Find</button>
        </form>
        {d.users.map((u: Data) => (
          <div key={u.id} className="spread post">
            <a href={"#profile/" + u.name}>
              #{u.id} @{u.name}
            </a>
            {me.id !== u.id && (
              <>
                <button
                  onClick={() =>
                    change("ban", { target: u.id, flag: !u.banned })
                  }
                >
                  {u.banned ? "Restore" : "Suspend"}
                </button>
                <button
                  onClick={() =>
                    confirm("Change access role?") &&
                    change("role", { target: u.id, flag: u.role !== "admin" })
                  }
                >
                  <Shield size={16} />
                  {u.role === "admin" ? "Demote" : "Make admin"}
                </button>
              </>
            )}
          </div>
        ))}
      </details>
      <details className="panel">
        <summary>Reports ({d.reports.length})</summary>
        {d.reports.map((r: Data) => (
          <div key={r.id} className="post spread">
            User #{r.target}: {r.reason}
            {r.post && (
              <button onClick={() => change("remove", { target: r.post })}>
                Remove post #{r.post}
              </button>
            )}
            <button onClick={() => change("close", { target: r.id })}>
              Resolve
            </button>
          </div>
        ))}
      </details>
      <details className="panel">
        <summary>Site & XP settings</summary>
        {Object.entries({ ...rewards, announcement: "", feature: "52299" }).map(
          ([key, v]) => (
            <form
              key={key}
              className="spread post"
              onSubmit={(e) => {
                e.preventDefault();
                change("set", {
                  kind: key,
                  value: String(new FormData(e.currentTarget).get("value")),
                });
              }}
            >
              {key}
              <input name="value" defaultValue={d.cfg[key] ?? v} />
              <button>Save</button>
            </form>
          ),
        )}
      </details>
      <details className="panel">
        <summary>
          AnimeIndo provider · {d.stats.requests24h} / 1,500 requests
        </summary>
        {!d.jobs.length && <p>No live synchronization jobs registered.</p>}
        {d.jobs.map((j: Data) => (
          <div key={j.path} className="spread post">
            {j.path} · {j.status || "Queued"} ·{" "}
            {new Date(j.due).toLocaleString()}
            <button onClick={() => change("sync", { kind: j.path })}>
              Queue sync
            </button>
          </div>
        ))}
      </details>
      <details className="panel">
        <summary>Rewards studio</summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            change("createItem", {
              profile: Object.fromEntries(new FormData(e.currentTarget)),
            });
          }}
        >
          <input required name="name" placeholder="Reward name" />
          <input required name="description" placeholder="Description" />
          <div className="tabs">
            <select name="kind">
              <option>Title</option>
              <option>Badge</option>
            </select>
            <select name="rarity">
              <option>Common</option>
              <option>Rare</option>
              <option>Legendary</option>
            </select>
            <select name="rule">
              {[
                "level",
                "episodes",
                "series",
                "likes",
                "posts",
                "list",
                "admin",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <label>
              Threshold{" "}
              <input
                type="number"
                min="1"
                defaultValue="1"
                required
                name="threshold"
              />
            </label>
            <button className="btn primary">Create reward</button>
          </div>
        </form>
        {d.artifacts.map((x: Data) => (
          <div className="spread post" key={x.id}>
            {x.name} · {x.rule} {x.threshold}
            {x.rule === "admin" && (
              <div className="flex">
                {[false, true].map((flag) => (
                  <button
                    key={String(flag)}
                    onClick={() => {
                      const target = Number(prompt("Member ID"));
                      if (target) change("grant", { target, ep: x.id, flag });
                    }}
                  >
                    {flag ? "Revoke" : "Grant"}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </details>
      <details className="panel">
        <summary>Audit history</summary>
        {d.audit.map((r: Data) => (
          <p key={r.id}>
            {new Date(r.created).toLocaleString()} · #{r.admin} · {r.action}
          </p>
        ))}
      </details>
    </>
  );
}
