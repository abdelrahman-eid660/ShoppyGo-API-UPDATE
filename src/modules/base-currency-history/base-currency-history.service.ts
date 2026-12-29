import { Injectable, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { BaseCurrencyHistoryRepository } from 'src/DB/Repository';
import { PaginationDTO } from 'src/common/dto';
import { IBaseCurrencyHistory, IPagination } from 'src/common/interface';
import { SharedSortEnum, SortEnum } from 'src/common/enum';
import { ClientSession } from 'mongoose';
@Injectable()
export class BaseCurrencyHistoryService {
  constructor(private readonly baseCurrencyHistoryRepository : BaseCurrencyHistoryRepository){}

  async findAll(query : PaginationDTO) : Promise<IPagination<IBaseCurrencyHistory>> {
    const { page = 1 , limit = 4 , sort = SortEnum.NEWEST} = query || {};
    const sortOption = SharedSortEnum[sort] || SharedSortEnum[SortEnum.NEWEST]
    const baseCurrencyHistory = await this.baseCurrencyHistoryRepository.paginate({filter :{} , page , limit , sort : sortOption})
    if (!baseCurrencyHistory.docs.length) {
      throw new NotFoundException(`There isn't any BaseCurrencyHistory`)
    }
    return baseCurrencyHistory;
  }

  async findOne(baseCurrencyHistoryId: Types.ObjectId):Promise<IBaseCurrencyHistory> {
    const baseCurrencyHistory = await this.baseCurrencyHistoryRepository.findOne({filter :{_id : baseCurrencyHistoryId}})
    if (!baseCurrencyHistory) {
      throw new NotFoundException(`This BaseCurrencyHistory not found`)
    }
    return baseCurrencyHistory;
  }

  async findChangesAfter({confirmedAt,session}: {confirmedAt: Date , session: ClientSession}): Promise<IBaseCurrencyHistory[]> {
    return this.baseCurrencyHistoryRepository.find({filter: {createdAt: { $gt: confirmedAt }},options: {sort: { createdAt: 1 },session}});
  }

  async remove(baseCurrencyHistoryId: Types.ObjectId): Promise<string> {
    const baseCurrencyHistory = await this.baseCurrencyHistoryRepository.findOneAndDelete({filter :{_id : baseCurrencyHistoryId}})
    if (!baseCurrencyHistory) {
      throw new NotFoundException(`This BaseCurrencyHistory not found`)
    }
    return `BaseCurrencyHistory removed successfully`;
  }
}
