"use client";
import { useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Bell,
  Bookmark,
  Clock3,
  Play,
  Info,
  Star,
  Flame,
  Layers,
  Menu,
  X,
  Shuffle,
  Clapperboard,
  MessagesSquare,
  Radio,
  History,
  Sparkles,
  Film,
  MonitorPlay,
  LogIn,
} from "lucide-react";
import type { Home, Show } from "@/catalog";
import {
  Context,
  api,
  useApp,
  useData,
  Data,
  Wait,
  Avatar,
  Save,
  Row,
  Card,
  Pages,
  Empty,
} from "./ui";
import { days, rewards } from "@/model";
import { Discussion, Leaders, Notifications } from "./Social";
import { Account, Profile, Settings, Admin, Library } from "./Members";
import Player from "./Player";
const links = [
  "Browse Anime",
  "Ongoing",
  "Latest Episodes",
  "Movies",
  "Genres",
  "Trending Now",
];
const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
function Brand() {
  return (
    <a href="#home" className="brand">
      <svg width="41" height="42" viewBox="0 0 44 44" fill="none">
        <defs>
          <linearGradient id="logo" x2="1" y2="1">
            <stop stopColor="#be75ff" />
            <stop offset="1" stopColor="#7029ff" />
          </linearGradient>
        </defs>
        <path
          d="M2 35 18 6Q22 0 26 6L43 38H32L22 17 11 38H1Z"
          fill="url(#logo)"
        />
        <path d="m18 28 11 6-11 6Z" fill="#b375ff" />
      </svg>
      Ani<span>Verse</span>
    </a>
  );
}
function Header({ route, go }: { route: string; go: (v: string) => void }) {
  const { me, login, unread, notice, act } = useApp();
  const [menu, set] = useState("");
  const [q, query] = useState("");
  const [deb, delay] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [history, hist] = useState<string[]>([]);
  const { data } = useData(deb ? "browse" : "", { value: deb });
  useEffect(() => {
    const t = setTimeout(() => delay(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    hist(JSON.parse(localStorage.getItem("av.search") || "[]"));
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") set("");
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName)
      ) {
        e.preventDefault();
        set("search");
        setTimeout(() => input.current?.focus(), 40);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    set("");
    query("");
  }, [route]);
  const toggle = (m: string) => set(m === menu ? "" : m);
  const lookup = (text: string) => {
    if (!text.trim()) return;
    const h = [text, ...history.filter((x) => x !== text)].slice(0, 6);
    hist(h);
    localStorage.setItem("av.search", JSON.stringify(h));
    set("");
    go("search/" + encodeURIComponent(text));
  };
  const items = (names: string[]) =>
    names.map((x) => (
      <a
        className={route === slug(x) ? "current" : ""}
        href={"#" + slug(x)}
        key={x}
        onClick={() => set("")}
      >
        {x}
      </a>
    ));
  return (
    <header>
      {menu && <div className="dismiss" onClick={() => set("")} />}
      <div className="wrap bar">
        <button
          className="mobile icon"
          aria-label="Menu"
          onClick={() => toggle("mobile")}
        >
          <Menu />
        </button>
        <Brand />
        <nav>
          {items(["Home"])}
          <div className="relative">
            <button
              className={links.map(slug).includes(route) ? "current" : ""}
              onClick={() => toggle("browse")}
            >
              Browse <ChevronDown size={15} />
            </button>
            {menu === "browse" && (
              <div className="dropdown">{items(links)}</div>
            )}
          </div>
          {items(["Schedule", "Community", "Leaderboard"])}
        </nav>
        <div className="tools">
          <div className={"search " + (menu === "search" ? "expanded" : "")}>
            <button
              aria-label="Search"
              onClick={() => {
                set("search");
                setTimeout(() => input.current?.focus(), 20);
              }}
            >
              <Search size={20} />
            </button>
            <input
              maxLength={80}
              ref={input}
              placeholder="Search anime..."
              value={q}
              onFocus={() => set("search")}
              onChange={(e) => query(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") lookup(q);
              }}
            />
            {menu === "search" ? (
              <button
                onClick={() => {
                  query("");
                  set("");
                }}
              >
                <X size={16} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
            {menu === "search" && (
              <div className="dropdown results">
                {q ? (
                  <>
                    {data?.items.slice(0, 5).map((a: Show) => (
                      <a
                        key={a.id}
                        href={"#anime/" + a.id}
                        onClick={() => set("")}
                      >
                        <img src={a.poster || undefined} alt="" />
                        {a.title}
                      </a>
                    ))}
                    <button onClick={() => lookup(q)}>Search for “{q}”</button>
                  </>
                ) : (
                  <>
                    <small>
                      {history.length
                        ? "Recent searches"
                        : "Search by title or press Enter"}
                    </small>
                    {history.map((x) => (
                      <button key={x} onClick={() => lookup(x)}>
                        {x}
                      </button>
                    ))}
                    {history.length > 0 && (
                      <button
                        onClick={() => {
                          hist([]);
                          localStorage.removeItem("av.search");
                        }}
                      >
                        Clear history
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          <button
            className="icon listIcon"
            aria-label="My List"
            title="My List"
            onClick={() => (me ? go("my-list") : login())}
          >
            <Bookmark size={22} />
          </button>
          <button
            className="icon relative"
            aria-label="Notifications"
            title="Notifications"
            onClick={() => (me ? go("notifications") : login())}
          >
            <Bell size={22} />
            {unread > 0 && <i />}
          </button>
          {me ? (
            <button aria-label="Account" onClick={() => toggle("account")}>
              <Avatar u={me} />
            </button>
          ) : (
            <button className="btn primary signin" onClick={login}>
              Sign In
            </button>
          )}
        </div>
        {(menu === "account" || menu === "mobile") && (
          <div className={"dropdown " + menu}>
            {menu === "mobile" &&
              items(["Home", ...links, "Schedule", "Community", "Leaderboard"])}
            {me && (
              <>
                <a onClick={() => set("")} href={"#profile/" + me.name}>
                  @{me.name}
                </a>
                {items([
                  "My List",
                  "Notifications",
                  "Settings",
                  ...(me.role === "admin" ? ["Admin"] : []),
                ])}
                <button
                  onClick={async () => {
                    if (await act("logout")) {
                      set("");
                      go("home");
                      notice("Signed out");
                    }
                  }}
                >
                  Sign out
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
function Hero({ slides }: { slides: Show[] }) {
  const [index, set] = useState(0);
  const a = slides[index];
  const move = (d: number) => set((index + slides.length + d) % slides.length);
  const start = useRef(0);
  return (
    <div
      className="hero"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const diff = start.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 65) move(Math.sign(diff));
      }}
    >
      <div
        className="art"
        key={a.id}
        style={{
          backgroundImage: `url(${a.id === "52299" ? "/spotlight.jpg" : ["40748", "52991", "16498", "38000"].includes(a.id) ? "/" + a.id + ".jpg" : a.poster})`,
        }}
      />
      <div className="shade" />
      <div className="wrap heroInner">
        <div className="copy" key={index}>
          <div className="eyebrow">
            <span>
              <Flame size={17} fill="currentColor" /> Spotlight
            </span>
            <em /> <b>0{index + 1}</b> / 0{slides.length}
          </div>
          <h1 className={a.title.length > 18 ? "long" : ""}>{a.title}</h1>
          <Meta a={a} />
          <div className="chips">
            {a.genres
              .filter((x) => !["Adult Cast", "Award Winning"].includes(x))
              .slice(0, 3)
              .map((g) => (
                <a key={g} href={"#genre/" + encodeURIComponent(g)}>
                  {g}
                </a>
              ))}
          </div>
          <p>{a.description}</p>
          <div className="actions">
            <a className="btn primary" href={"#watch/" + a.id + "/1"}>
              <Play size={20} fill="white" />
              Play Now
            </a>
            <a className="btn ghost" href={"#anime/" + a.id}>
              <Info size={21} />
              More Info
            </a>
            <Save id={a.id} />
          </div>
        </div>
        <div className="controls">
          <div className="dots">
            {slides.map((s, i) => (
              <button
                key={i}
                className={index === i ? "on" : ""}
                onClick={() => set(i)}
                aria-label={s.title}
              />
            ))}
          </div>
          <div className="flex">
            <button aria-label="Previous feature" onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next feature" onClick={() => move(1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
function Meta({ a }: { a: Show }) {
  return (
    <div className="meta">
      {a.score && (
        <b>
          <Star size={18} fill="currentColor" />
          {a.score}
        </b>
      )}
      {a.date && (
        <span>
          <CalendarDays />
          {a.date.slice(0, 4)}
        </span>
      )}
      {a.count > 1 && (
        <span>
          <Layers />
          {a.count} Episodes
        </span>
      )}
      {a.minutes > 0 && (
        <span>
          <Clock3 />
          {a.minutes} min
        </span>
      )}
      <small>{a.type}</small>
    </div>
  );
}
function Schedule({ home }: { home: Home }) {
  const [day, set] = useState(days[new Date().getDay()]);
  const scheduled = home.schedule[day.toLowerCase()];
  const list = home.ongoing.filter((x) => x.day === day.toLowerCase());
  return (
    <section>
      <h2>
        <CalendarDays />
        Weekly Schedule
      </h2>
      <div className="tabs">
        {days.map((d) => (
          <button
            key={d}
            className={day === d ? "selected" : ""}
            onClick={() => set(d)}
          >
            {d}
          </button>
        ))}
      </div>
      {scheduled?.length ? (
        <div className="tabs">
          {scheduled.map((x) => (
            <a key={x} href={"#search/" + encodeURIComponent(x)}>
              {x}
            </a>
          ))}
        </div>
      ) : list.length ? (
        <div className="grid">
          {list.map((a) => (
            <Card key={a.id} a={a} />
          ))}
        </div>
      ) : (
        <Empty>No broadcasts listed for {day}.</Empty>
      )}
    </section>
  );
}
function HomePage({ home: h }: { home: Home }) {
  const { shows, rows } = useApp();
  const watched = shows.filter((s) =>
    rows.some((r) => r.kind === "history" && s.id === r.anime),
  );
  const { data } = useData("browse", {
    name: "Rating",
    email: shows[0]?.genres[0] || "Fantasy",
  });
  return (
    <>
      <Hero slides={h.slides} />
      <div className="wrap home">
        <Row
          items={h.trend}
          title="Trending Now"
          icon={<Flame fill="currentColor" />}
          link="#trending-now"
        />
        {h.announcement && <div className="panel">{h.announcement}</div>}
        <Row
          items={watched}
          title="Continue Watching"
          icon={<History />}
          link="#my-list"
        />
        <Row
          items={h.latest}
          title="Latest Episodes"
          icon={<Clock3 />}
          link="#latest-episodes"
        />
        <Row
          items={h.ongoing}
          title="Ongoing Anime"
          icon={<Radio />}
          link="#ongoing"
        />
        <Row
          items={h.popular}
          title="Popular Anime"
          icon={<MonitorPlay />}
          link="#browse-anime"
        />
        <Row
          items={data?.items || []}
          title={shows.length ? "For You" : "Recommended Anime"}
          icon={<Sparkles />}
        />
        <Row
          items={h.movies}
          title="Anime Movies"
          icon={<Film />}
          link="#movies"
        />
        <section>
          <h2>Explore Genres</h2>
          <div className="tabs">
            {[
              "Action",
              "Adventure",
              "Comedy",
              "Drama",
              "Fantasy",
              "Romance",
              "Sci-Fi",
              "Sports",
            ]
              .filter((g) => h.genres.includes(g))
              .map((g) => (
                <a href={"#genre/" + g} key={g}>
                  {g}
                </a>
              ))}
            <a href="#genres">All Genres →</a>
          </div>
        </section>
        <Schedule home={h} />
        <section>
          <h2>
            <MessagesSquare />
            Community Highlights
          </h2>
          <Discussion room="community" compact />
        </section>
      </div>
    </>
  );
}
function Browse({
  route,
  id,
  home,
}: {
  route: string;
  id: string;
  home: Home;
}) {
  const title = links.find((x) => slug(x) === route) || "Browse Anime";
  const [page, set] = useState(0);
  const [genre, g] = useState(route === "genre" ? id : "");
  const [sort, s] = useState("");
  const [filter, f] = useState(title);
  const [letter, l] = useState("");
  const [q, query] = useState(route === "search" ? id : "");
  const [v, deb] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => deb(q), 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, error } = useData("browse", {
    flag: route === "search" && v === id,
    value: v,
    kind: filter,
    email: genre,
    name: sort,
    id: letter.toLowerCase(),
    page,
  });
  if (route === "genres")
    return (
      <>
        <h1>Genres</h1>
        <div className="tabs">
          {home.genres.map((x) => (
            <a key={x} href={"#genre/" + encodeURIComponent(x)}>
              {x}
            </a>
          ))}
        </div>
      </>
    );
  if (route === "trending-now")
    return (
      <>
        <h1>{title}</h1>
        <div className="grid">
          {home.trend.map((x) => (
            <Card key={x.id} a={x} />
          ))}
        </div>
        <p>Trending snapshot from Kitsu, grouped by franchise.</p>
      </>
    );
  return (
    <>
      <h1>{route === "search" ? "Search" : filter}</h1>
      <div className="tabs" onChange={() => set(0)}>
        <input
          placeholder="Search titles"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select value={filter} onChange={(e) => f(e.target.value)}>
          {[
            "Browse Anime",
            "Ongoing",
            "Completed",
            "Movies",
            "Latest Episodes",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={genre} onChange={(e) => g(e.target.value)}>
          <option value="">All genres</option>
          {home.genres.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => s(e.target.value)}>
          <option value="">Default order</option>
          {["A–Z", "Rating", "Newest"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {data?.items.length > 0 && (
          <button
            onClick={() =>
              (location.hash =
                "anime/" +
                data.items[Math.floor(Math.random() * data.items.length)].id)
            }
          >
            <Shuffle size={18} />
            Random
          </button>
        )}
      </div>
      <div className="alphabet">
        {["", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((x) => (
          <button
            key={x}
            onClick={() => {
              l(x);
              set(0);
            }}
            className={letter === x ? "active" : ""}
          >
            {x || "All"}
          </button>
        ))}
      </div>
      {!data ? (
        <Wait error={error} />
      ) : data.items.length ? (
        <>
          <div className="grid">
            {data.items.map((a: Show) => (
              <Card key={a.id} a={a} latest={filter === "Latest Episodes"} />
            ))}
          </div>
          <Pages
            page={page}
            set={(n) => {
              set(n);
              window.scrollTo(0, 0);
            }}
            more={data.more}
          />
        </>
      ) : (
        <Empty>No titles match these filters.</Empty>
      )}
    </>
  );
}
function Detail({ id, ep }: { id: string; ep: number }) {
  const { data, error } = useData("detail", { id, ep });
  const { me, act } = useApp();
  if (!data) return <Wait error={error} />;
  const a: Show = data.show;
  const eps: Data[] = data.eps.length
    ? data.eps
    : Array.from({ length: a.count }, (_, i) => ({ number: i + 1 }));
  const link = "#watch/" + id + "/";
  return (
    <>
      {ep ? (
        <Player {...{ a, ep, eps, sources: data.sources }} />
      ) : (
        <div className="detail">
          {a.poster && <img src={a.poster} alt={a.title} />}
          <div>
            <small>
              {a.alt} · {a.status}
            </small>
            <h1>{a.title}</h1>
            <Meta a={a} />
            <div className="chips">
              {a.genres.map((x) => (
                <a key={x} href={"#genre/" + x}>
                  {x}
                </a>
              ))}
            </div>
            <p>{a.description}</p>
            <div className="actions">
              {!!eps.length && (
                <a className="btn primary" href={link + eps[0].number}>
                  <Play fill="currentColor" />
                  Watch
                </a>
              )}
              <Save id={id} label />
              <Save id={id} label kind="favorite" />
              {me?.role === "admin" && (
                <button
                  onClick={() => act("set", { kind: "feature", value: id })}
                >
                  Feature on home
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <section>
        <h2>
          <Clapperboard />
          Episodes
        </h2>
        <div className="tabs episodes">
          {eps.length ? (
            eps.map((e) => (
              <a
                key={e.number}
                className={ep === e.number ? "selected" : ""}
                title={e.title}
                href={link + e.number}
              >
                {e.number}
              </a>
            ))
          ) : (
            <p>No episode list available from this catalog source.</p>
          )}
        </div>
      </section>
      <section>
        <h2>Discussion</h2>
        <Discussion room={ep ? "watch/" + id + "/" + ep : "anime/" + id} />
      </section>
      <Row items={data.related} title="Related Anime" />
    </>
  );
}
export default function App({ home }: { home: Home }) {
  const [path, set] = useState("home");
  const [auth, modal] = useState("");
  const [msg, notice] = useState("");
  const [user, update] = useState<Data>({});
  const refresh = async () => {
    try {
      update(await api("me"));
    } catch (e) {
      notice((e as Error).message);
    }
  };
  useEffect(() => {
    const change = () => {
      if (location.hash === "#home" || location.hash === "#my-list") refresh();
      set(location.hash.slice(1) || "home");
      modal("");
      window.scrollTo(0, 0);
    };
    change();
    refresh();
    window.addEventListener("hashchange", change);
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", change);
    };
  }, []);
  useEffect(() => {
    const t = setTimeout(() => notice(""), 3600);
    return () => clearTimeout(t);
  }, [msg]);
  const [route, raw = "", n] = path.split("/");
  let id = "";
  try {
    id = decodeURIComponent(raw);
  } catch {}
  const go = (v: string) => (location.hash = v);
  const login = () => modal("login");
  const act = async (a: string, p: Data = {}) => {
    if (!user.me) {
      login();
      return false;
    }
    try {
      await api(a, p);
      await refresh();
      if (["save", "set", "report"].includes(a))
        notice(a === "report" ? "Report submitted" : "Saved");
      return true;
    } catch (e) {
      notice((e as Error).message);
      return false;
    }
  };
  const gated =
    ["settings", "my-list", "notifications", "admin"].includes(route) &&
    !user.me;
  return (
    <Context.Provider
      value={{
        me: user.me,
        rows: user.rows || [],
        shows: user.shows || [],
        unread: user.unread || 0,
        c: user.c || rewards,
        refresh,
        notice,
        login,
        act,
      }}
    >
      <Header route={route} go={go} />
      <main key={path}>
        {route === "home" ? (
          <HomePage home={home} />
        ) : (
          <div className="wrap page">
            {gated ? (
              <button className="btn primary" onClick={login}>
                <LogIn />
                Sign In
              </button>
            ) : route === "schedule" ? (
              <Schedule home={home} />
            ) : route === "anime" || route === "watch" ? (
              <Detail id={id} ep={route === "watch" ? Number(n) || 1 : 0} />
            ) : route === "community" ? (
              <>
                <h1>Community</h1>
                <Discussion room="community" />
              </>
            ) : route === "leaderboard" ? (
              <Leaders />
            ) : route === "notifications" ? (
              <Notifications />
            ) : route === "profile" ? (
              <Profile name={id} />
            ) : route === "settings" ? (
              <Settings />
            ) : route === "my-list" ? (
              <Library />
            ) : route === "admin" ? (
              <Admin />
            ) : route === "reset" || route === "verify" ? (
              <Account mode={route} token={id} close={() => go("home")} />
            ) : (
              <Browse {...{ home, route, id }} />
            )}
          </div>
        )}
      </main>
      <footer className="wrap">
        <Brand />
        <a href="#browse-anime">Browse Anime</a>
        <a href="#schedule">Schedule</a>
        <a href="#community">Community</a>
        <small>Catalog: AnimeIndo · MyAnimeList snapshot · Kitsu</small>
      </footer>
      {auth && <Account mode={auth} close={() => modal("")} />}
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
