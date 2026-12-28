export function linkRoom(
  previous: string,
  envelope: string,
  account: string,
): ReturnType<typeof unlockRoom>;
export function unlockRoom(
  secret: string,
  envelope?: string,
): Promise<{ key: CryptoKey; envelope: string }>;
export const types: string[];
export function seal(key: CryptoKey, id: string, file: Blob): Promise<Blob>;
export function unseal(key: CryptoKey, id: string, file: Blob): Promise<Blob>;
export const LIMIT: number, PART: number;
export function validateFile(file: { type: string; size: number }): void;
export function pathFor(id: string, index: number): string;
export function uploadParts(
  key: CryptoKey,
  file: Blob,
  preview: string,
  write: (path: string, blob: Blob) => Promise<void>,
  cleanup: (paths: string[]) => Promise<void>,
  progress: (bytes: number) => void,
  reel?: boolean,
  posterTitle?: string,
): Promise<string>;
export type Meta = {
  type: string;
  size: number;
  preview: string;
  legacy: boolean;
  posterTitle?: string;
  reel?: boolean;
  file?: Blob;
};
export function readIndex(
  key: CryptoKey,
  id: string,
  blob: Blob,
): Promise<Meta>;
