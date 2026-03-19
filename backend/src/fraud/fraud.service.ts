import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Claim } from '../claims/claim.entity';
import { FraudAssessment, FraudRiskLevel } from './fraud-assessment.entity';

interface TriggeredRule {
  code: string;
  weight: number;
  details: string;
}

@Injectable()
export class FraudService {
  constructor(
    @InjectRepository(Claim)
    private readonly claimsRepository: Repository<Claim>,
    @InjectRepository(FraudAssessment)
    private readonly fraudAssessmentsRepository: Repository<FraudAssessment>,
  ) {}

  async assessClaim(claimId: number): Promise<FraudAssessment> {
    const claim = await this.claimsRepository.findOne({
      where: { id: claimId },
      relations: {
        policy: true,
        files: true,
        aiReport: true,
      },
    });

    if (!claim) {
      throw new NotFoundException('Claim not found for fraud assessment');
    }

    const triggeredRules: TriggeredRule[] = [];

    const policyStart = new Date(claim.policy.startDate).getTime();
    const accidentTime = new Date(claim.accidentAt).getTime();
    const daysFromPolicyStart = Math.max(
      0,
      Math.floor((accidentTime - policyStart) / (1000 * 60 * 60 * 24)),
    );

    if (daysFromPolicyStart <= 14) {
      triggeredRules.push({
        code: 'RECENT_POLICY_CLAIM',
        weight: 28,
        details: `Claim filed ${daysFromPolicyStart} days after policy start`,
      });
    }

    const hour = new Date(claim.accidentAt).getHours();
    if (hour >= 0 && hour <= 4) {
      triggeredRules.push({
        code: 'NIGHT_TIME_INCIDENT',
        weight: 8,
        details: `Accident reported at ${hour}:00`,
      });
    }

    const description = claim.description.toLowerCase();
    const suspiciousTerms = ['unknown impact', 'hit and run', 'no witness', 'sudden'];
    const matchingTerm = suspiciousTerms.find((term) => description.includes(term));
    if (matchingTerm) {
      triggeredRules.push({
        code: 'SUSPICIOUS_DESCRIPTION_PATTERN',
        weight: 12,
        details: `Description contains "${matchingTerm}"`,
      });
    }

    const priorClaimCount = await this.claimsRepository
      .createQueryBuilder('claim')
      .where('claim.userId = :userId', { userId: claim.userId })
      .andWhere('claim.id != :claimId', { claimId: claim.id })
      .andWhere('claim.createdAt >= :windowStart', {
        windowStart: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .getCount();

    if (priorClaimCount >= 2) {
      triggeredRules.push({
        code: 'FREQUENT_CLAIMS_PATTERN',
        weight: 26,
        details: `${priorClaimCount} prior claims in last 180 days`,
      });
    }

    const fileCount = claim.files?.length ?? 0;
    if (fileCount === 0) {
      triggeredRules.push({
        code: 'NO_EVIDENCE_UPLOADED',
        weight: 22,
        details: 'Claim has no uploaded evidence files',
      });
    } else if (fileCount === 1) {
      triggeredRules.push({
        code: 'LIMITED_EVIDENCE',
        weight: 10,
        details: 'Only one evidence file uploaded',
      });
    }

    const aiEstimated = Number(
      claim.aiReport?.estimatedRepairCost ?? claim.aiEstimatedAmount ?? 0,
    );
    const coverageAmount = Number(claim.policy.coverageAmount ?? 0);
    if (aiEstimated > 0 && coverageAmount > 0 && aiEstimated / coverageAmount >= 0.8) {
      triggeredRules.push({
        code: 'HIGH_REPAIR_TO_COVERAGE_RATIO',
        weight: 18,
        details: `AI estimate uses ${Math.round((aiEstimated / coverageAmount) * 100)}% of coverage`,
      });
    }

    const riskScore = Math.min(
      100,
      triggeredRules.reduce((sum, rule) => sum + rule.weight, 0),
    );

    const riskLevel =
      riskScore >= 70
        ? FraudRiskLevel.HIGH
        : riskScore >= 40
          ? FraudRiskLevel.MEDIUM
          : FraudRiskLevel.LOW;

    const summary =
      triggeredRules.length === 0
        ? 'No significant fraud signals detected by heuristic rules.'
        : `${triggeredRules.length} risk signal(s) detected.`;

    let assessment = await this.fraudAssessmentsRepository.findOne({
      where: { claimId },
    });

    if (!assessment) {
      assessment = this.fraudAssessmentsRepository.create({
        claimId,
        riskScore,
        riskLevel,
        triggeredRulesJson: JSON.stringify(triggeredRules),
        summary,
      });
    } else {
      assessment.riskScore = riskScore;
      assessment.riskLevel = riskLevel;
      assessment.triggeredRulesJson = JSON.stringify(triggeredRules);
      assessment.summary = summary;
    }

    return this.fraudAssessmentsRepository.save(assessment);
  }

  async getByClaimId(claimId: number): Promise<FraudAssessment | null> {
    return this.fraudAssessmentsRepository.findOne({ where: { claimId } });
  }
}
