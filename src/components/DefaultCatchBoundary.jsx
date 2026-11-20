"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
export function DefaultCatchBoundary({ reset }) {
  return (
    <div role="alert" className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-6 py-24 text-center">
      <h1 className="font-heading text-xl font-semibold">This page could not be loaded</h1>
      <p className="text-sm text-muted-foreground">
        Please try again. If the problem continues, contact the practice administrator.
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => (reset ? reset() : window.location.reload())}>
          Try again
        </Button>
        <Button asChild>
          <Link href="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}
