/**
 * Typst Editor API Service
 *
 * Handles communication with the Nextcloud backend for Typst file operations
 * and session management for collaborative editing.
 */

import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'
import { getCurrentUser } from '@nextcloud/auth'
import type { TypstSessionInfo, TypstFileData } from '../types'

/**
 * Get session information for a Typst file
 *
 * This returns the WebSocket URL and file metadata needed to establish
 * a collaborative editing session using Nextcloud Text's Y.js backend.
 *
 * @param fileId - The Nextcloud file ID
 * @returns Session information including WebSocket URL
 */
export async function getSessionInfo(fileId: number): Promise<TypstSessionInfo> {
	const url = generateUrl('/apps/typst/api/session/{fileId}', {
		fileId,
	})

	const response = await axios.get<{
		ocs: {
			data: TypstSessionInfo
		}
	}>(url)

	return response.data.ocs.data
}

/**
 * Get file content and metadata
 *
 * @param fileId - The Nextcloud file ID
 * @returns File data including content and metadata
 */
export async function getFileContent(fileId: number): Promise<TypstFileData> {
	const url = generateUrl('/apps/typst/api/file/{fileId}', {
		fileId,
	})

	const response = await axios.get<{
		ocs: {
			data: TypstFileData
		}
	}>(url)

	return response.data.ocs.data
}

/**
 * Save file content
 *
 * @param fileId - The Nextcloud file ID
 * @param content - The file content to save
 * @returns Success status
 */
export async function saveFileContent(
	fileId: number,
	content: string,
): Promise<{ success: boolean }> {
	const url = generateUrl('/apps/typst/api/file/{fileId}', {
		fileId,
	})

	const response = await axios.put<{
		ocs: {
			data: { success: boolean }
		}
	}>(url, { content })

	return response.data.ocs.data
}

/**
 * Get the WebSocket URL for collaborative editing
 *
 * This constructs the WebSocket URL using Nextcloud Text's Y.js server.
 * The actual session management is handled by Nextcloud Text's backend.
 *
 * @param fileId - The Nextcloud file ID
 * @returns WebSocket URL for Y.js connection
 */
export function getWebSocketUrl(fileId: number): string {
	const baseUrl = window.location.origin
	const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'

	// Use Nextcloud Text's WebSocket endpoint for Y.js collaboration
	return `${wsProtocol}//${window.location.host}/apps/text/session/ws`
}

/**
 * Get the current user's display name
 *
 * @returns User display name or 'Anonymous'
 */
export function getCurrentUserName(): string {
	const user = getCurrentUser()
	return user?.displayName || 'Anonymous'
}

/**
 * Get the current user's UID
 *
 * @returns User UID or null
 */
export function getCurrentUserUid(): string | null {
	const user = getCurrentUser()
	return user?.uid || null
}
