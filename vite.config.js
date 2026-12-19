import { existsSync, readFileSync } from "node:fs";
const project = existsSync(".lifeos.local")
  ? readFileSync(".lifeos.local", "utf8").split("\n")[0]
  : "";
export default {
  server: {
    proxy: /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)
      ? {
          "/__/firebase/init.json": {
            target: "https://" + project + ".web.app",
            changeOrigin: true,
          },
        }
      : {},
  },
};
