// tests/integration/api.test.ts
import request from 'supertest';
import { Server } from '../../src/server';
import { PrismaService } from '../../src/services/prisma/prisma.service';

describe('API Integration Tests', () => {
  let server: Server;
  let prisma: PrismaService;

  beforeAll(async () => {
    server = new Server();
    await server.initialize();
    prisma = PrismaService.getInstance();
  });

  afterAll(async () => {
    await server.shutdown();
  });

  beforeEach(async () => {
    // پاک کردن دیتابیس قبل از هر تست
    await prisma.client.part.deleteMany();
  });

  describe('GraphQL API', () => {
    it('should create a new part', async () => {
      const mutation = `
        mutation {
          createPart(input: {
            partNumber: "IC-555-TEST",
            manufacturer: "Test Corp",
            description: "Test IC",
            categoryId: "cat-1",
            price: 10000,
            supplierId: "sup-1"
          }) {
            success
            part {
              partNumber
              manufacturer
            }
          }
        }
      `;

      const response = await request(server.app)
        .post('/graphql')
        .send({ query: mutation });

      expect(response.status).toBe(200);
      expect(response.body.data.createPart.success).toBe(true);
      expect(response.body.data.createPart.part.partNumber).toBe('IC-555-TEST');
    });

    it('should search parts', async () => {
      const query = `
        query {
          searchParts(query: "IC-555") {
            parts {
              partNumber
              manufacturer
            }
            total
          }
        }
      `;

      const response = await request(server.app)
        .post('/graphql')
        .send({ query });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.data.searchParts.parts)).toBe(true);
    });
  });

  describe('REST API', () => {
    it('should return health status', async () => {
      const response = await request(server.app).get('/health');
      
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
    });

    it('should return metrics', async () => {
      const response = await request(server.app).get('/metrics');
      
      expect(response.status).toBe(200);
      expect(response.text).toContain('electronic_parts_');
    });
  });
});