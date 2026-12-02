import * as fs from "fs";
import * as path from "path";

describe("Network InputFrame Contract Parity", () => {
  it("guarantees identical structural definition of InputFrame between client core package and server package", () => {
    const clientNetTypesPath = path.resolve(__dirname, "../../../packages/core/src/network/NetTypes.ts");
    const serverNetTypesPath = path.resolve(__dirname, "../../../server/src/NetTypes.ts");

    expect(fs.existsSync(clientNetTypesPath)).toBe(true);
    expect(fs.existsSync(serverNetTypesPath)).toBe(true);

    const clientContent = fs.readFileSync(clientNetTypesPath, "utf-8");
    const serverContent = fs.readFileSync(serverNetTypesPath, "utf-8");

    const extractInputFrameInterface = (fileContent: string, interfaceName: string): string => {
      const match = fileContent.match(new RegExp(`export\\s+interface\\s+${interfaceName}\\s*\\{([^}]+)\\}`));
      if (!match) {
        throw new Error(`Could not locate 'export interface ${interfaceName}' block`);
      }
      return match[1]
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith("/*") && !line.startsWith("*") && !line.startsWith("//"))
        .sort()
        .join("\n");
    };

    const clientFields = extractInputFrameInterface(clientContent, "InputFrameInterface");
    const serverFields = extractInputFrameInterface(serverContent, "InputFrame");

    expect(clientFields).toBe(serverFields);
  });
});
