// Loaded with `node --import` before the tests: lets Node resolve the project's imports the way
// the Next.js bundler does ("@/lib/x" and extensionless "./x"). Node strips the TypeScript itself.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const EXTENSIONS = [".ts", ".tsx", ".js", ".mjs"];

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = null;
    if (specifier.startsWith("@/")) {
      target = path.join(root, specifier.slice(2));
    } else if (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith("file:")) {
      target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    }

    if (target) {
      if (path.extname(target) && existsSync(target)) return nextResolve(pathToFileURL(target).href, context);
      for (const ext of EXTENSIONS) {
        if (existsSync(target + ext)) return nextResolve(pathToFileURL(target + ext).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
