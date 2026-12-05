import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
  site: "https://fwp.or.id",
  output: "server",
  adapter: cloudflare(),
  image: {
    layout: "constrained",
    responsiveStyles: true,
  },
  integrations: [
    react(),
    emdash({
      database: d1({ binding: "DB", session: "auto", coalesce: true }),
      storage: r2({ binding: "MEDIA" }),
      admin: {
        siteName: "FWP Redaksi & CMS",
        logo: "/logo.png",
        favicon: "/favicon.png",
        footerLabel: "Forum Wakaf Produktif",
      },
    }),
  ],
  devToolbar: { enabled: false },
  vite: {
    build: {
      // Admin-only PluginRegistry wraps pre-bundled @emdash-cms/admin (~2.59 MB minified,
      // lazy-loaded exclusively on /_emdash/admin). All public & split vendor chunks stay < 500 kB.
      chunkSizeWarningLimit: 2800,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "react-vendor",
                test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
                priority: 60,
              },
              {
                name: "motion-vendor",
                test: /node_modules[\\/](?:framer-motion|motion|motion-dom|motion-utils)[\\/]/,
                priority: 50,
              },
              {
                name: "icons-vendor",
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 40,
              },
              {
                name: "emdash-icons",
                test: /node_modules[\\/]@phosphor-icons[\\/]/,
                priority: 35,
                minSize: 30 * 1024,
                maxSize: 520 * 1024,
              },
              {
                name: "emdash-editor",
                test: /node_modules[\\/](?:@tiptap|prosemirror-|@lezer|lowlight|highlight\.js|yjs|lib0|y-protocols)[\\/]/,
                priority: 25,
                minSize: 30 * 1024,
                maxSize: 900 * 1024,
              },
              {
                name: "emdash-ui",
                test: /node_modules[\\/](?:@cloudflare[\\/]kumo|@floating-ui|@dnd-kit|@tanstack|@lingui)[\\/]/,
                priority: 15,
                minSize: 30 * 1024,
                maxSize: 900 * 1024,
              },
            ],
          },
        },
      },
    },
  },
});
