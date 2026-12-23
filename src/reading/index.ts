import type { MarkdownPostProcessor } from 'obsidian';
import {
  createBanner,
  isBannerAttached,
  updateBanner,
  destroyBanner,
  pruneDetachedBanners,
  shouldDisplayBanner
} from 'src/banner';
import type { BannerProps, Embedded } from 'src/banner';
import { extractBannerData } from 'src/bannerData';
import { plug } from 'src/main';
import { getSetting } from 'src/settings';
import { iterateMarkdownLeaves, registerSettingChangeEvent } from 'src/utils';

/* Fully rerender every reading view so internal embeds rebuild too (marking only some sections
dirty left embedded notes' banners stale). Banners inside emptied sections are dropped here and
recreated by the post-processor */
const rerender = () => {
  for (const leaf of plug.app.workspace.getLeavesOfType('markdown')) {
    leaf.view.previewMode?.rerender(true);
  }
  pruneDetachedBanners();
};

const isEmbedded = (containerEl: HTMLElement): Embedded => {
  if (containerEl.closest('.internal-embed')) return 'internal';
  if (containerEl.closest('.popover')) return 'popover';
  return false;
};

const postprocessor: MarkdownPostProcessor = (el, ctx) => {
  const {
    docId,
    containerEl,
    frontmatter,
    sourcePath
  } = ctx;

  /* Obsidian also runs post-processors on fragments that aren't a note's preview (e.g. each
  Live Preview table cell), which render into a detached container. Skip those */
  const parent = containerEl.parentElement;
  if (!parent || containerEl.closest('.cm-table-widget, .table-cell-wrapper')) return;

  // Only show banners in embeds when allowed
  const embed = isEmbedded(containerEl);
  if (
    (embed === 'internal' && !getSetting('showInInternalEmbed')) ||
    (embed === 'popover' && !getSetting('showInPopover'))
  ) return;

  /* Other plugins render text that doesn't belong to a note (e.g. the Pandoc plugin when
  publishing). There is no file to take a header or image from, so there is no banner either */
  const file = plug.app.metadataCache.getFirstLinkpathDest(sourcePath, '/');
  if (!file) {
    destroyBanner(docId);
    return;
  }

  const bannerData = extractBannerData(frontmatter, file);
  if (embed === 'internal' && !getSetting('showHeaderInInternalEmbed')) {
    bannerData.header = '';
  }

  if (shouldDisplayBanner(bannerData)) {
    const props: BannerProps = {
      ...bannerData,
      file,
      embed,
      viewType: 'reading'
    };
    if (isBannerAttached(docId)) {
      updateBanner(props, docId);
    } else {
      destroyBanner(docId);
      createBanner(props, parent, docId);
    }
  } else {
    destroyBanner(docId);
  }
};

export const loadPostProcessor = () => {
  plug.registerMarkdownPostProcessor(postprocessor);
  rerender();
};

export const registerReadingBannerEvents = () => {
  registerSettingChangeEvent([
    'frontmatterField',
    'showInInternalEmbed',
    'showHeaderInInternalEmbed',
    'useHeaderByDefault',
    'defaultHeaderValue'
  ], rerender);
  plug.registerEvent(plug.app.vault.on('rename', rerender));

  // Edge case when switching from a note with a banner to a banner with no data to postprocess
  plug.registerEvent(plug.app.workspace.on('layout-change', () => {
    iterateMarkdownLeaves((leaf) => {
      if (!leaf.view.file?.stat?.size && leaf.view.previewMode?.docId) {
        destroyBanner(leaf.view.previewMode.docId);
      }
    }, 'reading');
  }));
};
