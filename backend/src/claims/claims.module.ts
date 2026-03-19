import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaimsController } from './claims.controller';
import { ClaimsService } from './claims.service';
import { Claim } from './claim.entity';
import { ClaimFile } from './claim-file.entity';
import { Policy } from '../policies/policy.entity';
import { Vehicle } from '../vehicles/vehicle.entity';
import { AIModule } from '../ai/ai.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { FraudModule } from '../fraud/fraud.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Claim, ClaimFile, Policy, Vehicle]),
    AIModule,
    NotificationsModule,
    FraudModule,
  ],
  controllers: [ClaimsController],
  providers: [ClaimsService],
  exports: [ClaimsService],
})
export class ClaimsModule {}
