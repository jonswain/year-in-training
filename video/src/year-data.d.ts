declare module "year-data" {
  const data: unknown;
  export default data;
}
/** Webpack's way of importing every file in a folder. */
declare const require: { context(dir: string, sub: boolean, match: RegExp): { (file: string): unknown; keys(): string[] } };
