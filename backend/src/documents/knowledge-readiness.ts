import { UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export async function ensureKnowledgeReady(prisma: PrismaService, tenantId: string): Promise<void> {
  const total = await prisma.document.count({ where: { tenantId } });
  if (total === 0) {
    throw new UnprocessableEntityException({ statusCode: 422, code: 'NO_DOCUMENTS', message: 'Upload documents to the Knowledge Vault before asking a question.' });
  }
  const ready = await prisma.document.count({ where: { tenantId, status: 'READY' } });
  if (ready === 0) {
    throw new UnprocessableEntityException({ statusCode: 422, code: 'NO_READY_DOCUMENTS', message: 'No uploaded documents are ready for evidence retrieval. Check indexing and ingestion status.' });
  }
}
