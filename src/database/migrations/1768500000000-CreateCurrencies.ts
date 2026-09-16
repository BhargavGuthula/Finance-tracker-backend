import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateCurrencies1768500000000 implements MigrationInterface {
  name = 'CreateCurrencies1768500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    await queryRunner.createTable(
      new Table({
        name: 'currencies',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            default: 'gen_random_uuid()',
          },
          { name: 'code', type: 'varchar', length: '3', isNullable: false },
          { name: 'name', type: 'varchar', length: '100', isNullable: false },
          { name: 'symbol', type: 'varchar', length: '10', isNullable: false },
          {
            name: 'decimal_places',
            type: 'smallint',
            default: '2',
            isNullable: false,
          },
          {
            name: 'is_active',
            type: 'boolean',
            default: 'true',
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
            isNullable: false,
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
            isNullable: false,
          },
        ],
        checks: [
          {
            name: 'CHK_currencies_decimal_places',
            expression: 'decimal_places >= 0 AND decimal_places <= 4',
          },
        ],
      }),
    );

    await queryRunner.createIndex(
      'currencies',
      new TableIndex({
        name: 'UQ_currencies_code',
        columnNames: ['code'],
        isUnique: true,
      }),
    );

    await queryRunner.query(`
      INSERT INTO currencies (code, name, symbol, decimal_places)
      VALUES
        ('EUR', 'Euro', '€', 2),
        ('GBP', 'Pound Sterling', '£', 2),
        ('INR', 'Indian Rupee', '₹', 2),
        ('JPY', 'Japanese Yen', '¥', 0),
        ('USD', 'United States Dollar', '$', 2)
      ON CONFLICT (code) DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('currencies', 'UQ_currencies_code');
    await queryRunner.dropTable('currencies');
  }
}
