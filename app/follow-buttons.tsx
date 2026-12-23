// Follow a trader / track a market side. Signed out, the actions send people to sign in and back to the same page.
import { followWhale, trackMarket, unfollowWhale, untrackMarket } from "./account-actions";

// `plain`: words only, for lists where a boxed button on every row would shout
const plainCls = "relative -mr-2 inline-flex h-8 shrink-0 cursor-pointer items-center rounded-md px-2 text-xs font-medium text-dim transition-colors duration-150 after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] hover:bg-raised hover:text-fg active:bg-line";
const cls = (on: boolean) =>
  `inline-flex h-9 shrink-0 cursor-pointer items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150 ${
    on ? "border-line hover:bg-raised" : "border-brand bg-brand text-white hover:bg-brand/85"
  }`;

export function FollowButton({ wallet, name, following, quiet = false, plain = false }: { wallet: string; name: string; following: boolean; quiet?: boolean; plain?: boolean }) {
  return (
    <form action={following ? unfollowWhale : followWhale}>
      <input type="hidden" name="wallet" value={wallet} />
      <button type="submit" aria-label={`${following ? "Unfollow" : "Follow"} ${name}`} className={plain ? plainCls : cls(following || quiet)}>
        {following ? "Unfollow" : "Follow"}
      </button>
    </form>
  );
}

export function TrackButton({ conditionId, outcome, title, tracking, quiet = false, plain = false }: { conditionId: string; outcome: string; title: string; tracking: boolean; quiet?: boolean; plain?: boolean }) {
  return (
    <form action={tracking ? untrackMarket : trackMarket}>
      <input type="hidden" name="conditionId" value={conditionId} />
      <input type="hidden" name="outcome" value={outcome} />
      <button type="submit" aria-label={`${tracking ? "Untrack" : "Track"} ${outcome}, ${title}`} className={plain ? plainCls : cls(tracking || quiet)}>
        {tracking ? "Untrack" : `Track ${outcome}`}
      </button>
    </form>
  );
}
