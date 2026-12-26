// The parts of json.ist that only the website shows. They are not copied here (sync.mjs), and the
// build puts empty components in their place.
export const COMPONENTS = ['Header', 'TabBar', 'DiffView', 'Base64ImageView', 'TextToolsView']
export const FILES = [
  ...COMPONENTS.map((name) => `components/${name}.tsx`),
  'utils/base64Image.ts',
  'utils/jsonDiff.ts',
  'utils/stringTools.ts'
]
