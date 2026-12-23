import { Notice, requestUrl } from 'obsidian';
import {
  IMAGE_EXTENSIONS,
  MIME_TYPES,
  extractBannerDataFromFile,
  updateBannerData
} from 'src/bannerData';
import { plug } from 'src/main';
import { URL_REGEX } from './utils';

// The extension for a download, or null if the name already has one. Throws if it isn't an image
export const extensionFor = (filename: string, contentType = ''): string | null => {
  const type = contentType.split(';')[0].trim().toLowerCase();
  const extensions = MIME_TYPES[type];
  if (type && !extensions) throw new Error(`Expected an image, but got "${type}"`);
  const ext = filename.split('.').pop()!.toLowerCase();
  if (filename.includes('.') && IMAGE_EXTENSIONS.includes(ext)) return null;
  if (!extensions) throw new Error('The server did not say what type of file this is');
  return extensions[0];
};

export const canRunCommand = (): boolean => {
  const file = plug.app.workspace.getActiveFile();
  return !!(file && URL_REGEX.test(extractBannerDataFromFile(file).source));
};

const downloadBanner = async () => {
  const file = plug.app.workspace.getActiveFile()!;
  const src = extractBannerDataFromFile(file).source;
  try {
    const { arrayBuffer, headers } = await requestUrl(src);
    const imgName = decodeURIComponent(new URL(src).pathname.split('/').pop()!) || 'banner';
    const contentType = Object.entries(headers)
      .find(([name]) => name.toLowerCase() === 'content-type')?.[1];
    const ext = extensionFor(imgName, contentType);
    const path = await plug.app.vault.getAvailablePathForAttachments(imgName, ext, file.path);
    const image = await plug.app.vault.createBinary(path, arrayBuffer);
    const link = plug.app.fileManager.generateMarkdownLink(image, file.path).slice(1);
    await updateBannerData(file, { source: link });
    new Notice(`Downloaded the banner to ${image.path} and linked the note to it!`);
  } catch (error) {
    new Notice('Couldn\'t download the image into the vault!');
    console.error(error);
  }
};

export default downloadBanner;
