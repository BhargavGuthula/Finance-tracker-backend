import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsNotEmpty, IsString, Length, Max, Min } from 'class-validator';

@InputType()
export class CreateCurrencyInput {
  @Field()
  @IsString()
  @Length(3, 3)
  code: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  name: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @Length(1, 10)
  symbol: string;

  @Field(() => Int, { defaultValue: 2 })
  @IsInt()
  @Min(0)
  @Max(4)
  decimalPlaces = 2;
}
