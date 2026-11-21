<svelte:options accessors />

<script lang="ts">
  import type { TFile } from 'obsidian';
  import { updateBannerData } from 'src/bannerData';
  import type { IconString } from 'src/bannerData';
  import IconModal from 'src/modals/IconModal';
  import BannerImage from './BannerImage.svelte';
  import Error from './Error.svelte';
  import Header from './Header.svelte';
  import Loading from './Loading.svelte';
  import { fetchImage } from './utils';
  import type { Embedded } from '.';

  export let source: string | undefined = undefined;
  export let x = 0.5;
  export let y = 0.5;
  export let icon: IconString | undefined = undefined;
  export let header: string | undefined = undefined;
  export let lock = false;

  export let viewType: 'editing' | 'reading';
  export let file: TFile;
  export let embed: Embedded = false;

  const toggleLock = () => updateBannerData(file, { lock: !lock || undefined });
  const openIconModal = () => new IconModal(file).open();

  $: bannerX = x ?? 0.5;
  $: bannerY = y ?? 0.5;
  $: lockValue = lock ?? false;
  $: withBanner = !!source;
  $: isEmbed = !!embed;
</script>

<header
  class="obsidian-banner"
  class:editing={viewType === 'editing'}
  class:reading={viewType === 'reading'}
>
  <!-- IDEA: Add fade-in transition? -->
  {#if source}
    {#await fetchImage(source, file.path)}
      <Loading />
    {:then src}
      <BannerImage
        {src}
        x={bannerX}
        y={bannerY}
        lock={lockValue}
        {embed}
        on:drag-banner={async ({ detail }) => updateBannerData(file, detail)}
        on:toggle-lock={toggleLock}
      />
    {:catch error}
      <Error {error} />
    {/await}
  {/if}
  {#if icon || header}
    <Header
      {icon}
      {header}
      {withBanner}
      {isEmbed}
      on:open-icon-modal={openIconModal}
    />
  {/if}
</header>

<style lang="scss">
  // Stack the banner above the editor content (only in editors that hold a banner)
  :global(.cm-scroller:has(> .obsidian-banner-wrapper)) { flex-direction: column; }

  /* Parent banner wrapper styling. The banner bleeds out over the view's padding with negative
  margins and an auto width, so it fills the padding box exactly instead of relying on a
  `100% + margins` width that can overshoot. Obsidian's `--file-margins` is shorthand
  (`y x`) on most views, so use the per-axis variables; sidebar views only override the
  shorthand, with a single value */
  :global(.obsidian-banner-wrapper) {
    position: relative;
    --banners-margin-x: var(--file-margins-x);
    --banners-margin-y: var(--file-margins-y);
  }
  :global(:is(.mod-primary-split, .mod-secondary-split) .obsidian-banner-wrapper) {
    --banners-margin-x: var(--file-margins);
    --banners-margin-y: var(--file-margins);
  }
  :global(.obsidian-banner-wrapper.with-banner:not(.in-internal-embed)) {
    width: auto;
    align-self: stretch;
    margin: calc(-1 * var(--banners-margin-y)) calc(-1 * var(--banners-margin-x));
    margin-bottom: var(--banners-margin-y);
  }
  :global(.obsidian-banner-wrapper.with-banner.in-popover) {
    margin-bottom: 0;
  }
  :global(.obsidian-banner-wrapper.without-banner) {
    width: 100%;
    max-width: var(--file-line-width);
    margin: 0 auto;
  }

  .obsidian-banner {
    width: 100%;
    user-select: none;
  }
</style>
