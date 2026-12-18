import {
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";
import { runCommand } from "./command.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const targets = [
  {
    name: "windows-amd64",
    goos: "windows",
    goarch: "amd64",
    binary: "octoback.exe",
  },
  { name: "linux-amd64", goos: "linux", goarch: "amd64", binary: "octoback" },
  { name: "linux-arm64", goos: "linux", goarch: "arm64", binary: "octoback" },
  {
    name: "linux-armv7",
    goos: "linux",
    goarch: "arm",
    goarm: "7",
    binary: "octoback",
  },
];

async function archiveFiles(directory) {
  const files = {};
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const source = join(directory, entry.name);
    const name = entry.name;
    if (entry.isDirectory()) {
      files[name] = await archiveFiles(source);
    } else {
      const info = await stat(source);
      files[name] = [
        await readFile(source),
        { mtime: info.mtime, os: 3, attrs: info.mode << 16 },
      ];
    }
  }
  return files;
}

export async function build({ root = projectRoot, run = runCommand } = {}) {
  const frontendDir = join(root, "front");
  const distDir = join(frontendDir, "dist");
  const backendDir = join(root, "backend");
  const publicDir = join(backendDir, "static/public");
  const buildDir = join(root, "build");

  console.log("构建前端...");
  await run("pnpm", ["run", "build"], { cwd: frontendDir });
  try {
    await stat(join(distDir, "index.html"));
  } catch (error) {
    throw new Error("前端构建未生成 dist/index.html。", { cause: error });
  }

  await rm(publicDir, { recursive: true, force: true });
  await cp(distDir, publicDir, { recursive: true });
  const versionSource = await readFile(
    join(backendDir, "internal/version/version.go"),
    "utf8",
  );
  const versionMatch = versionSource.match(/const Value = "([^"]+)"/);
  if (!versionMatch) {
    throw new Error("无法读取后端版本号。");
  }
  const version = versionMatch[1];
  await rm(buildDir, { recursive: true, force: true });
  await mkdir(buildDir, { recursive: true });

  for (const target of targets) {
    const platformDir = join(buildDir, target.name);
    await mkdir(platformDir, { recursive: true });
    const env = {
      ...process.env,
      CGO_ENABLED: "0",
      GOOS: target.goos,
      GOARCH: target.goarch,
    };
    delete env.GOARM;
    if (target.goarm) {
      env.GOARM = target.goarm;
    }
    console.log(`构建后端 ${target.name}`);
    await run(
      "go",
      ["build", "-trimpath", "-o", join(platformDir, target.binary), "."],
      { cwd: backendDir, env },
    );
    await cp(join(backendDir, "etc"), join(platformDir, "etc"), {
      recursive: true,
    });
    if ((await readdir(backendDir)).includes("tools")) {
      await cp(join(backendDir, "tools"), join(platformDir, "tools"), {
        recursive: true,
      });
    }
    const files = await archiveFiles(platformDir);
    const archivePath = join(
      buildDir,
      `OctoBack-v${version}-${target.name}.zip`,
    );
    await writeFile(archivePath, zipSync(files, { level: 9 }));
  }
  console.log(`构建完成，发布包位于 ${buildDir}`);
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  build().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
