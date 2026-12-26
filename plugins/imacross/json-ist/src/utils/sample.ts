import type { JsonValue } from "./json";

/** A representative sample document that exercises every value type. */
export const SAMPLE_JSON: JsonValue = {
  app: "json.ist",
  version: "1.0.0",
  description: "A modern JSON viewer & tree explorer",
  released: true,
  rating: 4.9,
  downloads: 128450,
  homepage: "https://json.ist",
  tags: ["json", "viewer", "formatter", "tree", "developer-tools"],
  features: {
    formatting: true,
    minify: true,
    validation: true,
    treeView: true,
    search: true,
    darkMode: true,
    offline: true,
  },
  maintainers: [
    {
      name: "Ada Lovelace",
      role: "Lead",
      active: true,
      contributions: 342,
      links: { github: "https://github.com/ada", email: "ada@json.ist" },
    },
    {
      name: "Alan Turing",
      role: "Core",
      active: false,
      contributions: 187,
      links: { github: "https://github.com/alan", email: null },
    },
  ],
  stats: {
    stars: 9821,
    forks: 412,
    openIssues: 7,
    languages: ["TypeScript", "CSS", "HTML"],
    coverage: 0.94,
  },
  metadata: {
    nested: {
      deeply: {
        value: "json.ist handles deeply nested structures with ease",
        level: 4,
        empty: {},
        emptyList: [],
      },
    },
  },
};

export const SAMPLE_JSON_STRING = JSON.stringify(SAMPLE_JSON, null, 2);
