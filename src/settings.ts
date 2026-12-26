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

/** Quello che la scheda si aspetta dal plugin. */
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
			.setName('Animazioni')
			.setDesc('Se spente, restano solo i colori.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('always', 'Sempre attive')
					.addOption('system', 'Segui il sistema')
					.addOption('never', 'Sempre spente')
					.setValue(host.settings.motion)
					.onChange(async (value) => {
						host.settings.motion = value as Motion;
						await host.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName('Estensione del prefisso')
			.setDesc('Con "Paragrafo" il prefisso vale fino alla riga vuota o al prefisso successivo.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('line', 'Solo la riga')
					.addOption('paragraph', 'Paragrafo')
					.setValue(host.settings.scope)
					.onChange(async (value) => {
						host.settings.scope = value as Scope;
						await host.saveSettings();
					}),
			);
	}
}
