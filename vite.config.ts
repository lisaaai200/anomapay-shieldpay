import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/anomapay-shieldpay/",
  plugins: [react()],
  optimizeDeps: {
    // Required by @anomaorg/anoma-app-sdk so arm-bindings locates its WASM binary via import.meta.url
    exclude: ["@anomaorg/arm-bindings"],
  },
  build: {
    target: "es2022",
  },
});
