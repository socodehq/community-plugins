/**
 * Numbers a double cannot hold (long ids, 1e400): JSON.parse rounds them, so
 * the way they are written is kept beside the parsed document, by the object
 * or array they are in.
 */

type Holder = object;

const written = new WeakMap<Holder, Map<string, string>>();
let any = false;

/** What a document must contain before it is worth looking at every number. */
const SUSPECT = /\d[\d.]{15}|\d[eE][+-]?\d/;

interface WithRaw {
  rawJSON?: (text: string) => unknown;
}

function keep(holder: Holder, key: string, source: string): void {
  let numbers = written.get(holder);
  if (!numbers) written.set(holder, (numbers = new Map()));
  numbers.set(key, source);
  any = true;
}

export function parseExact(text: string): unknown {
  if (!SUSPECT.test(text)) return JSON.parse(text);
  // `context.source` is missing in older browsers, where numbers are rounded.
  return JSON.parse(text, function (this: Holder, key: string, value: unknown, context?: { source?: string }) {
    if (typeof value === "number" && context?.source && String(value) !== context.source) keep(this, key, context.source);
    return value;
  } as (this: unknown, key: string, value: unknown) => unknown);
}

/** How the number at `key` is written, when it says more than the parsed one. */
export function writtenNumber(holder: unknown, key: string | number): string | undefined {
  return any && typeof holder === "object" && holder !== null ? written.get(holder)?.get(String(key)) : undefined;
}

/** For a value that was copied to another object. */
export function copyWritten(from: Holder, key: string, to: Holder, name: string): void {
  const source = writtenNumber(from, key);
  if (source !== undefined) keep(to, name, source);
}

export function stringifyExact(value: unknown, indent?: number | "\t"): string {
  const { rawJSON } = JSON as WithRaw;
  if (!any || !rawJSON) return JSON.stringify(value, null, indent);
  return JSON.stringify(
    value,
    function (this: unknown, key: string, child: unknown) {
      const source = writtenNumber(this, key);
      return source === undefined ? child : rawJSON(source);
    },
    indent,
  );
}
