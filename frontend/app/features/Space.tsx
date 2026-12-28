"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import "./spaces.css";

export const features = {
  mind: [
    "✎",
    "The Unspoken Mind",
    "Keep a private journal. Share only the words you choose.",
  ],
  echo: [
    "♫",
    "Love Echo",
    "Collect photos, voice notes and little reminders of each other.",
  ],
  day: [
    "☀",
    "Parallel Day",
    "See both days side by side in your own time zones.",
  ],
  surprise: [
    "✧",
    "The 1% Surprise",
    "Schedule a small gesture for a moment they won’t expect.",
  ],
  fiction: [
    "☾",
    "Our Alternate Universe",
    "Imagine another life together in a fictional storybook.",
  ],
  quiz: [
    "⌕",
    "Memory Detective",
    "Solve clues from AI-approved Time Machine captions and dates.",
  ],
  translator: [
    "文",
    "Distance Translator",
    "Explore possible meanings in English, Tamil or Tanglish.",
  ],
  mission: [
    "⚑",
    "Two-Person Mission",
    "One challenge, two checkmarks. Periods start at midnight UTC.",
  ],
  letter: ["✉", "The Future Letter", "Seal a note until a future moment."],
  memory: [
    "◷",
    "Relationship Time Machine",
    "Trace your milestones and revisit a favourite month.",
  ],
};
type Feature = keyof typeof features;
type Item = {
  id: string;
  kind: string;
  mine: boolean;
  private?: boolean;
  author: string;
  created: string;
  unlock?: string;
  mime?: string;
  data?: {
    text: string;
    day?: string;
    location?: string;
    zone?: string;
    milestone?: boolean;
    options?: string[];
    key?: string[];
    scores?: Record<string, number>;
    count?: number;
    done?: boolean;
    frequency?: string;
  };
};
const url =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000") + "/spaces";
async function request(path = "", body?: object) {
  const token = localStorage.getItem("token");
  if (!token) throw Error("Please sign in.");
  const res = await fetch(url + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const issue = (await res.json().catch(() => ({}))).detail;
    throw Error(
      typeof issue === "string"
        ? issue
        : (issue?.[0]?.msg ?? "Request failed. Try again."),
    );
  }
  return path.startsWith("/media/") ? res.blob() : res.json();
}
function useHistory() {
  const [rows, setRows] = useState<Item[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const data = await request();
        if (active) {
          setRows(data);
          setError("");
        }
      } catch (e) {
        if (active) setError(String(e));
      }
    }
    refresh();
    const interval = setInterval(refresh, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);
  return { rows, setRows, error };
}
export function Inbox() {
  const { rows } = useHistory();
  const notices = rows
    ?.filter((r) => r.data && (r.unlock || (r.kind === "message" && !r.mine)))
    .sort((a, b) =>
      (b.unlock || b.created).localeCompare(a.unlock || a.created),
    );
  return (
    <section className="mb-6 rounded-2xl border border-pink-900 bg-gray-900 p-5">
      <Link href="/features" className="text-pink-300 font-semibold">
        Explore all 10 features →
      </Link>
      {!!notices?.length && (
        <details className="mt-3">
          <summary>Inbox · {notices.length}</summary>
          {notices.map((r) => (
            <Link
              className="block pt-3 text-sm"
              key={r.id}
              href={"/features/" + (r.kind === "message" ? "mind" : r.kind)}
            >
              {r.author} · {r.kind} ·{" "}
              {new Date(r.unlock || r.created).toLocaleString()}
            </Link>
          ))}
        </details>
      )}
    </section>
  );
}
function Media({ item }: { item: Item }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true,
      resource = "";
    request("/media/" + item.id)
      .then((blob) => {
        if (active) {
          resource = URL.createObjectURL(blob);
          setSrc(resource);
        }
      })
      .catch(() => {
        if (active) setSrc("error");
      });
    return () => {
      active = false;
      if (resource) URL.revokeObjectURL(resource);
    };
  }, [item.id]);
  if (!src || src === "error")
    return (
      <small>{src ? "Attachment unavailable" : "Loading attachment…"}</small>
    );
  return item.mime?.startsWith("audio") ? (
    <audio controls src={src} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={item.data?.text || "Shared photo"} />
  );
}
function Countdown({ until }: { until: string }) {
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(until) - time) / 1000));
  return (
    <p>
      🔒 {Math.floor(seconds / 86400)}d {Math.floor(seconds / 3600) % 24}h{" "}
      {Math.floor(seconds / 60) % 60}m {seconds % 60}s ·{" "}
      {new Date(until).toLocaleString()}
    </p>
  );
}
async function upload(file: File | null) {
  if (!file?.size) return "";
  if (file.size > 3000000) throw Error("Please choose a file under 3 MB.");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Cannot read attachment"));
    reader.readAsDataURL(file);
  });
}
function safeZone(zone?: string) {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: zone });
    return zone;
  } catch {
    return "UTC";
  }
}
function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export default function Space({ kind: k }: { kind: Feature }) {
  const { rows, setRows, error } = useHistory();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [period, setPeriod] = useState("");
  const [search, setSearch] = useState("");
  const [anniversary, setAnniversary] = useState(false);
  const [icon, title, subtitle] = features[k];
  const writing = k === "mind" || k === "translator",
    event = k === "day" || k === "memory",
    timed = k === "letter" || k === "surprise";
  const compose = k !== "quiz" && k !== "mission";
  const route = writing
    ? "/assist/" + k
    : event
      ? "/events/" + k
      : timed
        ? "/schedule/" + k
        : k === "fiction"
          ? "/fiction/draft"
          : "/notes/echo";
  const action = writing
    ? "Review AI suggestion"
    : event
      ? "Post together"
      : timed
        ? "Seal & schedule"
        : k === "fiction"
          ? "Imagine with AI"
          : "Share keepsake";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    const path =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") || route;
    const value = (name: string) => String(data.get(name) || "");
    const text = value("text");
    setBusy(true);
    setStatus("");
    try {
      let body: object = { text };
      if (path.startsWith("/assist/"))
        body = { text, tone: value("tone") || "gentle" };
      if (path === "/notes/echo" || path.startsWith("/events/")) {
        const media = await upload(data.get("file") as File);
        body = { text, media, approved: data.has("approved") };
        if (event)
          body = {
            ...body,
            day: value("day"),
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            location: value("location"),
            milestone: data.has("milestone"),
          };
      }
      if (path.startsWith("/schedule/"))
        body = {
          text,
          myself: data.has("myself"),
          media: await upload(data.get("file") as File),
          unlock: new Date(value("unlock")).toISOString(),
        };
      if (path === "/fiction/draft")
        body = { text: value("scenario") + " " + text };
      if (path === "/fiction/save") body = { text, share: data.has("share") };
      if (path === "/recap") {
        if (
          k === "day" ? period.length !== 10 : ![4, 7].includes(period.length)
        )
          throw Error(
            k === "day" ? "Select a day first." : "Enter YYYY or YYYY-MM.",
          );
        body = { period };
      }
      if (path.startsWith("/finish/")) body = { values: data.getAll("answer") };
      const result = await request(path, body);
      if (result.draft) {
        setAnalysis(result.analysis || "");
        setDraft(result.draft);
        setStatus("AI response ready. Nothing sent.");
      } else {
        if (
          path === "/notes/message" ||
          path === "/fiction/save" ||
          path.startsWith("/schedule/")
        ) {
          setDraft("");
          setAnalysis("");
        }
        if (!path.startsWith("/finish/")) form.reset();
        setStatus(path.startsWith("/schedule/") ? "Scheduled." : "Saved.");
        setRows(await request());
      }
    } catch (err) {
      setStatus(String(err));
    } finally {
      setBusy(false);
    }
  }
  const button = (path: string, label: string) => (
    <button disabled={busy} value={path}>
      {label}
    </button>
  );
  const matching = (rows || []).filter(
    (r) =>
      r.kind === k ||
      (writing && r.kind === "message") ||
      (k === "day" && r.kind === "daily") ||
      (k === "memory" && r.kind === "recap") ||
      (k === "surprise" && r.kind === "preferences"),
  );
  const visible = matching
    .filter(
      ({ data: d }) =>
        !event ||
        (d?.day?.startsWith(period) &&
          [d.text, d.location, d.milestone ? "milestone" : ""]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (!anniversary ||
            (d.day.slice(5) === today().slice(5) && d.day < today()))),
    )
    .sort((a, b) => (b.data?.day || "").localeCompare(a.data?.day || ""));
  function card(r: Item) {
    const d = r.data;
    return (
      <article key={r.id} className={r.kind === "fiction" ? "book" : ""}>
        <small>
          {r.mine ? "You" : r.author} ·{" "}
          {r.kind === "mind"
            ? "Private"
            : r.kind === "fiction"
              ? r.private
                ? "Private AI fiction"
                : "Shared AI fiction"
              : r.kind === "daily" || r.kind === "recap"
                ? "AI story"
                : r.kind}{" "}
          · {d?.frequency} {d?.day} {d?.milestone && "★"} {d?.location}
        </small>
        <small>
          {new Date(r.created).toLocaleString(undefined, {
            timeZone: safeZone(d?.zone),
          })}{" "}
          {d?.zone}
        </small>
        {!d && r.unlock && <Countdown until={r.unlock} />}
        {r.mime && <Media item={r} />}
        {d && <p>{d.text}</p>}
        {d?.count !== undefined && (
          <strong>
            {d.count === 2 ? "Together · complete" : d.count + "/2 finished"}
          </strong>
        )}
        {d?.count !== undefined && !d.done && (
          <form onSubmit={submit}>
            {d.options && (
              <>
                <label>
                  When did this happen?
                  <select name="answer">
                    {d.options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
                <input name="answer" required placeholder="Missing word" />
              </>
            )}
            {button(
              "/finish/" + r.id,
              d.options ? "Submit answers" : "I did my part",
            )}
          </form>
        )}
        {d?.scores && (
          <p>
            Answers · {d.key?.join(" / ")}
            <br />
            You {d.scores.You}/2 · Partner {d.scores.Partner}/2
          </p>
        )}
        {r.kind === "fiction" && r.private && (
          <form onSubmit={submit}>
            <input type="hidden" name="text" value={d?.text} />
            <input type="hidden" name="share" value="yes" />
            {button("/fiction/save", "Share a copy")}
          </form>
        )}
      </article>
    );
  }
  return (
    <main className="space-shell">
      <nav>
        <Link href="/features">← Features</Link>
        <Link href="/dashboard">Dashboard</Link>
      </nav>
      <header>
        <span>{icon}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </header>
      {error && (
        <p role="alert">
          {error} <Link href="/pair">Pair</Link> ·{" "}
          <Link href="/login">Sign in</Link>
        </p>
      )}
      {compose && (
        <form onSubmit={submit}>
          {k === "fiction" && (
            <select name="scenario" aria-label="Scenario">
              {[
                "Same college",
                "Same city",
                "Around the world",
                "Another universe",
              ].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          )}
          <textarea
            name="text"
            maxLength={6000}
            aria-label="Your words"
            placeholder={
              k === "mind"
                ? "Only you can see your journal…"
                : event
                  ? "What happened?"
                  : k === "fiction"
                    ? "Optional details for this story…"
                    : "Your words…"
            }
          />
          {k === "translator" && (
            <label>
              Tone
              <select name="tone">
                <option>gentle</option>
                <option>direct</option>
                <option>playful</option>
              </select>
            </label>
          )}
          {event && (
            <>
              <label>
                Local date
                <input type="date" name="day" defaultValue={today()} />
              </label>
              <input
                name="location"
                placeholder="Location (optional)"
                maxLength={140}
              />
              {k === "memory" && (
                <label>
                  <input type="checkbox" name="milestone" /> Milestone
                </label>
              )}
            </>
          )}
          {(event || k === "letter" || k === "echo") && (
            <label>
              JPEG / PNG {k === "echo" && "or voice note (MP3, WAV, Ogg, WebM)"}{" "}
              · 3 MB
              <input
                name="file"
                type="file"
                accept={
                  "image/jpeg,image/png" +
                  (k === "echo"
                    ? ",audio/mpeg,audio/wav,audio/ogg,audio/webm"
                    : "")
                }
              />
            </label>
          )}
          {(event || k === "echo") && (
            <label>
              <input type="checkbox" name="approved" /> Allow AI to use this
              shared caption{" "}
              {k === "memory" && "and date, including in quizzes"}
            </label>
          )}
          {timed && (
            <label>
              Open at · your local time
              <input name="unlock" type="datetime-local" />
            </label>
          )}
          {k === "letter" && (
            <label>
              <input type="checkbox" name="myself" /> Address to myself instead
              of my partner
            </label>
          )}
          <div>
            {button(route, action)}
            {k === "mind" && button("/notes/mind", "Save privately")}
            {k === "echo" && button("/assist/echo", "Missing You ♡")}
            {timed &&
              button(
                "/ideas/" + k,
                k === "letter" ? "AI writing help" : "Suggest ideas",
              )}
          </div>
          {(writing || timed || k === "fiction") && (
            <small>
              AI assistance sends your input or approved context to OpenAI.
              Interpretations are possibilities.
            </small>
          )}
        </form>
      )}
      {draft && (
        <form className={k === "fiction" ? "book" : ""} onSubmit={submit}>
          <strong>AI · {k === "fiction" ? "Fiction" : "Suggestion"}</strong>
          <p>{analysis}</p>
          {writing || k === "fiction" ? (
            <>
              <textarea
                aria-label="Review draft"
                name="text"
                defaultValue={draft}
                key={draft}
                maxLength={6000}
              />
              {k === "fiction" && (
                <label>
                  <input type="checkbox" name="share" /> Share with partner
                </label>
              )}
              {writing
                ? button("/notes/message", "Send reviewed message")
                : button("/fiction/save", "Save story")}
            </>
          ) : (
            <p>{draft}</p>
          )}
        </form>
      )}
      {k === "surprise" && (
        <form onSubmit={submit}>
          <input
            name="text"
            required
            placeholder="My interests for partner AI suggestions"
          />
          {button("/preferences", "Share interests")}
        </form>
      )}
      {k === "mission" && (
        <form onSubmit={submit}>
          <div>
            {button("/mission/daily", "Daily mission")}
            {button("/mission/weekly", "Weekly mission")}
          </div>
        </form>
      )}
      {k === "quiz" && (
        <form onSubmit={submit}>{button("/quiz", "Generate quiz")}</form>
      )}
      {event && (
        <form onSubmit={submit}>
          <label>
            {k === "day" ? "Date" : "Year or month"}
            <input
              type={k === "day" ? "date" : "text"}
              placeholder="YYYY or YYYY-MM"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            />
          </label>
          {k === "memory" && (
            <>
              <input
                type="search"
                placeholder="Search memories or locations"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <label>
                <input
                  type="checkbox"
                  checked={anniversary}
                  onChange={(e) => setAnniversary(e.target.checked)}
                />{" "}
                On this day
              </label>
            </>
          )}
          {button(
            "/recap",
            k === "day"
              ? "Write selected day’s AI story"
              : "Create AI recap for period",
          )}
        </form>
      )}
      <p role="status">{busy ? "Working…" : status}</p>
      <h2>History</h2>
      {!rows && !error ? (
        "Loading…"
      ) : !visible.length ? (
        "Nothing here yet."
      ) : k === "day" ? (
        <>
          <div className="parallel">
            {[true, false].map((mine) => (
              <section key={String(mine)}>
                <h3>{mine ? "You" : "Partner"}</h3>
                {visible
                  .filter((r) => r.kind === "day" && r.mine === mine)
                  .map(card)}
              </section>
            ))}
          </div>
          {visible.filter((r) => r.kind === "daily").map(card)}
        </>
      ) : (
        visible.map(card)
      )}
    </main>
  );
}
