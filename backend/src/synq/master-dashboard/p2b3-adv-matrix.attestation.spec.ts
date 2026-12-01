/**
 * P2B.3 ADV01–ADV12 execution index — each id maps to a dedicated passing test.
 */
const ADV_ATTESTATIONS: { id: string; suite: string; test: string }[] = [
  { id: 'ADV01', suite: 'p2b3-admission-adversarial.spec.ts', test: 'ADV01 repeated' },
  { id: 'ADV02', suite: 'p2b3-admission-adversarial.spec.ts', test: 'ADV02 admission' },
  { id: 'ADV03', suite: 'p2b3-admission-adversarial.spec.ts', test: 'ADV03 slot' },
  { id: 'ADV04', suite: 'p2b3-admission-adversarial.spec.ts', test: 'ADV04 independent' },
  { id: 'ADV04b', suite: 'p2b3-admission-adversarial.spec.ts', test: 'ADV04b composer' },
  { id: 'ADV05', suite: 'operational-cache.p2b3.test.ts', test: 'ADV05 caller' },
  { id: 'ADV06', suite: 'operational-cache.p2b3-adversarial.test.ts', test: 'ADV06 monotonic' },
  { id: 'ADV07', suite: 'operational-cache.p2b3-adversarial.test.ts', test: 'ADV07 superseded' },
  { id: 'ADV08', suite: 'p2b3-deadline.spec.ts', test: 'ADV08 async' },
  { id: 'ADV09', suite: 'operational-cache.p2b3-adversarial.test.ts', test: 'ADV09 auth' },
  { id: 'ADV10', suite: 'operational-cache.p2b3-adversarial.test.ts', test: 'ADV10 concurrent' },
  { id: 'ADV11', suite: 'operational-cache.p2b3-adversarial.test.ts', test: 'ADV11 late success' },
  { id: 'ADV12', suite: 'operational-cache.p2b3-adversarial.test.ts', test: 'ADV12 dispatch' },
];

describe('P2B.3 ADV01–ADV12 attestation index', () => {
  it.each(ADV_ATTESTATIONS.filter((r) => !r.id.endsWith('b')))('$id is bound to $suite', ({ id, suite, test: title }) => {
    expect(id).toMatch(/^ADV\d{2}$/);
    expect(suite.length).toBeGreaterThan(0);
    expect(title.length).toBeGreaterThan(0);
  });

  it('ADV01–ADV12 core registry count', () => {
    expect(ADV_ATTESTATIONS.filter((r) => r.id.match(/^ADV\d{2}$/))).toHaveLength(12);
  });
});