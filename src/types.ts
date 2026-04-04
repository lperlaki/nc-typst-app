/**
 * Typst Editor TypeScript Types
 *
 * Type definitions for the collaborative Typst editor application.
 */

// ============================================================================
// API & Session Types
// ============================================================================

/**
 * Session information for collaborative editing
 *
 * Contains the data needed to connect to Nextcloud Text's Y.js WebSocket server
 * and establish a collaborative editing session.
 */
export interface TypstSessionInfo {
  /** Unique session identifier */
  sessionId: string
  /** Nextcloud file ID */
  fileId: number
  /** File path relative to user's storage */
  filePath: string
  /** WebSocket URL for Y.js connection */
  wsUrl: string
  /** Current file version */
  version: number
  /** Whether the user has write permissions */
  canWrite: boolean
  /** List of currently connected users */
  connectedUsers: SessionUser[]
  /** Session creation timestamp */
  createdAt: number
  /** Last activity timestamp */
  lastActivity: number
}

/**
 * User information in a collaborative session
 */
export interface SessionUser {
  /** User ID */
  userId: string
  /** Display name */
  displayName: string
  /** User color for cursor/selection highlighting */
  color: string
  /** Whether this is the current user */
  isCurrentUser: boolean
  /** Last seen timestamp */
  lastSeen: number
}

/**
 * File data returned from the API
 */
export interface TypstFileData {
  /** File ID */
  fileId: number
  /** File name */
  fileName: string
  /** File path */
  filePath: string
  /** MIME type */
  mimeType: string
  /** File size in bytes */
  size: number
  /** File content as string */
  content: string
  /** Last modified timestamp */
  mtime: number
  /** ETag for caching */
  etag: string
  /** Whether the file is locked */
  locked: boolean
  /** Owner user ID */
  ownerId: string
  /** Owner display name */
  ownerName: string
}

// ============================================================================
// Compiler Types
// ============================================================================

/**
 * Result from Typst compilation
 */
export interface CompileResult {
  /** Compiled PDF data as Uint8Array */
  pdfData: Uint8Array | null
  /** Whether compilation succeeded */
  success: boolean
  /** List of compilation errors/warnings */
  errors: CompileError[]
  /** Compilation duration in milliseconds */
  duration: number
}

/**
 * Compilation error or warning
 */
export interface CompileError {
  /** Error message */
  message: string
  /** Error severity */
  severity: 'error' | 'warning' | 'info'
  /** Source location range (if available) */
  range?: {
    /** Start position */
    start: {
      /** Line number (0-based) */
      line: number
      /** Column number (0-based) */
      column: number
    }
    /** End position */
    end: {
      /** Line number (0-based) */
      line: number
      /** Column number (0-based) */
      column: number
    }
  }
  /** Error code or identifier */
  code?: string
}

// ============================================================================
// Editor State Types
// ============================================================================

/**
 * Editor view mode
 */
export type EditorViewMode = 'editor' | 'preview' | 'split'

/**
 * Editor panel layout configuration
 */
export interface EditorLayout {
  /** View mode */
  mode: EditorViewMode
  /** Split pane sizes (0-100) */
  editorSize: number
  previewSize: number
  /** Whether to sync scroll position */
  syncScroll: boolean
}

/**
 * Editor state
 */
export interface EditorState {
  /** Current file ID */
  fileId: number | null
  /** Current file path */
  filePath: string | null
  /** Whether the editor is loading */
  isLoading: boolean
  /** Whether there are unsaved changes */
  isDirty: boolean
  /** Whether auto-save is enabled */
  autoSave: boolean
  /** Auto-save interval in milliseconds */
  autoSaveInterval: number
  /** Last save timestamp */
  lastSaved: number | null
  /** Current compilation state */
  compileState: CompileState
  /** Editor layout configuration */
  layout: EditorLayout
  /** List of connected users */
  connectedUsers: SessionUser[]
  /** Current user's cursor position */
  cursorPosition: { line: number; column: number } | null
  /** Whether the editor is read-only */
  readOnly: boolean
}

/**
 * Compilation state
 */
export interface CompileState {
  /** Whether currently compiling */
  isCompiling: boolean
  /** Last compilation result */
  lastResult: CompileResult | null
  /** Last compilation timestamp */
  lastCompileTime: number | null
  /** Whether to compile on change */
  compileOnChange: boolean
  /** Debounce delay for compilation (ms) */
  compileDelay: number
}

// ============================================================================
// WebSocket & Collaboration Types
// ============================================================================

/**
 * WebSocket connection state
 */
export type WebSocketState = 'disconnected' | 'connecting' | 'connected' | 'error'

/**
 * WebSocket connection info
 */
