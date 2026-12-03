import { copyFile, mkdir } from "node:fs/promises";

// Retain the host's root error document and the requested /404/ page.
await mkdir(new URL("../dist/404/", import.meta.url), { recursive: true });
await copyFile(
  new URL("../dist/404.html", import.meta.url),
  new URL("../dist/404/index.html", import.meta.url),
);
