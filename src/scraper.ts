// Deliberately not registered with the worker. Implement only after written permission,
// terms and robots review; never use this path to retrieve videos or gated resources.
export interface PublicMetadataAdapter {
  readonly enabled: boolean;
  collect(): Promise<readonly { title: string; source: string }[]>;
}
export const scraper: PublicMetadataAdapter = {
  enabled: false,
  async collect() {
    throw new Error("No approved scraping source configured");
  },
};
