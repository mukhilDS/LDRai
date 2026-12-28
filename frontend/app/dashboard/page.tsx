"use client";
import { useState, useEffect } from "react";
import { Inbox } from "../features/Space";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function Dashboard() {
  const router = useRouter();
  const [feed, setFeed] = useState<{partner_name:string; checkins:{date:string;mood:number;stress:number;miss_you:number}[]} | null>(null);
  const [question, setQuestion] = useState("");
  const [checkin, setCheckin] = useState({ mood: 3, stress: 3, miss_you: 3 });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { router.push("/login"); return; }
    api.getFeed(token).then(res => { if (!res.detail) setFeed(res); });
    api.getDailyQuestion(token).then(res => { if (res.question) setQuestion(res.question); });
  }, [router]);

  const handleCheckin = async () => {
    const token = localStorage.getItem("token");
    if (!token) { router.push("/login"); return; }
    setLoading(true);
    const res = await api.checkin(token, checkin.mood, checkin.stress, checkin.miss_you);
    setMessage(res.message || res.detail || "Done");
    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-gray-950 text-white px-6 py-10 max-w-xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold">LDRai 💌</h1>
        <button onClick={() => { localStorage.removeItem("token"); router.push("/"); }}
          className="text-gray-500 text-sm hover:text-white">Logout</button>
      </div>

      <Inbox />
      {question && (
        <div className="bg-gray-800 rounded-xl p-5 mb-6 border border-pink-900">
          <p className="text-xs text-pink-400 mb-2 font-medium">TODAY&apos;S QUESTION</p>
          <p className="text-gray-200">{question}</p>
        </div>
      )}

      <div className="bg-gray-900 rounded-xl p-5 mb-6">
        <h2 className="font-semibold mb-4">Daily Check-in</h2>
        {(["mood", "stress", "miss_you"] as const).map((key) => (
          <div key={key} className="mb-4">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-400 capitalize">{key.replace("_", " ")}</span>
              <span className="text-pink-400 font-medium">{checkin[key]}/5</span>
            </div>
            <input type="range" min={1} max={5} value={checkin[key]}
              onChange={e => setCheckin({ ...checkin, [key]: parseInt(e.target.value) })}
              className="w-full accent-pink-500" />
          </div>
        ))}
        <button onClick={handleCheckin} disabled={loading}
          className="w-full bg-pink-600 hover:bg-pink-700 py-2.5 rounded-lg text-sm font-medium transition disabled:opacity-50">
          {loading ? "Saving..." : "Submit Check-in"}
        </button>
        {message && <p className="text-green-400 text-sm mt-3 text-center">{message}</p>}
      </div>

      {feed && feed.checkins?.length > 0 && (
        <div className="bg-gray-900 rounded-xl p-5 mb-6">
          <h2 className="font-semibold mb-3">{feed.partner_name}&apos;s Recent Check-ins</h2>
          {feed.checkins.slice(0, 3).map((c, i) => (
            <div key={i} className="flex justify-between text-sm py-2 border-b border-gray-800 last:border-0">
              <span className="text-gray-500">{c.date}</span>
              <span>Mood {c.mood} · Stress {c.stress} · Miss {c.miss_you}</span>
            </div>
          ))}
        </div>
      )}

      <button onClick={() => router.push("/report")}
        className="w-full border border-gray-700 hover:border-pink-500 py-3 rounded-lg text-sm transition">
        View Weekly Report →
      </button>
    </main>
  );
}
