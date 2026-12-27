import { type NativeImage, nativeImage } from "electron";

// A PHOTO THE RIGHT WAY UP. A phone writes a photo as its lens saw it, and beside it how it is to
// be turned; the program's own reader of pictures passes over that. It is read here, and the picture
// turned by it, before it is kept.

/** How a JPEG says it is to be turned: 1, as it is, to 8. Anything else is as it is. */
export function turnOf(bytes: Buffer): number {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return 1;
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const kind = bytes[at + 1];
    // the picture itself begins: nothing is said about it after that
    if (kind === 0xda) return 1;
    const long = bytes.readUInt16BE(at + 2);
    if (kind === 0xe1 && bytes.toString("latin1", at + 4, at + 10) === "Exif\0\0")
      return turnIn(bytes.subarray(at + 10, at + 2 + long));
    at += 2 + long;
  }
  return 1;
}

/** The same, from the block of facts a camera writes. */
function turnIn(facts: Buffer): number {
  if (facts.length < 10) return 1;
  const small = facts.toString("latin1", 0, 2) === "II";
  const two = (at: number) => (small ? facts.readUInt16LE(at) : facts.readUInt16BE(at));
  const list = small ? facts.readUInt32LE(4) : facts.readUInt32BE(4);
  if (list + 2 > facts.length) return 1;
  for (let i = 0; i < two(list); i++) {
    const at = list + 2 + i * 12;
    if (at + 10 > facts.length) return 1;
    if (two(at) !== 0x0112) continue;
    const turn = two(at + 8);
    return turn >= 1 && turn <= 8 ? turn : 1;
  }
  return 1;
}

/** Four bytes for each point, turned as `turn` says; from 5 on, width and height change places. */
export function turned(
  points: Buffer,
  width: number,
  height: number,
  turn: number,
): { points: Buffer; width: number; height: number } {
  if (turn <= 1 || turn > 8) return { points, width, height };
  const [wide, high] = turn > 4 ? [height, width] : [width, height];
  // a point is four bytes, moved as one
  const was = new Uint32Array(Uint8Array.from(points).buffer);
  const now = new Uint32Array(was.length);
  const fromRight = [2, 3, 7, 8].includes(turn);
  const fromBelow = [3, 4, 6, 7].includes(turn);
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      // where this point stood in the picture as it was written
      const [a, b] = turn > 4 ? [y, x] : [x, y];
      const fromX = fromRight ? width - 1 - a : a;
      const fromY = fromBelow ? height - 1 - b : b;
      now[y * wide + x] = was[fromY * width + fromX] ?? 0;
    }
  return { points: Buffer.from(now.buffer), width: wide, height: high };
}

/** The picture in these bytes, no more than `most` points wide, the right way up; empty where there is none. */
export function pictureIn(
  bytes: Buffer,
  most: (size: { width: number; height: number }) => number,
) {
  const image = nativeImage.createFromBuffer(bytes);
  if (image.isEmpty()) return image;
  const size = image.getSize();
  const wanted = Math.round(most(size));
  // made small first: there is less to turn
  const small = wanted < size.width ? image.resize({ width: wanted, quality: "best" }) : image;
  return standing(small, turnOf(bytes));
}

function standing(image: NativeImage, turn: number): NativeImage {
  if (turn === 1) return image;
  const { width, height } = image.getSize();
  const { points, ...size } = turned(image.toBitmap(), width, height, turn);
  return nativeImage.createFromBitmap(points, size);
}
