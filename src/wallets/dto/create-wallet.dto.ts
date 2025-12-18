import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateWalletDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  name: string;
}
