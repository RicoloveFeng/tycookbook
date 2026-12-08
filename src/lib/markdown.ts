import { marked } from 'marked';
import { parse as parseYaml } from 'yaml';

export interface ParsedMarkdownDocument {
  frontmatter: Record<string, unknown>;
  body: string;
  bodyHtml: string;
}

marked.setOptions({
  gfm: true,
  breaks: false,
});

export function renderMarkdown(markdown: string): string {
  const trimmed = markdown.trim();
  return trimmed ? (marked.parse(trimmed) as string) : '';
}

export function parseMarkdownDocument(raw: string, filePath: string): ParsedMarkdownDocument {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    throw new Error(`Markdown file "${filePath}" is missing valid YAML frontmatter (--- ... ---)`);
  }

  const [, yamlText, markdownBody] = match;
  const parsedYaml = parseYaml(yamlText);
  if (!parsedYaml || typeof parsedYaml !== 'object' || Array.isArray(parsedYaml)) {
    throw new Error(`Markdown file "${filePath}" frontmatter must be a YAML object`);
  }

  const trimmedBody = markdownBody.trim();
  const bodyHtml = trimmedBody ? (marked.parse(trimmedBody) as string) : '';

  return {
    frontmatter: parsedYaml as Record<string, unknown>,
    body: trimmedBody,
    bodyHtml,
  };
}
