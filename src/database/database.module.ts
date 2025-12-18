import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { DATABASE } from '../constants';

@Global()
@Module({
  providers: [
    DatabaseService,
    { provide: DATABASE, useExisting: DatabaseService },
  ],
  exports: [DatabaseService, DATABASE],
})
export class DatabaseModule {}
