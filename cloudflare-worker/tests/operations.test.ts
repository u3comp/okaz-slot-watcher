import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Guards for the PowerShell operations scripts and the production config.
// Moved from the retired Python watcher's test suite (Hub #872).
const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (relative: string) => readFileSync(root + relative, "utf8");
const windows = process.platform === "win32";

describe("production config", () => {
  const text = read("cloudflare-worker/wrangler.production.toml");

  it("is the canonical deployment target", () => {
    for (const line of [
      'name = "okaz-slot-watcher-cf"',
      'main = "src/index.ts"',
      'compatibility_date = "2026-08-02"',
      'crons = ["* * * * *"]',
      'binding = "DB"',
      'database_id = "04c229e8-a76b-40a8-a4b4-17c78bdcf6ff"',
      'DRY_RUN = "false"',
      'LINE_ENABLED = "true"',
      'LINE_DESTINATION_MODE = "group"',
    ]) {
      expect(text.split(/\r?\n/)).toContain(line);
    }
  });

  it("holds no secret values", () => {
    for (const name of ["DISCORD_WEBHOOK_URL", "LINE_CHANNEL_ACCESS_TOKEN", "LINE_USER_ID"]) {
      expect(text).not.toContain(`${name} =`);
    }
  });
});

describe("set-line-destination.ps1", () => {
  it("keeps the transactional rollback contract", () => {
    const text = read("scripts/set-line-destination.ps1");
    for (const marker of [
      "post-check failed",
      "INCONSISTENT_DESTINATION_STATE",
      "Rollback destination switch",
      "LINE_DESTINATION_MODE",
      "variable', 'delete",
      "d1', 'execute",
      "CurrentHealthUrl and TargetHealthUrl are required for -Apply",
      "ExpectedGroupConfigured",
      "Cloudflare health response schema is not the exact allowlist",
      "line_user_id_configured",
      "line_group_id_configured",
      "GitHub user mismatch",
      "effective Cron could not be verified",
      "Wait-HealthMode",
      "effective Cron changed after deploy",
      "deployment_health_probe=true",
      "deployment_cron_probe=true",
      "ReadOnlyAdapter",
      "WriteAdapter",
    ]) {
      expect(text).toContain(marker);
    }
  });

  it.skipIf(!windows)("passes the failure-injection harness", () => {
    const result = spawnSync("powershell", ["-NoProfile", "-File", `${root}scripts/set-line-destination.tests.ps1`], {
      cwd: root,
      encoding: "utf8",
      timeout: 50_000,
    });
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain("powershell-failure-injection=pass");
  }, 60_000);
});

describe("invoke-approved-group-cutover.ps1", () => {
  const text = read("scripts/invoke-approved-group-cutover.ps1");

  it("keeps the one-process token lifecycle and fail-closed gates", () => {
    for (const marker of [
      "Read-Host 'Cloudflare schedules read Tokenを貼り付けてEnter' -AsSecureString",
      "SetEnvironmentVariable($tokenName, $plainToken, 'Process')",
      "SetEnvironmentVariable($tokenName, $null, 'Process')",
      "Invoke-GatedSwitch -Mode group",
      "Invoke-GatedSwitch -Mode personal",
      "-ExecuteApply",
      "token_value_logged = $false",
      "gated_switch_failed",
      "inconsistent_destination_state",
      "child_token_not_inherited",
      "child_token_inherited = $childTokenInherited",
      "failure_phase = $failurePhase",
      "effective_cron_unverified",
      "cloudflare-worker\\node_modules\\.bin",
      "project_cli_path_configured = $projectCliPathConfigured",
      "wrangler_cli_unavailable",
      "Get-VersionPreviewHealthUrl",
      "$VersionId.Substring(0, 8).ToLowerInvariant()",
      "ConvertTo-SafeErrorExcerpt",
      "safe_error_excerpt = $safeErrorExcerpt",
      "[REDACTED]",
    ]) {
      expect(text).toContain(marker);
    }
  });

  it("never prints or stores the token value", () => {
    expect(text).not.toContain("Write-Output $plainToken");
    expect(text).not.toContain("Set-Content -LiteralPath $resultPath -Value $plainToken");
    expect(text).not.toContain(".env");
  });
});
