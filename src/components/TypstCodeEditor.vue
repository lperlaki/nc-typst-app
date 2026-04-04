<template>
	<div ref="editorContainer" class="typst-code-editor" :class="{ 'is-loading': isLoading }">
		<div v-if="isLoading" class="editor-loading-overlay">
			<div class="loading-spinner" />
			<span>{{ t('typst', 'Initializing editor...') }}</span>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { EditorState, Extension } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, undo, redo } from '@codemirror/commands'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import { autocompletion, completionKeymap } from '@codemirror/autocomplete'
import { bracketMatching } from '@codemirror/language'
import { yCollab } from 'y-codemirror.next'
import * as Y from 'yjs'
import { WebrtcProvider } from 'y-webrtc'
import { getLoggerBuilder } from '@nextcloud/logger'
import { t } from '@nextcloud/l10n'
import { typstLanguage } from '../syntax/typst'

const logger = getLoggerBuilder().setApp("typst").build()

interface Props {
	ydoc: Y.Doc
	providerUrl?: string
	roomName?: string
	readOnly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
	providerUrl: undefined,
	roomName: 'typst-document',
	readOnly: false,
})

const emit = defineEmits<{
	ready: []
	error: [error: Error]
	contentChange: [content: string]
}>()

const editorContainer = ref<HTMLDivElement | null>(null)
const isLoading = ref(true)
let editorView: EditorView | null = null
let yUndoManager: Y.UndoManager | null = null
let provider: WebrtcProvider | null = null

// Create the CodeMirror extensions
function createExtensions(ytext: Y.Text): Extension[] {
	const extensions: Extension[] = [
		// Basic editor features
		lineNumbers(),
		highlightActiveLineGutter(),
		highlightActiveLine(),
		bracketMatching(),

		// History
		history(),

		// Search
		highlightSelectionMatches(),

		// Autocompletion
		autocompletion(),

		// Typst syntax highlighting
		typstLanguage,

		// Y.js collaboration
		yCollab(ytext, props.ydoc.awareness, {
			undoManager: yUndoManager!,
		}),

		// Keymaps
		keymap.of([
			...defaultKeymap,
			...historyKeymap,
			...searchKeymap,
			...completionKeymap,
		]),

		// Editor theme and styling
		EditorView.theme({
			'&': {
				height: '100%',
				fontSize: '14px',
				fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
			},
			'.cm-content': {
				padding: '16px',
			},
			'.cm-gutters': {
				backgroundColor: 'var(--color-background-dark)',
				borderRight: '1px solid var(--color-border)',
			},
			'.cm-activeLineGutter': {
				backgroundColor: 'var(--color-background-hover)',
			},
			'.cm-cursor': {
				borderLeftColor: 'var(--color-primary-element)',
			},
			'.cm-selectionBackground': {
				background: 'var(--color-primary-element-light)',
			},
			'.cm-ySelectionInfo': {
				position: 'absolute',
				top: '-1.4em',
				left: '-1px',
				padding: '2px 4px',
				borderRadius: '4px',
				fontSize: '12px',
				color: 'white',
				whiteSpace: 'nowrap',
				zIndex: '100',
			},
			'.cm-yLineMarker': {
				position: 'absolute',
				left: 0,
				width: '4px',
			},
		}),

		// Read-only mode
		props.readOnly ? EditorView.editable.of(false) : [],

		// Content change listener
		EditorView.updateListener.of((update) => {
			if (update.docChanged) {
				const content = ytext.toString()
				emit('contentChange', content)
			}
		}),
	]

	return extensions
}

// Initialize the editor
async function initializeEditor() {
	try {
		isLoading.value = true
		logger.debug('Initializing CodeMirror editor')

		// Get or create the Y.js text type
		const ytext = props.ydoc.getText('typst-content')

		// Create undo manager
		yUndoManager = new Y.UndoManager(ytext, {
			captureTimeout: 500,
		})

		// Create extensions
		const extensions = createExtensions(ytext)

		// Create initial state
		const state = EditorState.create({
			doc: ytext.toString(),
			extensions,
		})

		// Create editor view
		if (editorContainer.value) {
			editorView = new EditorView({
				state,
				parent: editorContainer.value,
			})

			logger.info('CodeMirror editor initialized')
			emit('ready')
		}

		// Setup WebRTC provider if URL is provided
		if (props.providerUrl) {
			setupProvider()
		}
	} catch (error) {
		const err = error instanceof Error ? error : new Error(String(error))
		logger.error('Failed to initialize editor', { error: err })
		emit('error', err)
	} finally {
		isLoading.value = false
	}
}

// Setup WebRTC provider for collaboration
function setupProvider() {
	if (!props.providerUrl) return

	try {
		provider = new WebrtcProvider(props.roomName, props.ydoc, {
			signaling: [props.providerUrl],
		})

		logger.info('WebRTC provider connected', { room: props.roomName })
	} catch (error) {
		logger.error('Failed to setup WebRTC provider', { error })
	}
}

// Cleanup
function destroyEditor() {
	if (editorView) {
		editorView.destroy()
		editorView = null
	}

	if (yUndoManager) {
		yUndoManager.destroy()
		yUndoManager = null
	}

	if (provider) {
		provider.destroy()
		provider = null
	}

	logger.debug('Editor destroyed')
}

// Lifecycle hooks
onMounted(() => {
	initializeEditor()
})

onBeforeUnmount(() => {
	destroyEditor()
})

// Watch for provider URL changes
watch(() => props.providerUrl, (newUrl) => {
	if (newUrl && !provider) {
		setupProvider()
	}
})

// Expose methods for parent component
defineExpose({
	getContent: () => props.ydoc.getText('typst-content').toString(),
	setContent: (content: string) => {
		const ytext = props.ydoc.getText('typst-content')
		props.ydoc.transact(() => {
			ytext.delete(0, ytext.length)
			ytext.insert(0, content)
		})
	},
	focus: () => {
		editorView?.focus()
	},
	undo: () => {
		if (editorView) {
			undo(editorView)
		}
	},
	redo: () => {
		if (editorView) {
			redo(editorView)
		}
	},
})
</script>

<style scoped>
.typst-code-editor {
	position: relative;
	width: 100%;
	height: 100%;
	overflow: hidden;
}

.editor-loading-overlay {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	background: var(--color-main-background);
	z-index: 10;
	gap: 16px;
}

.loading-spinner {
	width: 40px;
	height: 40px;
	border: 3px solid var(--color-border);
	border-top-color: var(--color-primary-element);
	border-radius: 50%;
	animation: spin 1s linear infinite;
}

@keyframes spin {
	to {
		transform: rotate(360deg);
	}
}

.is-loading {
	pointer-events: none;
}
</style>
