/**
 * Download Creality profiles from OrcaSlicer GitHub repo
 * and place them in ~/Library/Application Support/OrcaSlicer/system/Creality/
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const GITHUB_API = "https://api.github.com/repos/OrcaSlicer/OrcaSlicer/contents/resources/profiles/Creality";
const TARGET_DIR = path.join(process.env.HOME, "Library/Application Support/OrcaSlicer/system/Creality");

async function fetchJson(url) {
  const resp = await fetch(url, {
    headers: {
      "Accept": "application/vnd.github.v3+json",
      "User-Agent": "OrcaSlicer-Profile-Downloader",
    },
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
  return resp.json();
}

async function downloadFile(url, destPath) {
  const dir = path.dirname(destPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} downloading ${url}`);
  const buffer = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(destPath, buffer);
  return buffer.length;
}

async function downloadDir(apiUrl, localDir) {
  console.log(`\nListing: ${apiUrl}`);
  const items = await fetchJson(apiUrl);

  if (!Array.isArray(items)) {
    console.error(`  Unexpected response for ${apiUrl}`);
    return 0;
  }

  let count = 0;
  for (const item of items) {
    if (item.type === "file" && item.name.endsWith(".json")) {
      const destPath = path.join(localDir, item.name);
      // Skip if already downloaded
      if (fs.existsSync(destPath)) {
        console.log(`  [skip] ${item.name}`);
        count++;
        continue;
      }
      try {
        const size = await downloadFile(item.download_url, destPath);
        console.log(`  [ok] ${item.name} (${(size / 1024).toFixed(1)}KB)`);
        count++;
      } catch (e) {
        console.error(`  [fail] ${item.name}: ${e.message}`);
      }
    } else if (item.type === "dir") {
      // Recurse into subdirectory
      count += await downloadDir(item.url, path.join(localDir, item.name));
    }
  }
  return count;
}

async function main() {
  console.log("Downloading Creality profiles from OrcaSlicer GitHub...");
  console.log(`Target: ${TARGET_DIR}\n`);

  // Ensure target dir
  fs.mkdirSync(TARGET_DIR, { recursive: true });

  let total = 0;

  // Download root-level JSON files (Creality.json etc.)
  console.log("--- Root ---");
  const rootItems = await fetchJson(GITHUB_API);
  for (const item of rootItems) {
    if (item.type === "file" && item.name.endsWith(".json")) {
      const destPath = path.join(TARGET_DIR, item.name);
      if (fs.existsSync(destPath)) {
        console.log(`  [skip] ${item.name}`);
        total++;
        continue;
      }
      try {
        const size = await downloadFile(item.download_url, destPath);
        console.log(`  [ok] ${item.name} (${(size / 1024).toFixed(1)}KB)`);
        total++;
      } catch (e) {
        console.error(`  [fail] ${item.name}: ${e.message}`);
      }
    } else if (item.type === "dir" && ["machine", "process", "filament"].includes(item.name)) {
      total += await downloadDir(item.url, path.join(TARGET_DIR, item.name));
    }
  }

  console.log(`\nDone! Downloaded ${total} files to ${TARGET_DIR}`);
}

main().catch((e) => {
  console.error("Fatal error:", e.message);
  process.exit(1);
});
