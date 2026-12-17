import { strings } from '../content/strings';

export function NotFoundPage(): JSX.Element {
  return (
    <section>
      <h1>{strings.notFound.title}</h1>
      <p>{strings.notFound.message}</p>
    </section>
  );
}
