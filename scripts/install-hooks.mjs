import { existsSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";

if (!process.env.CI && existsSync(".git")) {
  const config = spawnSync("git", ["config", "--get", "core.hooksPath"], {
    encoding: "utf8",
  });
  if (config.error || ![0, 1].includes(config.status))
    throw Error("Cannot read Git hook configuration.");
  const current = config.stdout.trim();
  const legacy = ["pre-commit", "commit-msg"].some((name) =>
    existsSync(
      execFileSync("git", ["rev-parse", "--git-path", "hooks/" + name], {
        encoding: "utf8",
      }).trim(),
    ),
  );
  if (current !== ".githooks") {
    if (current || legacy) {
      console.warn(
        "Existing Git hooks preserved. Chain both LifeOS hooks as described in docs/security.md.",
      );
    } else {
      execFileSync("git", ["config", "--local", "core.hooksPath", ".githooks"]);
      console.log("Enabled LifeOS Git hooks.");
    }
  }
}
