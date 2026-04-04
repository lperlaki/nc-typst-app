<template>
	<div class="typst-file-viewer" :class="{ 'is-loading': isLoading }">
		<!-- Loading Overlay -->
		<div v-if="isLoading" class="typst-file-viewer__loading">
			<div class="typst-file-viewer__spinner"></div>
			<span>{{ loadingMessage }}</span>
		</div>

		<!-- Error State -->
		<div v-else-if="hasError" class="typst-file-viewer__error">
			<svg width="64" height="64" viewBox="0 0 24 24" fill="none">
				<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
				<path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
			</svg>
			<h3>{{ t('typst', 'Failed to load file') }}</h3>
			<p>{{ errorMessage }}</p>
			<button class="typst-file-viewer__retry-btn" @click="retry">
				{{ t('typst', 'Retry') }}
			</button>
		</div>

		<!-- Main Editor View -->
		<div v-else class="typst-file-viewer__content">
			<!-- Toolbar -->
			<div class="typst-file-viewer__toolbar">
				<div class="typst-file-viewer__toolbar-left">
					<span class="typst-file-viewer__filename">{{ fileName }}</span>
					<span v-if="isDirty" class="typst-file-viewer__unsaved-indicator">
						{{ t('typst', 'Unsaved changes') }}
					</span>
					<span v-else-if="lastSaved" class="typst-file-viewer__saved-indicator">
						{{ t('typst', 'Saved') }} {{ formatTime(lastSaved) }}
					</span>
				</div>

				<div class="typst-file-viewer__toolbar-center">
					<!-- View Mode Toggle -->
					<div class="typst-file-viewer__view-toggle">
						<button
							:class="{ active: viewMode === 'editor' }"
							@click="setViewMode('editor')"
							:title="t('typst', 'Editor only')"
						>
							<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
								<path d="M2 3h12M2 6h12M2 9h8M2 12h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
							</svg>
						</button>
						<button
							:class="{ active: viewMode === 'split' }"
							@click="setViewMode('split')"
							:title="t('typst', 'Split view')"
						>
							<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
								<rect x="2" y="3" width="12" height="10" rx="1" stroke="currentColor" stroke-width="1.5"/>
								<path d="M8 3v10" stroke="currentColor" stroke-width="1.5"/>
							</svg>
						</button>
						<button
							:class="{ active: viewMode === 'preview' }"
							@click="setViewMode('preview')"
							:title="t('typst', 'Preview only')"
						>
							<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
								<rect x="3" y="3" width="10" height="10" rx="1" stroke="currentColor" stroke-width="1.5"/>
								<path d="M6 8l2 2 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>
						</button>
					</div>
				</div>

				<div class="typst-file-viewer__toolbar-right">
					<!-- Collaboration Status -->
					<div class="typst-file-viewer__collab-status" :class="connectionState">
						<span class="typst-file-viewer__status-dot"></span>
						<span class="typst-file-viewer__status-text">
							{{ connectionStatusText }}
						</span>
						<span v-if="connectedUsers.length > 1" class="typst-file-viewer__user-count">
							{{ connectedUsers.length }}
						</span>
					</div>

					<!-- Compile Button -->
					<button
						class="typst-file-viewer__compile-btn"
						:disabled="isCompiling"
						@click="compile"
						:title="t('typst', 'Compile to PDF')"
					>
						<svg v-if="!isCompiling" width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M4 2l10 6-10 6V2z" fill="currentColor"/>
						</svg>
						<div v-else class="typst-file-viewer__compile-spinner"></div>
						{{ isCompiling ? t('typst', 'Compiling...') : t('typst', 'Compile') }}
					</button>
				</div>
			</div>

			<!-- Editor and Preview -->
			<div class="typst-file-viewer__workspace">
				<!-- Code Editor -->
				<div
					v-show="viewMode !== 'preview'"
					class="typst-file-viewer__editor"
					:style="viewMode === 'split' ? { width: '50%' } : { width: '100%' }"
				>
					<TypstCodeEditor
						ref="codeEditor"
						:ydoc="ydoc"
						:provider-url="wsUrl"
						:room-name="roomName"
						:read-only="!canWrite"
						@ready="onEditorReady"
						@error="onEditorError"
						@content-change="onContentChange"
					/>
				</div>

				<!-- PDF Preview -->
				<div
					v-show="viewMode !== 'editor'"
					class="typst-file-viewer__preview"
					:style="viewMode === 'split' ? { width: '50%' } : { width: '100%' }"
				>
					<TypstPreview
						:pdf-data="pdfData"
						@retry="compile"
					/>
				</div>
			</div>

			<!-- Error Panel -->
			<div v-if="compileErrors.length > 0" class="typst-file-viewer__error-panel">
				<div class="typst-file-viewer__error-header">
					<span>{{ compileErrors.length }} error{{ compileErrors.length > 1 ? 's' : '' }}</span>
					<button @click="clearErrors">
						<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
							<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
						</svg>
					</button>
				</div>
				<ul class="typst-file-viewer__error-list">
					<li
						v-for="(error, index) in compileErrors"
						:key="index"
						class="typst-file-viewer__error-item"
						:class="error.severity"
					>
						<span class="typst-file-viewer__error-icon">
							<svg v-if="error.severity === 'error'" width="14" height="14" viewBox="0 0 16 16" fill="none">
								<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/>
								<path d="M8 5v3M8 10h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
							</svg>
							<svg v-else width="14" height="14" viewBox="0 0 16 16" fill="none">
								<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/>
								<path d="M8 5v3M8 10h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
							</svg>
						</span>
						<span class="typst-file-viewer__error-message">{{ error.message }}</span>
					</li>
				</ul>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import * as Y from 'yjs'
