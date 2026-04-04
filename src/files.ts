/**
 * Nextcloud Files App Integration
 *
 * This entry point registers the Typst editor as a file action in the
 * Nextcloud Files app. When a user opens a `.typ` file, it will use
 * our collaborative Typst editor instead of the default text editor.
 */

import { registerFileAction, FileAction, Permission } from '@nextcloud/files'
import { t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { getLoggerBuilder } from '@nextcloud/logger'
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'

const logger = getLoggerBuilder().setApp("typst").build()

// Register mime type mapping
const TYPST_MIME_TYPE = 'text/x-typst'
const TYPST_EXTENSION = '.typ'

/**
 * Initialize the Files app integration
 */
function initialize() {
	logger.info('Initializing Typst Editor Files integration')

	// Register file action for .typ files
	registerTypstFileAction()

	// Register mime type if not already registered
	registerMimeType()

	logger.info('Typst Editor Files integration initialized')
}

/**
 * Register the Typst file action
 */
function registerTypstFileAction() {
	const typstFileAction: FileAction = {
		id: 'typst-editor-open',
		displayName: (files) => {
			if (files.length === 1) {
				return t('typst', 'Open in Typst Editor')
			}
			return t('typst', 'Open {n} files in Typst Editor', { n: files.length })
		},
		iconSvgInline: () => `
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor">
				<path d="M2 2h12v12H2V2zm1 1v10h10V3H3zm2 2h6v1H5V5zm0 2h6v1H5V7zm0 2h4v1H5V9z"/>
			</svg>
		`,
		enabled: (files, view) => {
			// Enable for .typ files
			return files.every(file => {
				const isTypstFile = file.mime === TYPST_MIME_TYPE
					|| file.name?.endsWith(TYPST_EXTENSION)
					|| file.attributes?.mime === TYPST_MIME_TYPE
				return isTypstFile
			})
		},
		permissions: Permission.READ,
		order: 10,
		async exec(file, view, dir) {
			logger.info('Opening Typst file', { file: file.name, dir })

			try {
				// Get file ID and path
				const fileId = file.fileid
				const filePath = file.path
				const fileName = file.basename || file.name

				if (!fileId) {
					throw new Error('File ID not available')
				}

				// Open the Typst editor view
				openTypstEditor(fileId, filePath, fileName)

				return null
			} catch (error) {
				logger.error('Failed to open Typst file', { error })
				throw error
			}
		},
	}

	registerFileAction(typstFileAction)
	logger.info('Registered Typst file action')
}

/**
 * Open the Typst editor in a new view
 */
function openTypstEditor(fileId: number, filePath: string, fileName: string) {
	// Generate URL for the Typst editor
	const editorUrl = generateUrl('/apps/typst/editor/{fileId}', {
		fileId,
	})

	// Add query parameters for file info
	const url = new URL(window.location.origin + editorUrl)
	url.searchParams.set('filePath', filePath)
	url.searchParams.set('fileName', fileName)

	// Navigate to the editor
	window.location.href = url.toString()
}

/**
 * Register the Typst mime type with Nextcloud
 */
async function registerMimeType() {
	try {
		// Check if mime type is already registered
		const response = await axios.get(generateUrl('/apps/typst/api/mimetype/check'))

		if (!response.data.registered) {
			logger.info('Registering Typst mime type')
			await axios.post(generateUrl('/apps/typst/api/mimetype/register'), {
				mimeType: TYPST_MIME_TYPE,
				extension: TYPST_EXTENSION,
			})
		}
	} catch (error) {
		// Silently fail - mime type registration is handled by backend
		logger.debug('Mime type registration check failed', { error })
	}
}

/**
 * Register custom file icon for .typ files
 */
function registerFileIcon() {
	// This would typically be handled by the app's CSS
	// but we can also inject it here if needed
	const style = document.createElement('style')
	style.textContent = `
		.icon-filetype-text-x-typst {
			background-image: url('${generateUrl('/apps/typst/img/typst.svg')}') !important;
		}
	`
	document.head.appendChild(style)
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', initialize)
} else {
	initialize()
}

// Export for testing
export {
	initialize,
	registerTypstFileAction,
	openTypstEditor,
	registerMimeType,
	TYPST_MIME_TYPE,
	TYPST_EXTENSION,
}
