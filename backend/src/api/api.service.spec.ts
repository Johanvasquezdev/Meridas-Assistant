import { ApiService } from './api.service';

describe('API chat tenant isolation and source readiness', () => {
  function setup() {
    const prisma = {
      conversation: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({id:'new'}) },
      message: { create: jest.fn().mockResolvedValue({id:'message'}) },
      document: { count: jest.fn().mockResolvedValue(1) },
      usage: {create: jest.fn().mockResolvedValue({})},
    };
    const rag = {retrieve: jest.fn().mockResolvedValue([])};
    const verifier = {evaluateEvidenceAndAnswer:jest.fn().mockResolvedValue({decisionState:'CANNOT_ESTABLISH',plainAnswer:'Not established',evaluations:[]})};
    const ai = {generateResponse:jest.fn(),getActiveModelName:jest.fn().mockReturnValue('test')};
    const service = new ApiService(prisma as any,rag as any,ai as any,{} as any,{} as any,verifier as any);
    return {service,prisma,rag,ai};
  }
  it('rejects unknown or another tenant conversation before writes or retrieval', async () => {
    const {service,prisma,rag}=setup();
    await expect(service.chat({message:'question',conversationId:'foreign'},'tenant-A')).rejects.toMatchObject({status:404});
    expect(prisma.conversation.findFirst).toHaveBeenCalledWith({where:{id:'foreign',tenantId:'tenant-A',userId:'api'},select:{id:true}});
    expect(prisma.message.create).not.toHaveBeenCalled(); expect(rag.retrieve).not.toHaveBeenCalled();
  });
  it('continues only a tenant-owned API conversation', async () => {
    const {service,prisma,rag}=setup();
    prisma.conversation.findFirst.mockResolvedValue({id:'existing'});
    const r=await service.chat({message:'question',conversationId:'existing'},'tenant-A');
    expect(r.conversationId).toBe('existing');
    expect(prisma.conversation.create).not.toHaveBeenCalled();
    expect(prisma.message.create).toHaveBeenCalledWith({data:{tenantId:'tenant-A',conversationId:'existing',role:'user',content:'question'}});
    expect(rag.retrieve).toHaveBeenCalledWith('question','tenant-A',5);
  });
  it('reports an empty knowledge base without creating conversations or calls to AI', async () => {
    const {service,prisma,rag,ai}=setup();
    prisma.document.count.mockResolvedValue(0);
    await expect(service.chat({message:'question'},'tenant-A')).rejects.toMatchObject({status:422,response:{code:'NO_DOCUMENTS'}});
    expect(prisma.conversation.create).not.toHaveBeenCalled(); expect(rag.retrieve).not.toHaveBeenCalled(); expect(ai.generateResponse).not.toHaveBeenCalled();
  });
});