import { WebrtcProvider } from 'y-webrtc'
import { getLoggerBuilder } from '@nextcloud/logger'
import { t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import axios from '@nextcloud/axios'
import TypstCodeEditor from './TypstCodeEditor.vue'
import TypstPreview from './TypstPreview.vue'
import { compiler, type CompileResult } from '../services/compiler'
import type { CompileError, SessionUser, EditorViewMode } from '../types'

const logger = getLoggerBuilder().setApp("typst").build()

interface Props {
	fileId: number
	filePath: string
	fileName: string
	canWrite: boolean
	initialContent?: string
}

const props = defineProps<Props>()

// State
const isLoading = ref(true)
const loadingMessage = ref(t('typst', 'Loading file...'))
const hasError = ref(false)
const errorMessage = ref('')
const isDirty = ref(false)
const lastSaved = ref<number | null>(null)
const viewMode = ref<EditorViewMode>('split')
const isCompiling = ref(false)
const compileErrors = ref<CompileError[]>([])
const pdfData = ref<Uint8Array | null>(null)
const connectedUsers = ref<SessionUser[]>([])
const connectionState = ref<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected')

// Y.js state
const ydoc = new Y.Doc()
const roomName = computed(() => `typst-${props.fileId}`)
const wsUrl = ref<string>('')
let provider: WebrtcProvider | null = null

// Editor ref
const codeEditor = ref<InstanceType<typeof TypstCodeEditor> | null>(null)

// Computed
const connectionStatusText = computed(() => {
	switch (connectionState.value) {
		case 'disconnected':
			return t('typst', 'Disconnected')
		case 'connecting':
			return t('typst', 'Connecting...')
		case 'connected':
			return t('typst', 'Connected')
		case 'error':
			return t('typst', 'Connection error')
		default:
			return ''
	}
})

// Methods
async function initialize() {
	try {
		isLoading.value = true
		loadingMessage.value = t('typst', 'Loading file...')

		// Get session info from backend
		const sessionInfo = await getSessionInfo()
		wsUrl.value = sessionInfo.wsUrl

		// Initialize content
		if (props.initialContent) {
			const ytext = ydoc.getText('typst-content')
			ytext.insert(0, props.initialContent)
		}

		// Setup collaboration provider
		setupProvider()

		// Initial compilation
		await compile()

		logger.info('File viewer initialized', { fileId: props.fileId })
	} catch (error) {
		hasError.value = true
		errorMessage.value = error instanceof Error ? error.message : String(error)
		logger.error('Failed to initialize file viewer', { error })
	} finally {
		isLoading.value = false
	}
}

async function getSessionInfo() {
	const url = generateUrl('/apps/typst/api/session/{fileId}', {
		fileId: props.fileId,
	})

	const response = await axios.get(url)
	return response.data
}

function setupProvider() {
	if (!wsUrl.value) return

	try {
		provider = new WebrtcProvider(roomName.value, ydoc, {
			signaling: [wsUrl.value],
		})

		provider.on('status', (status: { connected: boolean }) => {
			connectionState.value = status.connected ? 'connected' : 'disconnected'
		})

		provider.on('peers', (peers: unknown[]) => {
			connectedUsers.value = peers.map((peer, index) => ({
				userId: `peer-${index}`,
				displayName: `User ${index + 1}`,
				color: `hsl(${index * 60}, 70%, 50%)`,
				isCurrentUser: index === 0,
				lastSeen: Date.now(),
			}))
		})

		connectionState.value = 'connecting'
		logger.info('WebRTC provider initialized', { room: roomName.value })
	} catch (error) {
		connectionState.value = 'error'
		logger.error('Failed to setup WebRTC provider', { error })
	}
}

async function compile() {
	if (isCompiling.value) return

	isCompiling.value = true
	compileErrors.value = []

	try {
		const content = ydoc.getText('typst-content').toString()
		const result = await compiler.compile(content)

		if (result.success && result.pdfData) {
			pdfData.value = result.pdfData
		} else {
			compileErrors.value = result.errors
		}
	} catch (error) {
		compileErrors.value = [{
			message: error instanceof Error ? error.message : String(error),
			severity: 'error',
		}]
	} finally {
		isCompiling.value = false
	}
}

function onEditorReady() {
	logger.debug('Editor ready')
}

function onEditorError(error: Error) {
	hasError.value = true
	errorMessage.value = error.message
	logger.error('Editor error', { error })
}

function onContentChange(content: string) {
	isDirty.value = true
	// Auto-compile on change (debounced)
	scheduleCompile()
}

let compileTimeout: number | null = null
function scheduleCompile() {
	if (compileTimeout) {
		clearTimeout(compileTimeout)
	}
	compileTimeout = window.setTimeout(() => {
		compile()
	}, 1000)
}

function setViewMode(mode: EditorViewMode) {
	viewMode.value = mode
}

function clearErrors() {
	compileErrors.value = []
}

function formatTime(timestamp: number): string {
	const date = new Date(timestamp)
	const now = new Date()
	const diff = now.getTime() - date.getTime()

	if (diff < 60000) {
		return t('typst', 'just now')
	} else if (diff < 3600000) {
		const minutes = Math.floor(diff / 60000)
		return t('typst', '{n} minute{plural} ago', { n: minutes, plural: minutes > 1 ? 's' : '' })
	} else {
		return date.toLocaleTimeString()
	}
}

async function retry() {
	hasError.value = false
	errorMessage.value = ''
	await initialize()
}

// Lifecycle
onMounted(() => {
	initialize()
})

onBeforeUnmount(() => {
	if (provider) {
		provider.destroy()
		provider = null
	}
	ydoc.destroy()
	if (compileTimeout) {
		clearTimeout(compileTimeout)
	}
	compiler.destroy()
})

// Expose methods
defineExpose({
	compile,
	getContent: () => ydoc.getText('typst-content').toString(),
})
</script>

<style scoped>
.typst-file-viewer {
	display: flex;
	flex-direction: column;
	height: 100%;
	width: 100%;
	background-color: var(--color-main-background);
	position: relative;
}

.typst-file-viewer__loading,
.typst-file-viewer__error {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	height: 100%;
	gap: 16px;
	color: var(--color-text-lighter);
}

.typst-file-viewer__spinner {
	width: 48px;
	height: 48px;
	border: 3px solid var(--color-border);
	border-top-color: var(--color-primary-element);
	border-radius: 50%;
	animation: spin 0.8s linear infinite;
}

@keyframes spin {
	to {
		transform: rotate(360deg);
	}
}

.typst-file-viewer__error h3 {
	font-size: 18px;
	font-weight: 600;
	margin: 0;
	color: var(--color-main-text);
}

.typst-file-viewer__error p {
	font-size: 14px;
	text-align: center;
	max-width: 400px;
	margin: 0;
}

.typst-file-viewer__retry-btn {
	padding: 10px 20px;
	background-color: var(--color-primary-element);
	color: white;
	border: none;
	border-radius: var(--border-radius);
	cursor: pointer;
	font-size: 14px;
	transition: opacity 0.15s ease;
}

.typst-file-viewer__retry-btn:hover {
	opacity: 0.9;
}

.typst-file-viewer__content {
	display: flex;
	flex-direction: column;
	height: 100%;
}

.typst-file-viewer__toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 16px;
	background-color: var(--color-background-dark);
	border-bottom: 1px solid var(--color-border);
	gap: 16px;
}

