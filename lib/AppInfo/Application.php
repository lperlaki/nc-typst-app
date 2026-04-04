<?php

declare(strict_types=1);

namespace OCA\TypstEditor\AppInfo;

use OCA\TypstEditor\DirectEditing\TypstDirectEditor;
use OCA\TypstEditor\EventListeners\LoadAdditionalScriptsListener;
use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;
use OCP\DirectEditing\RegisterDirectEditorEvent;
use OCP\Util;
use OCP\IRequest;
use OCP\BeforeTemplateRenderedEvent;

class Application extends App implements IBootstrap
{
    public const APP_ID = "typst";

    public function __construct()
    {
        parent::__construct(self::APP_ID);
    }

    public function register(IRegistrationContext $context): void
    {
        // Register DirectEditing provider
        $context->registerEventListener(
            RegisterDirectEditorEvent::class,
            TypstDirectEditor::class,
        );

        // Register script loading listener
        $context->registerEventListener(
            BeforeTemplateRenderedEvent::class,
            LoadAdditionalScriptsListener::class,
        );
    }

    public function boot(IBootContext $context): void
    {
        // Load scripts for all logged-in users
        $serverContainer = $context->getServerContainer();
        $request = $serverContainer->get(IRequest::class);

        // Only load on web requests
        if (php_sapi_name() !== "cli") {
            Util::addScript(self::APP_ID, self::APP_ID . "-files");
            Util::addScript(self::APP_ID, self::APP_ID . "-viewer");
        }
    }
}
