import { useEffect, useState } from "react";
import { Flame, ChevronDown, Check, Ticket } from "lucide-react";
import { supabase } from "./supabase";
type Rewards = {
  bonus: number;
  streak: number;
  weeks: number;
  missions: { label: string; progress: number; goal: number; bonus: number }[];
};
const descriptions = [
  "Games saved",
  "Movies or series saved",
  "Titles rated",
  "Games or screenings completed",
  "Titles in each library",
  "Titles across both libraries",
];
const ranks = ["Rookie", "Scout", "Collector", "Curator", "Director", "Icon"];
const frames = ["Copper", "Jade", "Sapphire", "Ruby", "Gold", "Prism"];
export function useRewards(days: number, route: string) {
  const [data, set] = useState<Rewards>(),
    [failure, fail] = useState(false),
    [refresh, retry] = useState(0);
  useEffect(() => {
    if (!days) return;
    let live = true;
    supabase!.rpc("archive_rewards").then(({ data, error }) => {
      if (live) {
        fail(!!error);
        if (!error) set(data);
      }
    });
    return () => {
      live = false;
    };
  }, [days, route === "#dashboard", route.startsWith("#passport"), refresh]);
  const xp = days * 10 + Math.floor(days / 20) * 200 + (data?.bonus || 0);
  const tier = Math.floor(xp / 250);
  return { xp, tier, data, failure, retry: () => retry((x) => x + 1) };
}
export function RewardPanel({
  days,
  rewards,
}: {
  days: number;
  rewards: ReturnType<typeof useRewards>;
}) {
  const { data, xp, tier, failure, retry } = rewards;
  if (failure) return <button onClick={retry}>Refresh rewards ↻</button>;
  if (!data) return null;
  const rank = Math.floor(days / 20);
  return (
    <details className="rewardTrack">
      <summary>
        <span className="xpMedal">
          <Ticket /> {tier + 1}
        </span>
        <strong>
          {ranks[Math.min(5, Math.floor(tier / 2))]} · {xp} XP
        </strong>
        <progress
          aria-label="XP toward next level"
          value={xp % 250}
          max={250}
        />
        <span>
          {250 - (xp % 250)} XP to level {tier + 2}
        </span>
        <span>
          <Flame size={17} />
          {data.streak} day streak
        </span>
        <ChevronDown />
      </summary>
      <div className="missionList">
        {data.missions.map(({ label, progress, goal, bonus }, i) => (
          <div key={label}>
            <b>{label}</b>
            <span>
              {progress >= goal && <Check size={15} />} +{bonus} XP
            </span>
            <small>
              {descriptions[i]} · {Math.min(goal, progress)}/{goal}
            </small>
            <progress
              aria-label={label}
              value={Math.min(goal, progress)}
              max={goal}
            />
          </div>
        ))}
      </div>
      <p>
        Your highest recorded collection counts earn permanent, one-time
        bonuses. Each active day adds 10 XP. Every seven consecutive days adds
        70 XP. Missing a day resets only the streak. Days follow India time.
      </p>
      <p>
        {days} active days · {data.weeks} weekly bonuses ·{" "}
        {rank ? frames[(rank - 1) % 6] + " frame equipped · " : ""}
        {20 - (days % 20)} more active days unlock the {frames[rank % 6]} frame
        and 200 XP. <a href="#passport">Motion portraits ↗</a>
      </p>
    </details>
  );
}
