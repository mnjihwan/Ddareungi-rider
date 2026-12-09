import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { parseApiOrigin } from "./src/lib/apiOrigin.ts";

export default defineConfig(({ command, mode }) => {
  const workspaceRoot = fileURLToPath(new URL("../../", import.meta.url));
  const env = loadEnv(mode, workspaceRoot, "");
  // Fail fast on a mistyped API origin; a deployable build must call the API over https (mixed content is blocked).
  const apiOrigin = parseApiOrigin(env.VITE_API_BASE_URL, { allowInsecure: command === "serve" });
  return {
    envDir: workspaceRoot,
    define: {
      "import.meta.env.VITE_KAKAO_MAPS_JAVASCRIPT_KEY": JSON.stringify(
        env.KAKAO_MAPS_JAVASCRIPT_KEY || "",
      ),
      "import.meta.env.VITE_API_BASE_URL": JSON.stringify(apiOrigin),
    },
    plugins: [react()],
    server: {
      fs: {
        allow: [
          fileURLToPath(new URL(".", import.meta.url)),
          fileURLToPath(new URL("../mobile/src/shared/rider-contract/", import.meta.url)),
        ],
      },
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": { target: "http://127.0.0.1:8080", changeOrigin: true },
        // Actuator listens on the backend's internal management port (MANAGEMENT_SERVER_PORT, default 8090).
        "/actuator": {
          target: `http://127.0.0.1:${env.MANAGEMENT_SERVER_PORT || "8090"}`,
          changeOrigin: true,
        },
      },
    },
  };
});
