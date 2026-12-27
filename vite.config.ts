import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  // Enable Nitro for Vercel deployment
  nitro: process.env.VERCEL
    ? {
        preset: "vercel",
      }
    : true,
});