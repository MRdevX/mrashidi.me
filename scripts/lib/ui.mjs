import { styleText } from "node:util";

export const bold = (text) => styleText("bold", String(text));
export const dim = (text) => styleText("dim", String(text));
export const green = (text) => styleText("green", String(text));
export const yellow = (text) => styleText("yellow", String(text));
export const red = (text) => styleText("red", String(text));
