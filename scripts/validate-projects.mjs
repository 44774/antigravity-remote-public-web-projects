#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "projects.json");
const PROJECTS_DIR = path.join(ROOT, "projects");

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATUSES = new Set(["live", "wip", "archived"]);

const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}

function warn(msg) {
  warnings.push(msg);
}

if (!fs.existsSync(MANIFEST_PATH)) {
  console.error("ERROR: projects.json not found at repository root.");
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
} catch (err) {
  console.error(`ERROR: Failed to parse projects.json: ${err.message}`);
  process.exit(1);
}

if (!manifest || typeof manifest !== "object" || !Array.isArray(manifest.projects)) {
  fail("projects.json must contain a top-level 'projects' array.");
} else {
  const seenSlugs = new Set();
  const registeredProjectDirs = new Set();

  manifest.projects.forEach((project, idx) => {
    const label = `projects[${idx}] (${project?.slug || "unknown"})`;

    if (!project || typeof project !== "object") {
      fail(`${label}: entry must be an object.`);
      return;
    }

    if (typeof project.slug !== "string" || !SLUG_RE.test(project.slug)) {
      fail(`${label}: 'slug' must be lowercase kebab-case matching ${SLUG_RE}.`);
    } else if (seenSlugs.has(project.slug)) {
      fail(`${label}: duplicate slug '${project.slug}'.`);
    } else {
      seenSlugs.add(project.slug);
    }

    if (typeof project.title !== "string" || !project.title.trim()) {
      fail(`${label}: 'title' must be a non-empty string.`);
    }

    if (typeof project.description !== "string" || !project.description.trim()) {
      fail(`${label}: 'description' must be a non-empty string.`);
    }

    if (typeof project.path !== "string" || !project.path.trim()) {
      fail(`${label}: 'path' must be a non-empty relative path (e.g. 'projects/my-app/').`);
    } else if (project.path.startsWith("/") || /^https?:\/\//i.test(project.path)) {
      fail(`${label}: 'path' must be a repository-relative path without a leading slash: '${project.path}'.`);
    } else {
      const normalizedRel = project.path.replace(/^\.\//, "");
      const absTarget = path.resolve(ROOT, normalizedRel);

      if (!absTarget.startsWith(ROOT + path.sep)) {
        fail(`${label}: 'path' escapes repository root: '${project.path}'.`);
      } else if (!fs.existsSync(absTarget)) {
        fail(`${label}: path does not exist: '${project.path}'.`);
      } else {
        const stat = fs.statSync(absTarget);
        const entryHtml = stat.isDirectory() ? path.join(absTarget, "index.html") : absTarget;
        if (!fs.existsSync(entryHtml)) {
          fail(`${label}: missing entry HTML file at '${path.relative(ROOT, entryHtml)}'.`);
        } else if (entryHtml.endsWith(".html")) {
          const html = fs.readFileSync(entryHtml, "utf8");
          const absAssetMatches = html.match(/(?:href|src)=["']\/(?!\/)[^"']*["']/gi);
          if (absAssetMatches && absAssetMatches.length > 0) {
            warn(
              `${label}: ${path.relative(ROOT, entryHtml)} contains root-absolute URL(s) (${absAssetMatches
                .slice(0, 3)
                .join(", ")}). Use relative paths (./...) so GitHub Pages subpath hosting works.`
            );
          }
        }

        const parts = normalizedRel.split("/").filter(Boolean);
        if (parts[0] === "projects" && parts[1]) {
          registeredProjectDirs.add(parts[1]);
        }
      }
    }

    if (project.status !== undefined && !VALID_STATUSES.has(project.status)) {
      fail(`${label}: 'status' must be one of ${Array.from(VALID_STATUSES).join(", ")}.`);
    }

    if (project.tags !== undefined && (!Array.isArray(project.tags) || project.tags.some((t) => typeof t !== "string"))) {
      fail(`${label}: 'tags' must be an array of strings.`);
    }

    for (const dateField of ["createdAt", "updatedAt"]) {
      if (project[dateField] !== undefined && !DATE_RE.test(String(project[dateField]))) {
        fail(`${label}: '${dateField}' must use YYYY-MM-DD format.`);
      }
    }

    if (project.cover) {
      if (typeof project.cover !== "string" || project.cover.startsWith("/")) {
        fail(`${label}: 'cover' must be a relative path (no leading slash).`);
      } else if (!/^https?:\/\//i.test(project.cover)) {
        const coverAbs = path.resolve(ROOT, project.cover.replace(/^\.\//, ""));
        if (!fs.existsSync(coverAbs)) {
          fail(`${label}: cover image does not exist: '${project.cover}'.`);
        }
      }
    }
  });

  if (fs.existsSync(PROJECTS_DIR)) {
    const entries = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      if (!registeredProjectDirs.has(entry.name)) {
        fail(
          `Directory 'projects/${entry.name}/' is not registered in projects.json. Add an entry or remove the folder.`
        );
      }
    }
  }
}

if (warnings.length > 0) {
  console.warn("Warnings:");
  for (const w of warnings) {
    console.warn(`  - ${w}`);
  }
}

if (errors.length > 0) {
  console.error("Validation failed:");
  for (const e of errors) {
    console.error(`  - ${e}`);
  }
  process.exit(1);
}

console.log(`OK: Validated ${manifest.projects.length} project(s) in projects.json.`);