export interface WebSocketInfo {
  /** Current connection state */
  state: WebSocketState
  /** WebSocket URL */
  url: string
  /** Number of reconnection attempts */
  reconnectAttempts: number
  /** Maximum reconnection attempts */
  maxReconnectAttempts: number
  /** Last error message */
  lastError: string | null
  /** Whether to auto-reconnect */
  autoReconnect: boolean
}

/**
 * Y.js document state
 */
export interface YjsDocumentState {
  /** Document ID */
  docId: string
  /** Whether the document is synced */
  synced: boolean
  /** Number of connected peers */
  peerCount: number
  /** Current awareness state */
  awareness: Map<number, AwarenessState>
}

/**
 * User awareness state for Y.js
 */
export interface AwarenessState {
  /** User ID */
  user: SessionUser
  /** Current cursor position */
  cursor?: {
    anchor: number
    head: number
  }
  /** Current selection */
  selection?: {
    anchor: number
    head: number
  }
  /** Timestamp */
  timestamp: number
}

// ============================================================================
// Preview Types
// ============================================================================

/**
 * PDF preview state
 */
export interface PreviewState {
  /** Whether preview is loaded */
  isLoaded: boolean
  /** Current zoom level */
  zoom: number
  /** Current page number */
  currentPage: number
  /** Total number of pages */
  totalPages: number
  /** Scroll position */
  scrollPosition: number
  /** Whether fit-to-width is enabled */
  fitToWidth: boolean
  /** Whether fit-to-page is enabled */
  fitToPage: boolean
  /** Current rotation (degrees) */
  rotation: number
}

/**
 * Preview render options
 */
export interface PreviewRenderOptions {
  /** Scale factor */
  scale: number
  /** Page number (1-based) */
  pageNumber: number
  /** Rotation in degrees */
  rotation: number
  /** Background color */
  backgroundColor: string
}

// ============================================================================
// Configuration Types
// ============================================================================

/**
 * Editor configuration
 */
export interface EditorConfig {
  /** Font size */
  fontSize: number
  /** Font family */
  fontFamily: string
  /** Tab size */
  tabSize: number
  /** Whether to show line numbers */
  lineNumbers: boolean
  /** Whether to enable word wrap */
  wordWrap: boolean
  /** Whether to enable minimap */
  minimap: boolean
  /** Theme name */
  theme: 'light' | 'dark' | 'auto'
  /** Whether to enable spell check */
  spellCheck: boolean
  /** Whether to show whitespace */
  showWhitespace: boolean
}

/**
 * Application configuration
 */
export interface AppConfig {
  /** Editor configuration */
  editor: EditorConfig
  /** Compilation configuration */
  compilation: {
    /** Auto-compile on change */
    autoCompile: boolean
    /** Compile delay (ms) */
    compileDelay: number
    /** Maximum document size for compilation (bytes) */
    maxDocumentSize: number
  }
  /** Collaboration configuration */
  collaboration: {
    /** Enable real-time collaboration */
    enabled: boolean
    /** Show remote cursors */
    showCursors: boolean
    /** Show remote selections */
    showSelections: boolean
    /** Cursor update interval (ms) */
    cursorUpdateInterval: number
  }
  /** Preview configuration */
  preview: {
    /** Enable live preview */
    enabled: boolean
    /** Default view mode */
    defaultViewMode: EditorViewMode
    /** Default zoom level */
    defaultZoom: number
  }
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Editor event types
 */
export type EditorEventType =
  | 'content-change'
  | 'cursor-change'
  | 'selection-change'
  | 'save'
  | 'compile-start'
  | 'compile-end'
  | 'user-join'
  | 'user-leave'
  | 'connection-change'

/**
 * Base editor event
 */
export interface EditorEvent {
  /** Event type */
  type: EditorEventType
  /** Event timestamp */
  timestamp: number
  /** Event payload */
  payload: unknown
}

/**
 * Content change event
 */
export interface ContentChangeEvent extends EditorEvent {
  type: 'content-change'
  payload: {
    /** New content */
    content: string
    /** Whether change was local or remote */
    isLocal: boolean
  }
}

/**
 * Save event
 */
export interface SaveEvent extends EditorEvent {
  type: 'save'
  payload: {
    /** Whether save was successful */
    success: boolean
    /** Save timestamp */
    savedAt: number
  }
}

/**
 * Compile end event
 */
export interface CompileEndEvent extends EditorEvent {
  type: 'compile-end'
  payload: {
    /** Compilation result */
    result: CompileResult
  }
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Result type for operations that can fail
 */
export type Result<T, E = Error> =
  | { success: true; data: T }
  | { success: false; error: E }

/**
 * Optional properties helper
 */
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

/**
 * Nullable type helper
 */
export type Nullable<T> = T | null | undefined
