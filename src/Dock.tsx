import { paths } from "./PlanTools";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Home,
  Gamepad2,
  Clapperboard,
  Compass,
  HeartHandshake,
  UsersRound,
  ContactRound,
  NotebookPen,
  Radio,
  ShieldCheck,
  Search,
  Menu,
  X,
  LogOut,
  SunMedium,
  MoonStar,
  Snowflake,
  Bell,
  Settings2,
  MessageCircle,
  PlusSquare,
} from "lucide-react";
import { Guide } from "./Crew";
import Brand from "./Brand";
import QuickFind from "./QuickFind";
const icons = {
  dashboard: Home,
  games: Gamepad2,
  screenfile: Clapperboard,
  discover: Compass,
  tonight: HeartHandshake,
  friends: UsersRound,
  passport: ContactRound,
  blogs: NotebookPen,
  updates: Radio,
  admin: ShieldCheck,
};
type Section = keyof typeof icons;
export function Mark({ name }: { name: Section }) {
  const Icon = icons[name];
  return <Icon size={22} strokeWidth={1.9} />;
}
const links: [Section, string][] = [
  ["dashboard", "Home"],
  ["games", "Games"],
  ["screenfile", "ScreenFile"],
  ["discover", "Explore"],
  ["friends", "Friends"],
  ["tonight", "Tonight"],
  ["passport", "Passport"],
  ["blogs", "Journal"],
  ["updates", "Updates"],
  ["admin", "Admin"],
];
type Options = {
  route: string;
  avatar: ReactNode;
  uid: string;
  admin: boolean;
  snow: boolean;
  light: boolean;
  theme: () => void;
  weather: () => void;
  logout: () => void;
};
export default function Dock({
  route,
  uid,
  admin,
  avatar,
  snow,
  light,
  theme,
  weather,
  logout,
}: Options) {
  useEffect(() => {
    const media = window.matchMedia(
      "(hover:hover) and (prefers-reduced-motion:no-preference)",
    );
    let frame = 0,
      prev: HTMLElement | null = null;
    const reset = () => {
      prev?.style.removeProperty("--rx");
      prev?.style.removeProperty("--ry");
      prev = null;
    };
    const move = (e: PointerEvent) => {
      if (!media.matches || e.pointerType !== "mouse") return;
      const card =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>(
              ".planCard,.streamCard,.ops .metrics>div,.homeStats section,.dispatch,.roomCard,.nightGrid article,.update-card,.titleSpread,.winterHome",
            )
          : null;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (card !== prev) reset();
        if (!card || !card.isConnected) return;
        prev = card;
        const b = card.getBoundingClientRect(),
          strength = b.width > 500 ? 2.4 : 6;
        card.style.setProperty(
          "--rx",
          (0.5 - (e.clientY - b.top) / b.height) * strength + "deg",
        );
        card.style.setProperty(
          "--ry",
          ((e.clientX - b.left) / b.width - 0.5) * strength + "deg",
        );
      });
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
      reset();
    };
  }, []);
  const [open, menu] = useState(false),
    [search, find] = useState(false);
  const screen = route.startsWith("#screenfile");
  const current =
    route === "#screenfile/passport"
      ? "passport"
      : route === "#screenfile/discover"
        ? "discover"
        : route.slice(1).split(/[/?]/)[0];
  const root = useRef<HTMLElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    menu(false);
    find(false);
  }, [route]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        menu(false);
        toggle.current?.focus();
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        menu(false);
        find(true);
      }
    };
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) menu(false);
    };
    document.addEventListener("keydown", keys);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", keys);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  const link = ([key, label]: [Section, string]) => (
    <a
      key={key}
      aria-current={key === current ? "page" : undefined}
      href={
        screen && (key === "discover" || key === "passport")
          ? "#screenfile/" + key
          : "#" + key
      }
      onClick={() => menu(false)}
    >
      <Mark name={key} />
      {label}
    </a>
  );
  return (
    <>
      <header className="networkTop" ref={root}>
        <a className="networkBrand" href="#dashboard">
          <Brand screen={screen} />
        </a>
        <button
          className="networkSearch"
          aria-label="Search libraries"
          onClick={() => {
            menu(false);
            find(true);
          }}
        >
          <Search size={20} />
          <span>Search games, movies and series</span>
          <kbd>⌘ K</kbd>
        </button>
        <a href="#profile" className="publishLink" aria-label="Share a game">
          <PlusSquare />
          <span>Publish</span>
        </a>
        <a href="#inbox" aria-label="Notifications">
          <Bell />
        </a>
        <a href="#friends" aria-label="Messages">
          <MessageCircle />
        </a>
        <a
          className="networkFace"
          href={screen ? "#screenfile/passport" : "#passport"}
          aria-label="My passport"
        >
          {avatar}
        </a>
        <button
          ref={toggle}
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="networkMenu"
          onClick={() => menu(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        {open && (
          <nav id="networkMenu" aria-label="More">
            {links.filter(([k]) => k !== "admin" || admin).map(link)}
            {paths.slice(0, -1).map(([path, label, Icon]) => (
              <a key={path} href={"#" + path} onClick={() => menu(false)}>
                <Icon />
                {label}
              </a>
            ))}
            <a href="#profile" onClick={() => menu(false)}>
              <Settings2 />
              Profile settings
            </a>
            <button onClick={theme}>
              {light ? <MoonStar /> : <SunMedium />}
              {light ? "Dark" : "Light"} mode
            </button>
            <button aria-pressed={snow} onClick={weather}>
              <Snowflake />
              Snow {snow ? "on" : "off"}
            </button>
            <button onClick={logout}>
              <LogOut />
              Sign out
            </button>
          </nav>
        )}
      </header>
      <nav className="networkSide" aria-label="Main">
        {links.slice(0, 7).map(link)}
        <small>Planner</small>
        {paths.slice(0, -1).map(([path, label, Icon]) => (
          <a
            key={path}
            href={"#" + path}
            aria-current={current === path ? "page" : undefined}
          >
            <Icon size={21} />
            {label}
          </a>
        ))}
        <small>SaveFile</small>
        {links.slice(7, admin ? 10 : 9).map(link)}
        <a href="#profile">
          <Settings2 size={21} />
          Profile settings
        </a>
      </nav>
      <nav className="networkBottom" aria-label="Mobile navigation">
        {links.slice(0, 5).map(link)}
      </nav>
      <Guide uid={uid} admin={admin} route={route} />
      {search && <QuickFind uid={uid} close={() => find(false)} />}
    </>
  );
}
