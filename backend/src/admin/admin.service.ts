import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity';
import { Policy, PolicyStatus } from '../policies/policy.entity';
import { Claim, ClaimStatus } from '../claims/claim.entity';
import { AIReport } from '../ai/ai-report.entity';
import { FraudAssessment, FraudRiskLevel } from '../fraud/fraud-assessment.entity';
import { UsersService } from '../users/users.service';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Policy)
    private readonly policiesRepository: Repository<Policy>,
    @InjectRepository(Claim)
    private readonly claimsRepository: Repository<Claim>,
    @InjectRepository(AIReport)
    private readonly aiReportsRepository: Repository<AIReport>,
    @InjectRepository(FraudAssessment)
    private readonly fraudAssessmentsRepository: Repository<FraudAssessment>,
    private readonly usersService: UsersService,
  ) {}

  async getMetrics() {
    const [
      totalUsers,
      totalPolicies,
      activePolicies,
      totalClaims,
      aiCompletedClaims,
      pendingReviewClaims,
      approvedClaims,
      rejectedClaims,
      completedClaims,
      highRiskClaims,
    ] = await Promise.all([
      this.usersRepository.count(),
      this.policiesRepository.count(),
      this.policiesRepository.count({ where: { status: PolicyStatus.ACTIVE } }),
      this.claimsRepository.count(),
      this.claimsRepository.count({ where: { status: ClaimStatus.AI_COMPLETED } }),
      this.claimsRepository.count({ where: { status: ClaimStatus.STAFF_REVIEW } }),
      this.claimsRepository
        .createQueryBuilder('claim')
        .where('claim.status IN (:...statuses)', {
          statuses: [
            ClaimStatus.APPROVED,
            ClaimStatus.BANK_DETAILS_PENDING,
            ClaimStatus.BANK_DETAILS_SUBMITTED,
          ],
        })
        .getCount(),
      this.claimsRepository.count({ where: { status: ClaimStatus.REJECTED } }),
      this.claimsRepository.count({ where: { status: ClaimStatus.COMPLETED } }),
      this.fraudAssessmentsRepository.count({
        where: { riskLevel: FraudRiskLevel.HIGH },
      }),
    ]);

    const completedWithAmount = await this.claimsRepository.find({
      where: { status: ClaimStatus.COMPLETED },
      select: { finalAmount: true },
    });

    const averageSettlement =
      completedWithAmount.length === 0
        ? 0
        : completedWithAmount.reduce(
            (acc, claim) => acc + Number(claim.finalAmount ?? 0),
            0,
          ) / completedWithAmount.length;

    return {
      totalUsers,
      totalPolicies,
      activePolicies,
      totalClaims,
      aiCompletedClaims,
      pendingReviewClaims,
      approvedClaims,
      rejectedClaims,
      completedClaims,
      averageSettlement: Number(averageSettlement.toFixed(2)),
      highRiskClaims,
    };
  }

  async listUsers(): Promise<User[]> {
    return this.usersRepository.find({ order: { createdAt: 'DESC' } });
  }

  async createUser(dto: CreateAdminUserDto): Promise<Omit<User, 'password'>> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existingUser = await this.usersRepository.findOne({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const user = await this.usersService.create({
      ...dto,
      email: normalizedEmail,
      role: dto.role ?? UserRole.CUSTOMER,
    });

    const { password, ...safeUser } = user;
    return safeUser;
  }

  async listPolicies(): Promise<Policy[]> {
    return this.policiesRepository.find({
      relations: { user: true, vehicle: true },
      order: { createdAt: 'DESC' },
    });
  }

  async listClaims(): Promise<Claim[]> {
    return this.claimsRepository.find({
      relations: {
        user: true,
        vehicle: true,
        policy: true,
        aiReport: true,
        files: true,
        fraudAssessment: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async listAiReports(): Promise<AIReport[]> {
    return this.aiReportsRepository.find({
      relations: { claim: true },
      order: { analyzedAt: 'DESC' },
    });
  }

  async listFraudAssessments(): Promise<FraudAssessment[]> {
    return this.fraudAssessmentsRepository.find({
      relations: { claim: true },
      order: { updatedAt: 'DESC' },
    });
  }
}
