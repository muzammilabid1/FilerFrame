"use client";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
export default function ErrorPage({ error, reset }) {
  return <DefaultCatchBoundary error={error} reset={reset} />;
}
