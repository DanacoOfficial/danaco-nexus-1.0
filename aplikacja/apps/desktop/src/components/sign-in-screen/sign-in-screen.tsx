import { Button } from '@nexus-mail/design-system/web';
import { describeError, type ClientTranslator } from '@nexus-mail/client-core';
import './sign-in-screen.css';

export interface SignInScreenProps {
  translator: ClientTranslator;
  waiting: boolean;
  failure: unknown;
  onSignIn: () => void;
  onCancel: () => void;
}

export function SignInScreen({ translator, waiting, failure, onSignIn, onCancel }: SignInScreenProps) {
  const t = translator.t;
  const problem = failure === null ? null : describeError(failure);
  return (
    <main className="sign-in-screen">
      <section className="sign-in-screen-panel" aria-labelledby="sign-in-title">
        <h1 id="sign-in-title" className="sign-in-screen-title">
          {t('signin.title')}
        </h1>
        <p className="sign-in-screen-text">{t('signin.description')}</p>
        {problem ? (
          <p className="sign-in-screen-problem" role="alert">
            {t(problem.key, problem.params)}
          </p>
        ) : null}
        {waiting ? (
          <>
            <p className="sign-in-screen-text" role="status">
              {t('signin.waiting')}
            </p>
            <Button onClick={onCancel}>{t('actions.cancel')}</Button>
          </>
        ) : (
          <Button variant="primary" size="lg" onClick={onSignIn}>
            {t('signin.action')}
          </Button>
        )}
      </section>
    </main>
  );
}
