import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class SubmitBankDetailsDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  accountHolderName: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  bankName: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, {
    message: 'IFSC code must be in a valid format',
  })
  ifscCode: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^[0-9 ]{9,24}$/, {
    message: 'Account number must contain only digits',
  })
  accountNumber: string;
}
