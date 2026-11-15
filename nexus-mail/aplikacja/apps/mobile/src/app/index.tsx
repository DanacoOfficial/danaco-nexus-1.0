// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
import { useSyncExternalStore } from 'react';
import { Redirect } from 'expo-router';
import { auth } from '../runtime/auth';

export default function Index() {
  const state = useSyncExternalStore(
    (listener) => auth.subscribe(listener),
    () => auth.state,
  );
  return <Redirect href={state === 'signed-in' ? '/mail' : '/sign-in'} />;
}
