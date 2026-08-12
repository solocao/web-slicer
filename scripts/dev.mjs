import net from "net";
import { spawn } from "child_process";

const DEFAULT_PORT = 3000;
const MAX_PORT_SCAN = 20;

function parsePreferredPort() {
  const raw = process.env.PORT;
  const port = raw ? Number(raw) : DEFAULT_PORT;
  return Number.isInteger(port) && port > 0 ? port : DEFAULT_PORT;
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => {
      resolve(false);
    });

    server.once("listening", () => {
      server.close(() => resolve(true));
    });

    server.listen(port, "0.0.0.0");
  });
}

async function findAvailablePort(startPort) {
  for (let offset = 0; offset < MAX_PORT_SCAN; offset += 1) {
    const port = startPort + offset;
    // eslint-disable-next-line no-await-in-loop
    if (await canListen(port)) {
      return port;
    }
  }

  throw new Error(`未找到可用端口，已尝试 ${startPort}-${startPort + MAX_PORT_SCAN - 1}`);
}

async function main() {
  const preferredPort = parsePreferredPort();
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`[dev] 端口 ${preferredPort} 已被占用，自动切换到 ${port}`);
  } else {
    console.log(`[dev] 使用端口 ${port}`);
  }

  const child = spawn("npx", ["next", "dev", "-p", String(port)], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(port),
    },
    shell: process.platform === "win32",
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error("[dev] 启动失败:", error instanceof Error ? error.message : error);
  process.exit(1);
});
