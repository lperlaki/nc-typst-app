/**
 * Viewer entry point for Typst Editor
 *
 * Registers a custom file action for .typ files in the Nextcloud Files app.
 * When triggered, it opens the collaborative Typst editor in a dedicated view.
 */

import {
  registerFileAction,
  FileAction,
  Permission,
  Node,
} from "@nextcloud/files";
import { translate as t } from "@nextcloud/l10n";
import { generateUrl } from "@nextcloud/router";
import { getLoggerBuilder } from "@nextcloud/logger";

const logger = getLoggerBuilder().setApp("typst").build();

// Supported MIME types for Typst files
const TYPST_MIME_TYPES = ["text/x-typst", "text/typst"];

/**
 * Typst Editor File Action
 */
const typstEditorAction = new FileAction({
  id: "typst-editor",

  displayName: (nodes: Node[]) => {
    return nodes.length === 1
      ? t("typst", "Edit with Typst")
      : t("typst", "Edit {n} files with Typst", { n: nodes.length });
  },

  enabled: (nodes: Node[]) => {
    // Only enable for single file selection
    if (nodes.length !== 1) {
      return false;
    }

    const node = nodes[0];
    const isDirectory = node.type === "folder";
    const hasReadPermission = (node.permissions & Permission.READ) !== 0;
    const isTypstFile =
      TYPST_MIME_TYPES.includes(node.mime || "") ||
      node.name?.toLowerCase().endsWith(".typ");

    return !isDirectory && hasReadPermission && isTypstFile;
  },

  iconSvgInline: () => `
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
			<polyline points="14 2 14 8 20 8"/>
			<line x1="16" y1="13" x2="8" y2="13"/>
			<line x1="16" y1="17" x2="8" y2="17"/>
			<polyline points="10 9 9 9 8 9"/>
		</svg>
	`,

  exec: async (file: Node) => {
    logger.debug("Opening Typst editor", {
      fileId: file.fileid,
      path: file.path,
      mime: file.mime,
    });

    // Navigate to the dedicated editor route
    const url = generateUrl("/apps/typst/view/{fileId}", {
      fileId: file.fileid,
    });

    window.location.href = url;
    return null;
  },

  order: 5,
});

// Register the file action with Nextcloud Files
registerFileAction(typstEditorAction);

logger.info("Typst Editor file action registered successfully");
