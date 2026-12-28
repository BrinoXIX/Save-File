import { useState, useEffect, type ReactNode } from "react";
import { supabase } from "./supabase";
const db = supabase!;
export function Access({ children }: { children: ReactNode }) {
  const [state, set] = useState("loading"),
    [n, retry] = useState(0);
  useEffect(() => {
    let alive = true,
      version = 0;
    async function check() {
      const seq = ++version;
      const { data, error } = await db.rpc("sf_access");
      if (alive && seq === version)
        set(error ? "offline" : data === true ? "active" : "locked");
    }
    const visible = () => {
      if (!document.hidden) void check();
    };
    void check();
    const timer = setInterval(visible, 45000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", visible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", visible);
    };
  }, [n]);
  if (state === "active") return <>{children}</>;
  return (
    <main className="lockScreen">
      <section>
        <small>SAVEFILE / PRIVATE</small>
        <h1>
          {state === "loading"
            ? "Checking access…"
            : state === "offline"
              ? "Couldn’t check access"
              : "Invitation needed"}
        </h1>
        {state !== "loading" && (
          <>
            <p>
              {state === "offline"
                ? "Check your connection."
                : "Ask the founder to invite the verified email on your account. Your library is still saved."}
            </p>
            <button onClick={() => retry(n + 1)}>Check again</button>{" "}
            <button onClick={() => db.auth.signOut({ scope: "local" })}>
              Sign out
            </button>
          </>
        )}
      </section>
    </main>
  );
}
export function Invitations() {
  const [email, write] = useState(""),
    [rows, list] = useState<any[]>([]),
    [busy, set] = useState(false),
    [message, msg] = useState("");
  async function load() {
    const { data, error } = await db
      .from("sf_invites")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) msg(error.message);
    else list(data);
  }
  useEffect(() => {
    void load();
  }, []);
  async function change(address: string, remove = false) {
    if (
      busy ||
      (remove &&
        !confirm("Revoke access for " + address + "? Their data stays saved."))
    )
      return;
    set(true);
    const { error } = await (remove
      ? db.from("sf_invites").delete().eq("email", address)
      : db.from("sf_invites").insert({ email: address }));
    msg(
      error
        ? error.code === "23505"
          ? "Already invited."
          : error.message
        : remove
          ? "Access revoked."
          : "Email approved. Copy and send the link below.",
    );
    if (!error) {
      write("");
      await load();
    }
    set(false);
  }
  return (
    <div className="accessList">
      <p>
        Only approved emails can join. Existing members can sign in with their
        original account.
      </p>
      <form
        className="refine"
        onSubmit={(e) => {
          e.preventDefault();
          void change(email.trim().toLowerCase());
        }}
      >
        <input
          type="email"
          autoComplete="off"
          required
          aria-label="Friend’s email"
          placeholder="friend@example.com"
          value={email}
          onChange={(e) => write(e.target.value)}
        />
        <button disabled={busy}>Invite</button>
      </form>
      <p role="status">{message}</p>
      {rows.map((r) => (
        <div className="refine" key={r.email}>
          <b>{r.email}</b>
          <small>{r.member ? "Account linked" : "Awaiting sign-up"}</small>
          <button
            onClick={async () => {
              const link = location.origin + "/#join";
              try {
                await navigator.clipboard.writeText(link);
                msg("Copied. Only invited addresses can use this link.");
              } catch {
                msg(link);
              }
            }}
          >
            Copy invite link
          </button>
          <button disabled={busy} onClick={() => change(r.email, true)}>
            Revoke
          </button>
        </div>
      ))}
    </div>
  );
}
