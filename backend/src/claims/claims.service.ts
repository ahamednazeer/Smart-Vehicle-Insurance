import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Claim, ClaimStatus } from './claim.entity';
import { ClaimFile, ClaimFileType } from './claim-file.entity';
import { CreateClaimDto } from './dto/create-claim.dto';
import { ClaimDecisionDto, StaffClaimDecision } from './dto/claim-decision.dto';
import { SubmitBankDetailsDto } from './dto/submit-bank-details.dto';
import { RequestUser } from '../common/types/request-user';
import { UserRole } from '../users/user.entity';
import { Policy, PolicyStatus } from '../policies/policy.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { AIQueueService } from '../ai/ai-queue.service';
import { AIJob } from '../ai/ai-job.entity';
import { FraudService } from '../fraud/fraud.service';
import { FraudAssessment, FraudRiskLevel } from '../fraud/fraud-assessment.entity';
import { VehiclesService } from '../vehicles/vehicles.service';

interface UploadedFile {
  path: string;
  mimetype: string;
  originalname: string;
  size: number;
}

@Injectable()
export class ClaimsService {
  constructor(
    @InjectRepository(Claim)
    private readonly claimsRepository: Repository<Claim>,
    @InjectRepository(ClaimFile)
    private readonly claimFilesRepository: Repository<ClaimFile>,
    @InjectRepository(Policy)
    private readonly policiesRepository: Repository<Policy>,
    private readonly aiQueueService: AIQueueService,
    private readonly notificationsService: NotificationsService,
    private readonly fraudService: FraudService,
    private readonly vehiclesService: VehiclesService,
  ) {}

  async createClaim(user: RequestUser, dto: CreateClaimDto): Promise<Claim> {
    const { policy, vehicle } = await this.resolveClaimTarget(user, dto);

    const claim = this.claimsRepository.create({
      claimNumber: this.generateClaimNumber(),
      userId: policy.userId,
      vehicleId: vehicle.id,
      policyId: policy.id,
      accidentAt: new Date(dto.accidentAt),
      accidentLocation: dto.accidentLocation,
      description: dto.description,
      status: ClaimStatus.CREATED,
    });

    const saved = await this.claimsRepository.save(claim);
    await this.fraudService.assessClaim(saved.id);

    return this.getClaimById(user, saved.id);
  }

  private async resolveClaimTarget(
    user: RequestUser,
    dto: CreateClaimDto,
  ): Promise<{ policy: Policy; vehicle: Vehicle }> {
    if (dto.registrationNumber?.trim()) {
      const vehicle = await this.vehiclesService.findOneByRegistrationForUser(
        user,
        dto.registrationNumber,
      );
      const policy = await this.findActivePolicyForVehicle(vehicle.id);

      if (!policy) {
        throw new BadRequestException(
          'No active policy found for this registration number',
        );
      }

      if (user.role === UserRole.CUSTOMER && policy.userId !== user.id) {
        throw new ForbiddenException('You can only create claim for your own policy');
      }

      return { policy, vehicle };
    }

    if (!dto.vehicleId || !dto.policyId) {
      throw new BadRequestException(
        'Enter a registration number or select both vehicle and policy',
      );
    }

    const vehicle = await this.vehiclesService.findOneForUser(user, dto.vehicleId);
    const policy = await this.policiesRepository.findOne({
      where: { id: dto.policyId },
    });

    if (!policy) {
      throw new NotFoundException('Policy not found');
    }

    if (policy.status !== PolicyStatus.ACTIVE) {
      throw new BadRequestException('Only active policies can create claims');
    }

    if (policy.vehicleId !== vehicle.id) {
      throw new BadRequestException('Policy does not belong to this vehicle');
    }

    if (user.role === UserRole.CUSTOMER && policy.userId !== user.id) {
      throw new ForbiddenException('You can only create claim for your own policy');
    }

    return { policy, vehicle };
  }

