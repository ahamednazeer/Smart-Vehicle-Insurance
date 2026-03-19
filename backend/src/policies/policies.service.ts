import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Policy,
  PolicyAddOn,
  PolicyRegistrationZone,
  PolicyStatus,
} from './policy.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { PolicyQuoteDto } from './dto/policy-quote.dto';
import { RequestUser } from '../common/types/request-user';
import { UserRole } from '../users/user.entity';
import {
  PolicyRatingTable,
  resolveVehicleSegment,
  VehicleSegment,
} from './policy-rating.config';
import { PolicyRatingConfigService } from './policy-rating-config.service';

export interface PolicyQuoteFactors {
  market: string;
  currency: string;
  segment: VehicleSegment;
  idv: number;
  estimatedIdv: number;
  baseOdRate: number;
  ageFactor: number;
  zoneFactor: number;
  vehicleTypeFactor: number;
  driverAgeFactor: number;
  ncbPercent: number;
  ncbAppliedPercent: number;
  deductibleAmount: number;
  tenureYears: number;
  registrationZone: PolicyRegistrationZone;
  addOns: PolicyAddOn[];
}

export interface PolicyQuoteBreakdown {
  ownDamageBase: number;
  ownDamageAfterLoadings: number;
  noClaimBonusDiscount: number;
  deductibleDiscount: number;
  ownDamageNet: number;
  thirdPartyPremium: number;
  personalAccidentCover: number;
  addOnsPremium: number;
  longTermDiscount: number;
  taxablePremium: number;
  gst: number;
}

export interface PolicyQuoteResult {
  vehicleId: number;
  premiumAmount: number;
  coverageAmount: number;
  factors: PolicyQuoteFactors;
  breakdown: PolicyQuoteBreakdown;
}

@Injectable()
export class PoliciesService {
  constructor(
    @InjectRepository(Policy)
    private readonly policiesRepository: Repository<Policy>,
    @InjectRepository(Vehicle)
    private readonly vehiclesRepository: Repository<Vehicle>,
    private readonly policyRatingConfigService: PolicyRatingConfigService,
  ) {}

