# SOCode community plugins

Plugins made by the community for [SOCode](https://socode.dev)'s plugin store. Every release is
built here from its source and approved by a person.

## Sending a plugin

1. Make it and try it in SOCode: [how to build a plugin](https://socode.dev/docs/plugins).
2. Fork this repository and put the plugin's **sources** in `plugins/<your GitHub login>/<plugin id>/`,
   with a `store.json`, a `README.md`, a `CHANGELOG.md`, an icon and an open-source licence.
3. Check it: `/Applications/SOCode.app/Contents/MacOS/socode-gpui plugin validate --store <folder>`
4. Open a pull request. The checks and an AI note answer in a comment, then a reviewer looks at it.

To update a plugin, raise its `version`, add a section to its `CHANGELOG.md` and open a pull request.
Merged plugins reach the store soon after, with no key or token on your side.

## What is refused

- Malware, plugins that do not work, and copyright violations.
- Minified, obfuscated or compiled code in place of its source.
- `artifacts` in the manifest: programs are built here, not downloaded from elsewhere.
- Code downloaded and run after the review.
- Collecting or sending data without saying so in the README.
- Advertising, selling inside the plugin, and copies of a listed plugin.
- "SOCode" or "official" in the name. Other product names are fine.

A plugin may need an account or a paid service if its README says so. Nobody judges whether a plugin
is useful.

Found a bad plugin? Use **Report** on its store page.

## For reviewers

- One approval merges. Native plugins and those with hooks, agent, database or browser access get a
  full read of the code.
- A serious AI note blocks the merge. Answer it with a comment: `/accept-note <why it is fine>`.
- The repository variable `AI_REVIEW` set to `off` stops the AI review.
- This repository holds no signing key. `socodehq/official-plugins` publishes both shelves.
