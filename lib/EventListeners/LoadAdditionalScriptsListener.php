<?php

declare(strict_types=1);

namespace OCA\TypstEditor\EventListeners;

use OCA\TypstEditor\AppInfo\Application;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

class LoadAdditionalScriptsListener implements IEventListener
{
    public function handle(Event $event): void
    {
        // Only load for logged-in users
        if (\OC_User::isLoggedIn()) {
            Util::addScript(
                Application::APP_ID,
                Application::APP_ID . "-files",
            );
            Util::addScript(
                Application::APP_ID,
                Application::APP_ID . "-viewer",
            );
        }
    }
}
