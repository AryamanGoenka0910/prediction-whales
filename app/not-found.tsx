import Link from "next/link";
import { container } from "./ui";

export default function NotFound() {
  return (
    <div className={`${container} py-20`}>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-dim">That page doesn&apos;t exist or has moved.</p>
      <Link href="/" className="mt-6 inline-block text-accent hover:underline">Back to signals</Link>
    </div>
  );
}
