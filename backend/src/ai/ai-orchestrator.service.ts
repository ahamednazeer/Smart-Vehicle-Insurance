import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Claim, ClaimStatus } from '../claims/claim.entity';
import { AIReport } from './ai-report.entity';
import { AIService } from './ai.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FraudService } from '../fraud/fraud.service';

@Injectable()
export class AIOrchestratorService {
  constructor(
    @InjectRepository(Claim)
    private readonly claimsRepository: Repository<Claim>,
    @InjectRepository(AIReport)
    private readonly aiReportsRepository: Repository<AIReport>,
    private readonly aiService: AIService,
    private readonly notificationsService: NotificationsService,
    private readonly fraudService: FraudService,
  ) {}

  async analyzeClaim(claimId: number): Promise<AIReport> {
    const claim = await this.claimsRepository.findOne({
      where: { id: claimId },
      relations: {
        files: true,
        aiReport: true,
      },
    });

    if (!claim) {
      throw new NotFoundException('Claim not found');
    }

    if (!claim.files || claim.files.length === 0) {
      throw new BadRequestException('Upload evidence files before AI analysis');
    }

    if (
      [
        ClaimStatus.APPROVED,
        ClaimStatus.BANK_DETAILS_PENDING,
        ClaimStatus.BANK_DETAILS_SUBMITTED,
        ClaimStatus.REJECTED,
        ClaimStatus.COMPLETED,
      ].includes(claim.status)
    ) {
      throw new BadRequestException('Claim is not in analyzable state');
    }

    await this.claimsRepository.update(
      { id: claim.id },
      { status: ClaimStatus.AI_PROCESSING },
    );

    const aiResult = await this.aiService.analyzeDamage({
      claimId: claim.id,
      description: claim.description,
      accidentLocation: claim.accidentLocation,
      files: claim.files.map((file) => ({
        storagePath: file.storagePath,
        mimeType: file.mimeType,
        originalName: file.originalName,
        sizeBytes: file.sizeBytes,
      })),
    });

    let aiReport = await this.aiReportsRepository.findOne({
      where: { claimId: claim.id },
    });

    if (!aiReport) {
      aiReport = this.aiReportsRepository.create({
        claimId: claim.id,
        damageType: aiResult.damageType,
        severity: aiResult.severity,
        estimatedRepairCost: aiResult.estimatedRepairCost,
        confidenceScore: aiResult.confidenceScore,
        modelUsed: aiResult.modelUsed,
        rawResultJson: aiResult.rawResultJson,
      });
    } else {
      aiReport.damageType = aiResult.damageType;
      aiReport.severity = aiResult.severity;
      aiReport.estimatedRepairCost = aiResult.estimatedRepairCost;
      aiReport.confidenceScore = aiResult.confidenceScore;
      aiReport.modelUsed = aiResult.modelUsed;
      aiReport.rawResultJson = aiResult.rawResultJson;
    }

    const savedReport = await this.aiReportsRepository.save(aiReport);

    await this.claimsRepository.update(
      { id: claim.id },
      {
        aiEstimatedAmount: aiResult.estimatedRepairCost,
        status: ClaimStatus.AI_COMPLETED,
      },
    );

    await this.fraudService.assessClaim(claim.id);

    await this.notificationsService.create({
      userId: claim.userId,
      eventType: 'CLAIM_AI_COMPLETED',
      message: `AI analysis is ready for claim ${claim.claimNumber}`,
    });

    return savedReport;
  }

  async markClaimAnalysisFailed(claimId: number, reason: string): Promise<void> {
    const claim = await this.claimsRepository.findOne({ where: { id: claimId } });
    if (!claim) {
      return;
    }

    await this.claimsRepository.update(
      { id: claim.id },
      { status: ClaimStatus.AI_FAILED },
    );

    await this.notificationsService.create({
      userId: claim.userId,
      eventType: 'CLAIM_AI_FAILED',
      message: `AI analysis failed for claim ${claim.claimNumber}. Reason: ${reason}`,
    });
  }
}
