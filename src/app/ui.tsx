"use client";
import { createContext, useContext, useEffect, useState } from "react";
import {
  Bookmark,
  ChevronRight,
  ChevronLeft,
  Play,
  Star,
  UserRound,
} from "lucide-react";
import type { Show } from "@/catalog";
import { rewards } from "@/model";
export type Data = Record<string, any>;
export async function api(action: string, params: Data = {}) {
  const r = await fetch("/api/platform", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, ...params }),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d;
}
export const Context = createContext({
  me: null as any,
  c: rewards,
  rows: [] as Data[],
  shows: [] as Show[],
  unread: 0,
  refresh: async () => {},
  notice: (v: string) => {},
  login: () => {},
  act: async (action: string, params: Data = {}) => false,
});
export const useApp = () => useContext(Context);
export function useData(action: string, params: Data = {}, rev = 0) {
  const [state, set] = useState<Data>({});
  const key = JSON.stringify([action, params, rev]);
  useEffect(() => {
    let live = true;
    if (action)
      api(action, params)
        .then((data) => {
          if (live) set({ key, data });
        })
        .catch((e) => {
          if (live) set({ key, error: e.message });
        });
    return () => {
      live = false;
    };
  }, [key]);
  return state.key === key ? state : {};
}
export function Wait({ error }: { error?: string }) {
  return error ? (
    <div className="panel">{error}</div>
  ) : (
    <div className="skeleton" />
  );
}
export function Avatar({ u }: { u: Data }) {
  return (
    <span className="avatar">
      {u.avatar || u.profile?.avatar ? (
        <img src={u.avatar || u.profile.avatar} alt="" />
      ) : (
        <UserRound size="55%" />
      )}
    </span>
  );
}
export function Save({
  id,
  kind = "list",
  label = false,
}: {
  id: string;
  kind?: string;
  label?: boolean;
}) {
  const { rows, act } = useApp();
  const saved = rows.some((r) => r.anime === id && r.kind === kind);
  const title = kind === "list" ? "My List" : "Favorites";
  return (
    <button
      className={"btn ghost " + (saved ? "active" : "")}
      aria-label={(saved ? "Remove from " : "Add to ") + title}
      title={(saved ? "Remove from " : "Add to ") + title}
      onClick={() => act("library", { id, kind, flag: saved })}
    >
      <Bookmark size={21} fill={saved ? "currentColor" : "none"} />
      {label && (saved ? "Saved" : title)}
    </button>
  );
}
export function Card({
  a,
  latest = false,
  resume,
}: {
  a: Show;
  latest?: boolean;
  resume?: Data;
}) {
  return (
    <a
      className="card"
      href={resume ? `#watch/${a.id}/${resume.ep}` : "#anime/" + a.id}
    >
      <div className="cover">
        {a.poster ? (
          <img loading="lazy" alt={a.title} src={a.poster} />
        ) : (
          <b>{a.title}</b>
        )}
        {a.score && (
          <small className="score">
            <Star size={13} fill="currentColor" />
            {a.score}
          </small>
        )}
        <span className="hoverPlay">
          <Play fill="white" />
        </span>
        {resume && (
          <small className="ep">
            EP {resume.ep} · {Math.floor(resume.seconds / 60)} min
          </small>
        )}
        {latest && a.count > 0 && <small className="ep">EP {a.count}</small>}
      </div>
      <strong>{a.title}</strong>
      <small>
        {a.type}　·　{a.date?.slice(0, 4) || a.status}
        {a.count > 1 ? "　·　" + a.count + " eps" : ""}
      </small>
    </a>
  );
}
export function Row({
  items,
  title,
  icon,
  link,
}: {
  items: Show[];
  title: string;
  icon?: React.ReactNode;
  link?: string;
}) {
  const { rows } = useApp();
  if (!items.length) return null;
  return (
    <section>
      <div className="rowhead">
        <h2>
          {icon}
          {title}
        </h2>
        {link && (
          <a href={link}>
            View All <ChevronRight size={17} />
          </a>
        )}
      </div>
      <div className="grid rail">
        {items.slice(0, 6).map((a) => (
          <Card
            key={a.id}
            a={a}
            latest={title === "Latest Episodes"}
            resume={
              title === "Continue Watching"
                ? rows.find((r) => r.kind === "history" && r.anime === a.id)
                : undefined
            }
          />
        ))}
      </div>
    </section>
  );
}
export function Pages({
  page,
  set,
  more,
}: {
  page: number;
  set: (n: number) => void;
  more: boolean;
}) {
  return page || more ? (
    <div className="flex center">
      <button disabled={!page} onClick={() => set(page - 1)}>
        <ChevronLeft />
      </button>
      {page + 1}
      <button disabled={!more} onClick={() => set(page + 1)}>
        <ChevronRight />
      </button>
    </div>
  ) : null;
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}
