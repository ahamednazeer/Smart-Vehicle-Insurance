import {
  Body,
  Controller,
  Get,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto, RefreshTokenDto, RegisterDto } from './dto/auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestUser } from '../common/types/request-user';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Request() req: { ip?: string; headers?: Record<string, string | string[]> },
  ) {
    return this.authService.register(dto, this.getMetadata(req));
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Request() req: { ip?: string; headers?: Record<string, string | string[]> },
  ) {
    return this.authService.login(dto, this.getMetadata(req));
  }

  @Post('refresh')
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Request() req: { ip?: string; headers?: Record<string, string | string[]> },
  ) {
    return this.authService.refresh(dto, this.getMetadata(req));
  }

  @Post('logout')
  async logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto);
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  async logoutAll(@Request() req: { user: RequestUser }) {
    return this.authService.logoutAll(req.user.id);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@Request() req: { user: RequestUser }) {
    return req.user;
  }

  private getMetadata(req: {
    ip?: string;
    headers?: Record<string, string | string[]>;
  }) {
    const userAgentHeader = req.headers?.['user-agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader[0]
      : userAgentHeader;

    return {
      ipAddress: req.ip ?? null,
      userAgent: userAgent ?? null,
    };
  }
}
