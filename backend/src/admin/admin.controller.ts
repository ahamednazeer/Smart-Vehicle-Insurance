import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { AdminService } from './admin.service';
import { RequestUser } from '../common/types/request-user';
import { PolicyRatingConfigService } from '../policies/policy-rating-config.service';
import { UpdatePolicyRatingConfigDto } from '../policies/dto/update-policy-rating-config.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly policyRatingConfigService: PolicyRatingConfigService,
  ) {}

  @Get('metrics')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  async getMetrics() {
    return this.adminService.getMetrics();
  }

  @Get('users')
  @Roles(UserRole.ADMIN)
  async listUsers() {
    return this.adminService.listUsers();
  }

  @Post('users')
  @Roles(UserRole.ADMIN)
  async createUser(@Body() dto: CreateAdminUserDto) {
    return this.adminService.createUser(dto);
  }

  @Get('policies')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  async listPolicies() {
    return this.adminService.listPolicies();
  }

  @Get('claims')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  async listClaims() {
    return this.adminService.listClaims();
  }

  @Get('ai-reports')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  async listAiReports() {
    return this.adminService.listAiReports();
  }

  @Get('fraud-assessments')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  async listFraudAssessments() {
    return this.adminService.listFraudAssessments();
  }

  @Get('rating-config')
  @Roles(UserRole.ADMIN)
  async getRatingConfig() {
    return this.policyRatingConfigService.getActiveConfigRecord();
  }

  @Patch('rating-config')
  @Roles(UserRole.ADMIN)
  async updateRatingConfig(@Body() dto: UpdatePolicyRatingConfigDto) {
    return this.policyRatingConfigService.updateActiveConfig(dto);
  }

  @Get('health')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  async health(@Request() req: { user: RequestUser }) {
    return {
      ok: true,
      role: req.user.role,
      checkedAt: new Date().toISOString(),
    };
  }
}
