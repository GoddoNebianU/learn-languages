import { describe, it, expect } from "vitest";
import {
  validateSchedule,
  hashPassword,
  verifyPassword,
  canCallerLeaveRoom,
} from "./room-service-dto";

describe("validateSchedule", () => {
  it("accepts an empty schedule", () => {
    expect(validateSchedule([])).toEqual({ valid: true });
  });

  it("accepts a single valid :00/:30-aligned slot", () => {
    expect(validateSchedule([{ startMin: 0, endMin: 30 }])).toEqual({ valid: true });
  });

  it("accepts a full-day slot 0..1440", () => {
    expect(validateSchedule([{ startMin: 0, endMin: 1440 }])).toEqual({ valid: true });
  });

  it("accepts multiple contiguous aligned slots", () => {
    expect(
      validateSchedule([
        { startMin: 0, endMin: 60 },
        { startMin: 60, endMin: 1440 },
      ])
    ).toEqual({ valid: true });
  });

  it("accepts a half-hour evening slot", () => {
    expect(validateSchedule([{ startMin: 1200, endMin: 1230 }])).toEqual({ valid: true });
  });

  it("rejects a non-array", () => {
    expect(validateSchedule("nope")).toEqual({ valid: false, reason: expect.any(String) });
  });

  it("rejects a slot missing endpoints", () => {
    const res = validateSchedule([{ startMin: 0 }]);
    expect(res.valid).toBe(false);
  });

  it("rejects non-integer endpoints", () => {
    const res = validateSchedule([{ startMin: 0.5, endMin: 30 }]);
    expect(res.valid).toBe(false);
  });

  it("rejects startMin below 0", () => {
    const res = validateSchedule([{ startMin: -30, endMin: 30 }]);
    expect(res.valid).toBe(false);
  });

  it("rejects endMin above 1440", () => {
    const res = validateSchedule([{ startMin: 0, endMin: 1500 }]);
    expect(res.valid).toBe(false);
  });

  it("rejects startMin >= endMin", () => {
    const res = validateSchedule([{ startMin: 60, endMin: 60 }]);
    expect(res.valid).toBe(false);
  });

  it("rejects a startMin not aligned to :00/:30", () => {
    const res = validateSchedule([{ startMin: 10, endMin: 30 }]);
    expect(res.valid).toBe(false);
  });

  it("rejects an endMin not aligned to :00/:30", () => {
    const res = validateSchedule([{ startMin: 0, endMin: 40 }]);
    expect(res.valid).toBe(false);
  });
});

describe("password hash/verify", () => {
  it("hashes a plaintext password to a bcrypt string distinct from input", async () => {
    const hash = await hashPassword("hunter2");
    expect(hash).not.toBeNull();
    expect(typeof hash).toBe("string");
    expect(hash).toMatch(/^\$2[aby]?\$/);
    expect(hash).not.toBe("hunter2");
  });

  it("returns null for empty / null / undefined input", async () => {
    expect(await hashPassword(null)).toBeNull();
    expect(await hashPassword(undefined)).toBeNull();
    expect(await hashPassword("")).toBeNull();
  });

  it("verifies the correct plaintext against the hash", async () => {
    const hash = await hashPassword("secret-pass");
    expect(await verifyPassword("secret-pass", hash)).toBe(true);
  });

  it("rejects a wrong plaintext", async () => {
    const hash = await hashPassword("secret-pass");
    expect(await verifyPassword("wrong-pass", hash)).toBe(false);
  });

  it("returns false when no plaintext supplied", async () => {
    const hash = await hashPassword("secret-pass");
    expect(await verifyPassword(null, hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("returns false when no hash is present", async () => {
    expect(await verifyPassword("anything", null)).toBe(false);
    expect(await verifyPassword("anything", undefined)).toBe(false);
  });
});

describe("canCallerLeaveRoom", () => {
  it("allows a non-owner member to leave", () => {
    expect(canCallerLeaveRoom({ ownerId: "owner-1" }, "member-1")).toEqual({ allowed: true });
  });

  it("rejects the owner leaving directly", () => {
    const res = canCallerLeaveRoom({ ownerId: "owner-1" }, "owner-1");
    expect(res.allowed).toBe(false);
    expect(res).toMatchObject({ allowed: false, reason: expect.any(String) });
  });

  it("allows leaving when the room has no owner (ownerId null)", () => {
    expect(canCallerLeaveRoom({ ownerId: null }, "member-1")).toEqual({ allowed: true });
  });
});
