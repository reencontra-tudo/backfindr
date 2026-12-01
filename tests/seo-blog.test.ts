// Blog: cada página declara o próprio endereço canônico (issue #40) e entra no sitemap.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { BLOG_SLUGS } from '@/lib/blog/slugs';
import { metadata as listaMeta } from '@/app/blog/page';
import { generateMetadata } from '@/app/blog/[slug]/page';
import sitemap from '@/app/sitemap';

const read = (f: string) => readFileSync(path.join(__dirname, '..', f), 'utf8');

describe('SEO do blog', () => {
  afterAll(() => { vi.unstubAllGlobals(); });

  it('a lista de slugs é a mesma dos artigos e da página do blog', () => {
    const artigos = [...read('src/app/blog/[slug]/page.tsx').matchAll(/^ {2}'([a-z0-9-]+)': \{/gm)].map((m) => m[1]);
    const lista = [...read('src/app/blog/page.tsx').matchAll(/slug: '([a-z0-9-]+)'/g)].map((m) => m[1]);
    expect([...BLOG_SLUGS].sort()).toEqual(artigos.sort());
    expect([...BLOG_SLUGS].sort()).toEqual(lista.sort());
  });

  it('/blog e cada artigo têm canonical próprio, nunca o da home', async () => {
    expect(listaMeta.alternates?.canonical).toBe('https://backfindr.com/blog');
    for (const slug of BLOG_SLUGS) {
      const m = await generateMetadata({ params: { slug } });
      expect(m.alternates?.canonical).toBe(`https://backfindr.com/blog/${slug}`);
      expect((m.openGraph as { url?: string }).url).toBe(`https://backfindr.com/blog/${slug}`);
    }
  });

  it('o sitemap lista /blog e os artigos uma vez cada, mesmo com a API fora', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('fora do ar'); }));
    const urls = (await sitemap()).map((u) => u.url);
    for (const u of ['https://backfindr.com/blog', ...BLOG_SLUGS.map((s) => `https://backfindr.com/blog/${s}`)])
      expect(urls.filter((x) => x === u)).toHaveLength(1);
  });
});
