import { AnalyticsService } from './analytics.service';
describe('Knowledge health empty state', () => {
  it('does not report perfect health when the tenant has no documents', async () => {
    const document={count:jest.fn().mockResolvedValue(0)};
    const service=new AnalyticsService({document,documentChunk:{count:jest.fn().mockResolvedValue(0)}} as any);
    const health=await service.getKnowledgeHealth('tenant-A');
    expect(health).toMatchObject({totalDocs:0,readyDocs:0,coveragePercentage:0,healthScore:null});
    expect(document.count).toHaveBeenCalledWith({where:{tenantId:'tenant-A'}});
  });
});