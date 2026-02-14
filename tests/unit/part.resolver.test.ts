// tests/unit/part.resolver.test.ts
import { partResolvers } from '../../src/graphql/resolvers/part.resolver';
import { PrismaService } from '../../src/services/prisma/prisma.service';
import { ElasticsearchService } from '../../src/services/elasticsearch/elasticsearch.service';

jest.mock('../../src/services/prisma/prisma.service');
jest.mock('../../src/services/elasticsearch/elasticsearch.service');

describe('Part Resolvers', () => {
  let prisma: jest.Mocked<PrismaService>;
  let elasticsearch: jest.Mocked<ElasticsearchService>;

  beforeEach(() => {
    prisma = PrismaService.getInstance() as jest.Mocked<PrismaService>;
    elasticsearch = ElasticsearchService.getInstance() as jest.Mocked<ElasticsearchService>;
  });

  describe('Query.part', () => {
    it('should return a part by id', async () => {
      const mockPart = { id: '1', partNumber: 'IC-555' };
      prisma.client.part.findUnique.mockResolvedValue(mockPart as any);

      const result = await partResolvers.Query.part(null, { id: '1' }, { prisma });

      expect(result).toEqual(mockPart);
      expect(prisma.client.part.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        include: { category: true, supplier: true },
      });
    });

    it('should throw error when part not found', async () => {
      prisma.client.part.findUnique.mockResolvedValue(null);

      await expect(
        partResolvers.Query.part(null, { id: '999' }, { prisma })
      ).rejects.toThrow('Part not found');
    });
  });
});