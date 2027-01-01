import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(async () => {
    const shortPath = process.env.GITHUB_REPOSITORY?.toLowerCase() === "wredas/roastworks";
    const analyze = process.env.ANALYZE_BUNDLE === "1";
    const analyzePlugins = [];

    if (analyze) {
        const { visualizer } = await import("rollup-plugin-visualizer");
        analyzePlugins.push(
            visualizer({
                filename: "dist/stats.html",
                gzipSize: true,
                brotliSize: true,
                open: false,
            }),
        );
    }

    return {
        base: shortPath ? "/roastworks/" : "/freekawa-web/",
        plugins: [
            react(),
            // Once the repository is renamed, serve the app at the Pages root.
            shortPath && {
                name: "roastworks-pages-root",
                transformIndexHtml: {
                    order: "pre",
                    handler(html, ctx) {
                        return ctx.path === "/index.html"
                            ? readFileSync(new URL("./roastworks/index.html", import.meta.url), "utf8")
                            : html;
                    },
                },
            },
        ],
        build: {
            rollupOptions: {
                input: shortPath ? ["index.html"] : ["index.html", "roastworks/index.html"],
                plugins: analyzePlugins,
            },
        },
    };
});
