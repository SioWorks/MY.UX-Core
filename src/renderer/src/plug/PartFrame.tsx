import { Button } from "@myux/kit";
import { Component, type ReactNode } from "react";

// A part may fail; the house stands. Everything a part draws stands in this
// frame: when it breaks, the frame says so, and offers to switch it off.

type Props = { name: string; onSwitchOff: () => void; children: ReactNode };

export class PartFrame extends Component<Props, { error: Error | null }> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div
        role="alert"
        className="shell-said"
        style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}
      >
        <span className="mx-pill needs">stopped</span>
        <span>
          {this.props.name} stopped: {error.message}
        </span>
        <Button onClick={this.props.onSwitchOff}>Switch it off</Button>
      </div>
    );
  }
}

/** For the smallest things a part draws — its count on a tab, a note's row: broken, it shows nothing, or what is given instead. */
export class Quiet extends Component<
  { children: ReactNode; otherwise?: ReactNode },
  { broken: boolean }
> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    return this.state.broken ? (this.props.otherwise ?? null) : this.props.children;
  }
}
