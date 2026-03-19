import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInitialSchema1761853200000 implements MigrationInterface {
  name = 'CreateInitialSchema1761853200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('PRAGMA foreign_keys = OFF');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "name" varchar NOT NULL,
        "email" varchar NOT NULL,
        "phone" varchar NOT NULL,
        "password" varchar NOT NULL,
        "address" text,
        "role" varchar NOT NULL DEFAULT ('CUSTOMER'),
        "status" varchar NOT NULL DEFAULT ('ACTIVE'),
        "failed_login_attempts" integer NOT NULL DEFAULT (0),
        "lockout_until" datetime,
        "last_login_at" datetime,
        "password_changed_at" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "user_id" integer NOT NULL,
        "token_hash" varchar NOT NULL,
        "expires_at" datetime NOT NULL,
        "revoked_at" datetime,
        "revoked_reason" text,
        "replaced_by_token_id" integer,
        "created_by_ip" varchar,
        "user_agent" text,
        "last_used_at" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_refresh_tokens_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_refresh_tokens_replaced_by" FOREIGN KEY ("replaced_by_token_id") REFERENCES "refresh_tokens" ("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_refresh_tokens_user_id"
      ON "refresh_tokens" ("user_id")
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "vehicles" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "user_id" integer NOT NULL,
        "vehicle_number" varchar NOT NULL,
        "manufacturer" varchar NOT NULL,
        "model" varchar NOT NULL,
        "year" integer NOT NULL,
        "vehicle_type" varchar NOT NULL,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_vehicles_vehicle_number" UNIQUE ("vehicle_number"),
        CONSTRAINT "FK_vehicles_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "policies" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "policy_number" varchar NOT NULL,
        "user_id" integer NOT NULL,
        "vehicle_id" integer NOT NULL,
        "premium_amount" float NOT NULL,
        "coverage_amount" float NOT NULL,
        "idv_amount" float NOT NULL DEFAULT (0),
        "no_claim_bonus_percent" float NOT NULL DEFAULT (0),
        "registration_zone" varchar NOT NULL DEFAULT ('B'),
        "add_ons_json" text,
        "deductible_amount" float NOT NULL DEFAULT (0),
        "policy_tenure_years" integer NOT NULL DEFAULT (1),
        "start_date" datetime NOT NULL,
        "end_date" datetime NOT NULL,
        "status" varchar NOT NULL DEFAULT ('ACTIVE'),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_policies_policy_number" UNIQUE ("policy_number"),
        CONSTRAINT "FK_policies_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_policies_vehicle" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "claims" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "claim_number" varchar NOT NULL,
        "user_id" integer NOT NULL,
        "vehicle_id" integer NOT NULL,
        "policy_id" integer NOT NULL,
        "accident_at" datetime NOT NULL,
        "accident_location" text NOT NULL,
        "description" text NOT NULL,
        "status" varchar NOT NULL DEFAULT ('CREATED'),
        "ai_estimated_amount" float,
        "final_amount" float,
        "staff_decision_note" text,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_claims_claim_number" UNIQUE ("claim_number"),
        CONSTRAINT "FK_claims_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_claims_vehicle" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_claims_policy" FOREIGN KEY ("policy_id") REFERENCES "policies" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "claim_files" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "claim_id" integer NOT NULL,
        "file_type" varchar NOT NULL,
        "storage_path" varchar NOT NULL,
        "original_name" varchar NOT NULL,
        "mime_type" varchar NOT NULL,
        "size_bytes" integer NOT NULL,
        "uploaded_by" integer NOT NULL,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_claim_files_claim" FOREIGN KEY ("claim_id") REFERENCES "claims" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_claim_files_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_reports" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "claim_id" integer NOT NULL,
        "damage_type" varchar NOT NULL,
        "severity" varchar NOT NULL,
        "estimated_repair_cost" float NOT NULL,
        "confidence_score" float NOT NULL DEFAULT (0.5),
        "model_used" varchar NOT NULL,
        "raw_result_json" text NOT NULL,
        "analyzed_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_ai_reports_claim_id" UNIQUE ("claim_id"),
        CONSTRAINT "FK_ai_reports_claim" FOREIGN KEY ("claim_id") REFERENCES "claims" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "user_id" integer NOT NULL,
        "channel" varchar NOT NULL DEFAULT ('IN_APP'),
        "event_type" varchar NOT NULL,
        "message" text NOT NULL,
        "status" varchar NOT NULL DEFAULT ('SENT'),
        "is_read" boolean NOT NULL DEFAULT (0),
        "sent_at" datetime,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "fraud_assessments" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "claim_id" integer NOT NULL,
        "risk_score" float NOT NULL,
        "risk_level" varchar NOT NULL,
        "triggered_rules_json" text NOT NULL,
        "summary" text NOT NULL,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_fraud_assessments_claim_id" UNIQUE ("claim_id"),
        CONSTRAINT "FK_fraud_assessment_claim" FOREIGN KEY ("claim_id") REFERENCES "claims" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_jobs" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "claim_id" integer NOT NULL,
        "status" varchar NOT NULL DEFAULT ('QUEUED'),
        "attempts" integer NOT NULL DEFAULT (0),
        "max_attempts" integer NOT NULL DEFAULT (3),
        "run_at" datetime NOT NULL,
        "locked_at" datetime,
        "finished_at" datetime,
        "last_error" text,
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "UQ_ai_jobs_claim_id" UNIQUE ("claim_id"),
        CONSTRAINT "FK_ai_jobs_claim" FOREIGN KEY ("claim_id") REFERENCES "claims" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'ai_estimated_amount',
      'ALTER TABLE "claims" ADD COLUMN "ai_estimated_amount" float',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'final_amount',
      'ALTER TABLE "claims" ADD COLUMN "final_amount" float',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claims',
      'staff_decision_note',
      'ALTER TABLE "claims" ADD COLUMN "staff_decision_note" text',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'claim_files',
      'original_name',
      'ALTER TABLE "claim_files" ADD COLUMN "original_name" varchar',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'failed_login_attempts',
      'ALTER TABLE "users" ADD COLUMN "failed_login_attempts" integer NOT NULL DEFAULT (0)',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'lockout_until',
      'ALTER TABLE "users" ADD COLUMN "lockout_until" datetime',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'last_login_at',
      'ALTER TABLE "users" ADD COLUMN "last_login_at" datetime',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'users',
      'password_changed_at',
      'ALTER TABLE "users" ADD COLUMN "password_changed_at" datetime',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'policies',
      'idv_amount',
      'ALTER TABLE "policies" ADD COLUMN "idv_amount" float NOT NULL DEFAULT (0)',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'policies',
      'no_claim_bonus_percent',
      'ALTER TABLE "policies" ADD COLUMN "no_claim_bonus_percent" float NOT NULL DEFAULT (0)',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'policies',
      'registration_zone',
      "ALTER TABLE \"policies\" ADD COLUMN \"registration_zone\" varchar NOT NULL DEFAULT ('B')",
    );

    await this.addColumnIfMissing(
      queryRunner,
      'policies',
      'add_ons_json',
      'ALTER TABLE "policies" ADD COLUMN "add_ons_json" text',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'policies',
      'deductible_amount',
      'ALTER TABLE "policies" ADD COLUMN "deductible_amount" float NOT NULL DEFAULT (0)',
    );

    await this.addColumnIfMissing(
      queryRunner,
      'policies',
      'policy_tenure_years',
      'ALTER TABLE "policies" ADD COLUMN "policy_tenure_years" integer NOT NULL DEFAULT (1)',
    );

    await queryRunner.query('PRAGMA foreign_keys = ON');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "ai_jobs"');
    await queryRunner.query('DROP TABLE IF EXISTS "fraud_assessments"');
    await queryRunner.query('DROP TABLE IF EXISTS "notifications"');
    await queryRunner.query('DROP TABLE IF EXISTS "ai_reports"');
    await queryRunner.query('DROP TABLE IF EXISTS "claim_files"');
    await queryRunner.query('DROP TABLE IF EXISTS "claims"');
    await queryRunner.query('DROP TABLE IF EXISTS "policies"');
    await queryRunner.query('DROP TABLE IF EXISTS "vehicles"');
    await queryRunner.query('DROP TABLE IF EXISTS "refresh_tokens"');
    await queryRunner.query('DROP TABLE IF EXISTS "users"');
  }

  private async addColumnIfMissing(
    queryRunner: QueryRunner,
    table: string,
    column: string,
    alterSql: string,
  ): Promise<void> {
    const result = (await queryRunner.query(
      `PRAGMA table_info("${table}")`,
    )) as Array<{ name: string }>;

    const hasColumn = result.some((row) => row.name === column);
    if (!hasColumn) {
      await queryRunner.query(alterSql);
    }
  }
}
