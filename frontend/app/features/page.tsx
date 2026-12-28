"use client";
import Link from "next/link";
import { features } from "./Space";

export default function Features() {
  return (
    <main className="space-shell">
      <nav>
        <Link href="/dashboard">← Dashboard</Link> LDRai ♡
      </nav>
      <header>
        <h1>Space for two</h1>
        <p>Small rituals to bring your days closer.</p>
      </header>
      <section className="catalog">
        {Object.entries(features).map(([slug, [icon, title, description]]) => (
          <Link href={"/features/" + slug} key={slug}>
            <span>{icon}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
