import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AccountService } from './account.service';

@ApiTags('Account')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('users/me')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('legal-acceptances')
  @ApiOperation({
    summary: 'Current policy versions and whether I must accept them again',
    description:
      'Each policy has `key`, `version`, `acceptedVersion`, `acceptedAt`, and `needsReacceptance`. When a policy version changes, `needsReacceptance` becomes true until `POST /users/me/legal-acceptances` records the new version.',
  })
  legal(@Req() req: any) {
    return this.account.legalStatus(req.user.id);
  }

  @Post('legal-acceptances')
  @ApiOperation({
    summary: 'Record acceptance of the current policies',
    description:
      'Body: `{ "policies": [{ "key": "terms", "version": "2026-12-01" }, { "key": "privacy", "version": "2026-12-01" }] }`. The version must be the current one returned by GET.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['policies'],
      properties: {
        policies: {
          type: 'array',
          items: {
            type: 'object',
            required: ['key', 'version'],
            properties: {
              key: { type: 'string', enum: ['terms', 'privacy'] },
              version: { type: 'string', example: '2026-12-01' },
            },
          },
        },
      },
    },
  })
  accept(
    @Req() req: any,
    @Body() body: { policies?: { key: string; version: string }[] },
  ) {
    return this.account.acceptLegal(req.user.id, body?.policies ?? []);
  }

  @Get('push-devices')
  @ApiOperation({
    summary: 'My registered push devices',
    description: 'Does not return the FCM token.',
  })
  devices(@Req() req: any) {
    return this.account.listDevices(req.user.id);
  }

  @Post('push-devices')
  @ApiOperation({
    summary: 'Register a device and its FCM token',
    description:
      '`installationId` is created by the app once per install. Registering the same installation again replaces its token.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['installationId', 'fcmToken'],
      properties: {
        installationId: { type: 'string', example: 'install-29-a' },
        fcmToken: { type: 'string' },
        platform: { type: 'string', example: 'android' },
      },
    },
  })
  register(
    @Req() req: any,
    @Body()
    body: { installationId?: string; fcmToken?: string; platform?: string },
  ) {
    return this.account.registerDevice(
      req.user.id,
      String(body?.installationId ?? ''),
      String(body?.fcmToken ?? ''),
      body?.platform,
    );
  }

  @Patch('push-devices/:installationId')
  @ApiOperation({ summary: 'Refresh the FCM token for one installation' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['fcmToken'],
      properties: { fcmToken: { type: 'string' } },
    },
  })
  refresh(
    @Param('installationId') installationId: string,
    @Body() body: { fcmToken?: string },
    @Req() req: any,
  ) {
    if (!body?.fcmToken) throw new BadRequestException('fcmToken is required');
    return this.account.refreshDevice(req.user.id, installationId, body.fcmToken);
  }

  @Delete('push-devices/:installationId')
  @ApiOperation({
    summary: 'Remove a device on logout',
    description: 'Stops push to that installation. Call it before or with `POST /auth/logout`.',
  })
  remove(@Param('installationId') installationId: string, @Req() req: any) {
    return this.account.removeDevice(req.user.id, installationId);
  }
}
