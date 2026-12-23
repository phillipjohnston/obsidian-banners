import { plug } from 'src/main';
import { prepareCssSettingListener } from './CssSettingsHandler';
import { SettingsTab } from './SettingsTab';
import { rawSettings } from './store';
import { DEFAULT_SETTINGS, LENGTH_SETTINGS, TEXT_SETTINGS } from './structure';
import type { BannerSettings, LengthValue } from './structure';

export const saveSettings = async (changed: Partial<BannerSettings> = {}) => {
  await plug.saveData(plug.settings);
  rawSettings.set(plug.settings);
  plug.events.trigger('setting-change', changed);
};

export const loadSettings = async () => {
  const data = (await plug.loadData()) ?? {};
  const stored = JSON.stringify(data);
  // Drop nulls so defaults apply, and keys no longer in the settings schema
  for (const [key, val] of Object.entries(data)) {
    if (val === null || !Object.hasOwn(DEFAULT_SETTINGS, key)) delete data[key];
  }

  // Apply default settings where needed
  const settings = Object.assign({}, DEFAULT_SETTINGS, data) as BannerSettings;

  for (const [key, val] of Object.entries(settings) as [keyof BannerSettings, unknown][]) {
    if (
      DEFAULT_SETTINGS[key] === val &&
      (typeof val === 'number' || TEXT_SETTINGS.includes(key))
    ) delete settings[key];
  }

  // Load up settings and settings tab. Only write the file when something was cleaned up
  plug.settings = settings;
  if (JSON.stringify(settings) === stored) rawSettings.set(settings);
  else await saveSettings();
  prepareCssSettingListener();
  plug.addSettingTab(new SettingsTab());
};

export const parseCssSetting = (value: LengthValue): string => (
  typeof value === 'number' ? `${value}px` : value
);

export const getSetting = <T extends keyof BannerSettings>(key: T): BannerSettings[T] => {
  const value = plug.settings[key] ?? DEFAULT_SETTINGS[key];
  return LENGTH_SETTINGS.includes(key)
    ? parseCssSetting(value as string) as BannerSettings[T]
    : value;
};