.typst-file-viewer__toolbar-left {
	display: flex;
	align-items: center;
	gap: 12px;
}

.typst-file-viewer__filename {
	font-weight: 600;
	font-size: 14px;
	color: var(--color-main-text);
}

.typst-file-viewer__unsaved-indicator {
	font-size: 12px;
	color: var(--color-warning);
}

.typst-file-viewer__saved-indicator {
	font-size: 12px;
	color: var(--color-text-lighter);
}

.typst-file-viewer__toolbar-center {
	display: flex;
	align-items: center;
}

.typst-file-viewer__view-toggle {
	display: flex;
	gap: 4px;
	background-color: var(--color-background-hover);
	border-radius: var(--border-radius);
	padding: 2px;
}

.typst-file-viewer__view-toggle button {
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

.typst-file-viewer__view-toggle button:hover {
	color: var(--color-main-text);
}

.typst-file-viewer__view-toggle button.active {
	background-color: var(--color-main-background);
	color: var(--color-primary-element);
	box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.typst-file-viewer__toolbar-right {
	display: flex;
	align-items: center;
	gap: 12px;
}

.typst-file-viewer__collab-status {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 4px 8px;
	border-radius: var(--border-radius);
	font-size: 12px;
}

.typst-file-viewer__collab-status.connected {
	background-color: var(--color-success-light);
	color: var(--color-success);
}

.typst-file-viewer__collab-status.disconnected,
.typst-file-viewer__collab-status.connecting {
	background-color: var(--color-background-hover);
	color: var(--color-text-lighter);
}

.typst-file-viewer__collab-status.error {
	background-color: var(--color-error-light);
	color: var(--color-error);
}

.typst-file-viewer__status-dot {
	width: 8px;
	height: 8px;
	border-radius: 50%;
	background-color: currentColor;
}

.typst-file-viewer__user-count {
	background-color: var(--color-primary-element);
	color: white;
	padding: 2px 6px;
	border-radius: 10px;
	font-size: 11px;
	font-weight: 600;
}

.typst-file-viewer__compile-btn {
	display: flex;
	align-items: center;
	gap: 6px;
	padding: 6px 12px;
	background-color: var(--color-primary-element);
	color: white;
	border: none;
	border-radius: var(--border-radius);
	cursor: pointer;
	font-size: 13px;
	font-weight: 500;
	transition: opacity 0.15s ease;
}

.typst-file-viewer__compile-btn:hover:not(:disabled) {
	opacity: 0.9;
}

.typst-file-viewer__compile-btn:disabled {
	opacity: 0.6;
	cursor: not-allowed;
}

.typst-file-viewer__compile-spinner {
	width: 14px;
	height: 14px;
	border: 2px solid rgba(255, 255, 255, 0.3);
	border-top-color: white;
	border-radius: 50%;
	animation: spin 0.6s linear infinite;
}

.typst-file-viewer__workspace {
	display: flex;
	flex: 1;
	overflow: hidden;
}

.typst-file-viewer__editor,
.typst-file-viewer__preview {
	height: 100%;
	overflow: hidden;
}

.typst-file-viewer__error-panel {
	border-top: 1px solid var(--color-border);
	background-color: var(--color-background-dark);
	max-height: 200px;
	overflow-y: auto;
}

.typst-file-viewer__error-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 12px;
	font-weight: 600;
	font-size: 13px;
	color: var(--color-error);
	border-bottom: 1px solid var(--color-border);
}

.typst-file-viewer__error-header button {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	border: none;
	background: transparent;
	border-radius: var(--border-radius);
	cursor: pointer;
	color: var(--color-text-lighter);
}

.typst-file-viewer__error-header button:hover {
	background-color: var(--color-background-hover);
}

.typst-file-viewer__error-list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.typst-file-viewer__error-item {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	padding: 8px 12px;
	font-size: 13px;
	border-bottom: 1px solid var(--color-border);
}

.typst-file-viewer__error-item.error {
	color: var(--color-error);
}

.typst-file-viewer__error-item.warning {
	color: var(--color-warning);
}

.typst-file-viewer__error-icon {
	flex-shrink: 0;
	margin-top: 2px;
}

.typst-file-viewer__error-message {
	flex: 1;
	line-height: 1.4;
}
</style>
