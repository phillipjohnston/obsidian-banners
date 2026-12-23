/* Stand-ins for Obsidian, the plugin instance and the settings */
export class TFile { path = ''; name = ''; basename = ''; extension = ''; }
export class TFolder { path = ''; children: unknown[] = []; }
export class Notice { constructor(public text: string) {} }
export class FuzzySuggestModal {
  app = plug.app;
  containerEl = { addClass() {} };
  setPlaceholder() {}
}
export const Keymap = { isModifier: () => false };
export const editorInfoField = {};
export const parseYaml = () => null;
export const requestUrl = () => Promise.reject(new Error('offline'));

export const settings: Record<string, unknown> = { frontmatterField: 'banner' };
export const getSetting = (key: string) => settings[key];

export const vault = {
  frontmatter: {} as Record<string, unknown>,
  writes: 0,
  folder: null as unknown
};
export const plug = {
  app: {
    vault: { getAbstractFileByPath: () => vault.folder, getFiles: () => []},
    metadataCache: { getFileCache: () => ({ frontmatter: vault.frontmatter }) },
    fileManager: {
      processFrontMatter: (_: unknown, change: (fm: Record<string, unknown>) => void) => {
        vault.writes++;
        change(vault.frontmatter);
        return Promise.resolve();
      }
    }
  }
};
export default class {}
