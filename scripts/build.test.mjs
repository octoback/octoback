import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { build } from "./build.mjs";

async function createProject(context) {
  const root = await mkdtemp(join(tmpdir(), "octoback-build-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  for (const directory of [
    "front",
    "backend/static/public",
    "backend/internal/version",
    "backend/etc",
    "backend/tools",
    "build",
  ]) {
    await mkdir(join(root, directory), { recursive: true });
  }
  await writeFile(
    join(root, "backend/internal/version/version.go"),
    'package version\nconst Value = "1.2.3"\n',
  );
  await writeFile(join(root, "backend/etc/prod.yaml"), "mode: prod");
  await writeFile(join(root, "backend/tools/helper"), "工具");
  await writeFile(join(root, "backend/static/public/old.html"), "旧文件");
  await writeFile(join(root, "build/old.zip"), "旧文件");
  return root;
}

test("构建前端、四个平台及包含配置和工具的 ZIP", async (context) => {
  const root = await createProject(context);
  const calls = [];
  const run = async (command, args, options) => {
    calls.push({ command, args, options });
    if (command === "pnpm") {
      await mkdir(join(root, "front/dist"), { recursive: true });
      await writeFile(
        join(root, "front/dist/index.html"),
        "<html>章鱼备份</html>",
      );
      await writeFile(join(root, "front/dist/.hidden"), "静态资源");
    }
    if (command === "go") {
      await writeFile(args[args.indexOf("-o") + 1], options.env.GOARCH);
    }
  };
  await build({ root, run });
  assert.equal(
    await readFile(join(root, "backend/static/public/.hidden"), "utf8"),
    "静态资源",
  );
  assert.equal(
    (await readdir(join(root, "backend/static/public"))).includes("old.html"),
    false,
  );
  const targets = [
    "windows-amd64",
    "linux-amd64",
    "linux-arm64",
    "linux-armv7",
  ];
  assert.equal(calls.length, 5);
  for (const [index, target] of targets.entries()) {
    const archive = await readFile(
      join(root, `build/OctoBack-v1.2.3-${target}.zip`),
    );
    assert.equal(archive.readUInt32LE(0), 0x04034b50);
    assert.ok(archive.includes(Buffer.from("etc/prod.yaml")));
    assert.ok(archive.includes(Buffer.from("tools/helper")));
    assert.equal(
      await readFile(join(root, "build", target, "etc/prod.yaml"), "utf8"),
      "mode: prod",
    );
    assert.equal(calls[index + 1].options.env.CGO_ENABLED, "0");
  }
  assert.equal(calls[4].options.env.GOARM, "7");
  assert.equal(calls[1].options.env.GOARM, undefined);
  assert.equal((await readdir(join(root, "build"))).includes("old.zip"), false);
});

test("前端未生成入口时终止并保留原构建结果", async (context) => {
  const root = await createProject(context);
  await assert.rejects(
    build({ root, run: async () => {} }),
    /dist[/\\]index.html/,
  );
  assert.equal(await readFile(join(root, "build/old.zip"), "utf8"), "旧文件");
});

test("外部构建失败时立即终止", async (context) => {
  const root = await createProject(context);
  await assert.rejects(
    build({
      root,
      run: async () => {
        throw new Error("前端构建失败");
      },
    }),
    /前端构建失败/,
  );
});
