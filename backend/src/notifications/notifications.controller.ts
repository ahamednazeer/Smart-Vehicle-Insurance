import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';
import { RequestUser } from '../common/types/request-user';

@Controller('api/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async listMyNotifications(@Request() req: { user: RequestUser }) {
    return this.notificationsService.listForUser(req.user.id);
  }

  @Patch(':id/read')
  async markRead(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notificationsService.markRead(req.user.id, id);
  }
}
