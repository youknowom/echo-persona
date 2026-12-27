export class MetricsRegistry {
  public httpRequestsTotal = 0;
  public httpErrorsTotal = 0;
  public aiCallsTotal = 0;
  public aiTokensPromptTotal = 0;
  public aiTokensCompletionTotal = 0;
  public wsConnectionsActive = 0;
  public jobsProcessedTotal = 0;
  public jobsFailedTotal = 0;
  public exportsTotal = 0;
  public accountDeletionsTotal = 0;

  snapshot() {
    return {
      httpRequestsTotal: this.httpRequestsTotal,
      httpErrorsTotal: this.httpErrorsTotal,
      aiCallsTotal: this.aiCallsTotal,
      aiTokensPromptTotal: this.aiTokensPromptTotal,
      aiTokensCompletionTotal: this.aiTokensCompletionTotal,
      wsConnectionsActive: this.wsConnectionsActive,
      jobsProcessedTotal: this.jobsProcessedTotal,
      jobsFailedTotal: this.jobsFailedTotal,
      exportsTotal: this.exportsTotal,
      accountDeletionsTotal: this.accountDeletionsTotal,
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
