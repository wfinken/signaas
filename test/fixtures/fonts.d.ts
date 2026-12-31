/** Vite's ?inline import: the file as a data: URL. */
declare module "*.ttf?inline" {
  const url: string;
  export default url;
}
