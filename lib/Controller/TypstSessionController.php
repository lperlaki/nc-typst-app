<?php

declare(strict_types=1);

namespace OCA\TypstEditor\Controller;

use OCA\TypstEditor\AppInfo\Application;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\OpenAPI;
use OCP\AppFramework\Http\DataResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\Files\NotPermittedException;
use OCP\IRequest;
use OCP\IUserSession;
use OCP\IURLGenerator;

class TypstSessionController extends Controller
{
    private IRootFolder $rootFolder;
    private IUserSession $userSession;
    private IURLGenerator $urlGenerator;

    public function __construct(
        IRequest $request,
        IRootFolder $rootFolder,
        IUserSession $userSession,
        IURLGenerator $urlGenerator,
    ) {
        parent::__construct(Application::APP_ID, $request);
        $this->rootFolder = $rootFolder;
        $this->userSession = $userSession;
        $this->urlGenerator = $urlGenerator;
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function getSessionInfo(int $fileId): DataResponse
    {
        $user = $this->userSession->getUser();
        if (!$user) {
            return new DataResponse(["error" => "Unauthorized"], 401);
        }

        $userId = $user->getUID();
        $userFolder = $this->rootFolder->getUserFolder($userId);

        try {
            $files = $userFolder->getById($fileId);
            if (empty($files)) {
                return new DataResponse(["error" => "File not found"], 404);
            }

            $file = $files[0];

            // Build WebSocket URL using Nextcloud Text's Y.js server
            $wsProtocol =
                $this->request->getServerProtocol() === "https" ? "wss" : "ws";
            $wsUrl =
                $wsProtocol .
                "://" .
                $this->request->getServerHost() .
                "/apps/text/session/ws";

            return new DataResponse([
                "sessionId" => "typst-" . $fileId . "-" . time(),
                "fileId" => $fileId,
                "filePath" => $userFolder->getRelativePath($file->getPath()),
                "wsUrl" => $wsUrl,
                "version" => $file->getMTime(),
                "canWrite" => $file->isUpdateable(),
                "connectedUsers" => [
                    [
                        "userId" => $userId,
                        "displayName" => $user->getDisplayName(),
                        "color" => "#" . substr(md5($userId), 0, 6),
                        "isCurrentUser" => true,
                        "lastSeen" => time(),
                    ],
                ],
                "createdAt" => time(),
                "lastActivity" => time(),
            ]);
        } catch (NotFoundException $e) {
            return new DataResponse(["error" => "File not found"], 404);
        }
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function getFileContent(int $fileId): DataResponse
    {
        $user = $this->userSession->getUser();
        if (!$user) {
            return new DataResponse(["error" => "Unauthorized"], 401);
        }

        $userId = $user->getUID();
        $userFolder = $this->rootFolder->getUserFolder($userId);

        try {
            $files = $userFolder->getById($fileId);
            if (empty($files)) {
                return new DataResponse(["error" => "File not found"], 404);
            }

            $file = $files[0];
            $content = $file->getContent();

            return new DataResponse([
                "fileId" => $fileId,
                "fileName" => $file->getName(),
                "filePath" => $userFolder->getRelativePath($file->getPath()),
                "mimeType" => $file->getMimetype(),
                "size" => $file->getSize(),
                "content" => $content,
                "mtime" => $file->getMTime(),
                "etag" => $file->getEtag(),
                "locked" => $file->isLocked(),
                "ownerId" => $userId,
                "ownerName" => $user->getDisplayName(),
            ]);
        } catch (NotFoundException $e) {
            return new DataResponse(["error" => "File not found"], 404);
        } catch (NotPermittedException $e) {
            return new DataResponse(["error" => "Permission denied"], 403);
        }
    }

    #[NoAdminRequired]
    #[NoCSRFRequired]
    public function saveFileContent(int $fileId, string $content): DataResponse
    {
        $user = $this->userSession->getUser();
        if (!$user) {
            return new DataResponse(["error" => "Unauthorized"], 401);
        }

        $userId = $user->getUID();
        $userFolder = $this->rootFolder->getUserFolder($userId);

        try {
            $files = $userFolder->getById($fileId);
            if (empty($files)) {
                return new DataResponse(["error" => "File not found"], 404);
            }

            $file = $files[0];

            if (!$file->isUpdateable()) {
                return new DataResponse(
                    ["error" => "File is not writable"],
                    403,
                );
            }

            $file->putContent($content);

            return new DataResponse([
                "success" => true,
                "mtime" => $file->getMTime(),
                "etag" => $file->getEtag(),
            ]);
        } catch (NotFoundException $e) {
            return new DataResponse(["error" => "File not found"], 404);
        } catch (NotPermittedException $e) {
            return new DataResponse(["error" => "Permission denied"], 403);
        }
    }
}
