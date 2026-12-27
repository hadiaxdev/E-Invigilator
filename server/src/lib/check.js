// Checks the data that comes from outside. A wrong value stops the request with a clear message.
import mongoose from "mongoose";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function text(value, name, { max = 200, optional = false } = {}) {
  if (optional && (value === undefined || value === null)) return "";
  if (typeof value !== "string") throw new HttpError(400, `${name} must be text.`);
  const clean = value.trim();
  if (!clean && !optional) throw new HttpError(400, `${name} is needed.`);
  if (clean.length > max) throw new HttpError(400, `${name} is too long.`);
  return clean;
}

export function date(value, name) {
  const result = new Date(typeof value === "string" ? value : NaN);
  if (Number.isNaN(result.getTime())) throw new HttpError(400, `${name} is not a valid date.`);
  return result;
}

export function number(value, name, min, max) {
  if (typeof value !== "number" || !(value >= min && value <= max)) {
    throw new HttpError(400, `${name} must be a number from ${min} to ${max}.`);
  }
  return value;
}

export function oneOf(value, list, name) {
  if (!list.includes(value)) throw new HttpError(400, `${name} must be one of: ${list.join(", ")}.`);
  return value;
}

export function yesNo(value, name) {
  if (typeof value !== "boolean") throw new HttpError(400, `${name} must be true or false.`);
  return value;
}

const isId = (value) => typeof value === "string" && mongoose.isObjectIdOrHexString(value);

// An id in a body or filter.
export function id(value, name) {
  if (!isId(value)) throw new HttpError(400, `${name} is not a valid id.`);
  return value;
}

// An id in the address: a wrong one simply does not exist.
export function pathId(value, name) {
  if (!isId(value)) throw new HttpError(404, `${name} was not found.`);
  return value;
}

export function found(document, name) {
  if (!document) throw new HttpError(404, `${name} was not found.`);
  return document;
}

// MongoDB answers with code 11000 when a "unique" value is already there.
export async function unique(work, message) {
  try {
    return await work;
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, message);
    throw error;
  }
}
