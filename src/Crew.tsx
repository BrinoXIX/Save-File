import { useEffect, useRef, useState } from "react";

const jokes = [
  "Bro opened the backlog again 💀",
  "One more episode? Famous last words.",
  "That watchlist has its own postcode.",
  "My web has better Wi-Fi.",
  "POV: you forgot why you opened this tab.",
  "Aura +100 for closing a tab.",
];
// Coordinates follow the original transparent 1280 × 1505 illustration.
// The raised wrist is also the anchor for the web and the body's rotation.
function SwingFigure() {
  return (
    <svg
      className="webFigure"
      viewBox="0 0 1280 1505"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <image
          id="swingArt"
          href="/swing-hero.webp"
          width="1280"
          height="1505"
        />
        <clipPath id="swingTorso">
          <path
            d="M0 0H428V218L450 232Q455 285 521 330Q584 307 580 184L585 155V0H1056L1060 93L1046 108L1021 135L1002 180L992 254H1280V1505H0V1085H475L416 917L415 882L396 868L393 859L326 866L311 860L208 897L264 1085H0Z"
            clipRule="evenodd"
          />
        </clipPath>
        <clipPath id="swingHead">
          <path d="M422 78H604L587 162C600 236 588 268 574 302Q531 391 480 327Q438 292 432 211Z" />
        </clipPath>
        <clipPath id="swingGrip">
          <path d="M1015 33L1260 56V251H990L1026 107Z" />
        </clipPath>
        <clipPath id="swingWave">
          <path d="M321 832L391 826L408 865L418 877L422 916L470 1034L451 1085H267L204 897L311 859Z" />
        </clipPath>
      </defs>
      <use href="#swingArt" clipPath="url(#swingTorso)" />
      <path fill="#a50709" d="M437 223L580 166L583 289L539 343L481 323Z" />
      <g className="maskNod">
        <use href="#swingArt" clipPath="url(#swingHead)" />
      </g>
      <g className="webGrip">
        <use href="#swingArt" clipPath="url(#swingGrip)" />
      </g>
      <g className="wristWave">
        <use href="#swingArt" clipPath="url(#swingWave)" />
      </g>
    </svg>
  );
}
export function WebBot({ replay }: { replay: number }) {
  const [joke, set] = useState("");
  const lastPlay = useRef(0);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let end = 0,
      timer = 0;
    const hide = () => {
      clearTimeout(end);
      set("");
    };
    function fly() {
      if (
        !document.hidden &&
        !motion.matches &&
        !document.querySelector(
          "dialog[open],input:focus,textarea:focus,.pop19,.side19[data-open=true]",
        ) &&
        !location.hash.startsWith("#passport/")
      ) {
        set(jokes[Math.floor(Math.random() * jokes.length)]);
        end = window.setTimeout(hide, 7600);
      }
      timer = window.setTimeout(fly, 75000 + Math.random() * 90000);
    }
    const manual = replay !== lastPlay.current;
    lastPlay.current = replay;
    if (manual) fly();
    else timer = window.setTimeout(fly, 19000);
    window.addEventListener("hashchange", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearTimeout(timer);
      clearTimeout(end);
      window.removeEventListener("hashchange", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [replay]);
  return joke ? (
    <div key={replay} className="zipV" aria-hidden="true">
      <SwingFigure />
      <span>{joke}</span>
    </div>
  ) : null;
}
