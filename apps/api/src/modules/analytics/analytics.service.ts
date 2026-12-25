import type { AnalyticsRepository } from './analytics.repository.js';
import type { AnalyticsSummaryQuery } from './analytics.schema.js';
import type { AnalyticsSummaryDTO } from './analytics.types.js';

export class AnalyticsService {
  private readonly repo: AnalyticsRepository;

  constructor(repo: AnalyticsRepository) {
    this.repo = repo;
  }

  async getSummary(query: AnalyticsSummaryQuery): Promise<AnalyticsSummaryDTO> {
    return this.repo.getSummary({
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });
  }
}
