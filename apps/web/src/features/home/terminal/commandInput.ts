import { AVAILABLE_COMMANDS } from "./terminal.constants";
import type { CommandType } from "./terminal.types";

export const formatTimestamp = (timestamp: Date): string => {
  return timestamp.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

export const normalizeCommand = (input: string): CommandType => {
  return input.trim().toLowerCase() as CommandType;
};

export const parseAskCommand = (input: string): string | null => {
  const match = input.trim().match(/^ask\s+(.+)$/is);
  return match ? match[1].trim() : null;
};

export const resolveQuestion = (input: string): string | null => {
  const asked = parseAskCommand(input);
  if (asked) {
    return asked;
  }
  const text = input.trim();
  if (!text || normalizeCommand(text) in AVAILABLE_COMMANDS) {
    return null;
  }
  return /\s/.test(text) || text.endsWith("?") ? text : null;
};

export const isValidCommand = (input: string): boolean => {
  const normalized = normalizeCommand(input);
  return normalized in AVAILABLE_COMMANDS || parseAskCommand(input) !== null;
};

export const generateCommandKey = (command: { timestamp: Date; input: string }, index: number): string => {
  return `${command.timestamp.getTime()}-${command.input}-${index}`;
};
