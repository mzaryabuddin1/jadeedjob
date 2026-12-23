import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import {
  buildFcmButtonScript,
  buildServiceWorker,
  readFcmWebConfig,
} from './fcm-token-button';

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('JobsLoot API')
    .setDescription(
      [
        'JobsLoot / JadeedJob backend API docs.',
        '',
        '### Auth',
        '1. Register or Login to get `access_token`',
        '2. Click **Authorize** and paste: `Bearer <token>` or just the token',
        '3. Call protected endpoints',
        '',
        '### Dev OTP',
        'Phone & email OTP is always **`123456`** until production SMS/email is enabled.',
        '',
        '### KYC (Google / Facebook)',
        '**New / unlinked** social → `kyc_complete: false` + `kyc_token` (30 min). No DB user yet.',
        'Then `POST /auth/kyc/send-otp` + `verify-otp` with `kycToken`.',
        'If phone already exists → links to that account (OTP = ownership).',
        'If that account already has another Google/Facebook → `requires_link_confirmation` + `link_token`.',
        'Confirm with `POST /auth/link-identity/confirm` (never overwrites primary email / googleId).',
        'Never auto-links by email match alone.',
        '',
        '### Email update',
        'Use `/auth/update-email/*` (JWT required). Email must be unique.',
        '',
        '### Filters',
        '`GET /filters` — approved categories. Icons: `{ type: "tabler", name }` or `{ type: "custom", svg }`.',
        '`last_update_time` for RN cache. Optional Bearer → preferred filters first.',
        'Update prefs: `PATCH /users/me` with `filter_preferences` (min **4**, max **30**).',
        'Seed: `npm run seed:filters`',
        '',
        '### Jobs',
        'Create/update: `filterIds` (1–10), optional `pictures` (max 4 images),',
        '`isRemote: true` → location optional; otherwise location required.',
        'Description optional. Multipart or JSON supported.',
        'Categories are stored only in the `job_filters` join table (the `jobs` table has no category column).',
        'All job responses return `filterIds`, `filters` (`{ id, name, icon }`), `status` (`open` | `closed` | `draft`), and `editedAt`.',
        '`editedAt` stays null until a published job’s public details actually change. It is not copied from `updatedAt`, and it is not a request field.',
        'Close intake with `PATCH /job/:id/status` `{ "status": "closed" }`. The posting stays readable; new applications stop; existing applicants can still be messaged, rejected, or accepted. Accepting someone does not use a vacancy cap and does not close the job.',
        'My jobs: `GET /job?myjobs=true` (includes `applicantsCount`).',
        '',
        '### Job applications',
        '`POST /job-application` - once per job per user (not your own job). A closed job returns 400 and no application is created. The job owner is notified **in a batch, not instantly**:',
        'applications are queued, ~30s later ONE push/email is sent (`3 people applied to your job "X" (12 total)`), busy jobs get at most one every ~2 min. Closing the job before that batch is sent does not drop the notification.',
        '',
        '### Social: profile, follow, posts & reels, discover',
        '**Profile** (LinkedIn style): `GET /users/me`, `GET /users/me/profile`, and `GET /users/:id/profile` return one document. Ratings and counts are numbers, lists are arrays, dates are `YYYY-MM-DD`. Public profiles omit contact details, bank details, grades, and documents. PATCH sends only changed fields; `null` clears an optional field. Validation errors are `errors: [{ field, message }]`.',
        '**Account deletion**: `POST /users/me/deletion/send-otp` then `POST /users/me/deletion/confirm`. Owning a page returns 409 `PAGE_OWNERSHIP_CONFLICT` until `POST /pages/:pageId/transfer-ownership`. The account stays recoverable for 30 days (`POST /users/me/deletion/cancel`), then it is anonymized.',
        '**Sharing**: profile JSON includes `shareUrl` = `https://jobsloot.com/users/{id}` and pages include `https://jobsloot.com/pages/{id}`. `GET /share/users/:id` and `GET /share/pages/:id` are the browser preview and the fallback when the app is not installed.',
        '**Follow** users and pages: `POST|DELETE /users/:id/follow`, `/pages/:id/follow`; lists `GET /users/:id/followers|following`, `/pages/:id/followers` (cursor paging).',
        '**Posts & reels** are one thing with a `kind`. Upload files with `POST /media/upload`, then publish with `POST /posts` (as yourself, or as a page with `pageId`; tag a job with `jobId`; `#hashtags` become searchable). A page publish needs the grant for the format: `text`, `photos`, or `videos`. Editing checks the grant again when media changes that format. Drafts stay on the device. Feeds: `GET /posts/feed`, `GET /reels/feed`, `GET /users/:id/posts`, `GET /pages/:id/posts`.',
        '**Engagement**: `POST|DELETE /posts/:id/like`, `POST /posts/:id/comments` (+ replies), `POST /posts/:id/share`. Send `pageId` on a comment to speak as that business (`comment_as_page` only; the acting page is returned on the comment and its replies). Likes/comments/follows notify the owner **in batches** ("Ali and 4 others liked your reel"), never one push each.',
        '**Analytics**: the app reports `POST /posts/events` (batched impressions/views); owners read `GET /posts/:id/analytics` and `GET /analytics/overview` (page: `?pageId=`).',
        '**Discover**: `GET /discover/home`, `/discover/search`, `/discover/users|pages|posts|reels|hashtags`.',
        '',
        '### Pages (company profiles)',
        'A **page** is the company profile on JobsLoot. Anyone can create one (`POST /pages`) and becomes its **owner**; jobs can be posted under the page (`pageId`) or individually.',
        '**Roles** (`GET /pages/roles`): `owner` (Owner), `admin` (Page admin), `editor` (Hiring manager: jobs and applications), `content_manager` (only the grants on their invitation). Only the owner manages Page admins. Owners and Page admins manage Hiring managers and Content managers.',
        '**Content grants**: `profile` (description and logo only), `text`, `photos`, `videos`, and independent `comment_as_page`. They are stored on the invitation and applied only on acceptance. Page detail and `GET /pages?mine=true` return effective permissions and `contentAccessVersion: 2`.',
        '**Giving access = invitation**: `POST /pages/:pageId/invitations` (userId or username + role + grants). Look up the person with `GET /users/username-available?purpose=invite_member&pageId=`. The invited user must **accept** (`POST /pages/invitations/:id/accept`). `GET /pages/invitations/me` lists mine.',
        '**Verified tick**: owner/admin uploads company documents (`POST /pages/:pageId/verification`, multipart). Documents are stored privately; staff review them at `/page-verification-admin.html` (needs `ADMIN_API_KEY`) and approved pages get `is_verified: true` (also shown in job responses).',
        'Public page view hides private business details (registration/tax numbers, representative, documents); owner/admin see them.',
        '',
        '### Accept / reject & ratings',
        '`PATCH /job-application/:id/status` - the employer side (job poster, or page owner/admin/editor) accepts or rejects a **pending** application (final). **Accepted -> the applicant gets a push/email.** Accepting does not close the job and does not change `editedAt`, including after intake is closed. There is no vacancy cap.',
        'After acceptance both sides rate each other once: `POST /ratings` (`GET /ratings/application/:id` tells the app who can rate).',
        'Two scores: **user profile** = average of all ratings received as employee + employer (`GET /ratings/user/:id`); **page** = average of what employees gave jobs posted under that page (`GET /ratings/page/:pageId`).',
        '',
        '### Username',
        'Auto-generated at registration (first + last name + random string, e.g. `alikhan_k3f9a`), unique per user (also for Google/Facebook signups).',
        '`GET /users/me/username` — current name + `canChangeNow` / `nextChangeAt`. `PATCH /users/me/username` — **first change is instant, then once every 7 days**. Availability and the save are both case-insensitive. A taken name is 409 `USERNAME_TAKEN`. A cooldown is 400 and includes `nextChangeAt`.',
        '`POST /auth/update-phone/send-otp` and `POST /auth/update-phone/verify-otp` change the signed-in phone. This is separate from KYC. `POST /auth/logout` invalidates only the token used for that call.',
        '`POST /users/me/documents` stores a private personal file. `POST /users/me/credential-documents` attaches a private file to an education, experience, or certification row; GET lists them, PATCH replaces the file, DELETE removes it.',
        '`GET|POST /support/tickets`, `GET /support/tickets/{id}`, `GET|POST /support/tickets/{id}/messages`, and `POST /support/tickets/{id}/attachments` are the support inbox. `GET /support/contact-info` and `POST /support/contact-messages` are the Contact Us contract.',
        '`GET /users/me/legal-acceptances` returns current policy versions and `needsReacceptance`. `POST` records acceptance of those versions. `GET|POST /users/me/push-devices` registers an installation; `PATCH|DELETE /users/me/push-devices/{installationId}` refreshes or removes it.',
        '**Blocking**: `POST|DELETE /users/{id}/block` and `POST|DELETE /pages/{id}/block`. `GET /users/me/blocks` lists blocked people and pages. `/chat/blocks` stays chat-only.',
        '**Reporting**: `GET /reports/reasons` lists the predefined reasons. `POST /reports` sends `targetType` (`job`, `profile`, `page`, `post`, `reel`, `comment`, `chat_message`), `targetId`, `reason`, and optional `details`.',
        '**Pages**: `POST /pages` and `PATCH /pages/{id}` accept `cityId` from `GET /cities` as well as a `city` name string.',
        '**Uploads**: `POST /files/upload` is a public JPG/PNG/WEBP/GIF/PDF up to 10 MB. `POST /media/upload` is post/reel media. Chat files use `POST /chat/attachments` and are downloaded with a JWT. Unused uploads are deleted after 24 hours. Retrying an upload creates a new file; keep the last successful result.',
        '**Analytics retries**: send `eventId` on each `POST /posts/events` item. The same `eventId` is counted once.',
        '',
        '### Responses and errors',
        'Successful JSON responses use the shape documented on each endpoint. Page lists return `data`, `total`, `totalPages`, and `currentPage`. Cursor lists return `data` and `nextCursor` (`null` on the last page).',
        'Errors are always JSON: `{ statusCode, error, message, path, timestamp }`. Validation failures are 400 with `errors: [{ field, message }]`. Missing or logged-out tokens are 401. A signed-in caller without permission is 403. Unknown paths are 404 `Not found`. HTTP 429 includes `Retry-After` in seconds and `retryAfter` in the body.',
        '`GET /users/username-available?username=` — original availability response when `purpose` is omitted (no `match`, so it cannot enable Send).',
        '`purpose=claim_username` returns availability only, never account details. `purpose=invite_member` requires `pageId` and returns `{ match: { name, username, avatar } }` or `{ match: null }`.',
        '',
        '### Notifications (new job)',
        'Settings: `GET|PATCH /users/me/notification-settings` → `{ push, email }` (defaults `push: true`, `email: false`).',
        'When a job is created, every user whose `filter_preferences` contain **any** of the job\'s filters (except the creator) gets **one** notification',
        '(never one per filter): text `Job created in <matched filters> filter(s)`, sent via Firebase push and/or email per their settings.',
        'Push `data` payload (all strings): `type=job_created, jobId, title, text, createdAt, filterIds, filterIcon, filters (JSON), isRemote, salaryType, salaryAmount, currency, pageName, pageId, path`.',
        '`path` = deep link the app opens on tap (configured by env `NOTIFICATION_JOB_PATH`, `{id}` = job id; default `/job/{id}`).',
        'Test push from this page: click **Get FCM token** (bottom-right) → copy token → send it as `fcmToken` in `POST /auth/login`. Needs `FIREBASE_WEB_*` env.',
      ].join('\n'),
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste JWT from login / register / google / facebook',
      },
      'JWT',
    )
    .addTag('Health', 'App health check')
    .addTag(
      'Auth',
      'Register, login, social (kyc_token until phone OTP), KYC, email update, phone update, logout',
    )
    .addTag(
      'Documents',
      'Private personal documents and credential documents for education, experience, and certifications. No public URLs.',
    )
    .addTag(
      'Support',
      'Support tickets, private attachments, contact details, and Contact Us messages',
    )
    .addTag(
      'Account',
      'Legal policy versions and reacceptance, plus push device registration',
    )
    .addTag('Users', 'Profile, filter_preferences (min 4, max 30) & notification settings')
    .addTag('Countries', 'Country list')
    .addTag('Languages', 'Language CRUD')
    .addTag('Cities', 'Cities (seeded for Pakistan)')
    .addTag(
      'Filters',
      'Job categories. Tabler/custom icons. Cache via last_update_time. Optional JWT for preferred-first.',
    )
    .addTag('Jobs', 'Job posts — multi filterIds (1–10)')
    .addTag('Job Applications', 'Apply & manage applications')
    .addTag(
      'Pages',
      'Business pages: Owner, Page admin, Hiring manager, Content manager grants, invitations, private verification',
    )
    .addTag(
      'Profile',
      'Same profile document on GET /users/me, /users/me/profile, and /users/{id}/profile. Public responses omit contact, bank, grades, and documents.',
    )
    .addTag(
      'Sharing',
      'Permanent https://jobsloot.com/users/{id} and /pages/{id} links. HTML previews at /share/users/{id} and /share/pages/{id}.',
    )
    .addTag('Follow', 'Follow users and pages, followers / following lists')
    .addTag('Media', 'Upload images and videos for posts and reels')
    .addTag('Posts & Reels', 'Publish, feeds, likes, comments, shares')
    .addTag('Analytics', 'Views reporting and performance of posts / reels')
    .addTag('Discover', 'Search people, pages, posts, reels, hashtags; trending and suggestions')
    .addTag(
      'Chat',
      [
        'Two kinds of chat: **direct** (DM to any user) and **job** (one thread per applicant per job).',
        'Job chat: for a personal job the poster answers; for a page job the page owner and every current admin / editor answer in the same thread (removed members lose access at once).',
        '',
        '### Live updates: Socket.io',
        'Swagger cannot show sockets, so they are described here. Namespace **`/chat`** on the same host as the API: `io("https://api.jobsloot.com/chat", { auth: { token: "<JWT>" } })`. The engine path is `/socket.io`. A phone must not connect to localhost. No token, or a rejected token, disconnects at once.',
        'Every connection joins the personal room `user:{id}` automatically. There is nothing else to join.',
        'A new message is pushed to **both sides** as `message:new` as soon as it is saved: the applicant, and every current employer (the poster, or for a page job the owner, Page admin, and Hiring manager). Neither side has to refresh. Mute stops the push notification only; the socket event still arrives.',
        'If the app says live updates are unavailable, the socket to `https://api.jobsloot.com/chat` is not connected. History and mute are ordinary REST calls and keep working. After reconnect, catch up with `GET /chat/conversations/:id/messages?after=<lastSeenId>`. The reverse proxy must forward the WebSocket `Upgrade` and `Connection` headers.',
        '',
        '**Server -> app (listen)**',
        '- `message:new` `{ conversationId, message }` - a new message (also echoed to your own other devices; dedupe by `message.id`)',
        '- `message:deleted` `{ conversationId, messageId }`',
        '- `conversation:read` `{ conversationId, userId, lastReadMessageId }` - someone read up to that id (use it for read ticks)',
        '- `typing` `{ conversationId, userId, isTyping }`',
        '',
        '**App -> server (emit, each with an ack callback)** - ack is `{ ok: true, ... }` or `{ ok: false, error, status }`',
        '- `conversation:send` `{ conversationId, content?, mediaUrl?, messageType?, clientMsgId? }` -> `{ ok, message }` (same rules as `POST /chat/conversations/:id/messages`)',
        '- `conversation:typing` `{ conversationId, isTyping }`',
        '- `conversation:read` `{ conversationId, messageId? }` (default: latest) -> `{ conversationId, lastReadMessageId }`',
        '',
        '### Typical flow',
        '1. `POST /chat/conversations` (`{type:"job",jobId}` or `{type:"direct",userId}`) -> conversation id',
        '2. `GET /chat/conversations/:id/messages` -> history (scroll up with `before=<nextCursor>`)',
        '3. Send with the socket event (or REST as fallback), listen to `message:new`',
        '4. After reconnecting, catch up with `GET .../messages?after=<lastSeenId>` and refresh `GET /chat/unread-count`',
        '5. Offline people get one merged push ("3 new messages"); nothing is sent if they read it within a few seconds',
        '',
        '### Old application chat (kept for old app versions)',
        'Socket `joinApplication` / `sendMessage` -> `newMessage` and `GET /chat/application/:id/messages` still work. They use the same job chat, so old and new apps see the same messages.',
        '',
        'Try it live with the lab page `/chat-lab.html` (two accounts side by side).',
      ].join('\n'),
    )
    .addTag(
      'Notifications',
      [
        'The bell screen: the personal notification list of the signed-in person.',
        'Everything that is pushed to a person is also saved here (even when push / email is off), so a missed push is never lost. Chat messages are not in this list: they use the chat inbox.',
        '',
        '**Live (optional)**: on the socket namespace `/chat` (see the Chat section) the app also receives `notification:new` `{ notification }` (`notification` is `null` for bulk alerts such as a new job: just refresh the badge / list) and `notification:read` `{ ids }` or `{ all: true }` (another device read them).',
        '',
        'Typical flow: `GET /notifications/unread-count` for the badge, `GET /notifications` for the screen (infinite scroll with `before=<nextCursor>`), `POST /notifications/:id/read` when one is opened, open `path` (deep link) from the item. `nextCursor` and notification `id` are numbers; `nextCursor` is `null` on the last page.',
        'HTTP 429 includes a `Retry-After` header in seconds and `retryAfter` in the JSON body. The API allows 300 requests per minute.',
      ].join('\n'),
    )
    .addTag('Ratings', 'Rate after job application')
    .addTag(
      'Files',
      'Public uploads. JWT required. JPG, PNG, WEBP, GIF, or PDF, max 10 MB. fileUrl uses https://api.jobsloot.com/uploads. Unused files are deleted after 24 hours. Chat attachments and personal documents stay private.',
    )
    .addTag(
      'Safety',
      'Account-level blocking of users and pages, blocked-profile lists, and reports with predefined reasons',
    )
    .addTag('Firebase', 'Push notification helpers')
    .build();

  // Dev helper: "Get FCM token" button on /docs (needs FIREBASE_WEB_* env)
  const fcmWebConfig = readFcmWebConfig();
  app
    .getHttpAdapter()
    .get('/firebase-messaging-sw.js', (_req: any, res: any) => {
      res
        .type('application/javascript')
        .send(buildServiceWorker(fcmWebConfig));
    });

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    customJsStr: buildFcmButtonScript(fcmWebConfig),
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'list',
      defaultModelRendering: 'model',
      filter: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
    customSiteTitle: 'JobsLoot API Docs',
  });
}
