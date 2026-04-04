<template>
	<div class="typst-editor">
		<!-- Toolbar -->
		<div class="typst-editor__toolbar">
			<div class="typst-editor__toolbar-left">
				<h2 class="typst-editor__title">
					{{ fileName || 'Untitled.typ' }}
				</h2>
				<span v-if="isDirty" class="typst-editor__unsaved-indicator" title="Unsaved changes">●</span>
				<span v-if="lastSaved" class="typst-editor__saved-indicator">
					Saved {{ formatTime(lastSaved) }}
				</span>
			</div>

			<div class="typst-editor__toolbar-center">
				<!-- View mode toggle -->
				<div class="typst-editor__view-toggle">
					<button
						:class="{ active: viewMode === 'editor' }"
						@click="setViewMode('editor')"
						title="Editor Only"
					>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M2 2h12v12H2z" stroke="currentColor" stroke-width="1.5"/>
							<path d="M4 5h8M4 8h8M4 11h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					</button>
					<button
						:class="{ active: viewMode === 'split' }"
						@click="setViewMode('split')"
						title="Split View"
					>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M2 2h12v12H2z" stroke="currentColor" stroke-width="1.5"/>
							<path d="M8 2v12" stroke="currentColor" stroke-width="1.5"/>
							<path d="M4 5h3M4 8h3M4 11h2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					</button>
					<button
						:class="{ active: viewMode === 'preview' }"
						@click="setViewMode('preview')"
						title="Preview Only"
					>
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M2 2h12v12H2z" stroke="currentColor" stroke-width="1.5"/>
							<path d="M5 5h6M5 8h6M5 11h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					</button>
				</div>
			</div>

			<div class="typst-editor__toolbar-right">
				<!-- Compilation status -->
				<div class="typst-editor__compile-status" :class="compileStatusClass">
					<svg v-if="isCompiling" width="16" height="16" viewBox="0 0 16 16" fill="none">
						<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5" stroke-dasharray="28" stroke-dashoffset="10">
							<animateTransform attributeName="transform" type="rotate" from="0 8 8" to="360 8 8" dur="1s" repeatCount="indefinite"/>
						</circle>
					</svg>
					<svg v-else-if="compileSuccess" width="16" height="16" viewBox="0 0 16 16" fill="none">
						<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/>
						<path d="M5 8l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
					<svg v-else-if="compileError" width="16" height="16" viewBox="0 0 16 16" fill="none">
						<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/>
						<path d="M6 6l4 4M10 6l-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
					<span>{{ compileStatusText }}</span>
				</div>

				<!-- Compile button -->
				<button class="typst-editor__compile-btn" :disabled="isCompiling" @click="compile">
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M4 2l10 6-10 6V2z" fill="currentColor"/>
					</svg>
					Compile
				</button>

				<!-- Save button -->
				<button class="typst-editor__save-btn" :disabled="!isDirty || isSaving" @click="save">
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M13 14H3a1 1 0 01-1-1V3a1 1 0 011-1h8l3 3v8a1 1 0 01-1 1z" stroke="currentColor" stroke-width="1.5"/>
						<path d="M11 14v-4H5v4M4 2v3h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
					Save
				</button>
			</div>
		</div>

		<!-- Main Content -->
		<div class="typst-editor__content">
			<!-- Editor Only Mode -->
			<div v-if="viewMode === 'editor'" class="typst-editor__pane">
				<TypstCodeEditor
					ref="codeEditor"
					:ydoc="ydoc"
					:read-only="readOnly"
					@content-change="onContentChange"
					@ready="onEditorReady"
					@error="onEditorError"
				/>
			</div>

			<!-- Preview Only Mode -->
			<div v-else-if="viewMode === 'preview'" class="typst-editor__pane">
				<TypstPreview
					:pdf-data="pdfData"
					@retry="compile"
				/>
			</div>

			<!-- Split Mode -->
			<Splitpanes v-else class="typst-editor__splitpanes" @resize="onSplitResize">
				<Pane :size="editorPaneSize" min-size="20" max-size="80">
					<div class="typst-editor__pane">
						<TypstCodeEditor
							ref="codeEditor"
							:ydoc="ydoc"
							:read-only="readOnly"
							@content-change="onContentChange"
							@ready="onEditorReady"
							@error="onEditorError"
						/>
					</div>
				</Pane>
				<Pane :size="previewPaneSize" min-size="20" max-size="80">
					<div class="typst-editor__pane">
						<TypstPreview
							:pdf-data="pdfData"
							@retry="compile"
						/>
					</div>
				</Pane>
			</Splitpanes>
		</div>

		<!-- Error Panel -->
		<Transition name="slide-up">
			<div v-if="showErrorPanel && compileErrors.length > 0" class="typst-editor__error-panel">
				<div class="typst-editor__error-header">
					<h3>Compilation Errors</h3>
					<button class="typst-editor__close-error-btn" @click="showErrorPanel = false">
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					</button>
				</div>
				<div class="typst-editor__error-list">
					<div
						v-for="(error, index) in compileErrors"
						:key="index"
						class="typst-editor__error-item"
						:class="`severity-${error.severity}`"
					>
						<span class="typst-editor__error-severity">{{ error.severity }}</span>
						<span class="typst-editor__error-message">{{ error.message }}</span>
						<span v-if="error.range" class="typst-editor__error-location">
							Line {{ error.range.start.line + 1 }}
						</span>
					</div>
				</div>
			</div>
		</Transition>

		<!-- Status Bar -->
		<div class="typst-editor__statusbar">
			<div class="typst-editor__statusbar-left">
				<span v-if="connectedUsers.length > 0" class="typst-editor__users">
					{{ connectedUsers.length }} user{{ connectedUsers.length > 1 ? 's' : '' }} online
				</span>
			</div>
			<div class="typst-editor__statusbar-right">
				<span v-if="cursorPosition" class="typst-editor__cursor">
					Ln {{ cursorPosition.line + 1 }}, Col {{ cursorPosition.column + 1 }}
				</span>
				<span class="typst-editor__language">Typst</span>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { Splitpanes, Pane } from 'splitpanes'
