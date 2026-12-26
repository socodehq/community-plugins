/**
 * Three-way merge of a JSON document, used when the file changed on disk
 * (an agent, git, another editor) while the page holds unsaved edits.
 *
 * Objects merge key by key, so an outside change to one key and a local
 * change to another both survive. Anything else that both sides changed
 * keeps the local edit. If any side does not parse, the local text wins:
 * the user's buffer is never thrown away.
 */

import { indentOf, layOut, parseSource } from "./source";

/** A value as minified JSON text; undefined where a side has none. */
type Slot = string | undefined;

/** An object's members, or null for any other value. */
function membersOf(text: Slot): Map<string, string> | null {
  const members = text?.startsWith("{") ? parseSource(text).members : undefined;
  return members && text !== undefined
    ? new Map(members.map((m) => [m.key, text.slice(m.value.start, m.value.end)]))
    : null;
}

function mergeValue(ancestor: Slot, outside: Slot, mine: Slot): Slot {
  if (mine === ancestor) return outside;
  if (outside === ancestor) return mine;
  const [a, o, m] = [ancestor, outside, mine].map(membersOf);
  if (!a || !o || !m) return mine;
  // Local key order first, then keys only the outside version added.
  const merged = [...new Set([...m.keys(), ...o.keys()])].flatMap((key) => {
    const value = mergeValue(a.get(key), o.get(key), m.get(key));
    return value === undefined ? [] : [`${JSON.stringify(key)}:${value}`];
  });
  return `{${merged.join(",")}}`;
}

export function mergeJsonText(ancestor: string, outside: string, mine: string): string {
  if (mine === ancestor) return outside;
  if (outside === ancestor || outside === mine) return mine;
  try {
    for (const text of [ancestor, outside, mine]) JSON.parse(text);
  } catch {
    return mine;
  }
  const [a, o, m] = [ancestor, outside, mine].map((text) => layOut(text, "").trim());
  const merged = mergeValue(a, o, m);
  if (merged === undefined || merged === m) return mine;
  if (merged === o) return outside;
  return layOut(merged, indentOf(mine)) + (mine.endsWith("\n") ? "\n" : "");
}
