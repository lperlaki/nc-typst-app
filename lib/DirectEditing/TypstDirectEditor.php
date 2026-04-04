<?php

declare(strict_types=1);

namespace OCA\TypstEditor\DirectEditing;

use OCA\TypstEditor\AppInfo\Application;
use OCP\DirectEditing\AEditor;
use OCP\DirectEditing\RegisterDirectEditorEvent;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\IRequest;
use OCP\IURLGenerator;
use Psr\Log\LoggerInterface;

class TypstDirectEditor extends AEditor implements IEventListener
{
    public const MIMETYPE = "text/x-typst";

    private IURLGenerator $urlGenerator;
    private IRootFolder $rootFolder;
    private LoggerInterface $logger;

    public function __construct(
        IURLGenerator $urlGenerator,
        IRootFolder $rootFolder,
        LoggerInterface $logger,
    ) {
        $this->urlGenerator = $urlGenerator;
        $this->rootFolder = $rootFolder;
        $this->logger = $logger;
    }

    public function getId(): string
    {
        return "typst_editor";
    }

    public function getName(): string
    {
        return "Typst Editor";
    }

    public function getMimetypes(): array
    {
        return [self::MIMETYPE];
    }

    public function getMimetypesOptional(): array
    {
        return [];
    }

    public function canCreate(): bool
    {
        return true;
    }

    public function getCreator(): string
    {
        return "Typst Document";
    }

    public function create(File $file): void
    {
        $file->putContent(
            '#set text(font: "Linux Libertine", size: 11pt)\n\n= My Document\n\nStart writing here...',
        );
    }

    public function handle(Event $event): void
    {
        if ($event instanceof RegisterDirectEditorEvent) {
            $event->register($this);
        }
    }
}
