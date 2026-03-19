import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Policy } from './policy.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { PoliciesController } from './policies.controller';
import { PoliciesService } from './policies.service';
import { PolicyRatingConfig } from './policy-rating-config.entity';
import { PolicyRatingConfigService } from './policy-rating-config.service';

@Module({
  imports: [TypeOrmModule.forFeature([Policy, Vehicle, PolicyRatingConfig])],
  controllers: [PoliciesController],
  providers: [PoliciesService, PolicyRatingConfigService],
  exports: [PoliciesService, PolicyRatingConfigService],
})
export class PoliciesModule {}
