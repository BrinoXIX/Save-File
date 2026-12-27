import { useState } from "react";
import { HomeBanner } from "./BannerArt";
import { Badge } from "./Circle";
import { useRows } from "./Archive";
import {
  ContactRound,
  Pencil,
  ArrowUpRight,
  Clapperboard,
  LibraryBig,
  CheckCheck,
  Bookmark,
  Gamepad2,
  Sparkles,
  Radio,
  Star,
  ChevronRight,
} from "lucide-react";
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
  const percent = nums[0] ? Math.round((100 * nums[1]) / nums[0]) : 0;
  const counts = [
    {
      label: specific ? (viewing ? "Films & series" : "Games") : "Total titles",
      Icon: LibraryBig,
    },
    { label: "Completed", Icon: CheckCheck },
    { label: viewing ? "Watchlist" : "Up next", Icon: Bookmark },
  ];
  const average = ratings.length
    ? (
        ratings.reduce((n, x) => n + Number(x.rating), 0) / ratings.length
      ).toFixed(1)
    : null;
  const mine = reviews.rows.filter((x) => x.author === uid);
  return (
    <main className="profileHub" data-section={tab}>
      <HomeBanner>
        <div className="identityStrip">
          {profile.avatar ? (
            <img alt="" src={profile.avatar} />
          ) : (
            <strong>{profile.display_name[0]}</strong>
          )}
          <div className="playerName">
            <div>
              <h1>{profile.display_name}</h1>
              <span>@{profile.username || "member"}</span> <Badge id={uid} />
            </div>
            <div className="hubActions">
              <button onClick={edit} disabled={!ready}>
                <Pencil size={14} />
                Edit profile
              </button>
              <a href="#passport">
                <ContactRound size={16} />
                Player ID
              </a>
              <a href="#screenfile/passport">
                <Clapperboard size={16} />
                Cinema ID
              </a>
            </div>
          </div>
        </div>
        <div
          className="completionDial"
          aria-label={
            busy || error
              ? "Collection progress unavailable"
              : percent +
                "% of " +
                (specific ? tab : "all titles") +
                " completed"
          }
        >
          <svg viewBox="0 0 150 150" aria-hidden="true">
            <circle
              cx="75"
              cy="75"
              r="70"
              strokeWidth="5"
              strokeDasharray="1 5.11"
              opacity=".55"
            />
            <circle cx="75" cy="75" r="59" strokeWidth="7" opacity=".18" />
            <circle
              cx="75"
              cy="75"
              r="59"
              pathLength="100"
              strokeWidth="7"
              strokeDasharray={(busy || error ? 0 : percent) + " 100"}
              strokeLinecap="round"
              transform="rotate(-90 75 75)"
            />
          </svg>
          <div>
            <strong>{busy || error ? "—" : percent + "%"}</strong>
            <span>Finished</span>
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
          <h3>
            Bio{" "}
            <a href="#profile" aria-label="Edit bio">
              <Pencil size={14} />
            </a>
          </h3>
          <p>
            {people.rows.find((x) => x.id === uid)?.bio || (
              <a href="#profile">Add a bio ↗</a>
            )}
          </p>
          <h3>
            Personal ratings{" "}
            {average && (
              <span>
                <Star size={13} fill="currentColor" /> {average}
              </span>
            )}
          </h3>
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
              {
                [
                  <Gamepad2 key="games" size={18} />,
                  <Clapperboard key="film" size={18} />,
                  <Sparkles key="discover" size={18} />,
                  <Radio key="updates" size={18} />,
                ][i]
              }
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
                      {counts.map(({ label, Icon }, i) => (
                        <div key={label}>
                          <Icon size={21} strokeWidth={1.8} />
                          <div>
                            <strong>{busy ? "—" : nums[i]}</strong>
                            <span>{label}</span>
                          </div>
                          <i
                            aria-hidden="true"
                            style={{
                              width:
                                (busy || !nums[0]
                                  ? 0
                                  : (100 * nums[i]) / nums[0]) + "%",
                            }}
                          />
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
                  <div className="activityShelf">
                    {list.slice(0, limit).map((x) => (
                      <a
                        className="historyRow"
                        data-kind={x.kind || "game"}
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
                        <span>
                          {Number(x.rating) > 0 && (
                            <>
                              <Star size={13} fill="currentColor" />
                              {x.rating}
                            </>
                          )}
                        </span>
                        <time>
                          {new Date(x.updated_at).toLocaleDateString(
                            undefined,
                            {
                              month: "short",
                              day: "numeric",
                            },
                          )}
                        </time>
                        <ChevronRight size={16} />
                      </a>
                    ))}
                  </div>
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
