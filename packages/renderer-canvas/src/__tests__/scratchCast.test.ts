describe("scratch", () => {
  it("casts", () => {
    const mockCanvas = { width: 1000, height: 600 } as HTMLCanvasElement;
    const mockCtx = {
      canvas: mockCanvas,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "",
      fillRect: jest.fn(),
      strokeRect: jest.fn(),
      fillText: jest.fn(),
      measureText: jest.fn().mockReturnValue({ width: 100 }),
      save: jest.fn(),
      restore: jest.fn(),
      setTransform: jest.fn(),
      translate: jest.fn(),
      scale: jest.fn(),
      beginPath: jest.fn(),
      rect: jest.fn(),
      clip: jest.fn(),
      rotate: jest.fn(),
      arc: jest.fn(),
      fill: jest.fn(),
      stroke: jest.fn(),
      clearRect: jest.fn(),
    };
    const partial = mockCtx as Partial<CanvasRenderingContext2D>;
    const ctx = partial as CanvasRenderingContext2D;
    expect(ctx).toBeDefined();
    const win = (globalThis as { window?: { devicePixelRatio: number } }).window;
    if (win) win.devicePixelRatio = 2;
  });
});
