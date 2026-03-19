import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Request,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { mkdirSync } from 'fs';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ClaimsService } from './claims.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequestUser } from '../common/types/request-user';
import { CreateClaimDto } from './dto/create-claim.dto';
import { ClaimDecisionDto } from './dto/claim-decision.dto';
import { SubmitBankDetailsDto } from './dto/submit-bank-details.dto';

const claimUploadDir = join(process.cwd(), 'uploads', 'claims');

function ensureClaimUploadDir(): string {
  mkdirSync(claimUploadDir, { recursive: true });
  return claimUploadDir;
}

@Controller('api/claims')
@UseGuards(JwtAuthGuard)
export class ClaimsController {
  constructor(private readonly claimsService: ClaimsService) {}

  @Post()
  async createClaim(
    @Request() req: { user: RequestUser },
    @Body() dto: CreateClaimDto,
  ) {
    return this.claimsService.createClaim(req.user, dto);
  }

  @Get()
  async listClaims(@Request() req: { user: RequestUser }) {
    return this.claimsService.getClaims(req.user);
  }

  @Get('review-queue')
  async getReviewQueue(@Request() req: { user: RequestUser }) {
    return this.claimsService.getStaffReviewQueue(req.user);
  }

  @Get(':id')
  async getClaim(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.claimsService.getClaimById(req.user, id);
  }

  @Post(':id/files')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: diskStorage({
        destination: (_req: any, _file: any, cb: any) =>
          cb(null, ensureClaimUploadDir()),
        filename: (_req: any, file: any, cb: any) => {
          const uniqueName = `${Date.now()}-${Math.round(
            Math.random() * 1e9,
          )}${extname(file.originalname)}`;
          cb(null, uniqueName);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req: any, file: any, cb: any) => {
        const allowed =
          file.mimetype.startsWith('image/') ||
          file.mimetype.startsWith('video/') ||
          file.mimetype === 'application/pdf';

        if (!allowed) {
          cb(new BadRequestException('Unsupported file type'), false);
          return;
        }

        cb(null, true);
      },
    }),
  )
  async uploadClaimFiles(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles()
    files: Array<{
      path: string;
      mimetype: string;
      originalname: string;
      size: number;
    }>,
    @Query('autoAnalyze') autoAnalyze?: string,
  ) {
    const shouldAutoAnalyze = autoAnalyze !== 'false';
    return this.claimsService.addClaimFiles(req.user, id, files, shouldAutoAnalyze);
  }

  @Post(':id/ai-analyze')
  async runAiAnalysis(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.claimsService.runAiAnalysis(req.user, id);
  }

  @Get(':id/ai-job')
  async getAiJobStatus(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.claimsService.getAiJobStatus(req.user, id);
  }

  @Post(':id/decision')
  async submitDecision(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ClaimDecisionDto,
  ) {
    return this.claimsService.submitStaffDecision(req.user, id, dto);
  }

  @Post(':id/bank-details')
  async submitBankDetails(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitBankDetailsDto,
  ) {
    return this.claimsService.submitBankDetails(req.user, id, dto);
  }

  @Post(':id/settle')
  async settleClaim(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.claimsService.settleClaim(req.user, id);
  }
}
