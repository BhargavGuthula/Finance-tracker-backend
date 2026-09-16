import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CreateCurrencyInput } from './dto/create-currency.input';
import { UpdateCurrencyInput } from './dto/update-currency.input';
import { Currency } from './entities/currency.entity';
import { CurrenciesService } from './currencies.service';

@Resolver(() => Currency)
export class CurrenciesResolver {
  constructor(private readonly currenciesService: CurrenciesService) {}

  @Query(() => [Currency])
  currencies(
    @Args('includeInactive', { type: () => Boolean, defaultValue: false })
    includeInactive: boolean,
  ) {
    return this.currenciesService.findAll(includeInactive);
  }

  @Query(() => Currency)
  currency(@Args('code') code: string) {
    return this.currenciesService.findByCode(code);
  }

  @Mutation(() => Currency)
  createCurrency(@Args('input') input: CreateCurrencyInput) {
    return this.currenciesService.create(input);
  }

  @Mutation(() => Currency)
  updateCurrency(@Args('input') input: UpdateCurrencyInput) {
    return this.currenciesService.update(input);
  }

  @Mutation(() => Currency)
  deactivateCurrency(@Args('id', { type: () => ID }) id: string) {
    return this.currenciesService.deactivate(id);
  }
}
