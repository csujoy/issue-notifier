import { Octokit } from '@octokit/rest';

export class GitHubClient {
  private octokit: Octokit;

  constructor(accessToken: string) {
    this.octokit = new Octokit({
      auth: accessToken,
    });
  }

  /**
   * Get authenticated user's information
   */
  async getAuthenticatedUser() {
    const { data } = await this.octokit.users.getAuthenticated();
    return data;
  }

  /**
   * List repositories accessible to the authenticated user
   */
  async listRepositories(options?: {
    page?: number;
    perPage?: number;
    sort?: 'created' | 'updated' | 'pushed' | 'full_name';
  }) {
    const { data } = await this.octokit.repos.listForAuthenticatedUser({
      page: options?.page || 1,
      per_page: options?.perPage || 30,
      sort: options?.sort || 'updated',
      affiliation: 'owner,collaborator',
    });
    return data;
  }

  /**
   * Get a specific repository
   */
  async getRepository(owner: string, repo: string) {
    const { data } = await this.octokit.repos.get({
      owner,
      repo,
    });
    return data;
  }

  /**
   * List issues for a repository
   */
  async listIssues(
    owner: string,
    repo: string,
    options?: {
      state?: 'open' | 'closed' | 'all';
      since?: string;
      page?: number;
      perPage?: number;
    }
  ) {
    const { data } = await this.octokit.issues.listForRepo({
      owner,
      repo,
      state: options?.state || 'all',
      since: options?.since,
      page: options?.page || 1,
      per_page: options?.perPage || 100,
    });
    return data;
  }

  /**
   * Get a specific issue
   */
  async getIssue(owner: string, repo: string, issueNumber: number) {
    const { data } = await this.octokit.issues.get({
      owner,
      repo,
      issue_number: issueNumber,
    });
    return data;
  }

  /**
   * List comments on an issue
   */
  async listIssueComments(owner: string, repo: string, issueNumber: number) {
    const { data } = await this.octokit.issues.listComments({
      owner,
      repo,
      issue_number: issueNumber,
      per_page: 100,
    });
    return data;
  }

  /**
   * List reactions on an issue
   */
  async listIssueReactions(owner: string, repo: string, issueNumber: number) {
    const { data } = await this.octokit.reactions.listForIssue({
      owner,
      repo,
      issue_number: issueNumber,
      per_page: 100,
    });
    return data;
  }

  /**
   * Check if user has access to a repository
   */
  async hasRepositoryAccess(owner: string, repo: string): Promise<boolean> {
    try {
      await this.octokit.repos.get({ owner, repo });
      return true;
    } catch (error: any) {
      if (error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Get rate limit status
   */
  async getRateLimit() {
    const { data } = await this.octokit.rateLimit.get();
    return data;
  }
}

export * from '@octokit/types';
