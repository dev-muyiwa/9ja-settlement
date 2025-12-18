import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class EnvConfig {
  @IsString()
  app_name: string;

  @IsString()
  @IsEnum(['development', 'production', 'test'], {
    message: 'NODE_ENV must be one of development, production, test',
  })
  node_env: string;
  @Type(() => Number)
  @IsNumber()
  port: number;

  @IsString()
  @IsNotEmpty({ message: 'database url is required' })
  database_url: string;
}
