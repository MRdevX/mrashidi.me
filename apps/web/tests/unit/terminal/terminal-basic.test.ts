import { describe, expect, it } from "vitest";
import {
  formatTimestamp,
  generateCommandKey,
  isValidCommand,
  normalizeCommand,
  parseAskCommand,
  resolveQuestion,
} from "@/features/home/terminal/commandInput";
import { invalidCommands, validCommands } from "./fixtures";

describe("Terminal Utils", () => {
  describe("formatTimestamp", () => {
    it("formats local clock time as 24-hour HH:MM:SS", () => {
      const formatted = formatTimestamp(new Date("2024-01-15T14:30:45Z"));
      expect(formatted).toMatch(/^\d{2}:\d{2}:\d{2}$/);
      expect(formatted).not.toMatch(/AM|PM/i);
      const hourNum = parseInt(formatted.slice(0, 2), 10);
      expect(hourNum).toBeGreaterThanOrEqual(0);
      expect(hourNum).toBeLessThanOrEqual(23);
    });
  });

  describe("normalizeCommand", () => {
    it("should normalize command to lowercase and trim", () => {
      expect(normalizeCommand("HELP")).toBe("help");
      expect(normalizeCommand("About")).toBe("about");
      expect(normalizeCommand("  SKILLS  ")).toBe("skills");
      expect(normalizeCommand("\tprojects\n")).toBe("projects");
    });
  });

  describe("isValidCommand", () => {
    it("should validate all valid commands", () => {
      for (const command of validCommands) {
        expect(isValidCommand(command)).toBe(true);
      }
    });

    it("should reject all invalid commands", () => {
      for (const command of invalidCommands) {
        expect(isValidCommand(command)).toBe(false);
      }
    });

    it("should handle case insensitive commands", () => {
      expect(isValidCommand("HELP")).toBe(true);
      expect(isValidCommand("About")).toBe(true);
      expect(isValidCommand("  SKILLS  ")).toBe(true);
    });
  });

  describe("resolveQuestion", () => {
    it("returns the text after `ask`", () => {
      expect(resolveQuestion("ask what is his stack?")).toBe("what is his stack?");
    });

    it("treats multi-word input or a trailing question mark as a question", () => {
      expect(resolveQuestion("  has he used Kubernetes  ")).toBe("has he used Kubernetes");
      expect(resolveQuestion("kubernetes?")).toBe("kubernetes?");
    });

    it("ignores known commands, single-word typos and empty input", () => {
      expect(resolveQuestion("help")).toBeNull();
      expect(resolveQuestion(" SKILLS ")).toBeNull();
      expect(resolveQuestion("skils")).toBeNull();
      expect(resolveQuestion("ask")).toBeNull();
      expect(resolveQuestion("   ")).toBeNull();
    });
  });

  describe("parseAskCommand", () => {
    it("reads the question after ask and ignores other input", () => {
      expect(parseAskCommand("ask  hello there ")).toBe("hello there");
      expect(parseAskCommand("help")).toBeNull();
    });
  });

  describe("generateCommandKey", () => {
    it("combines the timestamp, input and index", () => {
      const timestamp = new Date("2026-01-15T14:30:45Z");
      expect(generateCommandKey({ timestamp, input: "help" }, 2)).toBe(`${timestamp.getTime()}-help-2`);
    });
  });
});
