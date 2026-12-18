import { spawnSync } from "node:child_process";

// Windows 的 pnpm 入口是批处理文件，固定的构建和测试参数经命令解释器执行。
export function runCommand(
  command,
  args,
  { cwd, env = process.env, capture = false } = {},
) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: process.platform === "win32" && command === "pnpm",
  });
  if (result.error) {
    throw new Error(
      `执行 ${command} ${args.join(" ")} 失败，${result.error.message}`,
      { cause: result.error },
    );
  }
  if (result.status !== 0) {
    let detail = `退出码 ${result.status}`;
    if (result.signal) {
      detail = `信号 ${result.signal}`;
    }
    if (result.stderr?.trim()) {
      detail += `，${result.stderr.trim()}`;
    }
    throw new Error(`执行 ${command} ${args.join(" ")} 失败，${detail}`);
  }
  return result.stdout ?? "";
}