import 'splitpanes/dist/splitpanes.css'
import * as Y from 'yjs'
import { getLoggerBuilder } from '@nextcloud/logger'
import { debounce } from 'debounce'
import TypstCodeEditor from './TypstCodeEditor.vue'
import TypstPreview from './TypstPreview.vue'
import { compiler, type CompileResult, type CompileError } from '../services/compiler'
import type { SessionUser } from '../types'

const logger = getLoggerBuilder().setApp("typst").build()

interface Props {
	fileId: number | null
	fileName?: string
	initialContent?: string
	readOnly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
	fileName: 'Untitled.typ',
	initialContent: '',
	readOnly: false,
})

const emit = defineEmits<{
	(e: 'save', content: string): void
	(e: 'error', error: Error): void
	(e: 'contentChange', content: string): void
}>()

// State
const codeEditor = ref<InstanceType<typeof TypstCodeEditor> | null>(null)
const ydoc = ref(new Y.Doc())
const pdfData = ref<Uint8Array | null>(null)
const viewMode = ref<'editor' | 'preview' | 'split'>('split')
const editorPaneSize = ref(50)
const previewPaneSize = ref(50)
const isDirty = ref(false)
const isSaving = ref(false)
const lastSaved = ref<number | null>(null)
const isCompiling = ref(false)
const compileSuccess = ref(false)
const compileError = ref(false)
const compileErrors = ref<CompileError[]>([])
const showErrorPanel = ref(false)
const connectedUsers = ref<SessionUser[]>([])
const cursorPosition = ref<{ line: number; column: number } | null>(null)

// Computed
const compileStatusClass = computed(() => ({
	'is-compiling': isCompiling.value,
	'is-success': compileSuccess.value,
	'is-error': compileError.value,
}))

const compileStatusText = computed(() => {
	if (isCompiling.value) return 'Compiling...'
	if (compileSuccess.value) return 'Compiled'
	if (compileError.value) return 'Errors'
	return 'Ready'
})

// Debounced auto-compile
const debouncedCompile = debounce(() => {
	if (!props.readOnly) {
		compile()
	}
}, 1000)

// Methods
function setViewMode(mode: 'editor' | 'preview' | 'split') {
	viewMode.value = mode
}

