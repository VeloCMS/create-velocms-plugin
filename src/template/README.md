# {{PLUGIN_NAME}}

{{PLUGIN_DESCRIPTION}}

## Getting started

```bash
npm install
npm run build
```

## Development

Watch mode:

```bash
npm run dev
```

## Testing

This plugin uses `@velocms/plugin-sdk/test-helpers` so you can write unit tests
without a running VeloCMS instance:

```typescript
import { mockVelocms } from "@velocms/plugin-sdk/test-helpers";
import { afterPostPublish } from "../src/index.js";

const ctx = mockVelocms({
  tenant: { id: "t1", slug: "my-blog", locale: "en-US" },
});

await afterPostPublish({ post: { slug: "hello-world" } }, ctx);
// ctx._fetchCalls, ctx._logs, ctx._kvStore are available for assertions
```

Run tests:

```bash
npm run test
```

## Integration with VeloCMS

This plugin conforms to the [VeloCMS Plugin Manifest v2](https://velocms.org/developers/sdk#manifest).
The `manifest.json` file declares:

- **Type**: {{PLUGIN_TYPE}}
- **Category**: {{PLUGIN_CATEGORY}}
- **Author**: {{AUTHOR_NAME}}

### Manifest field reference

| Field | Required | Description |
|---|---|---|
| `name` | Yes | npm-style scoped name e.g. `@myorg/my-plugin` |
| `displayName` | Yes | Human-readable title shown in marketplace |
| `version` | Yes | Semantic version e.g. `1.0.0` |
| `description` | Yes | One-line summary |
| `author.name` | Yes | Display name of the developer |
| `author.email` | Yes | Contact email for review communication |
| `type` | Yes | `block` / `integration` / `widget` |
| `category` | Yes | `seo` / `commerce` / `analytics` / `writing` / `social` / `media` / `other` |
| `capabilities.network.allowlist` | Conditional | Required if plugin makes HTTP requests — list of bare domains |
| `pricing.model` | Yes | `free` or `paid` |
| `pricing.priceCents` | Conditional | Required when `model === "paid"` — price in USD cents |
| `permissions_displayed_to_user` | Yes | Plain-English list of what the plugin does — shown in the install consent modal |
| `engines.velocms` | No | Semver range for VeloCMS engine compatibility e.g. `>=1.0.0` |
| `entry.runtime` | Yes | Path to the compiled runtime bundle e.g. `./dist/runtime.js` |
| `entry.admin` | No | Path to compiled admin UI component bundle |
| `license` | Yes | SPDX identifier e.g. `MIT`, `Apache-2.0` |

See `src/index.ts` for the hook implementation.

## Publishing

1. Build: `npm run build`
2. Verify: `node dist/index.js` — confirm the plugin loads without error
3. Log in to the VeloCMS developer portal: `https://velocms.org/developers`
4. Create a developer account and complete Stripe Connect onboarding (for paid plugins)
5. Submit for review: `https://velocms.org/plugins/submit`
   - Upload `dist/` bundle
   - Paste your `manifest.json`
   - Wait for the automated review pipeline (Stage 1–4) then human review

### Automated CI for plugin authors

Copy the following workflow to your repo as `.github/workflows/plugin-publish.yml`:

```yaml
name: VeloCMS Plugin Publish

on:
  push:
    tags:
      - "v*.*.*"

jobs:
  build-and-submit:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test

      - name: Build
        run: npm run build

      - name: Submit to VeloCMS marketplace
        env:
          VELOCMS_DEVELOPER_TOKEN: ${{ secrets.VELOCMS_DEVELOPER_TOKEN }}
        run: |
          VERSION="${GITHUB_REF#refs/tags/v}"
          curl -X POST https://velocms.org/api/developer/plugin-submit \
            -H "Authorization: Bearer $VELOCMS_DEVELOPER_TOKEN" \
            -H "Content-Type: application/json" \
            -d "{\"version\":\"$VERSION\",\"bundleUrl\":\"https://github.com/$GITHUB_REPOSITORY/releases/download/$GITHUB_REF_NAME/dist.zip\"}"
```

> Set `VELOCMS_DEVELOPER_TOKEN` in your repository secrets (GitHub → Settings → Secrets).

## License

MIT
