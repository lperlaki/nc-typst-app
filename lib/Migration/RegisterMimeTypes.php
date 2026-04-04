<?php

declare(strict_types=1);

namespace OCA\TypstEditor\Migration;

use OCP\IConfig;
use OCP\IDBConnection;
use OCP\Migration\IOutput;
use OCP\Migration\IRepairStep;

class RegisterMimeTypes implements IRepairStep
{
    private IConfig $config;
    private IDBConnection $connection;

    public function __construct(IConfig $config, IDBConnection $connection)
    {
        $this->config = $config;
        $this->connection = $connection;
    }

    public function getName(): string
    {
        return "Register Typst MIME types";
    }

    public function run(IOutput $output): void
    {
        $output->info("Registering text/x-typst MIME type for .typ files");

        // Update mimetypemapping in database
        $qb = $this->connection->getQueryBuilder();
        $qb->delete("mimetypes")->where(
            $qb
                ->expr()
                ->eq("mimetype", $qb->createNamedParameter("text/x-typst")),
        );
        $qb->executeStatement();

        // The actual mapping is in appinfo/mimetypemapping.json
        // This repair step ensures the file cache is updated
        $qb = $this->connection->getQueryBuilder();
        $qb->update("filecache")
            ->set(
                "mimetype",
                $qb->createFunction(
                    "(SELECT id FROM *PREFIX*mimetypes WHERE mimetype = ?)",
                ),
            )
            ->where(
                $qb->expr()->like("name", $qb->createNamedParameter("%.typ")),
            )
            ->setParameter(0, "text/x-typst");
        $qb->executeStatement();
    }
}
