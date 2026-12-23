import Link from "next/link";
import { connectTelegram, disconnectTelegram, saveAlertSettings } from "../account-actions";
import { FollowButton } from "../follow-buttons";
import { Avatar } from "../ui";
import { Section } from "./section";

export interface AlertSettings {
  enabled: boolean; linked: boolean; newSignals: boolean; exits: boolean;
  follows: { wallet: string; minUsd: number }[];
}

const button = "inline-flex h-9 cursor-pointer items-center rounded-md px-3 text-sm font-semibold transition-colors duration-150";
const short = (w: string) => `${w.slice(0, 6)}…${w.slice(-4)}`;

export function TelegramAlerts({ settings }: { settings: AlertSettings }) {
  const min = settings.follows[0]?.minUsd;
  const sameMin = settings.follows.every((f) => f.minUsd === min);
  const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
  return (
    <Section
      id="tg-alerts" title="Telegram alerts"
      about="One message after each refresh, and within a few minutes for whales you follow."
    >
      {settings.linked ? (
        <form action={saveAlertSettings} className="space-y-3 text-sm">
          <label className="flex w-fit cursor-pointer items-center gap-2.5">
            <input type="checkbox" name="newSignals" defaultChecked={settings.newSignals} className="size-4 accent-brand" />
            New signals
          </label>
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
