import type { KeyboardEvent } from "react";
import { isUrlInput, useVigilStore } from "../store/store";
import type { ScanPhase } from "../store/types";

export const MAX_INPUT_LENGTH = 100_000;

export const PRIMARY_LABEL: Record<ScanPhase, string> = {
  idle: "Begin the vigil",
  fetching_page: "Fetching the page…",
  extracting: "Gathering links…",
  checking: "Checking links…",
  done: "Scan again",
};

export function InputField() {
  const inputText = useVigilStore((s) => s.inputText);
  const phase = useVigilStore((s) => s.phase);
  const keeper = useVigilStore((s) => s.keeper);
  const setInputText = useVigilStore((s) => s.setInputText);
  const submitInput = useVigilStore((s) => s.submitInput);

  const busy = phase === "fetching_page" || phase === "extracting" || phase === "checking";
  const showEmptyState = inputText.trim() === "" && phase === "idle";
  const looksLikeUrl = isUrlInput(inputText);

  const submit = () => {
    if (busy) return;
    void submitInput();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <section aria-labelledby="input-heading" className="flex flex-col gap-3 text-[#e8e4d8]">
      <h2 id="input-heading" className="font-['IM_Fell_English'] text-2xl">
        The Vigil
      </h2>

      {showEmptyState && (
        <p className="font-['Newsreader'] italic text-[#c9b27c]">
          Paste a page or some Markdown. I&apos;ll count the candles.
        </p>
      )}

      <label htmlFor="vigil-input" className="font-['Newsreader'] text-sm">
        URL or Markdown
      </label>
      <textarea
        id="vigil-input"
        value={inputText}
        maxLength={MAX_INPUT_LENGTH}
        rows={8}
        disabled={busy}
        onChange={(e) => setInputText(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="https://example.com or paste Markdown"
        aria-describedby="input-hint"
        className={`min-h-[44px] w-full resize-y rounded border border-[#3a3550] bg-[#0b0a14] p-3 text-base text-[#e8e4d8] focus:outline focus:outline-2 focus:outline-[#c9b27c] disabled:opacity-60 ${
          looksLikeUrl ? "font-['JetBrains_Mono']" : "font-['Newsreader']"
        }`}
      />
      <p id="input-hint" className="font-['Newsreader'] text-xs text-[#a39e8f]">
        Enter to scan, Shift+Enter for a new line. {inputText.length.toLocaleString()} /{" "}
        {MAX_INPUT_LENGTH.toLocaleString()}
      </p>

      {!showEmptyState && keeper.message && (
        <p role="status" className="font-['Newsreader'] italic text-[#c9b27c]">
          {keeper.message}
        </p>
      )}

    </section>
  );
}

export function ActionBar() {
  const phase = useVigilStore((s) => s.phase);
  const submitInput = useVigilStore((s) => s.submitInput);
  const loadSample = useVigilStore((s) => s.loadSample);
  const busy = phase === "fetching_page" || phase === "extracting" || phase === "checking";
  const submit = () => {
    if (busy) return;
    void submitInput();
  };
  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        aria-busy={busy}
        className="min-h-[44px] min-w-[44px] rounded bg-[#c9b27c] px-5 font-['Newsreader'] font-semibold text-[#0b0a14] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#e8e4d8] disabled:opacity-60"
      >
        {PRIMARY_LABEL[phase]}
      </button>
      <button
        type="button"
        onClick={loadSample}
        disabled={busy}
        className="min-h-[44px] min-w-[44px] rounded border border-[#c9b27c] px-5 font-['Newsreader'] text-[#c9b27c] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#e8e4d8] disabled:opacity-60"
      >
        Try the sample
      </button>
    </div>
  );
}

export const InputPanel = InputField;

export default InputPanel;
