import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  Orbit,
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
  Settings,
  Waypoints,
  Play,
} from "lucide-react";
import Brand from "./Brand";
import QuickFind from "./QuickFind";
import { Guide, WebBot } from "./Crew";
const icons = {
  dashboard: Orbit,
  games: Gamepad2,
  screenfile: Clapperboard,
  friends: UsersRound,
  updates: Radio,
  tonight: Dices,
  passport: ContactRound,
  admin: ShieldCheck,
  discover: Waypoints,
  profile: Settings,
};
export function Mark({ name }: { name: keyof typeof icons }) {
  const Icon = icons[name];
  return <Icon size={21} />;
}
const items = [
  ["dashboard", "Home"],
  ["games", "Games"],
  ["screenfile", "ScreenFile"],
  ["friends", "Friends"],
  ["updates", "Updates"],
  ["tonight", "Tonight"],
  ["discover", "Discover"],
  ["passport", "ID card"],
  ["profile", "Profile"],
  ["admin", "Admin"],
] as const;
export default function Dock({
  route,
  avatar,
  uid,
  admin,
  light,
  theme,
  logout,
}: {
  route: string;
  avatar: ReactNode;
  uid: string;
  admin: boolean;
  light: boolean;
  theme: () => void;
  logout: () => void;
}) {
  const [open, menu] = useState(false),
    [search, find] = useState<string | null>(null),
    [swings, enable] = useState(
      () => localStorage.getItem("web-bot") !== "off",
    );
  const [replay, play] = useState(0);
  const root = useRef<HTMLElement>(null),
    screen = route.startsWith("#screenfile");
  const toggle = () => {
    localStorage.setItem("web-bot", swings ? "off" : "on");
    enable(!swings);
    play(0);
  };
  useEffect(() => {
    menu(false);
    find(null);
  }, [route]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") menu(false);
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        menu(false);
        find("");
      }
    };
    const out = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) menu(false);
    };
    document.addEventListener("keydown", keys);
    document.addEventListener("pointerdown", out);
    return () => {
      document.removeEventListener("keydown", keys);
      document.removeEventListener("pointerdown", out);
    };
  }, []);
  const link = ([k, title]: (typeof items)[number]) => {
    const to =
      screen && (k === "passport" || k === "discover") ? "screenfile/" + k : k;
    return (
      <a
        key={k}
        href={"#" + to}
        aria-current={
          route.slice(1).split("?")[0] === to ||
          (["games", "screenfile"].includes(k) &&
            route.startsWith("#" + k + "/") &&
            !route.endsWith("/passport") &&
            !route.endsWith("/discover"))
            ? "page"
            : undefined
        }
        onClick={() => menu(false)}
      >
        <Mark name={k} />
        {title}
      </a>
    );
  };
  return (
    <>
      <header className="bridge" ref={root}>
        <a href="#dashboard">
          <Brand screen={screen} />
        </a>
        <nav aria-label="Primary">{items.slice(0, 5).map(link)}</nav>
        <button aria-label="Search libraries" onClick={() => find("")}>
          <Search />
          <span className="searchHint">Search</span>
        </button>
        <a href="#inbox" aria-label="Notifications">
          <Bell />
        </a>
        <a
          className="badgePic"
          aria-label="ID card"
          href={screen ? "#screenfile/passport" : "#passport"}
        >
          {avatar}
        </a>
        <button
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => menu(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        {open && (
          <div className="switchboard">
            {items.filter(([k]) => admin || k !== "admin").map(link)}
            <button onClick={theme}>
              {light ? <Moon /> : <Sun />}
              {light ? "Dark" : "Light"} mode
            </button>
            <button onClick={toggle} aria-pressed={swings}>
              Swing bot · {swings ? "On" : "Off"}
            </button>
            {swings && !route.startsWith("#passport/") && (
              <button
                className="swingPreview"
                onClick={() => {
                  menu(false);
                  play((n) => n + 1);
                }}
              >
                <Play size={16} />
                Preview swing
              </button>
            )}
            <button onClick={logout}>
              <LogOut />
              Sign out
            </button>
          </div>
        )}
      </header>
      <nav className="lowDock" aria-label="Mobile navigation">
        {items.slice(0, 5).map(link)}
      </nav>
      <Guide
        uid={uid}
        admin={admin}
        route={route}
        light={light}
        theme={theme}
        search={(q) => find(q)}
      />
      {swings && <WebBot replay={replay} />}
      {search !== null && (
        <QuickFind initial={search} uid={uid} close={() => find(null)} />
      )}
    </>
  );
}
