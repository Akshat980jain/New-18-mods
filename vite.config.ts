import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const VIRTUAL_ID = 'virtual:mod-bundle';
const RESOLVED_VIRTUAL_ID = '\0' + VIRTUAL_ID;

const TEXT_EXTS = new Set(['.java', '.json', '.gradle', '.properties', '.md', '.yml', '.yaml']);

function collectModFiles(dir: string, root: string): {
  path: string;
  content: string;
  isBinary: boolean;
}[] {
  const out: {path: string; content: string; isBinary: boolean}[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectModFiles(abs, root));
    } else {
      const rel = path.relative(root, abs).replace(/\\/g, '/');
      const ext = path.extname(entry.name).toLowerCase();
      if (ext === '.png') {
        const b64 = fs.readFileSync(abs).toString('base64');
        out.push({path: rel, content: `data:image/png;base64,${b64}`, isBinary: true});
      } else if (TEXT_EXTS.has(ext) || entry.name === 'LICENSE') {
        out.push({path: rel, content: fs.readFileSync(abs, 'utf8'), isBinary: false});
      }
    }
  }
  return out;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'villager-relations-mod-bundle',
        resolveId(id) {
          if (id === VIRTUAL_ID) return RESOLVED_VIRTUAL_ID;
          return null;
        },
        load(id) {
          if (id !== RESOLVED_VIRTUAL_ID) return null;
          const modRoot = path.resolve(__dirname, 'mod');
          const files = collectModFiles(modRoot, modRoot);
          const rootWorkflowPath = path.resolve(__dirname, '.github/workflows/build.yml');
          const rootWorkflow = fs.existsSync(rootWorkflowPath)
            ? fs.readFileSync(rootWorkflowPath, 'utf8')
            : '';
          return `export const MOD_FILES = ${JSON.stringify(files)};\nexport const ROOT_WORKFLOW_YAML = ${JSON.stringify(rootWorkflow)};\n`;
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
