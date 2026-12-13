// Which URLs the verifier may shop. Configured refs (e.g. the frozen B1 store) resolve from a map.
// Person 3's previews arrive at runtime as immutable deployment URLs and are accepted only when they
// match the approved host pattern. Branch aliases ("-git-") move, so they are always refused.

export interface TargetRules {
  map: Record<string, string>;
  previewHostPrefix?: string;
  previewHostSuffix?: string;
}

export function createTargetResolver(rules: TargetRules) {
  return (target: string): string => {
    if (rules.map[target]) return rules.map[target];
    let url: URL | null = null;
    try {
      url = new URL(target);
    } catch {}
    if (url && rules.previewHostSuffix && rules.previewHostPrefix !== undefined) {
      const host = url.hostname;
      const matches = url.protocol === 'https:' && host.startsWith(rules.previewHostPrefix) && host.endsWith(rules.previewHostSuffix);
      if (matches && host.includes('-git-')) throw new Error(`target ${target} is a branch alias that can move; send the immutable deployment URL`);
      if (matches) return url.origin;
    }
    throw new Error(`target ${target} is not allowed (refusing to shop an unlisted URL)`);
  };
}
