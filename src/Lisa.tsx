import { useEffect, useState, useRef } from "react";
import {
  Mic,
  Square,
  X,
  ArrowUp,
  Volume2,
  VolumeX,
  AudioLines,
} from "lucide-react";
import { destination } from "./lisaCommands.mjs";
import "./lisa.css";

type Listener = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  abort(): void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onend: () => void;
  onerror: (e: { error: string }) => void;
};
type Browser = Window & {
  SpeechRecognition?: new () => Listener;
  webkitSpeechRecognition?: new () => Listener;
};
const cues = [
  "Welcome back. I’m Lisa, your SaveFile assistant.",
  "Welcome back, Brino. Your collection is ready.",
  "Good morning. Lisa here. Your collection’s ready.",
  "Good afternoon. Lisa here. Your collection’s ready.",
  "Good evening. Lisa here. What’s on tonight?",
];
const labels: Record<string, string> = {
  inbox: "Notifications",
  blogs: "Journal",
  screenfile: "ScreenFile",
};
export default function Lisa({ admin, uid }: { admin: boolean; uid: string }) {
  const key = "lisa-sound-" + uid;
  const [sound, enable] = useState(() => localStorage.getItem(key) !== "off");
  const [open, expand] = useState(false),
    [listening, listen] = useState(false),
    [speaking, talk] = useState(false),
    [blocked, block] = useState(false),
    [message, say] = useState(""),
    [input, type] = useState("");
  const player = useRef<HTMLAudioElement | null>(null),
    mic = useRef<Listener | null>(null),
    timer = useRef(0),
    hide = useRef(0),
    attempt = useRef(0),
    trigger = useRef<HTMLButtonElement>(null);
  const browser = window as Browser,
    Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  function silence() {
    attempt.current++;
    player.current?.pause();
    talk(false);
    block(false);
  }
  function stop() {
    const r = mic.current;
    mic.current = null;
    clearTimeout(timer.current);
    listen(false);
    try {
      r?.abort();
    } catch {}
  }
  function play(n: number, greeting = false) {
    silence();
    const id = attempt.current;
    const audio = (player.current ??= new Audio());
    audio.src = "/lisa/" + n + ".mp3";
    audio.onended = () => talk(false);
    audio
      .play()
      .then(() => {
        if (attempt.current === id) talk(true);
      })
      .catch(() => {
        if (attempt.current === id) {
          talk(false);
          if (greeting) block(true);
        }
      });
  }
  function greet() {
    if (!sound || document.hidden || mic.current) return;
    const hour = new Date().getHours();
    const n = admin
      ? 1
      : localStorage.getItem(key) !== "on"
        ? 0
        : hour < 12
          ? 2
          : hour < 17
            ? 3
            : 4;
    localStorage.setItem(key, "on");
    say(cues[n]);
    play(n, true);
  }
  useEffect(() => {
    let away = 0;
    const close = () => {
      stop();
      silence();
      expand(false);
      say("");
    };
    const visibility = () => {
      if (document.hidden) {
        away = Date.now();
        close();
      } else if (away && Date.now() - away > 30000) {
        away = 0;
        greet();
      }
    };
    const start = window.setTimeout(greet, 350);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", close);
    return () => {
      clearTimeout(start);
      clearTimeout(hide.current);
      close();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", close);
    };
  }, [sound]);
  function close() {
    stop();
    silence();
    expand(false);
    say("");
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open]);
  function run(text: string) {
    stop();
    clearTimeout(hide.current);
    const target = destination(text, admin);
    if (!target) {
      say("I didn’t catch that. Try “Open games”.");
      if (sound) play(8);
      return;
    }
    const name = labels[target] || target[0].toUpperCase() + target.slice(1);
    say("Opening " + name + "…");
    type("");
    if (sound) play(target === "games" ? 5 : target === "screenfile" ? 6 : 7);
    location.hash = target;
    hide.current = window.setTimeout(() => {
      expand(false);
      say("");
    }, 1700);
  }
  function begin() {
    clearTimeout(hide.current);
    silence();
    if (!Recognition) return;
    const fail = (msg: string) => {
      stop();
      say(msg);
    };
    try {
      const r = (mic.current = new Recognition());
      r.lang = "en-IN";
      r.continuous = false;
      r.interimResults = false;
      r.onresult = (e) => {
        if (mic.current === r) run(e.results[0]?.[0]?.transcript || "");
      };
      r.onerror = (e) => {
        if (mic.current === r)
          fail(
            e.error === "not-allowed"
              ? "Allow microphone and speech access in your browser settings, or type below."
              : e.error === "no-speech"
                ? "No speech detected. Tap to try again."
                : "Voice input unavailable. Check your microphone and connection, or type below.",
          );
      };
      r.onend = () => {
        if (mic.current === r) fail("Tap to speak again.");
      };
      listen(true);
      say("Listening for one command…");
      timer.current = window.setTimeout(
        () => fail("Listening stopped. Tap to try again."),
        12000,
      );
      r.start();
    } catch {
      fail("Voice input unavailable. Try typing below.");
    }
  }
  return (
    <div className="lisaDock" data-active={listening || speaking}>
      {open && (
        <section role="region" aria-label="Lisa voice assistant" id="lisaPanel">
          <div className="lisaRow">
            <strong>Lisa</strong>
            <button
              aria-label={sound ? "Mute Lisa" : "Enable Lisa’s voice"}
              title={sound ? "Mute Lisa" : "Enable voice"}
              onClick={() => {
                stop();
                silence();
                say("");
                localStorage.setItem(key, sound ? "off" : "on");
                enable(!sound);
              }}
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Close Lisa" onClick={close}>
              <X />
            </button>
          </div>
          <p role="status">{message || "Where would you like to go?"}</p>
          {sound && (
            <button
              className="lisaReplay"
              onClick={() => {
                stop();
                clearTimeout(hide.current);
                greet();
              }}
            >
              {blocked ? "Play greeting" : "Replay greeting"}
            </button>
          )}
          {Recognition ? (
            <>
              <button
                className="lisaTalk"
                onClick={() =>
                  listening ? (stop(), say("Microphone off.")) : begin()
                }
              >
                {listening ? <Square /> : <Mic />}
                {listening ? "Stop listening" : "Tap to speak"}
              </button>
              <small>
                Your browser may process speech online. SaveFile doesn’t store
                recordings or commands.
              </small>
            </>
          ) : (
            <small>
              Voice input isn’t available in this browser. Type a command or use
              a shortcut.
            </small>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(input);
            }}
          >
            <input
              aria-label="Command for Lisa"
              value={input}
              maxLength={100}
              onChange={(e) => {
                clearTimeout(hide.current);
                type(e.target.value);
              }}
              placeholder="Lisa, open games"
            />
            <button disabled={!input.trim()} aria-label="Send command">
              <ArrowUp />
            </button>
          </form>
          <div className="lisaRow">
            {["Games", "ScreenFile", "Friends"].map((label) => (
              <button key={label} onClick={() => run(label)}>
                {label}
              </button>
            ))}
          </div>
        </section>
      )}
      <button
        className="lisaTrigger"
        ref={trigger}
        aria-expanded={open}
        aria-controls={open ? "lisaPanel" : undefined}
        onClick={() => {
          if (open) {
            close();
            return;
          }
          expand(true);
          if (blocked) greet();
        }}
      >
        <AudioLines />
        {listening ? "Listening" : blocked ? "Hear Lisa" : "Lisa"}
      </button>
    </div>
  );
}
