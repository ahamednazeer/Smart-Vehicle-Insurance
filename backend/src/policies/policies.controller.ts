import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { PoliciesService } from './policies.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequestUser } from '../common/types/request-user';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { PolicyQuoteDto } from './dto/policy-quote.dto';
import { PolicyStatus } from './policy.entity';

@Controller('api/policies')
@UseGuards(JwtAuthGuard)
export class PoliciesController {
  constructor(private readonly policiesService: PoliciesService) {}

  @Post('quote')
  async getQuote(
    @Request() req: { user: RequestUser },
    @Body() dto: PolicyQuoteDto,
  ) {
    return this.policiesService.getQuote(req.user, dto);
  }

  @Post()
  async createPolicy(
    @Request() req: { user: RequestUser },
    @Body() dto: CreatePolicyDto,
  ) {
    return this.policiesService.createPolicy(req.user, dto);
  }

  @Get()
  async listPolicies(@Request() req: { user: RequestUser }) {
    return this.policiesService.listPolicies(req.user);
  }

  @Get(':id')
  async getPolicy(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.policiesService.getPolicyById(req.user, id);
  }

  @Patch(':id/status')
  async updatePolicyStatus(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
    @Query('status', new ParseEnumPipe(PolicyStatus)) status: PolicyStatus,
  ) {
    return this.policiesService.updateStatus(req.user, id, status);
  }
}
