import JSZip from 'jszip';
import { MOD_FILES, ROOT_WORKFLOW_YAML } from 'virtual:mod-bundle';

export type FileCategory = 'All' | 'Java' | 'Mixins' | 'Resources' | 'Data' | 'Tests' | 'Gradle & CI';

export interface ModSourceFile {
  path: string;
  content: string;
  category: Exclude<FileCategory, 'All'>;
  isBinary?: boolean;
  url?: string;
}

function classify(relPath: string): Exclude<FileCategory, 'All'> {
  if (relPath.includes('gametest/') || relPath.includes('GameTests')) return 'Tests';
  if (relPath.includes('/mixin/') || relPath.endsWith('mixins.json')) return 'Mixins';
  if (relPath.endsWith('.java')) return 'Java';
  if (relPath.startsWith('src/main/resources/data/')) return 'Data';
  if (relPath.startsWith('src/main/resources/assets/') || relPath.endsWith('.png') || relPath.endsWith('fabric.mod.json')) {
    return 'Resources';
  }
  return 'Gradle & CI';
}

export function getModFiles(): ModSourceFile[] {
  return MOD_FILES.map((f) => ({
    path: f.path,
    content: f.isBinary ? '' : f.content,
    category: classify(f.path),
    isBinary: f.isBinary,
    url: f.isBinary ? f.content : undefined,
  })).sort((a, b) => a.path.localeCompare(b.path));
}

export function getTextureAssets(): { name: string; path: string; url: string; kind: 'Block' | 'Item' | 'Entity' | 'GUI' | 'Icon' }[] {
  return MOD_FILES.filter((f) => f.isBinary)
    .map((f) => {
      const file = f.path.split('/').pop() ?? f.path;
      const name = file.replace(/\.png$/, '');
      const kind: 'Block' | 'Item' | 'Entity' | 'GUI' | 'Icon' = f.path.includes('/block/')
        ? 'Block'
        : f.path.includes('/item/')
          ? 'Item'
          : f.path.includes('/entity/')
            ? 'Entity'
            : f.path.includes('/gui/')
              ? 'GUI'
              : 'Icon';
      return { name, path: f.path, url: f.content, kind };
    })
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
}

export function getWorkflowYaml(): string {
  return ROOT_WORKFLOW_YAML;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function downloadModZip(overrideConfigJson?: string): Promise<number> {
  const zip = new JSZip();
  const files = getModFiles();

  for (const file of files) {
    if (file.isBinary && file.url) {
      zip.file(file.path, dataUrlToUint8Array(file.url));
    } else if (file.path === 'config/villagerrelations.json' && overrideConfigJson) {
      zip.file(file.path, overrideConfigJson);
    } else {
      zip.file(file.path, file.content);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'villagerrelations-fabric-26_2.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return files.length;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
