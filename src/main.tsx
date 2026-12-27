import Brand from "./Brand";
import { useLoginArt } from "./LoginArt";
import {Access} from "./Access"
const Dashboard = React.lazy(() => import("./Dashboard"));



import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import {
  Eye,
  EyeOff,
  LoaderCircle,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Ticket,
  Gamepad2,
  Snowflake,
  Film,
} from "lucide-react";
import { supabase, configured } from "./supabase";
import "./screenfile.css";
import "./styles.css";
import "./holiday.css";
import "./studio.css";
import "./club.css";
import "./flight.css";
import "./aurora.css";
import "./edition.css";
import "./atelier.css";
import "./v3.css";
import "./glass.css";
import "./collection.css";
import "./prism.css";
import "./admission.css";
import "./network.css";
import "./signal.css";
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
  const [route, setRoute] = useState(location.hash || "#dashboard");
  useEffect(() => {
    const change = () => {
      setRoute(location.hash || "#dashboard");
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
      location.hash==="#join"?"signup":"login",
    ),
    [displayName, setDisplayName] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem("savefile-theme") || "dark";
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
        if (!Number.isInteger(age) || age < 1 || age > 120)
          throw Error("Enter your age in whole years.");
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
              privacy_version: "2026-12-24",
              privacy_accepted_at: new Date().toISOString(),
            },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw Error(/database error/i.test(error.message)?"Could not register. Check that the founder invited this email.":error.message);
        setPassword("");
        setConfirmation("");
        if (!data.session) {
          setNotice(
            "Check your email to confirm your account, then sign in. If you already have an account, use Sign in.",
          );
          setMode("login");
        } else {
          location.hash = screen ? "screenfile" : "dashboard";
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
  const screen = route.startsWith("#screenfile");
  const art = useLoginArt(
    loading || session ? "" : screen ? "screenfile" : "savefile",
  );
  if (loading && configured) return null;
  if (configured && !loading && session && mode !== "update")
    return (
      <React.Suspense fallback={null}>
        <Access key={session.user.id}><Dashboard user={session.user} route={route}/></Access>
      </React.Suspense>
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
    <main
      data-product={screen ? "cinema" : "arcade"}
      style={art}
      className="admission"
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        e.currentTarget.style.setProperty(
          "--drift",
          (e.clientX / window.innerWidth - 0.5) * -22 + "px",
        );
        e.currentTarget.style.setProperty(
          "--rise",
          (e.clientY / window.innerHeight - 0.5) * -16 + "px",
        );
      }}
    >
      <header className="accessTop">
        <Brand screen={screen} />
        {mode !== "update" && (
          <a href={screen ? "#dashboard" : "#screenfile"}>
            {screen ? <Gamepad2 size={18} /> : <Film size={17} />}
            <span>Switch to </span>
            {screen ? "SaveFile" : "ScreenFile"}
            <ArrowUpRight size={16} />
          </a>
        )}
      </header>
      <div className="accessStage">
        <div className="clubIntro">
          <div className="posters" aria-hidden="true"><i/><i/><i/></div>
          <div className="introText">
          <h2>{screen?'Your watchlist,':'Your private'}<br/>{screen?'your way.':'universe.'}</h2>
          <p>{screen?'Your films and series, in one collection.':'Games, music and cinema for you and your invited friends.'}</p>
          </div>
        </div>
        <section
          className="accessPass"
          data-joining={joining}
          aria-label={
            screen ? "ScreenFile sign in" : "SaveFile member access"
          }
        >
          <div className="passBody">
            <h1>{title}</h1>
            <p>
              {!configured
                ? "Configure Supabase to bring your collection online."
                : joining
                  ? "Use the exact email your host invited."
                  : mode === "login"
                    ? screen
                      ? "Your watchlist is waiting."
                      : "Invitation only. Sign in to continue."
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
                            min={1}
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
                          SaveFile and ScreenFile share an account. We use your
                          email for access and recovery, and store your age at
                          signup and policy acceptance with your account. Age is
                          not displayed on your profile.
                        </p>
                        <p>
                          Published profiles are searchable. Tonight suggestions
                          and votes are visible to the two friends in a poll.
                          Posts, comments and shared profiles are visible to invited members. Music collections are private.
                        </p>
                        <p>
                          Supabase stores account and collection data. Vercel
                          hosts the app. Brevo delivers account email. Game and
                          movie searches use RAWG and TMDB. Music searches go to Apple. Your browser stores
                          session and display preferences.
                        </p>
                        <p>
                          Edit your profile from Dashboard. For account deletion
                          or privacy questions, contact the administrator
                          through Suggestions. Do not include passwords or
                          private files.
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
                    onClick={() =>
                      switchTo(mode === "login" ? "reset" : "login")
                    }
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
      </div>
      <footer className="accessCopyright">
        © {new Date().getFullYear()} SaveFile. All rights reserved.
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
