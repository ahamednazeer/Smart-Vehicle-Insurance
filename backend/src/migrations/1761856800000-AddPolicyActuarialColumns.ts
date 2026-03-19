import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPolicyActuarialColumns1761856800000
  implements MigrationInterface
{
  name = 'AddPolicyActuarialColumns1761856800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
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
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.dropColumnIfExists(queryRunner, 'policies', 'policy_tenure_years');
    await this.dropColumnIfExists(queryRunner, 'policies', 'deductible_amount');
    await this.dropColumnIfExists(queryRunner, 'policies', 'add_ons_json');
    await this.dropColumnIfExists(queryRunner, 'policies', 'registration_zone');
    await this.dropColumnIfExists(queryRunner, 'policies', 'no_claim_bonus_percent');
    await this.dropColumnIfExists(queryRunner, 'policies', 'idv_amount');
  }

  private async addColumnIfMissing(
    queryRunner: QueryRunner,
    table: string,
    column: string,
    alterSql: string,
  ): Promise<void> {
    const result = (await queryRunner.query(
      `PRAGMA table_info(\"${table}\")`,
    )) as Array<{ name: string }>;

    const hasColumn = result.some((row) => row.name === column);
    if (!hasColumn) {
      await queryRunner.query(alterSql);
    }
  }

  private async dropColumnIfExists(
    queryRunner: QueryRunner,
    table: string,
    column: string,
  ): Promise<void> {
    const result = (await queryRunner.query(
      `PRAGMA table_info(\"${table}\")`,
    )) as Array<{ name: string }>;

    const hasColumn = result.some((row) => row.name === column);
    if (hasColumn) {
      await queryRunner.query(`ALTER TABLE \"${table}\" DROP COLUMN \"${column}\"`);
    }
  }
}
