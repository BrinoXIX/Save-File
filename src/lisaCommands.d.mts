export function destination(input: string, admin?: boolean): string;
export function answer(
  input: string,
  admin: boolean,
  name: string,
  memory?: { topic: string; turn: number },
): {
  route?: string;
  topic?: string;
  suggestions?: string[];
  text?: string;
  link?: string;
  query?: string;
  stats?: boolean;
  pick?: string;
};
export function summarize(rows: { kind: string; status: string }[]): string;
