import { Access, Invitations } from "./Access";
import { founder } from "./clubConfig";
import PrivateRoom from "./PrivateRoom";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session, User } from "@supabase/supabase-js";
import {
  Eye,
  EyeOff,
  LoaderCircle,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  LockKeyhole,
  Sun,
  Moon,
  LogOut,
  Armchair,
  GalleryVerticalEnd,
  UsersRound,
  Vault,
  ShieldCheck,
} from "lucide-react";
import { supabase, configured } from "./supabase";
import "./club19.css";
if ("serviceWorker" in navigator)
  void navigator.serviceWorker.register("/club-worker.js").catch(() => {});
function Mark() {
  return (
    <span className="mark">
      CLUB <em>19</em>
    </span>
  );
}
function Club({ user, route }: { user: User; route: string }) {
  const name = String(
    user.user_metadata.display_name ||
      user.user_metadata.username ||
      user.email?.split("@")[0] ||
      "Member",
  ).slice(0, 50);
  const host = user.id === founder;
  const [light, theme] = useState(
    document.documentElement.dataset.theme === "light",
  );
  const [notice, notify] = useState("");
  const nav = [
    ["lounge", "Lounge", Armchair],
    ["vault", "Vault", Vault],
    ["posters", "Poster Wall", GalleryVerticalEnd],
    ["guests", "Guest List", UsersRound],
  ] as const;
  const active =
    route === "#passport/room"
      ? "vault"
      : nav.find(
          ([id]) => route === "#" + id && (host || id !== "guests"),
        )?.[0] || "lounge";
  return (
    <div className="shell">
      <header className="mast">
        <div className="wrap">
          <a href="#lounge" aria-label="CLUB 19 home">
            <Mark />
          </a>
          <nav>
            {nav.map(([id, label, Icon]) =>
              id === "guests" && !host ? null : (
                <a
                  key={id}
                  href={"#" + id}
                  aria-current={active === id ? "page" : undefined}
                >
                  <Icon size={18} />
                  {label}
                </a>
              ),
            )}
          </nav>
          <div className="tools">
            <button
              aria-label={light ? "Dark mode" : "Light mode"}
              onClick={() => {
                const t = light ? "dark" : "light";
                document.documentElement.dataset.theme = t;
                localStorage.setItem("club19-theme", t);
                theme(!light);
              }}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <span className="avatar" title={name}>
              {name.charAt(0).toUpperCase()}
            </span>
            <button
              title="Sign out"
              aria-label="Sign out"
              onClick={async () => {
                const { error } = await supabase!.auth.signOut({
                  scope: "local",
                });
                if (error)
                  notify("Couldn’t sign out. Check your connection and retry.");
                else location.hash = "lounge";
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap inside">
        {notice && <p role="alert">{notice}</p>}
        {active === "vault" || active === "posters" ? (
          <PrivateRoom
            uid={user.id}
            posters={active === "posters"}
            leave={() => {
              location.hash = "lounge";
            }}
          />
        ) : active === "guests" ? (
          <section className="panel guests">
            <small>FOUNDER ACCESS</small>
            <h1>Guest List</h1>
            <Invitations />
          </section>
        ) : (
          <>
            <section className="hero">
              <div>
                <small>
                  <LockKeyhole size={14} /> MEMBERS ONLY
                </small>
                <h1>
                  <Mark />
                </h1>
                <p>Welcome back, {name}.</p>
                <a className="primary" href="#vault">
                  Open vault <ArrowRight size={18} />
                </a>
              </div>
            </section>
            <div className="sectionTitle">
              <h2>Your spaces</h2>
              <span>
                <ShieldCheck size={17} /> Only visible to you
              </span>
            </div>
            <div className="spaces">
              {nav.slice(1, 3).map(([id, label, Icon], index) => (
                <a className={"space s" + index} key={id} href={"#" + id}>
                  <i />
                  <div>
                    <Icon />
                    <h3>{label}</h3>
                    <p>
                      {index
                        ? "Your personal poster collection"
                        : "Photos, GIFs and videos"}
                    </p>
                  </div>
                  <span>
                    <ArrowUpRight size={20} />
                  </span>
                </a>
              ))}
            </div>
          </>
        )}
      </main>
      <footer className="wrap">
        <span>© {new Date().getFullYear()} CLUB 19. All rights reserved.</span>
        <span>Private membership</span>
      </footer>
    </div>
  );
}
function Secret({
  label,
  value,
  change,
  fresh,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  fresh: boolean;
}) {
  const [visible, reveal] = useState(false);
  const id = React.useId();
  return (
    <div className="secretField">
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          id={id}
          required
          type={visible ? "text" : "password"}
          minLength={fresh ? 8 : undefined}
          autoComplete={fresh ? "new-password" : "current-password"}
          value={value}
          onChange={(e) => change(e.target.value)}
          placeholder={fresh ? "8+ characters" : "Enter password"}
        />
        <button
          type="button"
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => reveal(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}
function App() {
  const [route, setRoute] = useState(location.hash || "#lounge");
  useEffect(() => {
    const change = () => {
      setRoute(location.hash || "#lounge");
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(true),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [mode, setMode] = useState<"login" | "signup" | "reset" | "update">(
      location.hash === "#join" ? "signup" : "login",
    ),
    [displayName, setDisplayName] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem("club19-theme") || "dark";
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") setMode("update");
      setSession(s);
      setLoading(false);
    });
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (active) {
          setSession(data.session);
          if (error) setError(error.message);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError("Could not restore your session. Please sign in again.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signup") {
        const form = new FormData(e.currentTarget as HTMLFormElement);
        const username = String(form.get("username") || "")
            .trim()
            .toLowerCase(),
          age = Number(form.get("age"));
        if (!/^[a-z0-9_]{3,25}$/.test(username))
          throw Error(
            "Use 3–25 letters, digits or underscores for your username.",
          );
        if (!Number.isInteger(age) || age < 18 || age > 120)
          throw Error("You must be 18 or older to join.");
        if (!form.has("privacy"))
          throw Error("Please read and accept the privacy policy.");
        if (password !== confirmation) throw Error("Passwords do not match.");
        if (!displayName.trim()) throw Error("Enter your display name.");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              display_name: displayName.trim(),
              username,
              age_at_signup: age,
              privacy_version: "2026-12-28",
              privacy_accepted_at: new Date().toISOString(),
            },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error)
          throw Error(
            /database error/i.test(error.message)
              ? "Could not register. Check that the founder invited this email."
              : error.message,
          );
        setPassword("");
        setConfirmation("");
        if (!data.session) {
          setNotice(
            "Check your email to confirm your account, then sign in. If you already have an account, use Sign in.",
          );
          setMode("login");
        } else {
          location.hash = "lounge";
        }
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setNotice(
          "If an account exists, a password reset email will arrive shortly.",
        );
      } else if (mode === "update") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setPassword("");
        setMode("login");
        setNotice("Password updated.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        setPassword("");
        setConfirmation("");
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    } catch (e: any) {
      setError(e.message || "Could not complete this request.");
    } finally {
      setBusy(false);
    }
  }
  if (loading && configured)
    return (
      <div className="lockScreen">
        <Mark />
      </div>
    );
  if (configured && !loading && session && mode !== "update")
    return (
      <Access key={session.user.id}>
        <Club user={session.user} route={route} />
      </Access>
    );
  const joining = mode === "signup",
    regular = joining || mode === "login";
  function switchTo(next: typeof mode) {
    if (busy || mode === next) return;
    setMode(next);
    setConfirmation("");
    setPassword("");
    setError("");
    setNotice("");
  }
  const title = !configured
    ? "One last step."
    : mode === "update"
      ? "New password"
      : mode === "reset"
        ? "Reset password"
        : joining
          ? "Join by invitation"
          : "Welcome back";
  return (
    <main className="entry">
      <section className="art">
        <div>
          <small>
            <LockKeyhole size={15} /> MEMBERS ONLY
          </small>
          <h2>
            <Mark />
          </h2>
          <p>Your private media lounge.</p>
        </div>
      </section>
      <section className="auth">
        <div className="passBody">
          <h1>{title}</h1>
          <p>
            {!configured
              ? "Connect your Supabase project."
              : joining
                ? "Use your invited email. For adults 18 and over."
                : mode === "login"
                  ? "Sign in to open your personal vault."
                  : mode === "reset"
                    ? "Enter your email to get a reset link."
                    : "Choose at least eight characters."}
          </p>
          {!configured ? (
            <p>
              Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your
              deployment.
            </p>
          ) : (
            <form onSubmit={submit} aria-busy={busy}>
              {regular && (
                <div className="accessTabs">
                  {(["login", "signup"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      disabled={busy}
                      aria-pressed={mode === k}
                      onClick={() => switchTo(k)}
                    >
                      {k === "login" ? "Sign in" : "Join by invitation"}
                    </button>
                  ))}
                </div>
              )}
              <div key={mode} className="accessFields">
                {joining && (
                  <>
                    <label>
                      What should we call you?
                      <input
                        required
                        name="displayName"
                        maxLength={50}
                        autoComplete="nickname"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Display name"
                      />
                    </label>
                    <div className="accessPair">
                      <label>
                        Username
                        <input
                          required
                          name="username"
                          autoComplete="username"
                          minLength={3}
                          maxLength={25}
                          pattern="[A-Za-z0-9_]{3,25}"
                          title="3–25 letters, numbers or underscores"
                          placeholder="your_handle"
                        />
                      </label>
                      <label>
                        Age
                        <input
                          required
                          name="age"
                          type="number"
                          min={18}
                          max={120}
                          step={1}
                          inputMode="numeric"
                          placeholder="Years"
                        />
                      </label>
                    </div>
                  </>
                )}
                {mode !== "update" && (
                  <label>
                    Email
                    <input
                      name="email"
                      required
                      type="email"
                      autoComplete={joining ? "email" : "username"}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                )}
                {mode !== "reset" && (
                  <div className={joining ? "accessSecrets" : ""}>
                    <Secret
                      label={mode === "update" ? "New password" : "Password"}
                      fresh={mode !== "login"}
                      value={password}
                      change={setPassword}
                    />
                    {joining && (
                      <Secret
                        label="Confirm password"
                        fresh
                        value={confirmation}
                        change={setConfirmation}
                      />
                    )}
                  </div>
                )}
                {joining && (
                  <div className="accessPolicy">
                    {" "}
                    <details>
                      <summary>Read the privacy policy</summary>

                      <p>
                        CLUB 19 stores your display name, handle, age at signup,
                        consent and email with your account. Your host manages
                        approved email addresses. Sign-in and recovery use
                        email.
                      </p>
                      <p>
                        Files and previews are encrypted in your browser.
                        Supabase stores encrypted media and protects account
                        keys. Other members cannot open your files. Anyone with
                        access to your signed-in account can see them, and
                        backend operators with privileged access could recover
                        them.
                      </p>
                      <p>
                        Vercel hosts this app. Your browser keeps a session and
                        theme preference. Sign out on shared devices. Downloads
                        stay on your device. Upload only lawful material you
                        have permission to store. Contact your host to request
                        account deletion.
                      </p>
                    </details>
                    <label>
                      <input required name="privacy" type="checkbox" />I agree
                      to the privacy policy
                    </label>
                  </div>
                )}
              </div>
              {error && (
                <p className="passError" role="alert">
                  {error}
                </p>
              )}
              {notice && <p role="status">{notice}</p>}
              <button type="submit" className="accessSubmit" disabled={busy}>
                {mode === "login"
                  ? "Sign in"
                  : joining
                    ? "Create my account"
                    : mode === "reset"
                      ? "Send reset email"
                      : "Save password"}
                {busy ? (
                  <LoaderCircle className="spin" size={18} />
                ) : (
                  <ArrowRight size={19} />
                )}
              </button>
              {(mode === "login" || mode === "reset") && (
                <button
                  type="button"
                  className="accessReset"
                  disabled={busy}
                  onClick={() => switchTo(mode === "login" ? "reset" : "login")}
                >
                  {mode === "login" ? (
                    "Forgot your password?"
                  ) : (
                    <>
                      <ArrowLeft size={15} />
                      Back to sign in
                    </>
                  )}
                </button>
              )}
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
