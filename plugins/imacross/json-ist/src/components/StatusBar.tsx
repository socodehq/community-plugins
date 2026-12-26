import { AlertIcon, CheckIcon } from "./Icons";
import { formatBytes, type JsonStats } from "../utils/json";

interface StatusBarProps {
  valid: boolean;
  empty: boolean;
  errorMessage?: string;
  errorLine?: number;
  errorColumn?: number;
  stats?: JsonStats;
}

export function StatusBar(props: StatusBarProps) {
  const { valid, empty, errorMessage, errorLine, errorColumn, stats } = props;

  if (empty) {
    return (
      <div className="statusbar statusbar--neutral">
        <span className="statusbar-dot" aria-hidden="true" />
        <span>Waiting for input</span>
      </div>
    );
  }

  if (!valid) {
    return (
      <div className="statusbar statusbar--error" role="alert">
        <AlertIcon size={15} />
        <span className="statusbar-msg">
          {errorMessage}
          {errorLine ? (
            <span className="statusbar-loc">
              {" "}
              (line {errorLine}
              {errorColumn ? `, column ${errorColumn}` : ""})
            </span>
          ) : null}
        </span>
      </div>
    );
  }

  return (
    <div className="statusbar statusbar--ok">
      <CheckIcon size={15} />
      <span>Valid JSON</span>
      {stats && (
        <span className="statusbar-stats">
          <span>{formatBytes(stats.bytes)}</span>
          <span>{stats.lines.toLocaleString()} lines</span>
          <span>{stats.keys.toLocaleString()} keys</span>
          <span>depth {stats.depth}</span>
        </span>
      )}
    </div>
  );
}
