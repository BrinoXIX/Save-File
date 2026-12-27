import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  Orbit,
  Gamepad2,
  Clapperboard,
  Disc3,
  UsersRound,
  BookOpenText,
  Radio,
  MessagesSquare,
  Menu,
  X,
  Search,
  Bell,
  ContactRound,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
  Film,
  Dices,
  Settings,
  Waypoints,
} from "lucide-react";
import Brand from "./Brand";
import QuickFind from "./QuickFind";
import { Guide, WebBot } from "./Crew";
const icons = {
  dashboard: Orbit,
  games: Gamepad2,
  screenfile: Clapperboard,
  music: Disc3,
  posts: MessagesSquare,
  friends: UsersRound,
  blogs: BookOpenText,
  updates: Radio,
  tonight: Dices,
  passport: ContactRound,
  admin: ShieldCheck,
  reels: Film,
  discover: Waypoints,
  profile: Settings,
};
export function Mark({ name }: { name: keyof typeof icons }) {
  const Icon = icons[name];
  return <Icon size={21} />;
}
const items = [
  ["dashboard", "Base"],
  ["games", "Games"],
  ["screenfile", "ScreenFile"],
  ["music", "Music"],
  ["posts", "Posts"],
  ["friends", "Friends"],
  ["blogs", "Blogs"],
  ["updates", "Updates"],
  ["tonight", "Tonight"],
  ["discover", "Discover"],
  ["passport", "Passport"],
  ["profile", "Profile"],
  ["reels", "My reels"],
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
  const root = useRef<HTMLElement>(null),
    screen = route.startsWith("#screenfile");
  const toggle = () => {
    localStorage.setItem("web-bot", swings ? "off" : "on");
    enable(!swings);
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
      k === "reels"
        ? "passport/reels"
        : screen && (k === "passport" || k === "discover")
          ? "screenfile/" + k
          : k;
    return (
      <a
        key={k}
        href={"#" + to}
        aria-current={route.slice(1).split("?")[0] === to ? "page" : undefined}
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
        <nav aria-label="Primary">{items.slice(0, 6).map(link)}</nav>
        <button aria-label="Search libraries" onClick={() => find("")}>
          <Search />
        </button>
        <a href="#inbox" aria-label="Notifications">
          <Bell />
        </a>
        <a
          className="badgePic"
          aria-label="Passport"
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
            {items.slice(0, admin ? 14 : 12).map(link)}
            <button onClick={theme}>
              {light ? <Moon /> : <Sun />}
              {light ? "Dark" : "Light"} mode
            </button>
            <button onClick={toggle}>
              Swing bot · {swings ? "On" : "Off"}
            </button>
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
      {swings && <WebBot />}
      {search !== null && (
        <QuickFind initial={search} uid={uid} close={() => find(null)} />
      )}
    </>
  );
}
