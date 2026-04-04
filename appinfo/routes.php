<?php

declare(strict_types=1);

return [
    "routes" => [
        // Page routes
        ["name" => "page#index", "url" => "/", "verb" => "GET"],
        ["name" => "page#editor", "url" => "/editor/{fileId}", "verb" => "GET"],
        ["name" => "page#viewer", "url" => "/view/{fileId}", "verb" => "GET"],

        // API routes
        [
            "name" => "typstSession#getSessionInfo",
            "url" => "/api/session/{fileId}",
            "verb" => "GET",
        ],
        [
            "name" => "typstSession#getFileContent",
            "url" => "/api/file/{fileId}",
            "verb" => "GET",
        ],
        [
            "name" => "typstSession#saveFileContent",
            "url" => "/api/file/{fileId}",
            "verb" => "PUT",
        ],
    ],
];
