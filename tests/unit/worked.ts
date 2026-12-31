/** How long the computer worked since then, in milliseconds: its own work alone, not what it waited for while other programs had their turn. */
export function worked(): () => number {
  const from = process.cpuUsage();
  return () => {
    const { user, system } = process.cpuUsage(from);
    return (user + system) / 1000;
  };
}
