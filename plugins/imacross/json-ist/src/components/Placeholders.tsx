import { AlertIcon, RepairIcon, SampleIcon } from "./Icons";

export function EmptyState({ onSample }: { onSample: () => void }) {
  return (
    <div className="placeholder">
      <div className="placeholder-art" aria-hidden="true">
        <svg viewBox="0 0 120 120" width="96" height="96">
          <g stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.55">
            <path d="M34 28 V62 H58" />
            <path d="M34 62 V90 H58" />
          </g>
          <circle cx="34" cy="28" r="9" fill="currentColor" opacity="0.65" />
          <circle cx="66" cy="62" r="7" fill="currentColor" opacity="0.45" />
          <circle cx="66" cy="90" r="7" fill="currentColor" opacity="0.45" />
        </svg>
      </div>
      <h2 className="placeholder-title">Your JSON tree appears here</h2>
      <p className="placeholder-text">
        Paste or type JSON in the editor on the left, and json.ist will render an
        interactive, searchable tree.
      </p>
      <button type="button" className="btn btn--primary" onClick={onSample}>
        <SampleIcon />
        <span>Load sample JSON</span>
      </button>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  line?: number;
  column?: number;
  onRepair: () => void;
}

export function ErrorState({ message, line, column, onRepair }: ErrorStateProps) {
  return (
    <div className="placeholder placeholder--error">
      <div className="placeholder-art placeholder-art--error" aria-hidden="true">
        <AlertIcon size={56} />
      </div>
      <h2 className="placeholder-title">Invalid JSON</h2>
      <p className="placeholder-text">{message}</p>
      {line ? (
        <p className="placeholder-loc">
          Error near line <strong>{line}</strong>
          {column ? (
            <>
              , column <strong>{column}</strong>
            </>
          ) : null}
        </p>
      ) : null}
      <button type="button" className="btn btn--primary" onClick={onRepair}>
        <RepairIcon />
        <span>Try to repair</span>
      </button>
    </div>
  );
}
