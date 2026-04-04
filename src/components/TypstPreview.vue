<template>
	<div class="typst-preview" :class="{ 'is-loading': isLoading, 'has-error': hasError }">
		<!-- Toolbar -->
		<div class="typst-preview__toolbar">
			<div class="typst-preview__toolbar-left">
				<span class="typst-preview__title">PDF Preview</span>
				<span v-if="pageCount > 0" class="typst-preview__page-count">
					{{ pageCount }} page{{ pageCount > 1 ? 's' : '' }}
				</span>
			</div>
			<div class="typst-preview__toolbar-right">
				<button
					class="typst-preview__zoom-btn"
					:disabled="zoom <= 0.5"
					@click="zoomOut"
					title="Zoom Out"
				>
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M2 8h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
				</button>
				<span class="typst-preview__zoom-level">{{ Math.round(zoom * 100) }}%</span>
				<button
					class="typst-preview__zoom-btn"
					:disabled="zoom >= 3"
					@click="zoomIn"
					title="Zoom In"
				>
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
				</button>
				<button
					class="typst-preview__zoom-btn"
					@click="resetZoom"
					title="Reset Zoom"
				>
					<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
						<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.5"/>
						<path d="M8 5v3l2 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
					</svg>
				</button>
			</div>
		</div>

		<!-- PDF Container -->
		<div ref="pdfContainer" class="typst-preview__container">
			<!-- Loading State -->
			<div v-if="isLoading" class="typst-preview__loading">
				<div class="typst-preview__spinner"></div>
				<span>Rendering PDF...</span>
			</div>

			<!-- Error State -->
			<div v-else-if="hasError" class="typst-preview__error">
				<svg width="48" height="48" viewBox="0 0 24 24" fill="none">
					<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
					<path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
				</svg>
				<h3>Failed to render PDF</h3>
				<p>{{ errorMessage }}</p>
				<button class="typst-preview__retry-btn" @click="$emit('retry')">
					Retry
				</button>
			</div>

			<!-- Empty State -->
			<div v-else-if="!pdfData" class="typst-preview__empty">
				<svg width="64" height="64" viewBox="0 0 24 24" fill="none">
					<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" stroke="currentColor" stroke-width="1.5"/>
					<path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
				</svg>
				<p>No PDF to display</p>
				<span>Start typing in the editor to see a preview</span>
			</div>

			<!-- PDF Pages -->
			<div v-else class="typst-preview__pages">
				<canvas
					v-for="page in renderedPages"
					:key="page.pageNumber"
					:ref="el => setCanvasRef(el, page.pageNumber)"
					class="typst-preview__page"
					:style="{ width: page.width + 'px', height: page.height + 'px' }"
				></canvas>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/types/src/display/api'

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
	'pdfjs-dist/build/pdf.worker.min.mjs',
	import.meta.url,
).href

interface RenderedPage {
	pageNumber: number
	width: number
	height: number
}

const props = defineProps<{
	pdfData: Uint8Array | null
}>()

const emit = defineEmits<{
	(e: 'retry'): void
}>()

// State
const pdfContainer = ref<HTMLDivElement | null>(null)
const canvasRefs = ref<Map<number, HTMLCanvasElement>>(new Map())
const renderedPages = ref<RenderedPage[]>([])
const pageCount = ref(0)
const zoom = ref(1.0)
const isLoading = ref(false)
const hasError = ref(false)
const errorMessage = ref('')
let pdfDocument: PDFDocumentProxy | null = null

/**
 * Set canvas reference for a specific page
 */
function setCanvasRef(el: unknown, pageNumber: number) {
	if (el instanceof HTMLCanvasElement) {
		canvasRefs.value.set(pageNumber, el)
	}
}

/**
 * Zoom controls
 */
function zoomIn() {
	zoom.value = Math.min(zoom.value + 0.25, 3)
	rerenderAllPages()
}

function zoomOut() {
	zoom.value = Math.max(zoom.value - 0.25, 0.5)
	rerenderAllPages()
}

function resetZoom() {
	zoom.value = 1.0
	rerenderAllPages()
}

/**
 * Render all pages with current zoom
 */
async function rerenderAllPages() {
	if (!pdfDocument) return

	renderedPages.value = []
	canvasRefs.value.clear()

	for (let i = 1; i <= pdfDocument.numPages; i++) {
		const page = await pdfDocument.getPage(i)
		const viewport = page.getViewport({ scale: zoom.value })
		renderedPages.value.push({
			pageNumber: i,
			width: viewport.width,
			height: viewport.height,
		})

		// Wait for DOM update then render
		await nextTick()
		await renderPage(page, i)
	}
}

/**
 * Render a single page to canvas
 */