  private async findActivePolicyForVehicle(vehicleId: number): Promise<Policy | null> {
    const activePolicies = await this.policiesRepository.find({
      where: {
        vehicleId,
        status: PolicyStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' },
      take: 1,
    });

    return activePolicies[0] ?? null;
  }

  async addClaimFiles(
    user: RequestUser,
    claimId: number,
    files: UploadedFile[],
    autoAnalyze = true,
  ): Promise<{
    claim: Claim;
    files: ClaimFile[];
    aiJob?: AIJob;
    fraudAssessment?: FraudAssessment;
  }> {
    if (files.length === 0) {
      throw new BadRequestException('At least one file is required');
    }

    const claim = await this.getClaimById(user, claimId);

    if (
      ![
        ClaimStatus.CREATED,
        ClaimStatus.AI_PROCESSING,
        ClaimStatus.AI_COMPLETED,
        ClaimStatus.AI_FAILED,
      ].includes(claim.status)
    ) {
      throw new BadRequestException(
        'Cannot upload files after staff decision has started',
      );
    }

    const fileEntities = files.map((file) =>
      this.claimFilesRepository.create({
        claimId: claim.id,
        fileType: this.mapFileType(file.mimetype),
        storagePath: file.path,
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        uploadedBy: user.id,
      }),
    );

    const savedFiles = await this.claimFilesRepository.save(fileEntities);

    const fraudAssessment = await this.fraudService.assessClaim(claim.id);

    let aiJob: AIJob | undefined;
    if (autoAnalyze) {
      aiJob = await this.aiQueueService.enqueueClaimAnalysis(claim.id);
      await this.claimsRepository.update(
        { id: claim.id },
        { status: ClaimStatus.AI_PROCESSING },
      );
      claim.status = ClaimStatus.AI_PROCESSING;
    }

    const updatedClaim = await this.getClaimById(user, claim.id);
    return {
      claim: updatedClaim,
      files: savedFiles.map((file) => this.mapClaimFileForResponse(file)),
      aiJob,
      fraudAssessment,
    };
  }

  async getClaims(user: RequestUser): Promise<Claim[]> {
    if ([UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      const claims = await this.claimsRepository.find({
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

      return this.mapClaimsForResponse(claims);
    }

    const claims = await this.claimsRepository.find({
      where: { userId: user.id },
      relations: {
        vehicle: true,
        policy: true,
        aiReport: true,
        files: true,
        fraudAssessment: true,
      },
      order: { createdAt: 'DESC' },
    });

    return this.mapClaimsForResponse(claims);
  }

  async getClaimById(user: RequestUser, id: number): Promise<Claim> {
    const claim = await this.claimsRepository.findOne({
      where: { id },
      relations: {
        user: true,
        vehicle: true,
        policy: true,
        files: true,
        aiReport: true,
        fraudAssessment: true,
      },
    });

    if (!claim) {
      throw new NotFoundException('Claim not found');
    }

    if (claim.userId !== user.id && user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('You cannot access this claim');
    }

    return this.mapClaimForResponse(claim);
  }

  async getStaffReviewQueue(user: RequestUser): Promise<Claim[]> {
    if (![UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      throw new ForbiddenException('Only staff/admin can review claims');
    }

    const claims = await this.claimsRepository.find({
      where: [
        { status: ClaimStatus.AI_COMPLETED },
        { status: ClaimStatus.STAFF_REVIEW },
      ],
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

    return this.mapClaimsForResponse(claims);
  }

  async runAiAnalysis(user: RequestUser, claimId: number): Promise<AIJob> {
    const claim = await this.getClaimById(user, claimId);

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

    if (!claim.files || claim.files.length === 0) {
      throw new BadRequestException('Upload evidence files before AI analysis');
    }

    await this.claimsRepository.update(
      { id: claim.id },
      { status: ClaimStatus.AI_PROCESSING },
    );

    return this.aiQueueService.enqueueClaimAnalysis(claim.id);
  }

  async getAiJobStatus(user: RequestUser, claimId: number): Promise<AIJob | null> {
    await this.getClaimById(user, claimId);
    return this.aiQueueService.getJobForClaim(claimId);
  }

  async submitStaffDecision(
    user: RequestUser,
    claimId: number,
    dto: ClaimDecisionDto,
  ): Promise<Claim> {
    if (![UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      throw new ForbiddenException('Only staff/admin can process claims');
    }

    const claim = await this.claimsRepository.findOne({
      where: { id: claimId },
      relations: {
        policy: true,
        aiReport: true,
        fraudAssessment: true,
      },
    });

    if (!claim) {
      throw new NotFoundException('Claim not found');
    }

    if (
      ![ClaimStatus.AI_COMPLETED, ClaimStatus.STAFF_REVIEW].includes(claim.status)
    ) {
      throw new BadRequestException('Claim is not ready for staff decision');
    }

    if (claim.status === ClaimStatus.AI_COMPLETED) {
      claim.status = ClaimStatus.STAFF_REVIEW;
    }

    if (
      dto.decision === StaffClaimDecision.APPROVED &&
      claim.fraudAssessment?.riskLevel === FraudRiskLevel.HIGH &&
      !dto.note
    ) {
      throw new BadRequestException(
        'High-risk claim approval requires a reviewer note',
      );
    }

    let nextFinalAmount = claim.finalAmount ?? 0;
    let nextStatus = claim.status;

    if (dto.decision === StaffClaimDecision.APPROVED) {
      const aiCost = claim.aiReport?.estimatedRepairCost ?? claim.aiEstimatedAmount ?? 0;
      const coverage = Number(claim.policy.coverageAmount ?? 0);
      nextFinalAmount = Math.min(aiCost, coverage);
      nextStatus = ClaimStatus.BANK_DETAILS_PENDING;
    } else {
      nextFinalAmount = 0;
      nextStatus = ClaimStatus.REJECTED;
    }

    const updatePayload: {
      finalAmount: number;
      status: ClaimStatus;
      staffDecisionNote?: string;
    } = {
      finalAmount: nextFinalAmount,
      status: nextStatus,
    };
    if (dto.note) {
      updatePayload.staffDecisionNote = dto.note;
    }

    await this.claimsRepository.update({ id: claim.id }, updatePayload);
    const savedClaim = await this.getClaimById(user, claim.id);

    await this.notificationsService.create({
      userId: claim.userId,
      eventType: 'CLAIM_DECISION',
      message:
        dto.decision === StaffClaimDecision.APPROVED
          ? `Claim ${claim.claimNumber} approved. Submit bank details to continue settlement. Estimated settlement: ${savedClaim.finalAmount ?? 0}.`
          : `Claim ${claim.claimNumber} rejected.`,
    });

    return savedClaim;
  }

  async submitBankDetails(
    user: RequestUser,
    claimId: number,
    dto: SubmitBankDetailsDto,
  ): Promise<Claim> {
    if (user.role !== UserRole.CUSTOMER) {
      throw new ForbiddenException('Only customers can submit bank details');
    }

    const claim = await this.claimsRepository.findOne({
      where: { id: claimId },
    });

    if (!claim) {
      throw new NotFoundException('Claim not found');
    }

    if (claim.userId !== user.id) {
      throw new ForbiddenException('You can only submit bank details for your own claim');
    }

    if (claim.status === ClaimStatus.REJECTED) {
      throw new BadRequestException(
        'Rejected claims do not require bank details submission',
      );
    }

    if (claim.status === ClaimStatus.COMPLETED) {
      throw new BadRequestException('Claim is already completed');
    }

    if (
      ![
        ClaimStatus.APPROVED,
        ClaimStatus.BANK_DETAILS_PENDING,
        ClaimStatus.BANK_DETAILS_SUBMITTED,
      ].includes(claim.status)
    ) {
      throw new BadRequestException(
        'Bank details can be submitted only after claim approval',
      );
    }

    const accountHolder = dto.accountHolderName.trim();
    const bankName = dto.bankName.trim();
    const ifscCode = dto.ifscCode.trim().toUpperCase();
    const accountNumber = dto.accountNumber.replace(/\s+/g, '');

    if (!/^\d{9,18}$/.test(accountNumber)) {
      throw new BadRequestException('Account number must be 9 to 18 digits');
    }

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
      throw new BadRequestException('IFSC code format is invalid');
    }

    await this.claimsRepository.update(
      { id: claim.id },
      {
        bankAccountHolder: accountHolder,
        bankName,
        bankIfscCode: ifscCode,
        bankAccountNumber: accountNumber,
        bankAccountNumberMasked: this.maskAccountNumber(accountNumber),
        bankDetailsSubmittedAt: new Date(),
        status: ClaimStatus.BANK_DETAILS_SUBMITTED,
      },
    );

    await this.notificationsService.create({
      userId: claim.userId,
      eventType: 'CLAIM_BANK_DETAILS_SUBMITTED',
      message: `Bank details received for claim ${claim.claimNumber}. Settlement will be processed by staff.`,
    });

    return this.getClaimById(user, claim.id);
  }

  async settleClaim(user: RequestUser, claimId: number): Promise<Claim> {
    if (![UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      throw new ForbiddenException('Only staff/admin can settle claims');
    }

    const claim = await this.claimsRepository.findOne({ where: { id: claimId } });
    if (!claim) {
      throw new NotFoundException('Claim not found');
    }

    const canSettleRejected = claim.status === ClaimStatus.REJECTED;
    const canSettleWithBankDetails =
      claim.status === ClaimStatus.BANK_DETAILS_SUBMITTED ||
      (claim.status === ClaimStatus.APPROVED && !!claim.bankDetailsSubmittedAt);

    if (!canSettleRejected && !canSettleWithBankDetails) {
      throw new BadRequestException(
        'Claim can be completed only after rejection or bank details submission',
      );
    }

    await this.claimsRepository.update(
      { id: claim.id },
      { status: ClaimStatus.COMPLETED },
    );

    await this.notificationsService.create({
      userId: claim.userId,
      eventType: 'CLAIM_COMPLETED',
      message: `Claim ${claim.claimNumber} has been settled and marked completed.`,
    });

    return this.getClaimById(user, claim.id);
  }

  private mapFileType(mimeType: string): ClaimFileType {
    if (mimeType.startsWith('image/')) {
      return ClaimFileType.IMAGE;
    }
    if (mimeType.startsWith('video/')) {
      return ClaimFileType.VIDEO;
    }
    return ClaimFileType.DOCUMENT;
  }

  private generateClaimNumber(): string {
    const random = Math.floor(Math.random() * 100000)
      .toString()
      .padStart(5, '0');
    return `CLM-${Date.now()}-${random}`;
  }

  private mapClaimsForResponse(claims: Claim[]): Claim[] {
    return claims.map((claim) => this.mapClaimForResponse(claim));
  }

  private mapClaimForResponse(claim: Claim): Claim {
    return {
      ...claim,
      files: claim.files?.map((file) => this.mapClaimFileForResponse(file)),
    } as Claim;
  }

  private mapClaimFileForResponse(file: ClaimFile): ClaimFile {
    return {
      ...file,
      publicUrl: this.buildClaimFilePublicUrl(file.storagePath),
    } as ClaimFile;
  }

  private buildClaimFilePublicUrl(storagePath: string): string | null {
    if (!storagePath) {
      return null;
    }

    const normalizedPath = storagePath.replace(/\\/g, '/');

    if (normalizedPath.startsWith('/uploads/')) {
      return normalizedPath;
    }

    if (normalizedPath.startsWith('uploads/')) {
      return `/${normalizedPath}`;
    }

    const uploadsIndex = normalizedPath.lastIndexOf('/uploads/');
    if (uploadsIndex >= 0) {
      return normalizedPath.slice(uploadsIndex);
    }

    if (normalizedPath.startsWith('/claims/')) {
      return `/uploads${normalizedPath}`;
    }

    if (normalizedPath.startsWith('claims/')) {
      return `/uploads/${normalizedPath}`;
    }

    const fileName = normalizedPath.split('/').pop();
    return fileName ? `/uploads/claims/${fileName}` : null;
  }

  private maskAccountNumber(accountNumber: string): string {
    if (accountNumber.length <= 4) {
      return accountNumber;
    }
    return `${'*'.repeat(accountNumber.length - 4)}${accountNumber.slice(-4)}`;
  }
}
