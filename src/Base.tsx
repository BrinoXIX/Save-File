import { useState } from "react";
import { HomeBanner } from "./BannerArt";
import { Badge } from "./Circle";
import { useRows } from "./Archive";
import { ContactRound, Pencil, ArrowUpRight } from "lucide-react";
export default function Base({
  uid,
  profile,
  edit,
  ready,
  admin,
}: {
  uid: string;
  profile: { avatar: string; display_name: string; username: string };
  edit: () => void;
  ready: boolean;
  admin: boolean;
}) {
  const [tab, set] = useState("Profile"),
    [limit, more] = useState(8);
  const games = useRows(
    "savefile_games",
    "updated_at",
    "id,updated_at,title:data->>title,poster:data->>poster,status:data->>status,rating:data->>rating",
    uid,
  );
  const films = useRows(
    "screenfile_titles",
    "updated_at",
    "id,updated_at,title,poster,status,rating,kind",
    uid,
  );
  const people = useRows("sf_people", "handle", "id,bio");
  const reviews = useRows(
    "sf_title_reviews",
    "created_at",
    "id,author,source,body,rating,edition",
  );
  const all = [...games.rows, ...films.rows].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );
  const busy = games.loading || films.loading,
    error = games.error || films.error;
  const viewing = tab === "ScreenFile",
    specific = viewing || tab === "Games";
  const list = specific ? (viewing ? films : games).rows : all,
    ratings = list.filter((x) => Number(x.rating) > 0);
  const nums = [
    list.length,
    list.filter((x) => x.status === "completed").length,
    list.filter((x) => ["backlog", "wishlist", "watchlist"].includes(x.status))
      .length,
  ];
  const mine = reviews.rows.filter((x) => x.author === uid);
  return (
    <main className="profileHub">
      <HomeBanner>
        <div className="identityStrip">
          {profile.avatar ? (
            <img alt="" src={profile.avatar} />
          ) : (
            <strong>{profile.display_name[0]}</strong>
          )}
          <div>
            <h1>{profile.display_name}</h1>
            <span>@{profile.username || "member"}</span> <Badge id={uid} />
            <div className="hubActions">
              <button onClick={edit} disabled={!ready}>
                <Pencil size={14} />
                Edit profile
              </button>
              <a href="#passport">
                <ContactRound size={16} />
                Player ID
              </a>
              <a href="#screenfile/passport">Cinema ID</a>
            </div>
          </div>
        </div>
      </HomeBanner>
      <nav className="hubNav">
        {["Profile", "Games", "ScreenFile", "Activity", "Reviews"].map((x) => (
          <button
            key={x}
            aria-pressed={tab === x}
            onClick={() => {
              set(x);
              more(8);
            }}
          >
            {x}
          </button>
        ))}
        <a href="#friends">Friends</a>
        <a href="#tonight">Tonight</a>
        {admin && <a href="#admin">Admin</a>}
      </nav>
      <div className="hubSplit">
        <aside>
          <h3>Bio</h3>
          <p>
            {people.rows.find((x) => x.id === uid)?.bio || (
              <a href="#profile">Add a bio ↗</a>
            )}
          </p>
          <h3>Personal ratings</h3>
          <div className="ratingBars">
            {Array.from({ length: 10 }, (_, i) => {
              const n = ratings.filter(
                (x) => Math.ceil(+x.rating) === i + 1,
              ).length;
              return (
                <span
                  key={i}
                  title={i + 1 + " / 10 · " + n + " titles"}
                  style={{
                    height: (n ? 12 + (n / ratings.length) * 88 : 2) + "%",
                  }}
                />
              );
            })}
          </div>
          <div className="ends">
            <span>1 ★</span>
            <span>{ratings.length} rated</span>
            <span>10 ★</span>
          </div>
          {["games", "screenfile", "discover", "updates"].map((x, i) => (
            <a key={x} className="shortcut" href={"#" + x}>
              {["Game library", "My cinema", "Discover", "Updates"][i]}
              <ArrowUpRight size={15} />
            </a>
          ))}
        </aside>
        <section>
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <>
              {tab === "Reviews" ? (
                <>
                  <h2>My reviews</h2>
                  {reviews.error ||
                    (!mine.length &&
                      !reviews.loading &&
                      "Share a review from a game, film or series page.")}
                  {mine.map((x) => (
                    <article className="myReview" key={x.id}>
                      <strong>
                        {x.edition || x.source} · {x.rating}/5
                      </strong>
                      <p>{x.body}</p>
                    </article>
                  ))}
                </>
              ) : (
                <>
                  {tab !== "Activity" && (
                    <div className="bigStats">
                      {nums.map((x, i) => (
                        <div key={i}>
                          <strong>
                            {busy ? "—" : String(x).padStart(3, "0")}
                          </strong>
                          {
                            [
                              specific
                                ? tab === "Games"
                                  ? "Games"
                                  : "Films & series"
                                : "Total titles",
                              "Completed",
                              viewing ? "Watchlist" : "Up next",
                            ][i]
                          }
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="hubLabel">
                    <h2>{specific ? tab : "Recently updated"}</h2>
                    {specific && (
                      <a href={viewing ? "#screenfile" : "#games"}>
                        Open library ↗
                      </a>
                    )}
                  </div>
                  {!busy && !list.length && (
                    <p>
                      Start with a title in <a href="#games">Games</a> or{" "}
                      <a href="#screenfile">ScreenFile</a>.
                    </p>
                  )}
                  {list.slice(0, limit).map((x) => (
                    <a
                      className="historyRow"
                      key={x.id}
                      href={(x.kind ? "#screenfile/" : "#games/") + x.id}
                    >
                      <img
                        src={x.poster || "/savefile-mark.svg"}
                        alt=""
                        loading="lazy"
                      />
                      <div>
                        <b>{x.title}</b>
                        <small>
                          {x.kind === "tv"
                            ? "Series"
                            : x.kind
                              ? "Movie"
                              : "Game"}{" "}
                          · {x.status === "hold" ? "On hold" : x.status}
                        </small>
                      </div>
                      <span>{Number(x.rating) > 0 ? "★ " + x.rating : ""}</span>
                      <time>
                        {new Date(x.updated_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </time>
                    </a>
                  ))}
                  {limit < list.length && (
                    <button onClick={() => more(limit + 12)}>Show more</button>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
