"use client";
import { notFound, useParams } from "next/navigation";
import Space, { features } from "../Space";

export default function Feature() {
  const { slug } = useParams<{ slug: string }>();
  if (!Object.hasOwn(features, slug)) notFound();
  return <Space key={slug} kind={slug as keyof typeof features} />;
}