async function renderPage(page: PDFPageProxy, pageNumber: number) {
	const canvas = canvasRefs.value.get(pageNumber)
	if (!canvas) return

	const context = canvas.getContext('2d')
	if (!context) return

	const viewport = page.getViewport({ scale: zoom.value })

	// Handle high DPI displays
	const dpr = window.devicePixelRatio || 1
	canvas.width = viewport.width * dpr
	canvas.height = viewport.height * dpr
	canvas.style.width = `${viewport.width}px`
	canvas.style.height = `${viewport.height}px`

	context.scale(dpr, dpr)

	await page.render({
		canvasContext: context,
		viewport,
	}).promise
}

/**
 * Load and render PDF data
 */
async function loadPdf(data: Uint8Array) {
	if (!data || data.length === 0) {
		pdfDocument = null
		renderedPages.value = []
		pageCount.value = 0
		return
	}

	isLoading.value = true
	hasError.value = false
	errorMessage.value = ''

	try {
		// Destroy previous document
		if (pdfDocument) {
			await pdfDocument.destroy()
			pdfDocument = null
		}

		// Load new document
		pdfDocument = await pdfjsLib.getDocument({ data }).promise
		pageCount.value = pdfDocument.numPages

		// Render all pages
		await rerenderAllPages()
	} catch (error) {
		hasError.value = true
		errorMessage.value = error instanceof Error ? error.message : 'Unknown error occurred'
		console.error('[TypstPreview] Failed to load PDF:', error)
	} finally {
		isLoading.value = false
	}
}

// Watch for PDF data changes
watch(
	() => props.pdfData,
	async (newData) => {
		if (newData) {
			await loadPdf(newData)
		} else {
			pdfDocument = null
			renderedPages.value = []
			pageCount.value = 0
		}
	},
	{ immediate: true },
)

// Watch for zoom changes
watch(zoom, () => {
	if (pdfDocument) {
		rerenderAllPages()
	}
})

// Cleanup on unmount
onBeforeUnmount(() => {
	if (pdfDocument) {
		pdfDocument.destroy()
		pdfDocument = null
	}
})
</script>

<style scoped>
.typst-preview {
	display: flex;
	flex-direction: column;
	height: 100%;
	background-color: var(--color-main-background);
	border-left: 1px solid var(--color-border);
}

.typst-preview__toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 8px 12px;
	background-color: var(--color-background-dark);
	border-bottom: 1px solid var(--color-border);
	gap: 8px;
}

.typst-preview__toolbar-left {
	display: flex;
	align-items: center;
	gap: 12px;
}

.typst-preview__title {
	font-weight: 600;
	font-size: 14px;
	color: var(--color-main-text);
}

.typst-preview__page-count {
	font-size: 12px;
	color: var(--color-text-lighter);
}

.typst-preview__toolbar-right {
	display: flex;
	align-items: center;
	gap: 8px;
}

.typst-preview__zoom-btn {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 32px;
	height: 32px;
	border: none;
	background: transparent;
	border-radius: var(--border-radius);
	cursor: pointer;
	color: var(--color-main-text);
	transition: background-color 0.15s ease;
}

.typst-preview__zoom-btn:hover:not(:disabled) {
	background-color: var(--color-background-hover);
}

.typst-preview__zoom-btn:disabled {
	opacity: 0.4;
	cursor: not-allowed;
}

.typst-preview__zoom-level {
	font-size: 13px;
	color: var(--color-main-text);
	min-width: 48px;
	text-align: center;
}

.typst-preview__container {
	flex: 1;
	overflow: auto;
	position: relative;
	background-color: var(--color-background-dark);
}

.typst-preview__loading,
.typst-preview__error,
.typst-preview__empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	height: 100%;
	gap: 16px;
	color: var(--color-text-lighter);
}

.typst-preview__spinner {
	width: 40px;
	height: 40px;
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

.typst-preview__error {
	color: var(--color-error);
}

.typst-preview__error h3 {
	font-size: 16px;
	font-weight: 600;
	margin: 0;
}

.typst-preview__error p {
	font-size: 14px;
	text-align: center;
	max-width: 300px;
	margin: 0;
}

.typst-preview__retry-btn {
	padding: 8px 16px;
	background-color: var(--color-primary-element);
	color: white;
	border: none;
	border-radius: var(--border-radius);
	cursor: pointer;
	font-size: 14px;
	transition: opacity 0.15s ease;
}

.typst-preview__retry-btn:hover {
	opacity: 0.9;
}

.typst-preview__empty {
	color: var(--color-text-lighter);
}

.typst-preview__empty p {
	font-size: 16px;
	font-weight: 500;
	margin: 0;
}

.typst-preview__empty span {
	font-size: 13px;
}

.typst-preview__pages {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 24px;
	gap: 24px;
}

.typst-preview__page {
	box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
	background-color: white;
}

/* Scrollbar styling */
.typst-preview__container::-webkit-scrollbar {
	width: 8px;
	height: 8px;
}

.typst-preview__container::-webkit-scrollbar-track {
	background: transparent;
}

.typst-preview__container::-webkit-scrollbar-thumb {
	background-color: var(--color-border);
	border-radius: 4px;
}

.typst-preview__container::-webkit-scrollbar-thumb:hover {
	background-color: var(--color-text-lighter);
}
</style>