function onSplitResize(panes: Array<{ size: number }>) {
	if (panes.length === 2) {
		editorPaneSize.value = panes[0].size
		previewPaneSize.value = panes[1].size
	}
}

function onContentChange(content: string) {
	isDirty.value = true
	emit('contentChange', content)

	// Auto-compile on change
	debouncedCompile()
}

function onEditorReady() {
	logger.info('Editor ready')

	// Set initial content if provided
	if (props.initialContent && codeEditor.value) {
		codeEditor.value.setContent(props.initialContent)
	}

	// Initial compile
	compile()
}

function onEditorError(error: Error) {
	logger.error('Editor error', { error })
	emit('error', error)
}

async function compile() {
	if (isCompiling.value) return

	const content = codeEditor.value?.getContent() || ''
	if (!content.trim()) {
		pdfData.value = null
		return
	}

	isCompiling.value = true
	compileSuccess.value = false
	compileError.value = false
	compileErrors.value = []

	try {
		const result: CompileResult = await compiler.compile(content)

		if (result.success) {
			pdfData.value = result.pdfData
			compileSuccess.value = true
			showErrorPanel.value = false
		} else {
			compileError.value = true
			compileErrors.value = result.errors
			showErrorPanel.value = result.errors.length > 0
		}
	} catch (error) {
		compileError.value = true
		compileErrors.value = [{
			message: error instanceof Error ? error.message : 'Unknown compilation error',
			severity: 'error',
		}]
		showErrorPanel.value = true
		logger.error('Compilation failed', { error })
	} finally {
		isCompiling.value = false
	}
}

async function save() {
	if (!isDirty.value || isSaving.value) return

	const content = codeEditor.value?.getContent() || ''
	isSaving.value = true

	try {
		emit('save', content)
		isDirty.value = false
		lastSaved.value = Date.now()
		logger.info('File saved successfully')
	} catch (error) {
		logger.error('Failed to save file', { error })
	} finally {
		isSaving.value = false
	}
}

function formatTime(timestamp: number): string {
	const now = Date.now()
	const diff = now - timestamp

	if (diff < 60000) return 'just now'
	if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
	return `${Math.floor(diff / 3600000)}h ago`
}

// Lifecycle
onMounted(() => {
	logger.info('TypstEditor mounted')
})

onBeforeUnmount(() => {
	// Cleanup
	ydoc.value.destroy()
	compiler.destroy()
	logger.info('TypstEditor unmounted')
})

// Expose methods
defineExpose({
	compile,
	save,
	getContent: () => codeEditor.value?.getContent() || '',
	setViewMode,
})
</script>

<style scoped>
.typst-editor {
	display: flex;
	flex-direction: column;
	height: 100vh;
	background-color: var(--color-main-background);
}

/* Toolbar */
.typst-editor__toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 16px;
	background-color: var(--color-background-dark);
	border-bottom: 1px solid var(--color-border);
	gap: 16px;
}

.typst-editor__toolbar-left {
	display: flex;
	align-items: center;
	gap: 8px;
	flex: 1;
}

