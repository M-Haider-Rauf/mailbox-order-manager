import type { Provider } from "@/domain/types";
import { GoogleMockProvider } from "./google-mock.provider";
import type { MailboxProvider } from "./mailbox-provider.interface";
import { MicrosoftMockProvider } from "./microsoft-mock.provider";

const providerRegistry: Readonly<Record<Provider, MailboxProvider>> = {
  google: new GoogleMockProvider(),
  microsoft: new MicrosoftMockProvider(),
};

export function getMailboxProvider(provider: Provider): MailboxProvider {
  return providerRegistry[provider];
}
