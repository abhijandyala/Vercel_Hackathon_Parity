import { describe, expect, it } from 'vitest';
import { createTargetResolver } from './targets';

const resolve = createTargetResolver({
  map: { 'sample:luma:B1': 'https://luma-store.example.com' },
  previewHostPrefix: 'parity-luma-repairs-',
  previewHostSuffix: '-abhijandyalas-projects.vercel.app',
});

describe('target resolver', () => {
  it('resolves a configured target ref', () => {
    expect(resolve('sample:luma:B1')).toBe('https://luma-store.example.com');
  });

  it("accepts Person 3's immutable preview URL sent at runtime", () => {
    expect(resolve('https://parity-luma-repairs-k3j9x2abc-abhijandyalas-projects.vercel.app/sample-store')).toBe(
      'https://parity-luma-repairs-k3j9x2abc-abhijandyalas-projects.vercel.app',
    );
  });

  it('refuses a moving branch alias', () => {
    expect(() => resolve('https://parity-luma-repairs-git-parity-luma-01-a2-abhijandyalas-projects.vercel.app')).toThrow(/branch alias/);
  });

  it('refuses other hosts, other projects, plain http and unlisted refs', () => {
    expect(() => resolve('https://evil.example.com')).toThrow(/not allowed/);
    expect(() => resolve('https://someone-else-abhijandyalas-projects.vercel.app')).toThrow(/not allowed/);
    expect(() => resolve('http://parity-luma-repairs-k3j9x2abc-abhijandyalas-projects.vercel.app')).toThrow(/not allowed/);
    expect(() => resolve('https://parity-luma-repairs-k3j9x2abc-abhijandyalas-projects.vercel.app.evil.com')).toThrow(/not allowed/);
    expect(() => resolve('sample:luma:P9')).toThrow(/not allowed/);
  });

  it('refuses previews entirely when no preview host rule is configured', () => {
    const strict = createTargetResolver({ map: {} });
    expect(() => strict('https://parity-luma-repairs-k3j9x2abc-abhijandyalas-projects.vercel.app')).toThrow(/not allowed/);
  });
});
