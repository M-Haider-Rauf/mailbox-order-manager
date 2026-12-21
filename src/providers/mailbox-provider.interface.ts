export interface ProvisionMailboxResult {
  emailAddress: string;
  externalId: string;
}

export interface MailboxProvider {
  provisionMailbox(
    domain: string,
    index: number,
  ): Promise<ProvisionMailboxResult>;
}
