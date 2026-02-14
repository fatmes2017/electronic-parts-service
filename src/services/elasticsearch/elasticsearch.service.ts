// src/services/elasticsearch/elasticsearch.service.ts
import { Client, ClientOptions } from '@elastic/elasticsearch';
import { elasticsearchConfig } from '@config/elasticsearch.config';
import { ELASTICSEARCH_INDICES } from '@config/constants';
import { logger } from '@utils/logger';
import { IPart } from '@/types/part.types';

export class ElasticsearchService {
  private static instance: ElasticsearchService;
  public client: Client;

  private constructor() {
    
    this.client = new Client(elasticsearchConfig);
  }

  static getInstance(): ElasticsearchService {
    if (!ElasticsearchService.instance) {
      ElasticsearchService.instance = new ElasticsearchService();
    }
    return ElasticsearchService.instance;
  }

  async initializeIndices(): Promise<void> {
    await this.createPartsIndex();
    logger.info('✅ Elasticsearch indices initialized');
  }

  private async createPartsIndex(): Promise<void> {
    const index = ELASTICSEARCH_INDICES.PARTS;
    const exists = await this.client.indices.exists({ index });

    if (!exists) {
      await this.client.indices.create({
        index,
        body: {
          settings: {
            analysis: {
              analyzer: {
                persian_analyzer: {
                    type:'custom',
                  tokenizer: 'standard',
                  filter: ['lowercase', 'stop', 'persian_stemmer'],
                },
              },
              filter: {
                persian_stemmer: {
                  type: 'stemmer',
                  language: 'persian',
                },
              },
            },
          },
          mappings: {
            properties: {
              id: { type: 'keyword' },
              partNumber: { 
                type: 'text',
                fields: {
                  keyword: { type: 'keyword' }
                }
              },
              manufacturer: { 
                type: 'text',
                fields: {
                  keyword: { type: 'keyword' }
                }
              },
              description: { 
                type: 'text',
                analyzer: 'persian_analyzer'
              },
              categoryId: { type: 'keyword' },
              specifications: { type: 'object', enabled: false },
              price: { type: 'float' },
              currency: { type: 'keyword' },
              inStock: { type: 'boolean' },
              stockQuantity: { type: 'integer' },
              supplierId: { type: 'keyword' },
              createdAt: { type: 'date' },
              updatedAt: { type: 'date' },
            },
          },
        },
      });
      
      logger.info(`Created Elasticsearch index: ${index}`);
    }
  }

  async indexPart(part: IPart): Promise<void> {
    try {
      await this.client.index({
        index: ELASTICSEARCH_INDICES.PARTS,
        id: part.id,
        document: part,
        refresh: false,
      });
      logger.debug(`Indexed part: ${part.partNumber}`);
    } catch (error) {
      logger.error(`Failed to index part ${part.id}:`, error);
      throw error;
    }
  }

  async updatePart(id: string, updates: Partial<IPart>): Promise<void> {
    try {
      await this.client.update({
        index: ELASTICSEARCH_INDICES.PARTS,
        id,
        doc: updates,
      });
    } catch (error) {
      logger.error(`Failed to update part ${id} in Elasticsearch:`, error);
      throw error;
    }
  }

  async deletePart(id: string): Promise<void> {
    try {
      await this.client.delete({
        index: ELASTICSEARCH_INDICES.PARTS,
        id,
      });
    } catch (error) {
      logger.error(`Failed to delete part ${id} from Elasticsearch:`, error);
      throw error;
    }
  }

  async searchParts(query: string, filters: any = {}, page = 1, pageSize = 20) {
    const must: any[] = [];
    const filter: any[] = [];

    if (query) {
      must.push({
        multi_match: {
          query,
          fields: ['partNumber^3', 'manufacturer^2', 'description'],
          fuzziness: 'AUTO',
        },
      });
    }

    if (filters.categoryId) {
      filter.push({ term: { categoryId: filters.categoryId } });
    }

    if (filters.manufacturer) {
      filter.push({ term: { 'manufacturer.keyword': filters.manufacturer } });
    }

    if (filters.minPrice || filters.maxPrice) {
      const range: any = {};
      if (filters.minPrice) range.gte = filters.minPrice;
      if (filters.maxPrice) range.lte = filters.maxPrice;
      filter.push({ range: { price: range } });
    }

    if (filters.inStock !== undefined) {
      filter.push({ term: { inStock: filters.inStock } });
    }

    const result = await this.client.search({
      index: ELASTICSEARCH_INDICES.PARTS,
      from: (page - 1) * pageSize,
      size: pageSize,
      query: {
        bool: {
          must: must.length ? must : [{ match_all: {} }],
          filter,
        },
      },
      sort: filters.sortBy || [{ _score: 'desc' }],
      track_total_hits: true,
    });

    return {
      parts: result.hits.hits.map(hit => ({
        ...(hit._source as IPart),
        _score: hit._score,
      })),
      total: typeof result.hits.total === 'number' 
        ? result.hits.total 
        : result.hits.total?.value || 0,
      page,
      pageSize,
    };
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result;
    } catch (error) {
      return false;
    }
  }
}