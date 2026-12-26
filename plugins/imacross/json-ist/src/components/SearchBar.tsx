import { CloseIcon, SearchIcon } from "./Icons";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  matchCount: number;
  disabled: boolean;
  /** Query is in JSONPath mode (starts with $). */
  jsonPathMode?: boolean;
  /** JSONPath parse error, when the query can't be evaluated. */
  queryError?: string;
}

export function SearchBar({
  value,
  onChange,
  matchCount,
  disabled,
  jsonPathMode = false,
  queryError,
}: SearchBarProps) {
  return (
    <div className="searchbar">
      <span className="searchbar-icon" aria-hidden="true">
        <SearchIcon />
      </span>
      <input
        type="search"
        className="searchbar-input"
        placeholder="Search keys & values — or $.path[*] to query"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label="Search JSON keys and values, or query with JSONPath"
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
      />
      {jsonPathMode && (
        <span
          className={`searchbar-mode${queryError ? " is-error" : ""}`}
          title={queryError ?? "JSONPath query"}
        >
          {queryError ? "invalid path" : "JSONPath"}
        </span>
      )}
      {value && (
        <>
          <span className="searchbar-count" aria-live="polite">
            {matchCount} {matchCount === 1 ? "match" : "matches"}
          </span>
          <button
            type="button"
            className="searchbar-clear"
            onClick={() => onChange("")}
            aria-label="Clear search"
          >
            <CloseIcon size={14} />
          </button>
        </>
      )}
    </div>
  );
}
