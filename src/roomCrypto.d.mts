export function unlockRoom(
  secret: string,
  envelope?: string,
): Promise<{ key: CryptoKey; envelope: string }>;
export const types: string[];
export function seal(key: CryptoKey, id: string, file: Blob): Promise<Blob>;
export function unseal(key: CryptoKey, id: string, file: Blob): Promise<Blob>;
