import { describe, expect, test } from "vitest";
import { turned, turnOf } from "../../src/main/home/upright";

// A photo the right way up: how it is to be turned is read from what the camera wrote, and the
// picture turned by it.

/** The beginning of a JPEG whose camera says this turn, in either order of bytes. */
function photo(turn: number, small = false, before = 0): Buffer {
  const facts = Buffer.alloc(26);
  const two = (v: number, at: number) =>
    small ? facts.writeUInt16LE(v, at) : facts.writeUInt16BE(v, at);
  const four = (v: number, at: number) =>
    small ? facts.writeUInt32LE(v, at) : facts.writeUInt32BE(v, at);
  facts.write(small ? "II" : "MM", 0, "latin1");
  two(42, 2);
  four(8, 4);
  two(1, 8);
  two(0x0112, 10);
  two(3, 12);
  four(1, 14);
  two(turn, 18);
  const part = (kind: number, body: Buffer) => {
    const head = Buffer.from([0xff, kind, 0, 0]);
    head.writeUInt16BE(body.length + 2, 2);
    return Buffer.concat([head, body]);
  };
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    ...(before ? [part(0xe0, Buffer.alloc(before))] : []),
    part(0xe1, Buffer.concat([Buffer.from("Exif\0\0", "latin1"), facts])),
    Buffer.from([0xff, 0xda]),
  ]);
}

describe("a photo the right way up", () => {
  test("the turn is read in either order of bytes, after whatever stands before it", () => {
    for (let turn = 1; turn <= 8; turn++) {
      expect(turnOf(photo(turn))).toBe(turn);
      expect(turnOf(photo(turn, true))).toBe(turn);
      expect(turnOf(photo(turn, true, 14))).toBe(turn);
    }
  });

  test("where nothing is said, or nothing that makes sense, it stands as it is", () => {
    expect(turnOf(photo(0))).toBe(1);
    expect(turnOf(photo(9))).toBe(1);
    expect(turnOf(Buffer.alloc(0))).toBe(1);
    expect(turnOf(Buffer.from("a PNG, or anything else"))).toBe(1);
    expect(turnOf(Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBe(1);
    // broken off anywhere, it is never read past its end
    const whole = photo(6);
    for (let end = 0; end < whole.length - 14; end++)
      expect(turnOf(whole.subarray(0, end))).toBe(1);
  });

  test("the points stand where the turn puts them", () => {
    // three wide, two high, each point known by its number: 1 2 3 over 4 5 6
    const points = Buffer.alloc(24);
    for (let i = 0; i < 6; i++) points.fill(i + 1, i * 4, i * 4 + 4);
    const seen = (turn: number) => {
      const { points: now, width, height } = turned(points, 3, 2, turn);
      return Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x) => now[(y * width + x) * 4]).join(""),
      );
    };
    expect(seen(1)).toEqual(["123", "456"]);
    expect(seen(2)).toEqual(["321", "654"]);
    expect(seen(3)).toEqual(["654", "321"]);
    expect(seen(4)).toEqual(["456", "123"]);
    expect(seen(5)).toEqual(["14", "25", "36"]);
    expect(seen(6)).toEqual(["41", "52", "63"]);
    expect(seen(7)).toEqual(["63", "52", "41"]);
    expect(seen(8)).toEqual(["36", "25", "14"]);
  });
});
