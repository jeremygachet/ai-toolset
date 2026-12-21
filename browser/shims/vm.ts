/** json-core.ts uses node:vm only for its time limit. In a page, the whole worker is stopped after its time instead. */
export const createContext = <T extends object>(values: T): T => values;

export class Script {
  runInContext({ run }: { run: () => unknown }): unknown {
    return run();
  }
}
