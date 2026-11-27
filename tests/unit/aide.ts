import { chargerDicos } from '../../tools/dicos-node';

let cache: ReturnType<typeof chargerDicos> | null = null;
export function dicos(): ReturnType<typeof chargerDicos> {
  cache ??= chargerDicos();
  return cache;
}
