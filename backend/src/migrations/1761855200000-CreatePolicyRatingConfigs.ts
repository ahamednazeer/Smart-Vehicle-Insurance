import { MigrationInterface, QueryRunner } from 'typeorm';
import { INDIA_POLICY_RATING_TABLE } from '../policies/policy-rating.config';

export class CreatePolicyRatingConfigs1761855200000 implements MigrationInterface {
  name = 'CreatePolicyRatingConfigs1761855200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "policy_rating_configs" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "market" varchar NOT NULL DEFAULT ('INDIA'),
        "currency" varchar NOT NULL DEFAULT ('INR'),
        "version" integer NOT NULL DEFAULT (1),
        "config_json" text NOT NULL,
        "is_active" boolean NOT NULL DEFAULT (1),
        "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
        "updatedAt" datetime NOT NULL DEFAULT (datetime('now'))
      )
    `);

    const existing = (await queryRunner.query(
      'SELECT id FROM "policy_rating_configs" WHERE "is_active" = 1 LIMIT 1',
    )) as Array<{ id: number }>;

    if (existing.length === 0) {
      await queryRunner.query(
        `
        INSERT INTO "policy_rating_configs"
          ("market", "currency", "version", "config_json", "is_active", "createdAt", "updatedAt")
        VALUES (?, ?, ?, ?, 1, datetime('now'), datetime('now'))
        `,
        [
          INDIA_POLICY_RATING_TABLE.market,
          INDIA_POLICY_RATING_TABLE.currency,
          1,
          JSON.stringify(INDIA_POLICY_RATING_TABLE),
        ],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "policy_rating_configs"');
  }
}
