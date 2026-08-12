/**
 * Download remaining Creality profiles (machine + process + root)
 */
import fs from "fs";
import path from "path";

const GITHUB_API = "https://api.github.com/repos/OrcaSlicer/OrcaSlicer/contents/resources/profiles/Creality";
const TARGET_DIR = path.join(process.env.HOME, "Library/Application Support/OrcaSlicer/system/Creality");

async function fetchJson(url) {
  const resp = await fetch(url, {
    headers: { "Accept": "application/vnd.github.v3+json", "User-Agent": "OrcaSlicer" },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  return resp.json();
}

async function downloadFile(url, destPath) {
  const dir = path.dirname(destPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const buffer = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(destPath, buffer);
  return buffer.length;
}

async function downloadDir(dirUrl, localDir, label) {
  console.log(`Downloading ${label}...`);
  const items = await fetchJson(dirUrl);
  let count = 0;
  for (const item of items) {
    if (item.type !== "file" || !item.name.endsWith(".json")) continue;
    const destPath = path.join(localDir, item.name);
    if (fs.existsSync(destPath)) { count++; continue; }
    try {
      await downloadFile(item.download_url, destPath);
      count++;
      if (count % 20 === 0) console.log(`  ...${count} files done`);
    } catch (e) {
      console.error(`  FAIL: ${item.name}`);
    }
  }
  console.log(`  Done: ${count} files`);
  return count;
}

async function main() {
  fs.mkdirSync(TARGET_DIR, { recursive: true });

  // Get root directory listing to find subdirectory URLs
  const root = await fetchJson(GITHUB_API);
  const dirs = {};
  for (const item of root) {
    if (item.type === "dir") dirs[item.name] = item.url;
    if (item.type === "file" && item.name === "Creality.json") {
      const dest = path.join(TARGET_DIR, item.name);
      if (!fs.existsSync(dest)) {
        const size = await downloadFile(item.download_url, dest);
        console.log(`Root: Creality.json (${(size/1024).toFixed(1)}KB)`);
      }
    }
  }

  // Download machine
  if (dirs.machine) {
    const cnt = await downloadDir(dirs.machine, path.join(TARGET_DIR, "machine"), "machine");
    console.log(`Machine: ${cnt} total`);
  }

  // Download process
  if (dirs.process) {
    const cnt = await downloadDir(dirs.process, path.join(TARGET_DIR, "process"), "process");
    console.log(`Process: ${cnt} total`);
  }

  // Filament already partially downloaded, get remaining
  if (dirs.filament) {
    const cnt = await downloadDir(dirs.filament, path.join(TARGET_DIR, "filament"), "filament (remaining)");
    console.log(`Filament: ${cnt} total (including previously downloaded)`);
  }

  console.log("\nAll done!");
}

main().catch(e => { console.error(e.message); process.exit(1); });
