"use client";

import { container } from "./ui";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className={`${container} py-20`}>
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-dim">We couldn&apos;t finish that just now. Try again in a minute.</p>
      <button type="button" onClick={retry} className="mt-6 cursor-pointer text-accent hover:underline">Try again</button>
    </div>
  );
}
