import fs from "fs";
import path from "path";
import net from "net";
import { spawn } from "child_process";

const DEFAULT_PORT = 3000;
const MAX_PORT_SCAN = 20;
const DEV_LOCK_PATH = path.join(process.cwd(), ".next", "dev", "lock");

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

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;

  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function getExistingDevServer() {
  if (!fs.existsSync(DEV_LOCK_PATH)) return null;

  try {
    const raw = fs.readFileSync(DEV_LOCK_PATH, "utf8");
    const lock = JSON.parse(raw);
    if (isProcessAlive(lock.pid)) {
      return {
        pid: lock.pid,
        port: lock.port,
        appUrl: lock.appUrl || `http://${lock.hostname || "localhost"}:${lock.port}`,
      };
    }

    fs.unlinkSync(DEV_LOCK_PATH);
    return null;
  } catch {
    return null;
  }
}

async function main() {
  const existingServer = getExistingDevServer();
  if (existingServer) {
    console.log(
      `[dev] 检测到当前项目已有开发服务在运行：${existingServer.appUrl} (PID ${existingServer.pid})`
    );
    console.log("[dev] 直接复用现有服务；如需重启，可先结束该进程后再执行 npm run dev");
    process.exit(0);
  }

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
