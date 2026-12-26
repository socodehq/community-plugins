# json.ist

Explore and edit `.json`, `.geojson` and `.har` files in SOCode with [json.ist](https://json.ist).
Files open as text, as before; the view switch above the editor shows them in json.ist.

- **Tree, table or columns** beside the text. A table needs a list of objects; click a heading to
  sort.
- **Search** keys and values, or type a JSONPath such as `$..items[?(@.price > 100)]`. What it
  finds can be set, masked or deleted all at once.
- **Edit in the tree**: double-click a value or a key. Only that part of the file changes; the
  layout, the order of keys and long numbers stay as they are written.
- **Format, minify, sort keys** and **repair** broken JSON: trailing commas, single quotes, comments.
- **Convert** to and from YAML, CSV and TOML.
- JSON inside a string opens in place with the `{…}` button beside it.
- When an agent or another app changes the file while you edit, both changes are kept if they are to
  different keys.

## What it does not do

- JSON with comments does not show as a tree. **Repair** takes the comments out, so leave files such
  as `tsconfig.json` to the text editor.
- YAML and TOML output rounds numbers with more than about 16 digits.

It works offline: the page can load nothing from the network.

## Building

`npm ci --ignore-scripts && npm run build` writes `editor/` and `THIRD_PARTY_NOTICES.txt`, then runs
the tests.

`src/` is a copy of the website's sources. Change them there, then run
`node sync.mjs <json.ist checkout>`.

Bundled software is listed in `THIRD_PARTY_NOTICES.txt`.
