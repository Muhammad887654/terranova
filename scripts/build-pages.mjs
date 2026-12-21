import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "teranova_platform_agrowisata_terintegrasi.html");
const output = resolve(root, "public", "index.html");

await mkdir(dirname(output), { recursive: true });
await copyFile(source, output);
console.log("Built Cloudflare Pages output: public/index.html");
