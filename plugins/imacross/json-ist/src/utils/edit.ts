/**
 * What was typed in an edit field, as JSON text: valid JSON is taken as it is
 * written (`42`, `true`, `{"a":1}`), anything else becomes a string.
 */
export function typedValue(raw: string): string {
  const text = raw.trim();
  try {
    JSON.parse(text);
    return text;
  } catch {
    return JSON.stringify(text.length === 0 ? "" : raw);
  }
}
