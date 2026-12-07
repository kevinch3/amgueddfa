/**
 * Google's "Sign in with Google" button (Google Identity Services), loaded only
 * when someone taps our own Google button: until then /ingresar/ loads nothing
 * from Google, as the cookies page promises.
 */

type Gsi = {
  accounts: {
    id: {
      initialize: (o: Record<string, unknown>) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};

const SRC = 'https://accounts.google.com/gsi/client';
let loading: Promise<Gsi | null> | null = null;

/** Load Google's script once; null when it is blocked, offline or too slow. */
export function loadGsi(timeoutMs = 10_000): Promise<Gsi | null> {
  const ready = () => (globalThis as { google?: Gsi }).google ?? null;
  if (ready()?.accounts?.id) return Promise.resolve(ready());
  loading ??= new Promise<Gsi | null>((resolve) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    const timer = setTimeout(() => resolve(null), timeoutMs);
    s.onload = () => { clearTimeout(timer); resolve(ready()?.accounts?.id ? ready() : null); };
    s.onerror = () => { clearTimeout(timer); resolve(null); };
    document.head.append(s);
  }).then((g) => {
    if (!g) loading = null; // let a later tap try again
    return g;
  });
  return loading;
}

/** Put Google's own button in `el`; `onCredential` gets the ID token. */
export function renderGoogleButton(
  gsi: Gsi,
  el: HTMLElement,
  o: { clientId: string; nonce: string; locale: string; onCredential: (credential: string) => void },
): void {
  gsi.accounts.id.initialize({
    client_id: o.clientId,
    nonce: o.nonce,
    ux_mode: 'popup',
    auto_select: false,
    itp_support: true,
    use_fedcm_for_button: true,
    callback: (r: { credential?: string }) => o.onCredential(r.credential ?? ''),
  });
  el.replaceChildren();
  gsi.accounts.id.renderButton(el, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'left',
    width: 300,
    locale: o.locale,
  });
}
