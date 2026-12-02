import { lazy, Suspense } from "react";
import { useVigilStore } from "../store/store";
import { ExportPanel } from "./ExportPanel";
import { ActionBar, InputField } from "./InputPanel";
import { KeeperBanner } from "./KeeperBanner";
import { ListView } from "./ListView";
import { SummaryBar } from "./SummaryBar";

const Scene = lazy(() => import("../scene/Scene").then((m) => ({ default: m.Scene })));

const SECONDARY_BTN =
  "min-h-[44px] min-w-[44px] rounded border border-amber-200 px-4 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200";

/**
 * Root layout. The only primary (filled) button is InputPanel's phase-driven action;
 * Export and the list toggle use secondary (outlined) styling.
 */
export function App() {
  const phase = useVigilStore((s) => s.phase);
  const webglAvailable = useVigilStore((s) => s.webglAvailable);
  const listVisible = useVigilStore((s) => s.listViewVisible);
  const toggleListView = useVigilStore((s) => s.toggleListView);
  const openExportModal = useVigilStore((s) => s.openExportModal);

  return (
    <div className="min-h-full w-full overflow-x-hidden bg-[#0b0a14] font-body text-stone-200">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
        <h1 className="font-display text-3xl text-amber-200">Vigil</h1>

        <ActionBar />

        {webglAvailable && (
          <Suspense fallback={null}>
            <Scene />
          </Suspense>
        )}

        <InputField />
        <KeeperBanner />
        <SummaryBar />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleListView}
            aria-pressed={listVisible}
            aria-label="Show link list"
            className={SECONDARY_BTN}
          >
            <span aria-hidden="true">{listVisible ? "Hide list" : "Show list"}</span>
          </button>
          {phase === "done" && (
            <button type="button" onClick={openExportModal} className={SECONDARY_BTN}>
              Export
            </button>
          )}
        </div>

        <ListView />
      </main>
      <ExportPanel />
    </div>
  );
}

export default App;
