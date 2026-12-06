import { SeededRandom } from "../SeededRandom";

// Reference vectors generated from the xoshiro128starstar.c reference implementation
// (Blackman & Vigna), seed=1 via splitmix32 seeding.
const REF_NEXT_SEED1 = [
  0xf68f88c3, 0xf5909a62, 0x58286534, 0xbde6852c, 0x56ca30c4,
  0x34f064ba, 0xaf3331dd, 0x11b6ea20, 0x97c3fd50, 0x0b229997,
];
const REF_STATE_SEED1 = [0x5e2d1772, 0x14e498f0, 0xd20ea1fd, 0xb382f339];
const REF_STATE_AFTER_JUMP = [0xbe29fc9f, 0xdbc8501b, 0x1016a4ab, 0x4fb8ec2c];
const REF_NEXT_AFTER_JUMP = [0xb0b3fcb3, 0x3ff7beb3, 0xd169f7f8, 0x6ed119d6, 0xfb371e76];

describe("SeededRandom (Xoshiro128**)", () => {
  it("matches reference nextUint32() outputs for seed=1", () => {
    const r = new SeededRandom(1);
    for (const expected of REF_NEXT_SEED1) {
      expect(r.nextUint32()).toBe(expected);
    }
  });

  it("seeds state via splitmix32 to reference state", () => {
    const r = new SeededRandom(1);
    expect(Array.from(r.getState())).toEqual(REF_STATE_SEED1);
  });

  it("jump() matches reference state and outputs", () => {
    const r = new SeededRandom(1);
    r.jump();
    expect(Array.from(r.getState())).toEqual(REF_STATE_AFTER_JUMP);
    for (const expected of REF_NEXT_AFTER_JUMP) {
      expect(r.nextUint32()).toBe(expected);
    }
  });

  it("rejects all-zero state", () => {
    expect(() => new SeededRandom(new Uint32Array([0, 0, 0, 0]))).toThrow(/all-zero/);
    const r = new SeededRandom(1);
    expect(() => r.setState(new Uint32Array([0, 0, 0, 0]))).toThrow(/all-zero/);
  });

  it("getState returns a copy (no aliasing)", () => {
    const r = new SeededRandom(1);
    const st = r.getState();
    st[0] = 0xdeadbeef;
    expect(r.getState()[0]).not.toBe(0xdeadbeef);
  });

  it("constructor copies Uint32Array seed (no aliasing)", () => {
    const input = new Uint32Array([1, 2, 3, 4]);
    const r = new SeededRandom(input);
    input[0] = 0xffffffff;
    expect(r.getState()[0]).toBe(1);
  });

  it("two forks produce non-overlapping streams (parent jumps)", () => {
    const parent = new SeededRandom(42);
    const childA = parent.fork();
    const childB = parent.fork();
    const a = [childA.next(), childA.next(), childA.next()];
    const b = [childB.next(), childB.next(), childB.next()];
    expect(a).not.toEqual(b);
  });

  it("nextFloat is in [0,1)", () => {
    const r = new SeededRandom(7);
    for (let i = 0; i < 1000; i++) {
      const f = r.nextFloat();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });

  it("nextInt is exclusive max (matches RandomService convention)", () => {
    const r = new SeededRandom(123);
    for (let i = 0; i < 1000; i++) {
      const v = r.nextInt(5, 10);
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThan(10);
    }
  });

  it("is reproducible: same seed same sequence", () => {
    const a = new SeededRandom(99);
    const b = new SeededRandom(99);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
});
