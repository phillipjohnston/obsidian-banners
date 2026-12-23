import type { EditorState, Text } from '@codemirror/state';
import { Notice, editorInfoField, parseYaml } from 'obsidian';
import type { TFile } from 'obsidian';
import { plug } from '../main';
import { getSetting } from '../settings';
import { extractHeaderFromYaml, extractIconFromYaml } from './transformers';

interface ReadProperty {
  key: keyof BannerData;
  transform?: (value: any, file: TFile) => any;
}

export interface IconString {
  type: 'text' | 'emoji';
  value: string;
}

// NOTE: This must have every key in `BannerData` and its corresponding type
export interface BannerDataWrite {
  source: string;
  x: number;
  y: number;
  icon: string;
  header: string | null;
  lock: boolean;
}

/* NOTE: These are cherry-picked from the mime-db repo (https://github.com/jshttp/mime-db)
('cause heaven forbid I download a 200kb JSON file for a handful of types) */
export const MIME_TYPES: Record<string, string[]> = {
  'image/apng': ['apng'],
  'image/avif': ['avif'],
  'image/gif': ['gif'],
  'image/jpeg': ['jpg', 'jpeg', 'jpe'],
  'image/png': ['png'],
  'image/webp': ['webp']
};
export const IMAGE_EXTENSIONS = Object.values(MIME_TYPES).flat();

/* NOTE: These are bi-directional maps between YAML banner keys and `BannerData` keys,
to help read, write, & transform banner data between them */
// Read: YAML -> BannerData key/transform
const READ_MAP: Record<string, ReadProperty> = {
  '': { key: 'source' },
  x: { key: 'x' },
  y: { key: 'y' },
  icon: {
    key: 'icon',
    transform: extractIconFromYaml
  },
  header: {
    key: 'header',
    transform: extractHeaderFromYaml
  },
  lock: { key: 'lock' }
} as const;

// Write: BannerData -> YAML suffix
const WRITE_MAP: Record<keyof BannerData, string> = {
  source: '',
  x: 'x',
  y: 'y',
  icon: 'icon',
  header: 'header',
  lock: 'lock'
} as const;

const YAML_DELIMITER = /^---\s*$/;

// Pull the raw frontmatter block out of an editor document
export const getYamlFromDoc = (doc: Text): string => {
  if (!YAML_DELIMITER.test(doc.line(1).text)) return '';
  for (let n = 2; n <= doc.lines; n++) {
    const line = doc.line(n);
    if (YAML_DELIMITER.test(line.text)) return doc.sliceString(doc.line(2).from, line.from);
  }
  return '';
};

const getYamlKey = (suffix: string) => {
  const prefix = getSetting('frontmatterField');
  return suffix ? `${prefix}_${suffix}` : prefix;
};

// Extract banner data from a given frontmatter-like object (key:value form)
export const extractBannerData = (
  frontmatter: Record<string, unknown> = {},
  file: TFile
): BannerData => {
  const data = Object.entries(READ_MAP).reduce((data, [suffix, item]) => {
    const { key, transform } = item;
    const yamlKey = getYamlKey(suffix);
    const rawValue = frontmatter[yamlKey];
    data[key] = transform ? transform(rawValue, file) : rawValue;
    return data;
  }, {} as Record<keyof BannerData, unknown>) as BannerData;

  // Headers (default or explicit) only show alongside a banner image
  if (!data.source) data.header = '';
  return data;
};

// Whether a file sets its own header, even if it isn't shown
export const hasHeaderProperty = (file: TFile): boolean => (
  plug.app.metadataCache.getFileCache(file)?.frontmatter?.[getYamlKey('header')] !== undefined
);

// Helper to extract banner data from a given file
export const extractBannerDataFromFile = (file: TFile): BannerData => {
  const { frontmatter } = plug.app.metadataCache.getFileCache(file) ?? {};
  return extractBannerData(frontmatter, file);
};

/* Helper to parse raw frontmatter to get banner metadata. Reads the transaction's own document
rather than the view's cached text, which lags behind undos, redos, and source-mode edits */
export const extractBannerDataFromState = (state: EditorState): BannerData => {
  const { file } = state.field(editorInfoField);
  const yaml = getYamlFromDoc(state.doc);
  try {
    const frontmatter = (parseYaml(yaml) ?? {}) as Record<string, unknown>;
    return extractBannerData(frontmatter, file!);
  } catch (error) {
    return extractBannerData({}, file!);
  }
};

// Upsert banner data into the frontmatter with its associated field
export const updateBannerData = async (file: TFile, bannerData: Partial<BannerDataWrite>) => {
  const changes = Object.entries(bannerData) as [keyof BannerData, unknown][];
  if (!changes.length) return;
  try {
    await plug.app.fileManager.processFrontMatter(file, (frontmatter) => {
      for (const [dataKey, val] of changes) {
        const yamlKey = getYamlKey(WRITE_MAP[dataKey]);
        if (val === undefined) delete frontmatter[yamlKey];
        else frontmatter[yamlKey] = val;
      }
    });
  } catch (error) {
    new Notice(`Couldn't update the banner of "${file.basename}". Are its properties valid?`);
    console.error(error);
  }
};
