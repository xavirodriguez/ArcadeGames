import * as fs from "fs";
import * as path from "path";

describe("InputFrame Sync Quality Gate", () => {
  const corePath = path.resolve(__dirname, "../../../../../packages/core/src/network/NetTypes.ts");
  const networkPath = path.resolve(__dirname, "../../../../../packages/network/src/NetTypes.ts");
  const serverPath = path.resolve(__dirname, "../../../../../server/src/NetTypes.ts");

  const extractInterfaceBlock = (content: string, interfaceName: string): string => {
    const match = content.match(new RegExp(`export\\s+interface\\s+${interfaceName}\\s*\\{([\\s\\S]*?)\\}`));
    if (!match) {
      throw new Error(`Could not find 'export interface ${interfaceName}' block`);
    }
    return match[1];
  };

  const cleanBlock = (block: string): string => {
    return block
      .replace(/\/\*\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "")
      .replace(/\s+/g, " ")
      .trim();
  };

  it("should ensure packages/core/src/network/NetTypes.ts and server/src/NetTypes.ts declare structurally identical InputFrame interfaces", () => {
    expect(fs.existsSync(corePath)).toBe(true);
    expect(fs.existsSync(serverPath)).toBe(true);

    const coreContent = fs.readFileSync(corePath, "utf-8");
    const serverContent = fs.readFileSync(serverPath, "utf-8");

    const coreBlock = cleanBlock(extractInterfaceBlock(coreContent, "InputFrameInterface"));
    const serverBlock = cleanBlock(extractInterfaceBlock(serverContent, "InputFrame"));

    expect(coreBlock).toBe(serverBlock);
  });

  it("should ensure packages/network/src/NetTypes.ts re-exports InputFrame from @arcadekernel/core", () => {
    expect(fs.existsSync(networkPath)).toBe(true);

    const networkContent = fs.readFileSync(networkPath, "utf-8");

    // network must re-export the canonical InputFrame type from core, not define its own
    expect(networkContent).toContain('from "@arcadekernel/core"');
    expect(networkContent).toContain("InputFrame");
    // It must NOT define a duplicate interface (that would diverge from core)
    expect(networkContent).not.toMatch(/export\s+interface\s+InputFrame/);
  });

  it("should ensure the core InputFrameSchema uses the named limit constants", () => {
    expect(fs.existsSync(corePath)).toBe(true);

    const coreContent = fs.readFileSync(corePath, "utf-8");

    expect(coreContent).toContain("MAX_INPUT_ACTIONS");
    expect(coreContent).toContain("MAX_ACTION_KEY_LENGTH");
    expect(coreContent).toContain("MAX_AXIS_KEY_LENGTH");
    expect(coreContent).toContain("InputFrameSchema");
  });
});
