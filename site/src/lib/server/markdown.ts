import { marked } from 'marked';
import xss from 'xss';

// xss is CommonJS: Node can't resolve its named exports, and its types only describe the
// default export as the filter function, although it carries the helpers too.
const { filterXSS, getDefaultWhiteList } = xss as unknown as typeof import('xss');

marked.setOptions({
	gfm: true,
	breaks: false
});

// js-xss is pure JavaScript: DOMPurify (isomorphic-dompurify) needs a DOM, which the
// Cloudflare Worker doesn't have, and crashed every plugin page with a 500.
const whiteList = getDefaultWhiteList();
whiteList.code = ['class'];
whiteList.pre = ['class'];
whiteList.input = ['type', 'checked', 'disabled'];

export function renderPluginMarkdown(markdown: string | null | undefined): string {
	if (!markdown?.trim()) {
		return '';
	}

	const html = marked.parse(markdown, { async: false }) as string;
	return filterXSS(html, {
		whiteList,
		stripIgnoreTag: true,
		stripIgnoreTagBody: ['script', 'style']
	});
}
