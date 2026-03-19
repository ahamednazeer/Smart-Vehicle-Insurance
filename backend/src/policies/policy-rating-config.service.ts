import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PolicyRatingConfig } from './policy-rating-config.entity';
import {
  INDIA_POLICY_RATING_TABLE,
  PolicyRatingTable,
} from './policy-rating.config';
import { UpdatePolicyRatingConfigDto } from './dto/update-policy-rating-config.dto';

export interface PolicyRatingConfigResponse {
  id: number;
  market: string;
  currency: string;
  version: number;
  isActive: boolean;
  config: PolicyRatingTable;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PolicyRatingConfigService {
  constructor(
    @InjectRepository(PolicyRatingConfig)
    private readonly policyRatingConfigRepository: Repository<PolicyRatingConfig>,
  ) {}

  async getActiveConfig(): Promise<PolicyRatingTable> {
    const record = await this.getOrCreateActiveRecord();
    return this.parseConfig(record.configJson);
  }

  async getActiveConfigRecord(): Promise<PolicyRatingConfigResponse> {
    const record = await this.getOrCreateActiveRecord();
    return this.toResponse(record);
  }

  async updateActiveConfig(
    dto: UpdatePolicyRatingConfigDto,
  ): Promise<PolicyRatingConfigResponse> {
    const activeRecord = await this.getOrCreateActiveRecord();
    const baseConfig = this.parseConfig(activeRecord.configJson);

    const mergedConfig = this.deepMerge(baseConfig, dto.config ?? {});
    mergedConfig.market = dto.market ?? mergedConfig.market;
    mergedConfig.currency = dto.currency ?? mergedConfig.currency;

    this.assertValidConfig(mergedConfig);

    activeRecord.isActive = false;
    await this.policyRatingConfigRepository.save(activeRecord);

    const next = this.policyRatingConfigRepository.create({
      market: mergedConfig.market,
      currency: mergedConfig.currency,
      version: activeRecord.version + 1,
      configJson: JSON.stringify(mergedConfig),
      isActive: true,
    });

    const saved = await this.policyRatingConfigRepository.save(next);
    return this.toResponse(saved);
  }

  private async getOrCreateActiveRecord(): Promise<PolicyRatingConfig> {
    const existing = await this.policyRatingConfigRepository.findOne({
      where: { isActive: true },
      order: { version: 'DESC' },
    });

    if (existing) {
      return existing;
    }

    const seeded = this.policyRatingConfigRepository.create({
      market: INDIA_POLICY_RATING_TABLE.market,
      currency: INDIA_POLICY_RATING_TABLE.currency,
      version: 1,
      configJson: JSON.stringify(INDIA_POLICY_RATING_TABLE),
      isActive: true,
    });

    return this.policyRatingConfigRepository.save(seeded);
  }

  private toResponse(record: PolicyRatingConfig): PolicyRatingConfigResponse {
    return {
      id: record.id,
      market: record.market,
      currency: record.currency,
      version: record.version,
      isActive: record.isActive,
      config: this.parseConfig(record.configJson),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  private parseConfig(raw: string): PolicyRatingTable {
    try {
      const parsed = JSON.parse(raw) as PolicyRatingTable;
      return this.deepMerge(INDIA_POLICY_RATING_TABLE, parsed);
    } catch {
      return INDIA_POLICY_RATING_TABLE;
    }
  }

  private assertValidConfig(config: PolicyRatingTable): void {
    if (config.gstRate < 0 || config.gstRate > 0.4) {
      throw new BadRequestException('Invalid GST rate');
    }

    if (!config.ncbAllowedSlabs || config.ncbAllowedSlabs.length === 0) {
      throw new BadRequestException('NCB slabs cannot be empty');
    }

    if (
      !config.segmentRatings?.PRIVATE_CAR ||
      !config.segmentRatings?.TWO_WHEELER ||
      !config.segmentRatings?.COMMERCIAL
    ) {
      throw new BadRequestException('All segment ratings must be configured');
    }

    if (config.idvValidation.minRatio <= 0 || config.idvValidation.maxRatio <= 0) {
      throw new BadRequestException('Invalid IDV validation range');
    }

    if (config.idvValidation.minRatio >= config.idvValidation.maxRatio) {
      throw new BadRequestException('IDV min ratio must be less than max ratio');
    }
  }

  private deepMerge<T>(base: T, patch: unknown): T {
    if (patch === undefined || patch === null) {
      return base;
    }

    if (Array.isArray(base) || Array.isArray(patch)) {
      return (Array.isArray(patch) ? patch : base) as T;
    }

    if (!this.isPlainObject(base) || !this.isPlainObject(patch)) {
      return patch as T;
    }

    const merged: Record<string, unknown> = {
      ...(base as Record<string, unknown>),
    };

    for (const [key, patchValue] of Object.entries(patch)) {
      const baseValue = merged[key];
      merged[key] = this.deepMerge(baseValue as unknown, patchValue);
    }

    return merged as T;
  }

  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
