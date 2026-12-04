import { randomUUID } from 'node:crypto';
import type { MemoryItem } from './types.ts';

interface ItemBlock { item: MemoryItem; start: number; end: number }

// Keep only identity and dates in comments. The editable Markdown between them is the source of the content.
export function itemBlocks(document: string): ItemBlock[] {
  const blocks: ItemBlock[] = [];
  const pattern = /^<!-- memory-item (\S+) (\S+) (\S+) -->\r?\n- ([\s\S]*?)\r?\n<!-- \/memory-item -->$/gm;
  for (const m of document.matchAll(pattern)) {
    blocks.push({
      item: { id: decodeURIComponent(m[1]), createdAt: m[2], updatedAt: m[3], content: m[4] },
      start: m.index, end: m.index + m[0].length,
    });
  }
  return blocks;
}

export function renderItem(item: MemoryItem): string {
  if (/^<!-- \/?memory-item\b/m.test(item.content)) throw new Error('Content contains a reserved memory-item marker');
  return `<!-- memory-item ${encodeURIComponent(item.id)} ${item.createdAt} ${item.updatedAt} -->\n- ${item.content}\n<!-- /memory-item -->`;
}

export function makeItem(content: string, nowIso: string): MemoryItem {
  if (!content.trim()) throw new Error('Memory content must be non-empty');
  return { id: randomUUID().slice(0, 8), content: content.trim(), createdAt: nowIso, updatedAt: nowIso };
}

export function appendItem(document: string, item: MemoryItem): string {
  const block = renderItem(item);
  return `${document.trimEnd()}${document.trim() ? '\n\n' : ''}${block}\n`;
}
