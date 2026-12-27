import path from "node:path";

/** A folder's place as a person reads it: from `~` on where it lies in their own folder, `user`; on Windows, where `~` stands for nothing, in full. */
export function shownPath(folder: string, user: string, system: NodeJS.Platform): string {
  const within = path.relative(user, folder);
  const outside = within === "" || within.startsWith("..") || path.isAbsolute(within);
  return system === "win32" || outside ? folder : path.join("~", within);
}
