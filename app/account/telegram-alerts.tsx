import Link from "next/link";
import { connectTelegram, disconnectTelegram, saveAlertSettings } from "../account-actions";
import { FollowButton } from "../follow-buttons";
import { ALERT_CATEGORIES } from "@/lib/alerts";
import { Avatar, Category } from "../ui";
import { Section } from "./section";

export interface AlertSettings {
  enabled: boolean; linked: boolean; newSignals: boolean; exits: boolean; minScore: number; muted: string[];
  follows: { wallet: string; minUsd: number }[];
}

const button = "inline-flex h-9 cursor-pointer items-center rounded-md px-3 text-sm font-semibold transition-colors duration-150";
const STRENGTHS = [[0, "Every signal"], [2, "Strong, score 2 or more"], [3, "Strongest, score 3 or more"]] as const;
const short = (w: string) => `${w.slice(0, 6)}…${w.slice(-4)}`;

export function TelegramAlerts({ settings }: { settings: AlertSettings }) {
  const min = settings.follows[0]?.minUsd;
  const sameMin = settings.follows.every((f) => f.minUsd === min);
  const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
  return (
    <Section
      id="tg-alerts" title="Telegram alerts"
      about="Usually within about 5 minutes for new signals, and sooner for whales you follow."
    >
      {settings.linked ? (
        <form action={saveAlertSettings} className="group space-y-3 text-sm">
          <label className="flex w-fit cursor-pointer items-center gap-2.5">
            <input type="checkbox" name="newSignals" defaultChecked={settings.newSignals} className="size-4 accent-brand" />
            New signals
          </label>
          {/* hidden, not removed, while signals are off: the choices are still sent and kept */}
          <div className="ml-6.5 space-y-4 border-l border-line pb-1 pl-4 group-has-[[name=newSignals]:not(:checked)]:hidden">
            <fieldset>
              <legend className="text-dim">Categories</legend>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
                {ALERT_CATEGORIES.map((c) => (
                  <label key={c} className="flex min-h-9 cursor-pointer items-center gap-2">
                    <input type="checkbox" name="category" value={c} defaultChecked={!settings.muted.includes(c)} className="size-4 accent-brand" />
                    <Category market={c} />
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-dim">Strength</legend>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
                {STRENGTHS.map(([score, name]) => (
                  <label key={score} className="flex min-h-9 cursor-pointer items-center gap-2">
                    <input type="radio" name="minScore" value={score} defaultChecked={settings.minScore === score} className="size-4 accent-brand" />
                    {name}
                  </label>
                ))}
              </div>
              <p className="mt-1 max-w-prose text-dim">The score rises with more whales, and better ones, on the same side. Higher means fewer alerts, not a better chance of winning.</p>
            </fieldset>
          </div>
          <label className="flex w-fit cursor-pointer items-center gap-2.5">
            <input type="checkbox" name="exits" defaultChecked={settings.exits} className="size-4 accent-brand" />
            Whales selling out of a signal
          </label>
          <div className="flex gap-2 pt-1">
            <button type="submit" className={`${button} border border-line hover:bg-raised`}>Save</button>
            <button type="submit" formAction={disconnectTelegram} className={`${button} text-dim hover:text-fg`}>Disconnect</button>
          </div>
        </form>
      ) : (
        <form action={connectTelegram} className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <button type="submit" className={`${button} bg-brand text-white hover:bg-brand/85`}>Connect Telegram</button>
          <span className="text-dim">Then press <b className="font-semibold text-fg">Start</b> in Telegram.</span>
        </form>
      )}

      <div className="mt-7 text-sm">
        <h3 className="font-semibold">Whales you follow</h3>
        {settings.follows.length === 0 ? (
          <p className="mt-1 text-dim">
            None yet. Open any trader from the <Link href="/leaderboard" className="underline">leaderboard</Link> and press Follow
            to get their trades of $1,000 or more.
          </p>
        ) : (
          <>
            {sameMin && <p className="mt-1 text-dim">You get their trades of {dollars(min)} or more.</p>}
            <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
              {settings.follows.map((f) => (
                <li key={f.wallet} className="flex min-w-0 items-center gap-2.5 border-b border-line/60 py-1.5">
                  <Avatar wallet={f.wallet} size={24} />
                  <Link href={`/whales/${f.wallet}`} className="font-mono hover:underline">{short(f.wallet)}</Link>
                  {!sameMin && <span className="text-xs text-dim">from {dollars(f.minUsd)}</span>}
                  <div className="ml-auto"><FollowButton wallet={f.wallet} name={short(f.wallet)} following plain /></div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Section>
  );
}
