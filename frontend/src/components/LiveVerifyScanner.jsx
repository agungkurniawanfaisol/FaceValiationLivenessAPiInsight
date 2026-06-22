import LiveFaceScanner from './LiveFaceScanner';

export default function LiveVerifyScanner(props) {
  return <LiveFaceScanner mode="verify" {...props} onComplete={props.onVerify} />;
}
