import {PlanNav} from "./PlanTools"
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  Search,
  Menu,
  X,
  LogOut,
  SunMedium,
  MoonStar,
  Snowflake,
  Mail,
  Settings2,
} from "lucide-react";
import Brand from "./Brand";
import QuickFind from "./QuickFind";

const icons = {
  dashboard: "M3 4h8v9H3zM15 4h6v5h-6zM3 17h8v3H3zM15 13h6v7h-6z",
  games:
    "M7 5h10q3 0 4 5l1 7q0 4-4 1l-3-3H9l-3 3q-4 3-4-1l1-7q1-5 4-5ZM6 10h4M8 8v4m7-1h.4M18 9h.4",
  screenfile: "M2 8l18-5 1 4L3 12zM3 12h18v9H3zM7 7l3 3M13 5l3 3M10 16h4",
  discover: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM19 2v4m-2-2h4",
  tonight: "M3 4h18v12H10l-5 5v-5H3zM7 10l3 3 7-6",
  friends:
    "M5 10V6l3-3 3 3v4l-3 2zM2 21v-4l6-2 6 2v4M15 4l4 2v4l-3 2m1 3 5 2v4",
  passport:
    "M4 3h16v18H4zM8 17h8M8 10a4 4 0 1 0 8 0 4 4 0 1 0-8 0M8 10h8M12 6v8",
  blogs: "M4 3h16v18H4zM8 7h8M8 11h8M8 15h4",
  updates: "M2 12h4l3-8 5 16 3-8h5",
  admin: "M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6",
};
type Section = keyof typeof icons;
export function Mark({ name }: { name: Section }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const links: [Section, string][] = [
  ["dashboard", "Dashboard"],
  ["games", "Games"],
  ["screenfile", "ScreenFile"],
  ["discover", "Discover"],
  ["tonight", "Tonight"],
  ["friends", "Friends"],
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
      <header className="newDock" ref={root}>
        <a className="dockLogo" href="#dashboard">
          <Brand screen={screen} />
        </a>
        <nav className="dockMain" aria-label="Main">
          {links.slice(0, 7).map(link)}
        </nav>
        <div className="dockActions">
          <button
            title="Search libraries (Ctrl / ⌘ K)"
            aria-label="Search libraries"
            onClick={() => {
              menu(false);
              find(true);
            }}
          >
            <Search />
          </button>
          <a href="#inbox" aria-label="Notifications">
            <Mail />
          </a>
          <a
            className="avi"
            href={screen ? "#screenfile/passport" : "#passport"}
            aria-label="My passport"
          >
            {avatar}
          </a>
          <button
            ref={toggle}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="dockMenu"
            onClick={() => menu(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav id="dockMenu" aria-label="More">
            {links.filter(([key]) => key !== "admin" || admin).map(link)}
            <PlanNav close={()=>menu(false)}/>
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
      {search && <QuickFind uid={uid} close={() => find(false)} />}
    </>
  );
}
