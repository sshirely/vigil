import { useVigilStore } from "../store/store";

/** The Keeper's voice: always visible, announces status politely. */
export function KeeperBanner() {
  const message = useVigilStore((s) => s.keeper.message);
  const retryAction = useVigilStore((s) => s.keeper.retryAction);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-ink px-4 py-3 text-stone-200"
    >
      <p className="font-body text-base">
        <span className="mr-2 font-display text-lg text-amber-200">The Keeper</span>
        {message}
      </p>
      {retryAction && (
        <button
          type="button"
          onClick={() => retryAction()}
          className="min-h-[44px] min-w-[44px] rounded border border-amber-200 px-4 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export default KeeperBanner;
