import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { isAbsolute, join } from 'path';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { RefreshToken } from './auth/refresh-token.entity';
import { User } from './users/user.entity';
import { VehiclesModule } from './vehicles/vehicles.module';
import { Vehicle } from './vehicles/vehicle.entity';
import { PoliciesModule } from './policies/policies.module';
import { Policy } from './policies/policy.entity';
import { PolicyRatingConfig } from './policies/policy-rating-config.entity';
import { ClaimsModule } from './claims/claims.module';
import { Claim } from './claims/claim.entity';
import { ClaimFile } from './claims/claim-file.entity';
import { AIReport } from './ai/ai-report.entity';
import { AIJob } from './ai/ai-job.entity';
import { AIModule } from './ai/ai.module';
import { NotificationsModule } from './notifications/notifications.module';
import { Notification } from './notifications/notification.entity';
import { AdminModule } from './admin/admin.module';
import { FraudAssessment } from './fraud/fraud-assessment.entity';
import { FraudModule } from './fraud/fraud.module';

const configuredDbPath = process.env.DB_PATH;
const resolvedDbPath = configuredDbPath
  ? isAbsolute(configuredDbPath)
    ? configuredDbPath
    : join(__dirname, '..', configuredDbPath)
  : join(__dirname, '..', 'data', 'insurance.db');

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: resolvedDbPath,
      entities: [
        User,
        RefreshToken,
        Vehicle,
        Policy,
        PolicyRatingConfig,
        Claim,
        ClaimFile,
        AIReport,
        AIJob,
        FraudAssessment,
        Notification,
      ],
      synchronize: false,
      migrationsRun: true,
      migrations: [join(__dirname, 'migrations/*{.ts,.js}')],
    }),
    UsersModule,
    AuthModule,
    VehiclesModule,
    PoliciesModule,
    ClaimsModule,
    AIModule,
    FraudModule,
    NotificationsModule,
    AdminModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
