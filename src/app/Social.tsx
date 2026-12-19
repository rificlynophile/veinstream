"use client";
import { useState } from "react";
import {
  ThumbsUp,
  ThumbsDown,
  Pin,
  MessageCircle,
  Trophy,
  Bell,
} from "lucide-react";
import { Data, useApp, useData, Avatar, Wait, Empty, Pages } from "./ui";
import { level } from "@/model";
export function Person({ p }: { p: Data }) {
  const { c } = useApp();
  return (
    <a href={"#profile/" + p.name}>
      <Avatar u={p} />
      <span>
        {p.display || p.name}{" "}
        <small>
          @{p.name} · Lv. {level(p.xp, c).n}
        </small>
        {p.title && <small className="active"> · {p.title}</small>}
      </span>
    </a>
  );
}
function Text({ value }: { value: string }) {
  return (
    <p>
      {value.split(/(\*\*[^*]+\*\*|@\w+|\*[^*]+\*)/g).map((x, i) =>
        x.startsWith("@") ? (
          <a className="active" href={"#profile/" + x.slice(1)} key={i}>
            {x}
          </a>
        ) : x.startsWith("**") ? (
          <strong key={i}>{x.slice(2, -2)}</strong>
        ) : x.startsWith("*") && x.endsWith("*") && x.length > 1 ? (
          <em key={i}>{x.slice(1, -1)}</em>
        ) : (
          x
        ),
      )}
    </p>
  );
}
function Post({
  p,
  room,
  reload,
  compact,
}: {
  p: Data;
  room: string;
  reload: () => void;
  compact: boolean;
}) {
  const { me, act } = useApp();
  const [open, set] = useState(false);
  const [shown, reveal] = useState(!p.spoiler);
  const [editing, edit] = useState(false);
  const [body, type] = useState(p.body);
  async function change(a: string, value = "", kind = "", flag = false) {
    if (await act(a, { target: p.pid, room, value, kind, flag })) {
      reload();
      edit(false);
    }
  }
  return (
    <article className="post">
      <div className="spread">
        <Person p={p} />
        <small>
          {p.pin && <Pin size={15} />} {new Date(p.created).toLocaleString()}
        </small>
      </div>
      {editing ? (
        <div className="stack">
          <textarea value={body} onChange={(e) => type(e.target.value)} />
          <button className="pill" onClick={() => change("edit", body)}>
            Save edit
          </button>
          <button onClick={() => edit(false)}>Cancel</button>
        </div>
      ) : shown ? (
        <Text value={p.body} />
      ) : (
        <button className="pill center" onClick={() => reveal(true)}>
          Spoiler · Click to reveal
        </button>
      )}
      {p.history.length > 0 && shown && (
        <details>
          <summary>Edited</summary>
          {p.history.map((h: string, i: number) => (
            <p key={i}>{h}</p>
          ))}
        </details>
      )}
      <div className="flex muted">
        {["like", "dislike", "🔥", "❤️", "😂"].map((k) => (
          <button
            key={k}
            aria-label={k}
            className={p.mine === k ? "active" : ""}
            onClick={() => change("react", "", k, p.mine === k)}
          >
            {k === "like" ? (
              <ThumbsUp size={17} />
            ) : k === "dislike" ? (
              <ThumbsDown size={17} />
            ) : (
              k
            )}{" "}
            {p.counts?.[k] || 0}
          </button>
        ))}
        {compact ? (
          <a href="#community">Open discussion</a>
        ) : (
          <>
            <button onClick={() => set(!open)}>
              <MessageCircle size={17} />
              {open ? "Hide replies" : `Reply (${p.replies})`}
            </button>
            {me?.id === p.id ? (
              <button onClick={() => edit(true)}>Edit</button>
            ) : (
              <button
                onClick={() => {
                  const reason = prompt("Reason for reporting");
                  if (reason) change("report", reason);
                }}
              >
                Report
              </button>
            )}
            {(me?.id === p.id || me?.role === "admin") && (
              <button
                onClick={() => confirm("Remove this post?") && change("remove")}
              >
                Delete
              </button>
            )}
            {me?.role === "admin" && (
              <button onClick={() => change("pin", "", "", !p.pin)}>
                {p.pin ? "Unpin" : "Pin"}
              </button>
            )}
          </>
        )}
      </div>
      {open && <Discussion room={room} parent={p.pid} />}
    </article>
  );
}
export function Discussion({
  room,
  parent = 0,
  compact = false,
}: {
  room: string;
  parent?: number;
  compact?: boolean;
}) {
  const { me, act, login } = useApp();
  const [page, set] = useState(0);
  const [rev, bump] = useState(0);
  const [kind, sort] = useState(compact ? "Top" : "Newest");
  const [body, type] = useState("");
  const [spoiler, hide] = useState(false);
  const [busy, wait] = useState(false);
  const { data, error } = useData(
    "posts",
    { room, target: parent, kind, page },
    rev,
  );
  const reload = () => bump((x) => x + 1);
  return (
    <div className={compact ? "" : "narrow"}>
      {!compact && (
        <>
          <div className="spread">
            <h2>
              {parent
                ? "Replies"
                : room === "community"
                  ? "Community feed"
                  : ""}
            </h2>
            <select
              aria-label="Sort comments"
              value={kind}
              onChange={(e) => {
                sort(e.target.value);
                set(0);
              }}
            >
              {["Newest", "Oldest", "Top", "Discussed"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          {me ? (
            <form
              className="panel stack"
              onSubmit={async (e) => {
                e.preventDefault();
                wait(true);
                if (
                  await act("post", {
                    room,
                    target: parent,
                    value: body,
                    flag: spoiler,
                  })
                ) {
                  type("");
                  hide(false);
                  set(0);
                  reload();
                }
                wait(false);
              }}
            >
              <textarea
                required
                maxLength={1800}
                placeholder={
                  parent
                    ? "Write a reply…"
                    : "Share your thoughts or recommend an anime…"
                }
                value={body}
                onChange={(e) => type(e.target.value)}
              />
              <div className="spread">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={spoiler}
                    onChange={(e) => hide(e.target.checked)}
                  />
                  Contains spoilers
                </label>
                <button disabled={busy || !body.trim()} className="btn primary">
                  {parent ? "Reply" : "Post"}
                </button>
              </div>
            </form>
          ) : (
            <button className="btn primary center" onClick={login}>
              Sign in to join the discussion
            </button>
          )}
        </>
      )}
      {!data ? (
        <Wait error={error} />
      ) : !data.length && !parent ? (
        <Empty>
          No posts yet.{" "}
          {compact ? (
            <a className="active" href="#community">
              Start a discussion
            </a>
          ) : (
            "Be the first to post."
          )}
        </Empty>
      ) : (
        data
          .slice(0, compact ? 2 : 12)
          .map((p: Data) => (
            <Post key={p.pid} {...{ p, room, compact, reload }} />
          ))
      )}
      {!compact && <Pages page={page} set={set} more={data?.length === 12} />}
    </div>
  );
}
export function Leaders() {
  const [kind, k] = useState("All time");
  const [name, n] = useState("XP");
  const [page, set] = useState(0);
  const { data, error } = useData("leaders", {
    kind,
    name,
    page,
  });
  return (
    <div className="narrow">
      <h1>Leaderboard</h1>
      <div className="tabs">
        {[
          "XP",
          "Helpful",
          "Comments",
          "Viewers",
          "Collectors",
          "Completed",
        ].map((x) => (
          <button
            key={x}
            className={name === x ? "selected" : ""}
            onClick={() => {
              n(x);
              set(0);
            }}
          >
            {x === "Helpful" ? "Like XP" : x}
          </button>
        ))}
        {
          <select
            value={kind}
            onChange={(e) => {
              k(e.target.value);
              set(0);
            }}
          >
            {["All time", "Weekly", "Monthly"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        }
      </div>
      {!data ? (
        <Wait error={error} />
      ) : data.length ? (
        data.map((p: Data, i: number) => (
          <div className="panel spread" key={p.id}>
            <div className="flex">
              {!page && i === 0 ? (
                <Trophy color="#ffd451" />
              ) : (
                "#" + (page * 20 + i + 1)
              )}
              <Person p={p} />
            </div>
            <b>
              {p.score}{" "}
              {(
                {
                  Comments: "posts",
                  Viewers: "episodes",
                  Collectors: "items",
                  Completed: "series",
                } as Record<string, string>
              )[name] || "XP"}
            </b>
          </div>
        ))
      ) : (
        <Empty>No public rankings yet.</Empty>
      )}
      <Pages page={page} set={set} more={data?.length === 20} />
    </div>
  );
}
export function Notifications() {
  const { act } = useApp();
  const [page, set] = useState(0);
  const [rev, bump] = useState(0);
  const { data, error } = useData("notes", { page }, rev);
  return (
    <div className="narrow">
      <div className="spread">
        <h1>Notifications</h1>
        <button
          className="pill"
          onClick={async () => {
            if (await act("notes", { flag: true })) bump(rev + 1);
          }}
        >
          Mark all as read
        </button>
      </div>
      {!data ? (
        <Wait error={error} />
      ) : data.length ? (
        data.map((p: Data) => (
          <a href={"#" + p.url} key={p.id} className="panel spread">
            <Bell color={p.read ? "#aaa" : "#9755ff"} />
            {p.message}
            <small>{new Date(p.created).toLocaleString()}</small>
          </a>
        ))
      ) : (
        <Empty>No notifications yet.</Empty>
      )}
      <Pages page={page} set={set} more={data?.length === 20} />
    </div>
  );
}

export function Connections({ name }: { name: string }) {
  const [kind, k] = useState("Followers");
  const [page, set] = useState(0);
  const { data, error } = useData("connections", { name, kind, page });
  return (
    <details className="panel">
      <summary>Connections</summary>
      <div className="tabs">
        {["Followers", "Following"].map((x) => (
          <button
            key={x}
            className={x === kind ? "selected" : ""}
            onClick={() => {
              k(x);
              set(0);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {!data ? (
        <Wait error={error} />
      ) : !data.length ? (
        <small>No public connections.</small>
      ) : (
        data.map((p: Data) => (
          <div key={p.id} className="post">
            <Person p={p} />
          </div>
        ))
      )}
      <Pages page={page} set={set} more={data?.length === 20} />
    </details>
  );
}
