import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';

export type Motion = 'always' | 'system' | 'never';
export type Scope = 'line' | 'paragraph';

export interface EffectSettings {
	motion: Motion;
	scope: Scope;
}

export const DEFAULT_SETTINGS: EffectSettings = {
	motion: 'always',
	scope: 'line',
};

/** What the settings tab expects from the plugin. */
export interface SettingsHost extends Plugin {
	settings: EffectSettings;
	saveSettings(): Promise<void>;
}

export class EffectSettingTab extends PluginSettingTab {
	constructor(app: App, private host: SettingsHost) {
		super(app, host);
	}

	display(): void {
		const { containerEl, host } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName('Animations')
			.setDesc('When off, only the colors remain.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('always', 'Always on')
					.addOption('system', 'Follow system')
					.addOption('never', 'Always off')
					.setValue(host.settings.motion)
					.onChange(async (value) => {
						host.settings.motion = value as Motion;
						await host.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Prefix scope')
			.setDesc('Choose whether a prefix affects only its own line, or everything up to the next blank line or prefix.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('line', 'Single line')
					.addOption('paragraph', 'Whole paragraph')
					.setValue(host.settings.scope)
					.onChange(async (value) => {
						host.settings.scope = value as Scope;
						await host.saveSettings();
					}),
			);
	}
}
