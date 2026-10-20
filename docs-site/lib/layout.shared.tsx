import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { RemixIcon } from './icon';
import { gitConfig, siteLinks } from './shared';

/** Logo mark + wordmark, same recipe as @cuespark/ui Logo (monochrome, follows the text colour), with a mono "Docs" tag. */
function NavTitle() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="120 120 784 784" width={26} height={26} aria-hidden="true" className="text-foreground">
        <path d="M782.4 701.4 A330 330 0 1 1 782.4 322.6" fill="none" stroke="currentColor" strokeWidth={104} strokeLinecap="round" />
        <polygon points="620,120 330,560 520,560 440,904 720,440 530,440" fill="currentColor" transform="translate(512 512) scale(0.46) translate(-512 -512)" />
      </svg>
      <span className="font-outfit text-base font-semibold tracking-wide text-foreground uppercase">Cuespark</span>
      <span className="eyebrow rounded-md border border-rule px-1.5 py-0.5 text-[10px]">Docs</span>
    </span>
  );
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <NavTitle />,
    },
    links: [
      {
        text: 'cuespark.app',
        url: siteLinks.home,
        icon: <RemixIcon name="global-line" />,
        external: true,
      },
      {
        text: 'Download',
        url: siteLinks.download,
        icon: <RemixIcon name="download-2-line" />,
        external: true,
      },
    ],
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
