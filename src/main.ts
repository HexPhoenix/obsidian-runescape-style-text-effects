import type { Extension } from '@codemirror/state';
import { MarkdownView, Plugin } from 'obsidian';
import { createLiveExtension } from './live';
import { processReadingView } from './reading';
import { DEFAULT_SETTINGS, EffectSettingTab } from './settings';
import type { EffectSettings } from './settings';

export default class ChatEffectsPlugin extends Plugin {
	settings: EffectSettings = DEFAULT_SETTINGS;

	/** Obsidian rilegge questo array a ogni updateOptions() */
	private editorExtensions: Extension[] = [];

	async onload() {
		const saved = (await this.loadData()) as Partial<EffectSettings> | null;
		this.settings = { ...DEFAULT_SETTINGS, ...saved };

		this.registerMarkdownPostProcessor((el) => processReadingView(el, this.settings.scope));
		this.editorExtensions.push(createLiveExtension(this.settings.scope));
		this.registerEditorExtension(this.editorExtensions);
		this.addSettingTab(new EffectSettingTab(this.app, this));

		this.app.workspace.onLayoutReady(() => this.applyMotion());
		this.registerEvent(this.app.workspace.on('window-open', () => this.applyMotion()));
	}

	onunload() {
		this.bodies().forEach((body) => body.classList.remove('osrs-motion-system', 'osrs-motion-never'));
	}

	/** Salva e aggiorna subito le note aperte. */
	async saveSettings() {
		await this.saveData(this.settings);
		this.applyMotion();

		this.editorExtensions[0] = createLiveExtension(this.settings.scope);
		this.app.workspace.updateOptions();
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view instanceof MarkdownView) leaf.view.previewMode.rerender(true);
		});
	}

	/** Le animazioni si spengono dal CSS, con una classe sul <body>. */
	private applyMotion() {
		const { motion } = this.settings;
		this.bodies().forEach((body) => {
			body.classList.toggle('osrs-motion-system', motion === 'system');
			body.classList.toggle('osrs-motion-never', motion === 'never');
		});
	}

	/** Finestra principale più eventuali finestre staccate. */
	private bodies(): Set<HTMLElement> {
		const bodies = new Set([document.body]);
		this.app.workspace.iterateAllLeaves((leaf) => {
			bodies.add(leaf.view.containerEl.ownerDocument.body);
		});
		return bodies;
	}
}
