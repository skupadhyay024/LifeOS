import { existsSync, readFileSync } from "node:fs";
const project = existsSync(".lifeos.local")
  ? readFileSync(".lifeos.local", "utf8").split("\n")[0]
  : "";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

// Do not copy public/ wholesale. Only these reviewed shell assets may ship.
const publicAssets = [
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
];
export default {
  build: { copyPublicDir: false },
  plugins: [
    {
      name: "lifeos-shell",
      apply: "build",
      generateBundle() {
        for (const fileName of publicAssets) {
          this.emitFile({
            type: "asset",
            fileName,
            source: readFileSync("public/" + fileName),
          });
        }
      },
      writeBundle({ dir }, bundle) {
        const paths = Object.keys(bundle).sort();
        const worker = readFileSync("sw.js", "utf8");
        const hash = createHash("sha256").update(worker);
        for (const path of paths)
          hash.update(path).update(readFileSync(dir + "/" + path));
        const assets = paths
          .map((path) => "/" + path)
          .concat("/__/firebase/init.json");
        writeFileSync(
          dir + "/sw.js",
          worker
            .replace("__ASSETS__", JSON.stringify(assets))
            .replace("__VERSION__", hash.digest("hex").slice(0, 16)),
        );
      },
    },
  ],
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
