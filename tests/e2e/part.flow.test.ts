// tests/e2e/part.flow.test.ts
import { step } from 'jest-cucumber';
import { GraphQLClient } from 'graphql-request';

describe('Part Management E2E Flow', () => {
  let client: GraphQLClient;
  let createdPartId: string;

  beforeAll(() => {
    client = new GraphQLClient('http://localhost:4000/graphql');
  });

  test('Complete part lifecycle', async () => {
    // 1. Create part
    const createMutation = `
      mutation {
        createPart(input: {
          partNumber: "E2E-001",
          manufacturer: "E2E Corp",
          description: "E2E Test Part",
          categoryId: "cat-1",
          price: 5000,
          supplierId: "sup-1",
          stockQuantity: 100
        }) {
          part {
            id
            partNumber
            stockQuantity
          }
        }
      }
    `;

    const createResult = await client.request(createMutation);
    createdPartId = createResult.createPart.part.id;
    expect(createResult.createPart.part.partNumber).toBe('E2E-001');

    // 2. Search for part
    const searchQuery = `
      query {
        searchParts(query: "E2E-001") {
          parts {
            id
            partNumber
            inStock
          }
        }
      }
    `;

    const searchResult = await client.request(searchQuery);
    expect(searchResult.searchParts.parts).toHaveLength(1);
    expect(searchResult.searchParts.parts[0].id).toBe(createdPartId);

    // 3. Update inventory
    const updateMutation = `
      mutation {
        updateInventory(
          id: "${createdPartId}",
          quantity: 50,
          reason: "Sale"
        ) {
          part {
            stockQuantity
            inStock
          }
        }
      }
    `;

    const updateResult = await client.request(updateMutation);
    expect(updateResult.updateInventory.part.stockQuantity).toBe(50);

    // 4. Delete part
    const deleteMutation = `
      mutation {
        deletePart(id: "${createdPartId}") {
          success
        }
      }
    `;

    const deleteResult = await client.request(deleteMutation);
    expect(deleteResult.deletePart.success).toBe(true);
  }, 30000);
});