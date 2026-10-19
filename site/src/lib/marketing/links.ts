/** Latest Windows installer. Publish Updater Feed copies it to the `updater` release under a stable name. */
export const DOWNLOAD_URL = 'https://github.com/cuespark/app/releases/download/updater/cuespark-setup.exe';

export const DOCS_URL = 'https://docs.cuespark.app';

export const GITHUB_URL = 'https://github.com/cuespark/app';

export function docsUrl(path: string): string {
	return `${DOCS_URL}/docs/${path.replace(/^\//, '')}`;
}
