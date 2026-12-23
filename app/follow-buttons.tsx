// Follow a trader / track a market side. Signed out, the actions send people to sign in and back to the same page.
import { followWhale, trackMarket, unfollowWhale, untrackMarket } from "./account-actions";

const cls = (on: boolean) =>
  `inline-flex h-9 shrink-0 cursor-pointer items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150 ${
    on ? "border-line hover:bg-raised" : "border-brand bg-brand text-white hover:bg-brand/85"
  }`;

export function FollowButton({ wallet, name, following }: { wallet: string; name: string; following: boolean }) {
  return (
    <form action={following ? unfollowWhale : followWhale}>
      <input type="hidden" name="wallet" value={wallet} />
      <button type="submit" aria-label={`${following ? "Unfollow" : "Follow"} ${name}`} className={cls(following)}>
        {following ? "Unfollow" : "Follow"}
      </button>
    </form>
  );
}

export function TrackButton({ conditionId, outcome, title, tracking, quiet = false }: { conditionId: string; outcome: string; title: string; tracking: boolean; quiet?: boolean }) {
  return (
    <form action={tracking ? untrackMarket : trackMarket}>
      <input type="hidden" name="conditionId" value={conditionId} />
      <input type="hidden" name="outcome" value={outcome} />
      <button type="submit" aria-label={`${tracking ? "Untrack" : "Track"} ${outcome}, ${title}`} className={cls(tracking || quiet)}>
        {tracking ? "Untrack" : `Track ${outcome}`}
      </button>
    </form>
  );
}
