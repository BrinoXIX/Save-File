import { useRef, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import "./auditorium.css";

export default function Auditorium({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLElement>(null);
  function replay() {
    // Replay only the stage, keeping the selected film and focus intact.
    for (const anim of stage.current?.getAnimations({ subtree: true }) || []) {
      if (
        "animationName" in anim &&
        String(anim.animationName).startsWith("cinemaEnter")
      ) {
        anim.currentTime = 0;
        anim.play();
      }
    }
  }
  return (
    <section
      className="theatre auditorium"
      ref={stage}
      aria-label="Cinema spotlight"
    >
      <div className="cinemaScreen">{children}</div>
      <div aria-hidden="true" className="houseLights" />
      <div aria-hidden="true" className="velvet leftWing" />
      <div aria-hidden="true" className="velvet rightWing" />
      <div className="seatBanks" aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row}>
            {[0, 1].map((bank) => (
              <span key={bank}>
                {Array.from({ length: 12 }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            ))}
          </div>
        ))}
      </div>
      <button
        className="replayEntrance"
        onClick={replay}
        aria-label="Replay cinema entrance"
        title="Replay cinema entrance"
      >
        <RotateCcw size={17} />
      </button>
    </section>
  );
}
