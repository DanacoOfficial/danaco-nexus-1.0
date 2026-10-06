export interface ResolvedToken {
  name: string;
  path: string[];
  type: string;
  value: string | number;
  original: unknown;
  themed: boolean;
}
export declare const themeNames: readonly ['light', 'dark', 'amoled', 'midnight'];
export declare const themeDependentRoots: string[];
export declare function reducedMotionOverrides(tokens: ResolvedToken[]): string;
export declare function renderCss(resolved: Record<string, ResolvedToken[]>): string;
export declare function renderTailwind(tokens: ResolvedToken[]): string;
export declare function renderTypeScript(resolved: Record<string, ResolvedToken[]>): {
  js: string;
  dts: string;
};
export declare function skColor(hex: string): string;
export declare function renderChromiumHeader(resolved: Record<string, ResolvedToken[]>): string;
