import { Controller, Get, Header, Param, ParseIntPipe, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Response } from 'express';
import { Repository } from 'typeorm';
import { pageShareUrl, userShareUrl } from 'src/common/share-url';
import { Page } from 'src/pages/entities/page.entity';
import { User } from 'src/users/entities/user.entity';

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Browser preview for a permanent https://jobsloot.com link.
 * The https URL is what a universal link opens in the app.
 * This page is what a browser shows when the app is not installed.
 */
function preview(opts: {
  title: string;
  description: string;
  image: string | null;
  canonical: string;
  appUrl: string;
  unavailable?: boolean;
}) {
  const title = esc(opts.title);
  const description = esc(opts.description);
  const canonical = esc(opts.canonical);
  const image = opts.image ? esc(opts.image) : '';
  const body = opts.unavailable
    ? `<main><h1>This profile is unavailable</h1><p>It may have been deleted.</p></main>`
    : `<main>
        ${image ? `<img src="${image}" alt="">` : ''}
        <h1>${title}</h1>
        <p>${description}</p>
        <a class="open" href="${esc(opts.appUrl)}">Open in the JobsLoot app</a>
        <p class="fallback">If the app is not installed, you can keep using this page. The permanent link is <a href="${canonical}">${canonical}</a>.</p>
      </main>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="profile">
  ${image ? `<meta property="og:image" content="${image}">` : ''}
  <meta name="twitter:card" content="summary">
  <style>
    body { font-family: sans-serif; margin: 0; background: #f6f7f8; color: #1c1e21; }
    main { max-width: 32rem; margin: 2rem auto; padding: 1.5rem; background: #fff; border-radius: 12px; }
    img { width: 96px; height: 96px; object-fit: cover; border-radius: 12px; }
    a.open { display: inline-block; margin-top: 1rem; background: #0b6b4f; color: #fff; text-decoration: none; padding: 0.7rem 1rem; border-radius: 8px; }
    .fallback { color: #5c6570; font-size: 0.9rem; }
  </style>
</head>
<body>
  ${body}
</body>
</html>`;
}

@ApiTags('Sharing')
@Controller('share')
export class ShareController {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Page) private readonly pages: Repository<Page>,
  ) {}

  @Get('users/:id')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({
    summary: 'Browser preview for a user profile',
    description:
      'Permanent link: `https://jobsloot.com/users/{id}` (also `shareUrl` on the profile JSON). That https URL is what should open the app. This HTML page is the fallback when the app is not installed, and it supplies the Open Graph tags for a link preview. It never includes contact details, bank details, grades, or documents.',
  })
  async user(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const user = await this.users.findOne({ where: { id } });
    const hidden = !user || user.isBanned || !!user.deletionRequestedAt;
    const name = hidden
      ? 'JobsLoot'
      : [user.firstName, user.lastName].filter(Boolean).join(' ') || 'JobsLoot';
    res.send(
      preview({
        title: name,
        description: hidden
          ? 'This profile is unavailable.'
          : user.headline || user.professional_summary || 'Profile on JobsLoot',
        image: hidden ? null : user.profile_photo,
        canonical: userShareUrl(id),
        appUrl: `jobsloot://users/${id}`,
        unavailable: hidden,
      }),
    );
  }

  @Get('pages/:id')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({
    summary: 'Browser preview for a business page',
    description:
      'Permanent link: `https://jobsloot.com/pages/{id}` (also `shareUrl` on the page JSON). The https URL opens the app when it is installed. This page is the browser fallback and the link preview. It does not include tax identifiers, representative details, or verification documents.',
  })
  async page(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const page = await this.pages.findOne({ where: { id } });
    res.send(
      preview({
        title: page?.page_name || 'JobsLoot',
        description: page?.page_description || 'Business page on JobsLoot',
        image: page?.page_logo ?? null,
        canonical: pageShareUrl(id),
        appUrl: `jobsloot://pages/${id}`,
        unavailable: !page,
      }),
    );
  }
}
