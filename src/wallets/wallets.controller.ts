import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  UseInterceptors,
} from '@nestjs/common';
import { WalletsService } from './wallets.service';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { TransferDto } from './dto/transfer.dto';
import { success } from '../util/response';
import { IdempotencyInterceptor } from '../util/idempotency.interceptor';

@Controller('wallets')
export class WalletsController {
  constructor(private readonly walletsService: WalletsService) {}

  @Post()
  async create(@Body() createWalletDto: CreateWalletDto) {
    const wallet = await this.walletsService.create(createWalletDto);
    return success(wallet, 'Wallet created successfully');
  }

  @Get()
  async findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    const result = await this.walletsService.findAll(page, limit);
    return success(result.data, 'Wallets retrieved successfully', result.meta);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const wallet = await this.walletsService.findOne(id);
    return success(wallet, 'Wallet retrieved successfully');
  }

  @Post(':id/transfer')
  @UseInterceptors(IdempotencyInterceptor)
  async transfer(@Param('id') id: string, @Body() transferDto: TransferDto) {
    const result = await this.walletsService.transfer(id, transferDto);
    return success(result, 'Transfer completed successfully');
  }
}