.typst-editor__title {
	font-size: 16px;
	font-weight: 600;
	margin: 0;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.typst-editor__unsaved-indicator {
	color: var(--color-warning);
	font-size: 18px;
	line-height: 1;
}

.typst-editor__saved-indicator {
	font-size: 12px;
	color: var(--color-text-lighter);
}

.typst-editor__toolbar-center {
	display: flex;
	justify-content: center;
}

.typst-editor__view-toggle {
	display: flex;
	gap: 4px;
	background-color: var(--color-background-hover);
	border-radius: var(--border-radius);
	padding: 2px;
}

.typst-editor__view-toggle button {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 32px;
	height: 28px;
	border: none;
	background: transparent;
	border-radius: calc(var(--border-radius) - 2px);
	cursor: pointer;
	color: var(--color-text-lighter);
	transition: all 0.15s ease;
}

.typst-editor__view-toggle button:hover {
	color: var(--color-main-text);
}

.typst-editor__view-toggle button.active {
	background-color: var(--color-main-background);
	color: var(--color-primary-element);
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.typst-editor__toolbar-right {
	display: flex;
	align-items: center;
	gap: 12px;
	flex: 1;
	justify-content: flex-end;
}

.typst-editor__compile-status {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 13px;
	color: var(--color-text-lighter);
}

.typst-editor__compile-status.is-success {
	color: var(--color-success);
}

.typst-editor__compile-status.is-error {
	color: var(--color-error);
}

.typst-editor__compile-btn,
.typst-editor__save-btn {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	border: none;
	border-radius: var(--border-radius);
	cursor: pointer;
	font-size: 13px;
	font-weight: 500;
	transition: all 0.15s ease;
}

.typst-editor__compile-btn {
	background-color: var(--color-primary-element);
	color: white;
}

.typst-editor__compile-btn:hover:not(:disabled) {
	background-color: var(--color-primary-element-hover);
}

.typst-editor__compile-btn:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

.typst-editor__save-btn {
	background-color: var(--color-background-hover);
	color: var(--color-main-text);
}

.typst-editor__save-btn:hover:not(:disabled) {
	background-color: var(--color-border);
}

.typst-editor__save-btn:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

/* Content */
.typst-editor__content {
	flex: 1;
	overflow: hidden;
	position: relative;
}

.typst-editor__pane {
	height: 100%;
	overflow: hidden;
}

.typst-editor__splitpanes {
	height: 100%;
}

.typst-editor__splitpanes :deep(.splitpanes__pane) {
	background-color: transparent;
}

.typst-editor__splitpanes :deep(.splitpanes__splitter) {
	background-color: var(--color-border);
	width: 4px;
}

.typst-editor__splitpanes :deep(.splitpanes__splitter:hover) {
	background-color: var(--color-primary-element);
}

/* Error Panel */
.typst-editor__error-panel {
	position: absolute;
	bottom: 0;
	left: 0;
	right: 0;
	background-color: var(--color-main-background);
	border-top: 2px solid var(--color-error);
	max-height: 300px;
	display: flex;
	flex-direction: column;
	z-index: 100;
}

.typst-editor__error-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 12px;
	background-color: var(--color-background-dark);
	border-bottom: 1px solid var(--color-border);
}

.typst-editor__error-header h3 {
	font-size: 14px;
	font-weight: 600;
	margin: 0;
	color: var(--color-error);
}

.typst-editor__close-error-btn {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	border: none;
	background: transparent;
	border-radius: var(--border-radius);
	cursor: pointer;
	color: var(--color-main-text);
}

.typst-editor__close-error-btn:hover {
	background-color: var(--color-background-hover);
}

.typst-editor__error-list {
	flex: 1;
	overflow-y: auto;
	padding: 8px;
}

.typst-editor__error-item {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	padding: 6px 8px;
	border-radius: var(--border-radius);
	font-size: 13px;
	margin-bottom: 4px;
}

.typst-editor__error-item.severity-error {
	background-color: var(--color-error-light);
	color: var(--color-error);
}

.typst-editor__error-item.severity-warning {
	background-color: var(--color-warning-light);
	color: var(--color-warning);
}

.typst-editor__error-severity {
	font-weight: 600;
	text-transform: uppercase;
	font-size: 11px;
	min-width: 50px;
}

.typst-editor__error-message {
	flex: 1;
}

.typst-editor__error-location {
	color: var(--color-text-lighter);
	font-size: 12px;
}

/* Status Bar */
.typst-editor__statusbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 4px 16px;
	background-color: var(--color-background-dark);
	border-top: 1px solid var(--color-border);
	font-size: 12px;
	color: var(--color-text-lighter);
}

.typst-editor__statusbar-left,
.typst-editor__statusbar-right {
	display: flex;
	align-items: center;
	gap: 12px;
}

.typst-editor__users {
	display: flex;
	align-items: center;
	gap: 4px;
}

.typst-editor__cursor {
	font-family: monospace;
}

.typst-editor__language {
	background-color: var(--color-primary-element);
	color: white;
	padding: 2px 8px;
	border-radius: var(--border-radius);
	font-weight: 500;
}

/* Transitions */
.slide-up-enter-active,
.slide-up-leave-active {
	transition: all 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
	transform: translateY(100%);
	opacity: 0;
}
</style>
