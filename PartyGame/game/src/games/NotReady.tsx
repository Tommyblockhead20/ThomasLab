import { LookAtTV } from '../ui/common';

export function NotReadyScreen() {
  return <div className="screen-center"><h1 className="screen-title">This game isn't finished yet.</h1></div>;
}
export function NotReadyPhone() {
  return <LookAtTV text="This game isn't finished yet." />;
}
