<?php

declare(strict_types=1);

use OCA\TypstEditor\AppInfo\Application;
use OCP\Util;

Util::addScript(Application::APP_ID, Application::APP_ID . "-files");
Util::addScript(Application::APP_ID, Application::APP_ID . "-viewer");
Util::addStyle(Application::APP_ID, Application::APP_ID . "-main");
?>

<div id="typst"></div>
