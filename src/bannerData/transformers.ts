import type { TFile } from 'obsidian';
import { plug } from 'src/main';
import { getSetting } from 'src/settings';
import { FILENAME_KEY } from 'src/settings/structure';
import type { IconString } from '.';

type StringProperty = string | null | undefined;

/* YAML turns values like `banner_header: 2024` into numbers. Only text and numbers make sense as an
icon or header; anything else counts as not set */
const asText = (value: unknown): StringProperty => {
  if (value === null || typeof value === 'string') return value;
  return (typeof value === 'number') ? String(value) : undefined;
};

/* NOTE: There is a new regex known as /\p{RGI_Emoji}/v that can do emojis that are made of more
than one emoji, but the `v` flag is not yet compatible */
const EMOJI_REGEX = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{1F9B0}-\u{1F9B3}]+/gu;
const HEADER_KEY_REGEX = /{{(.+?)}}/g;

export const extractIconFromYaml = (raw: unknown): IconString | undefined => {
  const value = asText(raw);
  if (!value) return undefined;
  const match = value.match(EMOJI_REGEX);
  return match?.length
    ? { type: 'emoji', value: match.join('\u200d') }
    : { type: 'text', value: value.slice(0, 1) };
};

const parseHeader = (value: string, file: TFile): string => (
  value.replace(HEADER_KEY_REGEX, (match, keys: string) => {
    let parsed: unknown;
    for (const key of keys.split(',')) {
      if (parsed) break;

      const trimmedKey = key.trim();
      if (trimmedKey === FILENAME_KEY) {
        parsed = file.basename;
      } else {
        const property = plug.app.metadataCache.getFileCache(file)?.frontmatter?.[trimmedKey];
        parsed = Array.isArray(property) ? property[0] : property;
      }
    }
    return asText(parsed) || match;
  })
);

export const extractHeaderFromYaml = (raw: unknown, file: TFile): string | undefined => {
  const value = asText(raw);
  if (value === undefined) {
    return getSetting('useHeaderByDefault')
      ? parseHeader(getSetting('defaultHeaderValue'), file)
      : undefined;
  }
  if (value === null) return undefined;
  return parseHeader(value, file);
};
