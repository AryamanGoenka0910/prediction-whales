import Link from "next/link";
import { connectTelegram, disconnectTelegram, saveAlertSettings, unfollowWhale } from "../account-actions";

export interface AlertSettings {
  enabled: boolean; linked: boolean; newSignals: boolean; exits: boolean;
  follows: { wallet: string; minUsd: number }[];
}

const button = "inline-flex h-9 cursor-pointer items-center rounded-md px-3 text-sm font-semibold transition-colors duration-150";
const short = (w: string) => `${w.slice(0, 6)}…${w.slice(-4)}`;

export function TelegramAlerts({ settings, full }: { settings: AlertSettings; full: boolean }) {
  return (
    <section aria-labelledby="tg-alerts" className="space-y-3 rounded-lg border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="tg-alerts" className="font-semibold">Telegram alerts</h2>
        {settings.linked ? (
          <form action={disconnectTelegram}>
            <button type="submit" className={`${button} text-dim hover:text-fg`}>Disconnect</button>
          </form>
        ) : (
          <form action={connectTelegram}>
            <button type="submit" className={`${button} bg-brand text-white hover:bg-brand/85`}>Connect Telegram</button>
          </form>
        )}
      </div>

      {!settings.linked && (
        <p className="text-sm text-dim">
          Connect, then press <b>Start</b> in Telegram. Alerts arrive as one message after each refresh, and within a few
          minutes for whales you follow.
        </p>
      )}

      {settings.linked && (
        <form action={saveAlertSettings} className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" name="newSignals" defaultChecked={settings.newSignals} className="size-4 accent-brand" />
            New signals
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" name="exits" defaultChecked={settings.exits} className="size-4 accent-brand" />
            Whales selling out of a signal
          </label>
          <button type="submit" className={`${button} border border-line hover:bg-raised`}>Save</button>
        </form>
      )}

      <div className="text-sm">
        <h3 className="font-medium">Whales you follow</h3>
        {full && <p role="alert" className="mt-1 text-no">You follow 20 whales already. Unfollow one first.</p>}
        {settings.follows.length === 0 ? (
          <p className="mt-1 text-dim">
            None yet. Open any trader from the <Link href="/leaderboard" className="underline">leaderboard</Link> and press Follow
            to get their trades of $1,000 or more.
          </p>
        ) : (
          <ul className="mt-1 divide-y divide-line/70">
            {settings.follows.map((f) => (
              <li key={f.wallet} className="flex items-center justify-between gap-3 py-1.5">
                <Link href={`/whales/${f.wallet}`} className="font-mono hover:underline">{short(f.wallet)}</Link>
                <span className="ml-auto text-xs text-dim">trades ≥ ${f.minUsd.toLocaleString("en-US")}</span>
                <form action={unfollowWhale}>
                  <input type="hidden" name="wallet" value={f.wallet} />
                  <button type="submit" className={`${button} h-7 text-dim hover:text-no`}>Unfollow</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
