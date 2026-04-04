import type { TypstCompiler } from "@myriaddreamin/typst.ts";
import { createTypstCompiler } from "@myriaddreamin/typst.ts";
import { getLoggerBuilder } from "@nextcloud/logger";

const logger = getLoggerBuilder().setApp("typst").build();

export interface CompileResult {
  pdfData: Uint8Array | null;
  success: boolean;
  errors: CompileError[];
  duration: number;
}

export interface CompileError {
  message: string;
  severity: "error" | "warning" | "info";
  range?: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
}

interface CompilationCache {
  sourceHash: string;
  pdfData: Uint8Array;
  timestamp: number;
}

class TypstCompilerService {
  private compiler: TypstCompiler | null = null;
  private isInitializing = false;
  private initPromise: Promise<void> | null = null;
  private cache: CompilationCache | null = null;
  private readonly CACHE_TTL = 5000; // 5 seconds

  /**
   * Initialize the typst.ts compiler
   */
  async initialize(): Promise<void> {
    if (this.compiler) {
      return;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.isInitializing = true;
    this.initPromise = this.doInitialize();

    try {
      await this.initPromise;
    } finally {
      this.isInitializing = false;
      this.initPromise = null;
    }
  }

  private async doInitialize(): Promise<void> {
    logger.debug("Initializing typst.ts compiler");
    const startTime = performance.now();

    try {
      this.compiler = createTypstCompiler();
      await this.compiler.init({
        getModule: () => {
          // Use bundled WASM file
          return new URL(
            "@myriaddreamin/typst.ts/dist/typst_bg.wasm",
            import.meta.url
          ).href;
        },
      });

      const duration = performance.now() - startTime;
      logger.info(`typst.ts compiler initialized in ${duration.toFixed(2)}ms`);
    } catch (error) {
      logger.error("Failed to initialize typst.ts compiler", { error });
      throw new Error(
        `Failed to initialize Typst compiler: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  /**
   * Compile Typst source to PDF
   */
  async compile(
    source: string,
    options?: { force?: boolean }
  ): Promise<CompileResult> {
    const startTime = performance.now();

    // Check cache
    if (!options?.force && this.isCacheValid(source)) {
      return {
        pdfData: this.cache!.pdfData,
        success: true,
        errors: [],
        duration: 0,
      };
    }

    // Ensure compiler is initialized
    if (!this.compiler) {
      await this.initialize();
    }

    if (!this.compiler) {
      return {
        pdfData: null,
        success: false,
        errors: [
          {
            message: "Typst compiler not initialized",
            severity: "error",
          },
        ],
        duration: performance.now() - startTime,
      };
    }

    try {
      // Add source file
      this.compiler.addSource("/main.typ", source);

      // Compile to PDF
      const result = await this.compiler.compile({
        mainFilePath: "/main.typ",
        format: "pdf",
        diagnostics: "unix",
      });

      const duration = performance.now() - startTime;

      // Check for diagnostics
      if (result.diagnostics && result.diagnostics.length > 0) {
        const errors = this.parseDiagnostics(result.diagnostics);
        return {
          pdfData: null,
          success: false,
          errors,
          duration,
        };
      }

      const pdfData = result.result;

      // Update cache
      if (pdfData) {
        this.cache = {
          sourceHash: this.hashSource(source),
          pdfData,
          timestamp: Date.now(),
        };
      }

      logger.debug(`Compilation successful in ${duration.toFixed(2)}ms`);

      return {
        pdfData: pdfData || null,
        success: true,
        errors: [],
        duration,
      };
    } catch (error) {
      const duration = performance.now() - startTime;
      const errors = this.parseCompilerError(error);

      logger.error("Compilation failed", { errors, duration });

      return {
        pdfData: null,
        success: false,
        errors,
        duration,
      };
    }
  }

  /**
   * Check if cached result is still valid
   */
  private isCacheValid(source: string): boolean {
    if (!this.cache) {
      return false;
    }

    const age = Date.now() - this.cache.timestamp;
    if (age > this.CACHE_TTL) {
      return false;
    }

    return this.hashSource(source) === this.cache.sourceHash;
  }

  /**
   * Simple hash function for source code
   */
  private hashSource(source: string): string {
    let hash = 0;
    for (let i = 0; i < source.length; i++) {
      const char = source.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(36);
  }

  /**
   * Parse diagnostics from compiler output
   */
  private parseDiagnostics(diagnostics: string[]): CompileError[] {
    return diagnostics.map((diag) => {
      // Parse unix format: main.typ:2:9-3:15: error: message
      const match = diag.match(
        /^(?:[^:]+@)?([^:]+):(\d+):(\d+)(?:-(\d+):(\d+))?:\s*(error|warning|info):\s*(.+)$/
      );

      if (match) {
        const [, , startLine, startCol, , , severity, message] = match;
        return {
          message: message.trim(),
          severity: severity as "error" | "warning" | "info",
          range: {
            start: {
              line: parseInt(startLine, 10) - 1, // Convert to 0-based
              column: parseInt(startCol, 10) - 1,
            },
            end: {
              line: parseInt(startLine, 10) - 1,
              column: parseInt(startCol, 10) - 1,
            },
          },
        };
      }

      return {
        message: diag.trim(),
        severity: "error",
      };
    });
  }

  /**
   * Parse compiler errors from exceptions
   */
  private parseCompilerError(error: unknown): CompileError[] {
    if (error instanceof Error) {
      const message = error.message;
      const errorLines = message.split("\n").filter((line) => line.trim());

      if (errorLines.length > 0) {
        return errorLines.map((line) => ({
          message: line.trim(),
          severity: "error",
        }));
      }

      return [
        {
          message,
          severity: "error",
        },
      ];
    }

    return [
      {
        message: String(error),
        severity: "error",
      },
    ];
  }

  /**
   * Clear the compilation cache
   */
  clearCache(): void {
    this.cache = null;
  }

  /**
   * Destroy the compiler and free resources
   */
  destroy(): void {
    if (this.compiler) {
      this.compiler = null;
    }
    this.cache = null;
    logger.debug("Compiler destroyed");
  }
}

// Singleton instance
export const compiler = new TypstCompilerService();
