import { Module } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { FaqRetrievalService } from './faq-retrieval.service';

@Module({
  providers: [EmbeddingService, FaqRetrievalService],
  exports: [EmbeddingService, FaqRetrievalService]
})
export class RetrievalModule {}
