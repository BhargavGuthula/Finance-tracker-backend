import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateCurrencyInput } from './dto/create-currency.input';
import { UpdateCurrencyInput } from './dto/update-currency.input';
import { Currency } from './entities/currency.entity';

@Injectable()
export class CurrenciesService {
  constructor(
    @InjectRepository(Currency)
    private readonly currenciesRepository: Repository<Currency>,
  ) {}

  findAll(includeInactive = false): Promise<Currency[]> {
    return this.currenciesRepository.find({
      where: includeInactive ? {} : { isActive: true },
      order: { code: 'ASC' },
    });
  }

  async findByCode(code: string): Promise<Currency> {
    const currency = await this.currenciesRepository.findOneBy({
      code: code.trim().toUpperCase(),
    });

    if (!currency) {
      throw new NotFoundException(`Currency ${code} was not found`);
    }

    return currency;
  }

  async create(input: CreateCurrencyInput): Promise<Currency> {
    const code = input.code.trim().toUpperCase();
    const existingCurrency = await this.currenciesRepository.findOneBy({
      code,
    });

    if (existingCurrency) {
      throw new ConflictException(`Currency ${code} already exists`);
    }

    const currency = this.currenciesRepository.create({
      ...input,
      code,
      name: input.name.trim(),
      symbol: input.symbol.trim(),
    });

    return this.currenciesRepository.save(currency);
  }

  async update(input: UpdateCurrencyInput): Promise<Currency> {
    const currency = await this.currenciesRepository.findOneBy({
      id: input.id,
    });

    if (!currency) {
      throw new NotFoundException(`Currency ${input.id} was not found`);
    }

    if (input.code && input.code.trim().toUpperCase() !== currency.code) {
      const duplicate = await this.currenciesRepository.findOneBy({
        code: input.code.trim().toUpperCase(),
      });

      if (duplicate) {
        throw new ConflictException(`Currency ${input.code} already exists`);
      }

      currency.code = input.code.trim().toUpperCase();
    }

    if (input.name !== undefined) currency.name = input.name.trim();
    if (input.symbol !== undefined) currency.symbol = input.symbol.trim();
    if (input.decimalPlaces !== undefined)
      currency.decimalPlaces = input.decimalPlaces;
    if (input.isActive !== undefined) currency.isActive = input.isActive;

    return this.currenciesRepository.save(currency);
  }

  async deactivate(id: string): Promise<Currency> {
    return this.update({ id, isActive: false });
  }
}
