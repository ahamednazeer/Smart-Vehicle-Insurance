import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { User } from '../users/user.entity';
import { Policy } from '../policies/policy.entity';
import { Claim } from '../claims/claim.entity';
import { AIReport } from '../ai/ai-report.entity';
import { RolesGuard } from '../common/guards/roles.guard';
import { FraudAssessment } from '../fraud/fraud-assessment.entity';
import { PoliciesModule } from '../policies/policies.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Policy, Claim, AIReport, FraudAssessment]),
    PoliciesModule,
    UsersModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, RolesGuard],
})
export class AdminModule {}
