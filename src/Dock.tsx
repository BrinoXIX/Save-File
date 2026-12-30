import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  LayoutDashboard,
  Gamepad2,
  Clapperboard,
  UsersRound,
  Radio,
  Menu,
  X,
  Search,
  Bell,
  ContactRound,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
  Dices,
  Settings2,
  Play,
  Compass,
  ChartNoAxesColumn,
  Folders,
  Plus,
  ChevronDown,
  LockKeyhole,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Brand from "./Brand";
import QuickFind from "./QuickFind";
import { WebBot } from "./Crew";
export const pages = [
  ["dashboard", "Home", LayoutDashboard],
  ["games", "Games", Gamepad2],
  ["screenfile", "ScreenFile", Clapperboard],
  ["lists", "My lists", Folders],
  ["discover", "Discover", Compass],
  ["insights", "Insights", ChartNoAxesColumn],
  ["tonight", "Tonight", Dices],
  ["friends", "Friends", UsersRound],
  ["updates", "Updates", Radio],
  ["passport", "Player ID", ContactRound],
  ["screenfile/passport", "Cinema ID", Clapperboard],
  ["profile", "Profile", Settings2],
  ["admin", "Admin", ShieldCheck],
] as const;
export default function Dock({
  route,
  avatar,
  uid,
  admin,
  light,
  theme,
  logout,
  name,
}: {
  route: string;
  avatar: ReactNode;
  uid: string;
  admin: boolean;
  light: boolean;
  theme: () => void;
  logout: () => void;
  name: string;
}) {
  const [panel, show] = useState(""),
    [search, find] = useState(false),
    [compact, collapse] = useState(
      () => localStorage.getItem("sf-compact") === "true",
    );
  const [swings, enable] = useState(
      () => localStorage.getItem("web-bot") !== "off",
    ),
    [replay, play] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const screen = route.startsWith("#screenfile");
  const key = route.slice(1).split("?")[0],
    page =
      key === "screenfile/discover"
        ? "discover"
        : key === "screenfile/passport"
          ? key
          : key.split("/")[0];
  const title =
    key === "passport/room"
      ? "Private room"
      : pages.find(([k]) => page === k)?.[1] ||
        (
          {
            inbox: "Notifications",
            suggestions: "Suggestions",
            player: "Member",
            passport: "Player ID",
          } as Record<string, string>
        )[page] ||
        "Home";
  function toggle(p: string) {
    show(panel === p ? "" : p);
  }
  useEffect(() => {
    show("");
    find(false);
  }, [route]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width:1041px)");
    const reset = () => show("");
    desktop.addEventListener("change", reset);
    return () => desktop.removeEventListener("change", reset);
  }, []);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") show("");
      if (
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") ||
        (e.key === "/" &&
          !(
            e.target instanceof HTMLElement &&
            e.target.closest("input,textarea,select,[contenteditable]")
          ))
      ) {
        e.preventDefault();
        show("");
        find(true);
      }
    };
    const out = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) show("");
    };
    document.addEventListener("keydown", keys);
    document.addEventListener("pointerdown", out);
    return () => {
      document.removeEventListener("keydown", keys);
      document.removeEventListener("pointerdown", out);
    };
  }, []);
  function link([id, label, Icon]: (typeof pages)[number]) {
    const path = screen && id === "discover" ? "screenfile/discover" : id;
    return (
      <a
        href={"#" + path}
        title={label}
        aria-label={label}
        aria-current={page === id ? "page" : undefined}
        key={id}
        onClick={() => show("")}
      >
        <Icon size={19} />
        <span>{label}</span>
      </a>
    );
  }
  useEffect(() => {
    const sidebar = root.current?.querySelector<HTMLElement>(".side19");
    if (!sidebar || panel !== "mobile") return;
    sidebar.querySelector<HTMLButtonElement>(".mobile19")?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, [panel]);
  const prefs = (
    <>
      <button onClick={theme}>
        {light ? <Moon /> : <Sun />}
        {light ? "Dark" : "Light"} mode
      </button>
      <button
        aria-pressed={swings}
        onClick={() => {
          localStorage.setItem("web-bot", swings ? "off" : "on");
          enable(!swings);
          play(0);
        }}
      >
        <Play />
        Swing bot · {swings ? "On" : "Off"}
      </button>
      {swings && (
        <button
          onClick={() => {
            show("");
            play((n) => n + 1);
          }}
        >
          Preview swing
        </button>
      )}
      <button onClick={logout}>
        <LogOut />
        Sign out
      </button>
    </>
  );
  return (
    <>
      <div className="shell19" ref={root} data-compact={compact}>
        {panel === "mobile" && (
          <button
            className="scrim19"
            aria-label="Close navigation"
            onClick={() => show("")}
          />
        )}
        <aside className="side19" data-open={panel === "mobile"}>
          <div>
            <a
              className="word19"
              aria-label="Home"
              href="#dashboard"
              onClick={() => show("")}
            >
              <Brand screen={screen} />
            </a>
            <button
              title={compact ? "Expand navigation" : "Collapse navigation"}
              className="pin19"
              onClick={() => {
                collapse(!compact);
                localStorage.setItem("sf-compact", String(!compact));
              }}
            >
              {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
            <button
              className="mobile19"
              aria-label="Close menu"
              onClick={() => show("")}
            >
              <X />
            </button>
          </div>
          <nav aria-label="Main menu">
            {pages.slice(0, 4).map(link)}
            <small>Explore</small>
            {pages.slice(4, 9).map(link)}
            <small>Personal</small>
            {pages.slice(9, admin ? 13 : 12).map(link)}
          </nav>
          <div className="foot19">
            <button
              onClick={theme}
              aria-label={light ? "Dark mode" : "Light mode"}
            >
              {light ? <Moon /> : <Sun />}
              <span>{light ? "Dark" : "Light"} mode</span>
            </button>
            <button aria-label="Sign out" title="Sign out" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </aside>
        <header className="top19" inert={panel === "mobile"}>
          <button
            className="mobile19"
            onClick={() => toggle("mobile")}
            aria-label="Menu"
          >
            <Menu />
          </button>
          <a className="mobile19" href="#dashboard">
            <Brand screen={screen} />
          </a>
          <strong>{title}</strong>
          <button
            className="openSearch"
            aria-label="Search libraries"
            onClick={() => {
              show("");
              find(true);
            }}
          >
            <Search />
            <span>Search your library</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            className="ignite"
            aria-expanded={panel === "add"}
            onClick={() => toggle("add")}
            aria-label="Add to library"
          >
            <Plus />
            <span>Add</span>
          </button>
          <a href="#inbox" aria-label="Notifications" className="bell19">
            <Bell />
          </a>
          <button
            className="avatar19"
            aria-expanded={panel === "user"}
            aria-label="Account menu"
            onClick={() => toggle("user")}
          >
            <i>{avatar}</i>
            <ChevronDown size={15} />
          </button>
          {panel === "add" && (
            <div className="pop19" onClick={() => show("")}>
              <a
                href="#games?add"
                onClick={() => {
                  if (route === "#games?add")
                    window.dispatchEvent(new Event("sf-add"));
                }}
              >
                <Gamepad2 />
                Add game
              </a>
              <a
                href="#screenfile?add"
                onClick={() => {
                  if (route === "#screenfile?add")
                    window.dispatchEvent(new Event("sf-add"));
                }}
              >
                <Clapperboard />
                Add movie or series
              </a>
              <a
                href="#lists?new"
                onClick={() => {
                  if (route === "#lists?new")
                    window.dispatchEvent(new Event("sf-add"));
                }}
              >
                <Folders />
                New list
              </a>
            </div>
          )}
          {panel === "user" && (
            <div className="pop19">
              <b>{name}</b>
              {pages.slice(9, admin ? 13 : 12).map(link)}
              <a href="#suggestions" onClick={() => show("")}>
                Suggestions
              </a>
              {admin && (
                <a href="#passport/room">
                  <LockKeyhole />
                  Private room
                </a>
              )}
              {prefs}
            </div>
          )}
        </header>
        <nav
          className="tabbar19"
          inert={panel === "mobile"}
          aria-label="Bottom navigation"
        >
          {[0, 1, 2, 3, 7].map((i) => link(pages[i]))}
        </nav>
      </div>
      {swings && <WebBot replay={replay} />}
      {search && (
        <QuickFind
          pages={pages}
          uid={uid}
          close={() => find(false)}
          admin={admin}
        />
      )}
    </>
  );
}