  async getQuote(
    user: RequestUser,
    dto: PolicyQuoteDto,
  ): Promise<PolicyQuoteResult> {
    const vehicle = await this.vehiclesRepository.findOne({
      where: { id: dto.vehicleId },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    if (vehicle.userId !== user.id && user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('You can only quote your own vehicle');
    }

    const rating = await this.policyRatingConfigService.getActiveConfig();
    return this.calculateQuote(vehicle, dto, rating);
  }

  async createPolicy(user: RequestUser, dto: CreatePolicyDto): Promise<Policy> {
    const vehicle = await this.vehiclesRepository.findOne({
      where: { id: dto.vehicleId },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    if (vehicle.userId !== user.id && user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('You can only buy policy for your own vehicle');
    }

    const existingActivePolicy = await this.policiesRepository.findOne({
      where: {
        vehicleId: vehicle.id,
        status: PolicyStatus.ACTIVE,
      },
    });

    if (existingActivePolicy) {
      throw new BadRequestException('This vehicle already has an active policy');
    }

    const rating = await this.policyRatingConfigService.getActiveConfig();
    const quote = this.calculateQuote(vehicle, dto, rating);
    const startDate = dto.startDate ? new Date(dto.startDate) : new Date();

    if (Number.isNaN(startDate.getTime())) {
      throw new BadRequestException('Invalid start date');
    }

    const endDate = new Date(startDate);
    endDate.setFullYear(endDate.getFullYear() + quote.factors.tenureYears);

    const policy = this.policiesRepository.create({
      policyNumber: this.generatePolicyNumber(),
      userId: vehicle.userId,
      vehicleId: vehicle.id,
      premiumAmount: quote.premiumAmount,
      coverageAmount: quote.coverageAmount,
      idvAmount: quote.factors.idv,
      noClaimBonusPercent: quote.factors.ncbAppliedPercent,
      registrationZone: quote.factors.registrationZone,
      addOnsJson:
        quote.factors.addOns.length > 0 ? JSON.stringify(quote.factors.addOns) : undefined,
      deductibleAmount: quote.factors.deductibleAmount,
      policyTenureYears: quote.factors.tenureYears,
      startDate,
      endDate,
      status: PolicyStatus.ACTIVE,
    });

    return this.policiesRepository.save(policy);
  }

  async listPolicies(user: RequestUser): Promise<Policy[]> {
    if ([UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      return this.policiesRepository.find({
        relations: {
          vehicle: true,
          user: true,
        },
        order: { createdAt: 'DESC' },
      });
    }

    return this.policiesRepository.find({
      where: { userId: user.id },
      relations: {
        vehicle: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async getPolicyById(user: RequestUser, id: number): Promise<Policy> {
    const policy = await this.policiesRepository.findOne({
      where: { id },
      relations: {
        vehicle: true,
        user: true,
      },
    });

    if (!policy) {
      throw new NotFoundException('Policy not found');
    }

    if (policy.userId !== user.id && user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('You cannot access this policy');
    }

    return policy;
  }

  async updateStatus(
    user: RequestUser,
    id: number,
    status: PolicyStatus,
  ): Promise<Policy> {
    if (![UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      throw new ForbiddenException('Only staff/admin can update policy status');
    }

    const policy = await this.getPolicyById(user, id);
    policy.status = status;
    return this.policiesRepository.save(policy);
  }

  private calculateQuote(
    vehicle: Vehicle,
    input: PolicyQuoteDto,
    rating: PolicyRatingTable,
  ): PolicyQuoteResult {
    const nowYear = new Date().getFullYear();
    const vehicleAge = Math.max(0, nowYear - vehicle.year);
    const normalizedType = vehicle.vehicleType.toUpperCase();
    const segment = resolveVehicleSegment(normalizedType);
    const segmentRating = rating.segmentRatings[segment];

    const estimatedIdv = this.estimateIdv(vehicleAge, segmentRating.fallbackShowroomPrice, rating);
    const idv = this.resolveIdv(input.idv, estimatedIdv, rating);

    const registrationZone = input.registrationZone ?? PolicyRegistrationZone.B;
    const zoneFactor = rating.zoneFactorByRegistrationZone[registrationZone];

    const ageFactor =
      rating.vehicleAgeLoadings.find((band) => vehicleAge <= band.maxAge)?.factor ?? 1.5;

    const vehicleTypeFactor = segmentRating.typeFactorByVehicleType[normalizedType] ?? 1;

    const driverAge = this.clamp(input.driverAge ?? 30, 18, 80);
    const driverAgeFactor = this.resolveDriverAgeFactor(driverAge, rating);

    const requestedNcb = this.clamp(input.noClaimBonusPercent ?? 0, 0, 50);
    const ncbAppliedPercent = this.normalizeNcb(requestedNcb, rating);

    const deductibleAmount = this.clamp(input.deductible ?? 0, 0, 100000);
    const tenureYears = this.clamp(input.policyTenureYears ?? 1, 1, 3);

    const addOns = Array.from(new Set(input.addOns ?? []));

    const ownDamageBase = idv * segmentRating.odRate;
    const ownDamageAfterLoadings =
      ownDamageBase *
      ageFactor *
      zoneFactor *
      vehicleTypeFactor *
      driverAgeFactor;

    const noClaimBonusDiscount = ownDamageAfterLoadings * (ncbAppliedPercent / 100);

    const deductibleDiscountRate = Math.min(
      segmentRating.deductibleDiscountCap,
      (deductibleAmount / 1000) * segmentRating.deductibleDiscountPer1000,
    );
    const deductibleDiscount = ownDamageAfterLoadings * deductibleDiscountRate;

    const ownDamageNet = Math.max(
      0,
      ownDamageAfterLoadings - noClaimBonusDiscount - deductibleDiscount,
    );

    const addOnsPremium = addOns.reduce(
      (sum, addOn) => sum + idv * (segmentRating.addOnRate[addOn] ?? 0),
      0,
    );

    const annualPreTax =
      ownDamageNet +
      segmentRating.thirdPartyPremiumAnnual +
      segmentRating.personalAccidentCoverAnnual +
      addOnsPremium;

    const longTermDiscountRate = rating.tenureDiscountByYears[tenureYears] ?? 0;
    const taxablePremium = annualPreTax * tenureYears * (1 - longTermDiscountRate);
    const longTermDiscount = annualPreTax * tenureYears * longTermDiscountRate;

    const gst = taxablePremium * rating.gstRate;

    const premiumAmount = Math.round(taxablePremium + gst);
    const coverageMultiplier = addOns.includes(PolicyAddOn.RETURN_TO_INVOICE)
      ? 1.1
      : 1;
    const coverageAmount = Math.round(idv * coverageMultiplier);

    return {
      vehicleId: vehicle.id,
      premiumAmount,
      coverageAmount,
      factors: {
        market: rating.market,
        currency: rating.currency,
        segment,
        idv: Math.round(idv),
        estimatedIdv: Math.round(estimatedIdv),
        baseOdRate: segmentRating.odRate,
        ageFactor,
        zoneFactor,
        vehicleTypeFactor,
        driverAgeFactor,
        ncbPercent: requestedNcb,
        ncbAppliedPercent,
        deductibleAmount,
        tenureYears,
        registrationZone,
        addOns,
      },
      breakdown: {
        ownDamageBase: Math.round(ownDamageBase),
        ownDamageAfterLoadings: Math.round(ownDamageAfterLoadings),
        noClaimBonusDiscount: Math.round(noClaimBonusDiscount),
        deductibleDiscount: Math.round(deductibleDiscount),
        ownDamageNet: Math.round(ownDamageNet),
        thirdPartyPremium: Math.round(segmentRating.thirdPartyPremiumAnnual),
        personalAccidentCover: Math.round(segmentRating.personalAccidentCoverAnnual),
        addOnsPremium: Math.round(addOnsPremium),
        longTermDiscount: Math.round(longTermDiscount),
        taxablePremium: Math.round(taxablePremium),
        gst: Math.round(gst),
      },
    };
  }

  private estimateIdv(
    vehicleAge: number,
    fallbackShowroomPrice: number,
    rating: PolicyRatingTable,
  ): number {
    const depreciationRate =
      rating.idvDepreciationBands.find(
        (band) => vehicleAge <= band.maxAge,
      )?.depreciationRate ?? 0.6;

    return Math.round(fallbackShowroomPrice * (1 - depreciationRate));
  }

  private resolveIdv(
    requestedIdv: number | undefined,
    estimatedIdv: number,
    rating: PolicyRatingTable,
  ): number {
    if (requestedIdv === undefined || requestedIdv === null) {
      return estimatedIdv;
    }

    const minAllowed = Math.round(
      estimatedIdv * rating.idvValidation.minRatio,
    );
    const maxAllowed = Math.round(
      estimatedIdv * rating.idvValidation.maxRatio,
    );

    if (requestedIdv < minAllowed || requestedIdv > maxAllowed) {
      throw new BadRequestException(
        `IDV must be between ${minAllowed} and ${maxAllowed} for this vehicle profile`,
      );
    }

    return Math.round(requestedIdv);
  }

  private resolveDriverAgeFactor(driverAge: number, rating: PolicyRatingTable): number {
    return (
      rating.driverAgeFactors.find(
        (band) => driverAge >= band.min && driverAge <= band.max,
      )?.factor ?? 1
    );
  }

  private normalizeNcb(requestedNcb: number, rating: PolicyRatingTable): number {
    const slabs = rating.ncbAllowedSlabs;
    return (
      slabs
        .filter((slab) => slab <= requestedNcb)
        .sort((a, b) => b - a)[0] ?? 0
    );
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  private generatePolicyNumber(): string {
    const random = Math.floor(Math.random() * 100000)
      .toString()
      .padStart(5, '0');
    return `POL-${Date.now()}-${random}`;
  }
}
