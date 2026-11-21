# Banners (personal fork)

Personal fork of [noatpad/obsidian-banners](https://github.com/noatpad/obsidian-banners) 2.0 beta, used only in the PARA vault as a submodule at `.obsidian/plugins/phillip-banners`. It is not published to the community plugin store. The plugin ID is still `obsidian-banners`.

## Changes from upstream

- Banner headers only show when the note has a banner image
- Setting to hide banner headers in internal embeds
- Banners are not created in detached render containers (e.g., Live Preview table cells)
- Removed the 1.x migration code (settings updater, legacy source syntax updater)
- Removed the **Paste banner from clipboard** command
- Editing view reads frontmatter from the editor state, so undo/redo and source edits update the banner immediately
- Reading view rerenders fully on setting changes, so internal embeds pick up the change
- Banner margins use Obsidian's `--file-margins-x`/`--file-margins-y`, fixing mobile horizontal overflow

## Frontmatter

Default field prefix is `banner` (setting: **Frontmatter field name**).

```yaml
banner: "[[image.png]]"   # URL or internal link; quote internal links
banner_x: 0.5             # 0-1 focal point
banner_y: 0.5
banner_lock: true         # disable drag repositioning
banner_icon: 🌲           # emoji or text
banner_header: Title      # header text; {{filename}} placeholder supported
```

## Development

Uses npm (Node version in `.tool-versions`).

```sh
npm install
npm run build             # production build -> main.js, styles.css in this directory
npm run start             # watch mode
npm run lint
npx tsc --noEmit          # type check
```

The build writes into the plugin folder itself, so a build is live in the vault after reloading the plugin:

```sh
obsidian plugin:reload id=obsidian-banners
```

Watch mode can also copy output to another vault: set `DEVDIR` (environment or `.env`) to that vault's plugin folder.

After committing here, bump the submodule ref in PARA with a separate commit.
