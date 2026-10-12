import { useAccount } from '../runtime/account-provider';
import { OfflineBanner } from './states';

/** The bar of a module screen that tells the person the data come from this device because there is no connection. */
export function ConnectionNotice() {
  const { online } = useAccount();
  return online ? null : <OfflineBanner />;
}
