<template>
  <div class="typst-app">
    <!-- Loading State -->
    <div v-if="isLoading" class="typst-app__loading">
      <div class="typst-app__spinner"></div>
      <span>{{ t("typst", "Initializing Typst Editor...") }}</span>
    </div>

    <!-- Error State -->
    <div v-else-if="hasError" class="typst-app__error">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" />
        <path
          d="M12 8v4M12 16h.01"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
      <h3>{{ t("typst", "Failed to initialize") }}</h3>
      <p>{{ errorMessage }}</p>
      <button class="typst-app__retry-btn" @click="retry">
        {{ t("typst", "Retry") }}
      </button>
    </div>

    <!-- Main Editor -->
    <TypstEditor
      v-else
      ref="editor"
      :file-id="fileId"
      :file-name="fileName"
      :initial-content="initialContent"
      :read-only="!canWrite"
      @save="handleSave"
      @error="handleError"
      @content-change="handleContentChange"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { getLoggerBuilder } from "@nextcloud/logger";
import { t } from "@nextcloud/l10n";
import { generateUrl } from "@nextcloud/router";
import axios from "@nextcloud/axios";
import TypstEditor from "./components/TypstEditor.vue";

const logger = getLoggerBuilder().setApp("typst").build();

// State
const isLoading = ref(true);
const hasError = ref(false);
const errorMessage = ref("");
const editor = ref<InstanceType<typeof TypstEditor> | null>(null);

// File context (populated from Nextcloud)
const fileId = ref<number | null>(null);
const fileName = ref("Untitled.typ");
const initialContent = ref("");
const canWrite = ref(true);

/**
 * Initialize the application
 */
async function initialize() {
  try {
    isLoading.value = true;
    hasError.value = false;
    errorMessage.value = "";

    // Get file context from Nextcloud's initial state or URL params
    const fileContext = getFileContext();

    if (!fileContext.fileId) {
      throw new Error(t("typst", "No file ID provided"));
    }

    fileId.value = fileContext.fileId;
    fileName.value = fileContext.fileName || "Untitled.typ";
    canWrite.value = fileContext.canWrite !== false;

    // Load file content if not provided
    if (!fileContext.content) {
      const content = await loadFileContent(fileContext.fileId);
      initialContent.value = content;
    } else {
      initialContent.value = fileContext.content;
    }

    logger.info("App initialized", {
      fileId: fileId.value,
      fileName: fileName.value,
      canWrite: canWrite.value,
    });
  } catch (error) {
    hasError.value = true;
    errorMessage.value = error instanceof Error ? error.message : String(error);
    logger.error("Failed to initialize app", { error });
  } finally {
    isLoading.value = false;
  }
}

/**
 * Get file context from Nextcloud
 */
function getFileContext() {
  // Try to get from URL parameters first
  const params = new URLSearchParams(window.location.search);
  const fileIdParam = params.get("fileId");
  const fileNameParam = params.get("fileName");

  // Try to get from Nextcloud's initial state
  const initialState = (window as any)._oc_initialState?.["typst"] || {};

  return {
    fileId: fileIdParam
      ? parseInt(fileIdParam, 10)
      : initialState.fileId || null,
    fileName: fileNameParam || initialState.fileName || "Untitled.typ",
    canWrite: initialState.canWrite !== false,
    content: initialState.content || null,
  };
}

/**
 * Load file content from Nextcloud backend
 */
async function loadFileContent(id: number): Promise<string> {
  const url = generateUrl("/apps/typst/api/file/{fileId}", {
    fileId: id,
  });

  const response = await axios.get(url);
  return response.data?.ocs?.data?.content || "";
}

/**
 * Handle save event from editor
 */
async function handleSave(content: string) {
  if (!fileId.value) return;

  try {
    const url = generateUrl("/apps/typst/api/file/{fileId}", {
      fileId: fileId.value,
    });

    await axios.put(url, { content });
    logger.info("File saved successfully");
  } catch (error) {
    logger.error("Failed to save file", { error });
    throw error;
  }
}

/**
 * Handle error event from editor
 */
function handleError(error: Error) {
  logger.error("Editor error", { error });
  // Show error to user if critical
  if (
    error.message.includes("connection") ||
    error.message.includes("session")
  ) {
    hasError.value = true;
    errorMessage.value = error.message;
  }
}

/**
 * Handle content change
 */
function handleContentChange(content: string) {
  // Could implement auto-save here
  logger.debug("Content changed", { length: content.length });
}

/**
 * Retry initialization
 */
async function retry() {
  await initialize();
}

// Lifecycle
onMounted(() => {
  initialize();
});
</script>

<style scoped>
.typst-app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  background-color: var(--color-main-background);
  overflow: hidden;
}

.typst-app__loading,
.typst-app__error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 16px;
  color: var(--color-text-lighter);
}

.typst-app__spinner {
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

.typst-app__error h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: var(--color-main-text);
}

.typst-app__error p {
  font-size: 14px;
  text-align: center;
  max-width: 400px;
  margin: 0;
}

.typst-app__retry-btn {
  padding: 10px 20px;
  background-color: var(--color-primary-element);
  color: white;
  border: none;
  border-radius: var(--border-radius);
  cursor: pointer;
  font-size: 14px;
  transition: opacity 0.15s ease;
}

.typst-app__retry-btn:hover {
  opacity: 0.9;
}
</style>
