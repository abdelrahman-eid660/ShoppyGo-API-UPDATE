import { Controller, Get, Param, Delete, Query } from '@nestjs/common';
import { BaseCurrencyHistoryService } from './base-currency-history.service';
import { Types } from 'mongoose';
import { ObjectIdPipe } from 'src/common/pipe';
import { PaginationDTO } from 'src/common/dto';
import { IBaseCurrencyHistory, IPagination } from 'src/common/interface';
import { Auth, PermissionsDecorator } from 'src/common/decorator';
import { PermissionEnum, RoleEnum } from 'src/common/enum';

@Controller('base-currency-history')
export class BaseCurrencyHistoryController {
  constructor(private readonly baseCurrencyHistoryService: BaseCurrencyHistoryService) {}
  
  @Auth({isPublic : false , roles : [RoleEnum.ADMIN , RoleEnum.SUPERADMIN , RoleEnum.SUPERVISOR]})
  @Get('all-base-currency-history')
  findAll(@Query() query : PaginationDTO):Promise<IPagination<IBaseCurrencyHistory>> {
    return this.baseCurrencyHistoryService.findAll(query);
  }
  
  @Auth({isPublic : false , roles : [RoleEnum.ADMIN , RoleEnum.SUPERADMIN , RoleEnum.SUPERVISOR]})
  @Get(':baseCurrencyHistoryId')
  findOne(@Param('baseCurrencyHistoryId' , ObjectIdPipe) baseCurrencyHistoryId: Types.ObjectId):Promise<IBaseCurrencyHistory> {
    return this.baseCurrencyHistoryService.findOne(baseCurrencyHistoryId);
  }
  
  @Auth({isPublic : false , roles : [RoleEnum.SUPERADMIN]})
  @PermissionsDecorator(PermissionEnum.REMOVE_BASE_CURRENCY_HISTORY)
  @Delete(':baseCurrencyHistoryId')
  remove(@Param('baseCurrencyHistoryId' , ObjectIdPipe) baseCurrencyHistoryId: Types.ObjectId): Promise<string> {
    return this.baseCurrencyHistoryService.remove(baseCurrencyHistoryId);
  }
}
