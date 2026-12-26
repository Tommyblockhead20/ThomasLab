// Catches a screen that breaks while it is being put together. React would otherwise take the whole page down with it.
import { Component, type ReactNode } from 'react';
import { report } from '../net';
import { goSimple } from './health';

interface Props { /** For the log. */ name: string; /** A new value means a new screen: whatever broke before is forgotten. */ at: string; children: ReactNode; broken: (again: () => void) => ReactNode }
/** Tries again on its own, the second time without 3D, and only then shows `broken`. */
export class Guard extends Component<Props, { failed: boolean; tries: number; at: string }> {
  state = { failed: false, tries: 0, at: this.props.at };
  private timer?: ReturnType<typeof setTimeout>;
  static getDerivedStateFromError = () => ({ failed: true });
  static getDerivedStateFromProps = (p: Props, s: { at: string }) => (p.at === s.at ? null : { at: p.at, failed: false, tries: 0 });
  componentDidCatch(e: unknown) {
    report(`${this.props.name} broke`, e);
    if (this.state.tries >= 2) return;
    if (this.state.tries === 1) goSimple(this.props.name, e);
    clearTimeout(this.timer);
    this.timer = setTimeout(this.again, 500);
  }
  componentWillUnmount() { clearTimeout(this.timer); }
  again = () => this.setState((s) => ({ failed: false, tries: s.tries + 1 }));
  render() {
    if (!this.state.failed) return this.props.children;
    return this.state.tries < 2 ? null : this.props.broken(this.again);
  }
}
