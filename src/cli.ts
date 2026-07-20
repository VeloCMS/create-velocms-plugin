#!/usr/bin/env node

import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";

const __dirname = dirname(fileURLToPath(import.meta.url));

interface PluginConfig {
  name: string;
  slug: string;
  category: string;
  type: string;
  author: string;
  description: string;
}

async function prompt(question: string, defaultValue?: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const query = defaultValue ? `${question} (${defaultValue}) ` : `${question} `;
    rl.question(query, (answer) => {
      rl.close();
      resolve(answer.trim() || defaultValue || "");
    });
  });
}

function generateManifest(config: PluginConfig, _templatePath: string): string {
  const authorEmail = config.author.includes("@") ? config.author : `${config.author.toLowerCase().replace(/\s+/g, ".")}@example.com`;
  
  return JSON.stringify(
    {
      $schema: "https://velocms.org/schemas/plugin-v2.json",
      name: `@example/${config.slug}`,
      displayName: config.name,
      version: "1.0.0",
      description: config.description,
      author: {
        name: config.author,
        email: authorEmail,
      },
      type: config.type,
      category: config.category,
      icon: "./icon.png",
      engines: {
        velocms: ">=1.0.0",
      },
      capabilities: {
        content: { read: true },
      },
      pricing: {
        model: "free",
      },
      entry: {
        runtime: "./dist/runtime.js",
      },
      permissions_displayed_to_user: ["Read your posts and pages"],
      license: "MIT",
    },
    null,
    2
  );
}

function copyDir(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });

  try {
    const files = readdirSync(src, { withFileTypes: true });

    for (const file of files) {
      const srcPath = join(src, file.name);
      const destPath = join(dest, file.name);

      if (file.isDirectory()) {
        copyDir(srcPath, destPath);
      } else {
        copyFileSync(srcPath, destPath);
      }
    }
  } catch (err) {
    console.error(`Failed to copy directory: ${err}`);
    process.exit(1);
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // Non-interactive mode (for testing)
  const nonInteractive = args.includes("--non-interactive");
  const slugArg = args.find((a) => a.startsWith("--slug="))?.split("=")[1];

  let pluginName = args[0] || (nonInteractive ? slugArg : "");

  if (!pluginName) {
    console.log("\n🎨 VeloCMS Plugin Scaffolder\n");
    pluginName = await prompt("Plugin name:", "my-plugin");
  }

  if (!pluginName) {
    console.error("❌ Plugin name is required");
    process.exit(1);
  }

  const pluginSlug = slugArg || (nonInteractive ? pluginName.toLowerCase().replace(/\s+/g, "-") : await prompt("Plugin slug (kebab-case):", pluginName.toLowerCase().replace(/\s+/g, "-")));
  const pluginType = nonInteractive ? "integration" : await prompt("Plugin type (block|integration|widget):", "integration");
  const pluginCategory = nonInteractive ? "writing" : await prompt("Plugin category (e.g., seo, commerce, writing, analytics):", "writing");
  const authorName = nonInteractive ? "Plugin Author" : await prompt("Author name:", "Plugin Author");
  const description = nonInteractive ? "A VeloCMS plugin" : await prompt("Plugin description:", "A VeloCMS plugin");

  const config: PluginConfig = {
    name: pluginName,
    slug: pluginSlug,
    category: pluginCategory,
    type: pluginType,
    author: authorName,
    description: description,
  };

  const outputDir = join(process.cwd(), pluginSlug);

  if (existsSync(outputDir)) {
    console.error(`❌ Directory ${outputDir} already exists`);
    process.exit(1);
  }

  mkdirSync(outputDir, { recursive: true });

  // Resolve template path dynamically.
  // The build step (scripts/copy-template.mjs) copies src/template/ into
  // dist/template/ so it ships inside the "dist" entry of package.json's
  // "files" whitelist — src/template/ itself is NOT published.
  const templateDir = join(__dirname, "template");

  if (!existsSync(templateDir)) {
    console.error(`❌ Template directory not found at ${templateDir}`);
    process.exit(1);
  }

  // Copy template files
  try {
    // Dotfiles that are themselves *.gitignore / *.npmignore cannot be
    // stored under those literal names inside src/template/: when this CLI
    // package is itself npm-packed, npm's packlist walker recursively
    // honors any nested .npmignore/.gitignore it finds and silently strips
    // everything that file's rules exclude — even though that inner
    // .npmignore is just inert scaffold data meant for the GENERATED
    // plugin project, not a real ignore file for this CLI package. Storing
    // them under a renamed *.template name (see below) sidesteps that.
    const RENAME_MAP: Record<string, string> = {
      "gitignore.template": ".gitignore",
      "npmignore.template": ".npmignore",
    };

    function processDir(src: string, dest: string): void {
      const files = readdirSync(src, { withFileTypes: true });
      for (const file of files) {
        const srcPath = join(src, file.name);
        const renamedTo = RENAME_MAP[file.name];
        const destPath = renamedTo
          ? join(dest, renamedTo)
          : file.name.endsWith(".template")
          ? join(dest, file.name.slice(0, -9)) // Remove .template extension
          : join(dest, file.name);

        if (file.isDirectory()) {
          mkdirSync(destPath, { recursive: true });
          processDir(srcPath, destPath);
        } else if (file.name !== "manifest.json") {
          let content = readFileSync(srcPath, "utf-8");

          // Template variable replacement
          content = content
            .replace(/{{PLUGIN_NAME}}/g, config.name)
            .replace(/{{PLUGIN_SLUG}}/g, config.slug)
            .replace(/{{PLUGIN_CATEGORY}}/g, config.category)
            .replace(/{{PLUGIN_TYPE}}/g, config.type)
            .replace(/{{AUTHOR_NAME}}/g, config.author)
            .replace(/{{PLUGIN_DESCRIPTION}}/g, config.description);

          writeFileSync(destPath, content);
        }
      }
    }

    processDir(templateDir, outputDir);
  } catch (err) {
    console.error(`Failed to copy template: ${err}`);
    process.exit(1);
  }

  // Generate manifest.json
  const manifestContent = generateManifest(config, templateDir);
  writeFileSync(join(outputDir, "manifest.json"), manifestContent);

  console.log(`\n✔ Created plugin scaffold at ./${pluginSlug}`);
  console.log(`✔ Run \`cd ${pluginSlug} && npm install\``);
  console.log(`✔ Run \`npm run dev\` to test against a local VeloCMS instance\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
